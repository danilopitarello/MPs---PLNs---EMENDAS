/**
 * CLIENTE HTTP COMPARTILHADO: Portal da Transparência (CGU)
 * Em conformidade estrita com a Nota de Implementação Técnica (Seções 2.2 e 2.3).
 * 
 * Regras:
 * 1. Parser monetário seguro (parseValorMonetarioSeguro) para formato brasileiro e numérico.
 * 2. Controle unificado de Rate Limit (400 req/min; margem de segurança de 380 req/min).
 * 3. Autenticação unificada via header "chave-api-dados".
 * 4. Tratamento determinístico de HTTP 429 e erros de timeout.
 * 5. Registro centralizado de logs via registrarLogApi.
 */

import { registrarLogApi, ServicoApiDestino } from './apiLogger';

/**
 * Parser monetário seguro que não assume formatos frágeis e valida separadores brasileiros.
 * Conforme especificação exata da Seção 2.2 da Nota Técnica.
 */
export function parseValorMonetarioSeguro(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/R\$|\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(s)) {
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  if (/^-?\d+,\d+$/.test(s)) {
    return Number(s.replace(',', '.'));
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    return Number(s);
  }
  return null;
}

/**
 * Rate Limiter Centralizado para a API do Portal da Transparência (400 requisições/minuto)
 */
class RateLimiterPortalTransparencia {
  private requisicoesFeitas = 0;
  private janelaInicio = Date.now();
  private readonly maxPorMinuto = 380; // Margem de segurança abaixo de 400

  async aguardarSlot(): Promise<void> {
    const agora = Date.now();
    if (agora - this.janelaInicio > 60000) {
      this.requisicoesFeitas = 0;
      this.janelaInicio = agora;
      return;
    }
    if (this.requisicoesFeitas >= this.maxPorMinuto) {
      const espera = 60000 - (agora - this.janelaInicio);
      await new Promise(resolve => setTimeout(resolve, espera + 500));
      this.requisicoesFeitas = 0;
      this.janelaInicio = Date.now();
    }
    this.requisicoesFeitas++;
  }
}

export const rateLimiterPortal = new RateLimiterPortalTransparencia();

/**
 * Obtém o token de acesso para a API do Portal da Transparência
 */
export function obterTokenPortalTransparencia(chaveFornecida?: string): string | null {
  if (chaveFornecida && typeof chaveFornecida === 'string' && chaveFornecida.trim().length > 5) {
    return chaveFornecida.trim();
  }
  const chaveEnv = process.env.PORTAL_TRANSPARENCIA_API_KEY || 
                   process.env.CHAVE_API_DADOS || 
                   process.env.CGU_API_KEY;
  if (chaveEnv && typeof chaveEnv === 'string' && chaveEnv.trim().length > 5) {
    return chaveEnv.trim();
  }
  return null;
}

export interface RespostaHttpPortal<T> {
  sucesso: boolean;
  status: number;
  dados: T | null;
  mensagemErro?: string;
  duracaoMs: number;
  totalRegistros?: number;
}

/**
 * Cliente HTTP unificado para o Portal da Transparência
 */
export async function requisitarPortalTransparencia<T>(
  caminhoOuUrl: string,
  opcoes?: {
    chaveApi?: string;
    parametros?: Record<string, any>;
    origem?: string;
    nomeServico?: string;
    timeoutMs?: number;
    maxRetries?: number;
  }
): Promise<RespostaHttpPortal<T>> {
  const token = obterTokenPortalTransparencia(opcoes?.chaveApi);
  const inicioReq = Date.now();
  const timeoutMs = opcoes?.timeoutMs || 15000;
  const maxRetries = opcoes?.maxRetries || 2;
  const origem = opcoes?.origem || 'requisitarPortalTransparencia';
  const nomeServico = opcoes?.nomeServico || 'Portal da Transparência / CGU';

  const baseUrl = caminhoOuUrl.startsWith('http') 
    ? caminhoOuUrl 
    : `https://api.portaldatransparencia.gov.br/api-de-dados${caminhoOuUrl.startsWith('/') ? '' : '/'}${caminhoOuUrl}`;

  const urlObj = new URL(baseUrl);
  if (opcoes?.parametros) {
    for (const [k, v] of Object.entries(opcoes.parametros)) {
      if (v !== undefined && v !== null && v !== '') {
        urlObj.searchParams.set(k, String(v));
      }
    }
  }

  const urlCompleta = urlObj.toString();

  if (!token) {
    registrarLogApi({
      servico: 'CGU_TRANSPARENCIA',
      nomeServico,
      metodo: 'GET',
      url: urlCompleta,
      parametros: opcoes?.parametros,
      status: 401,
      sucesso: false,
      duracaoMs: Date.now() - inicioReq,
      origem,
      detalhes: {
        mensagem: 'Token chave-api-dados não informado ou não configurado nas variáveis de ambiente.'
      }
    });

    return {
      sucesso: false,
      status: 401,
      dados: null,
      mensagemErro: 'Chave de API não informada',
      duracaoMs: Date.now() - inicioReq
    };
  }

  let tentativas = 0;
  while (tentativas <= maxRetries) {
    tentativas++;
    await rateLimiterPortal.aguardarSlot();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const resp = await fetch(urlCompleta, {
        method: 'GET',
        headers: {
          'chave-api-dados': token,
          'Accept': 'application/json',
          'User-Agent': 'PainelOrcamentoFederal/2026'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      const duracao = Date.now() - inicioReq;

      if (resp.status === 429 && tentativas <= maxRetries) {
        // Rate limit atingido: aguarda 2 segundos e tenta novamente
        console.warn(`[HTTP Portal] 429 recebido para ${urlCompleta}. Tentativa ${tentativas} de ${maxRetries}...`);
        await new Promise(r => setTimeout(r, 2000 * tentativas));
        continue;
      }

      if (!resp.ok) {
        registrarLogApi({
          servico: 'CGU_TRANSPARENCIA',
          nomeServico,
          metodo: 'GET',
          url: urlCompleta,
          parametros: opcoes?.parametros,
          status: resp.status,
          sucesso: false,
          duracaoMs: duracao,
          origem,
          detalhes: {
            mensagem: `HTTP ${resp.status}: ${resp.statusText}`
          }
        });

        return {
          sucesso: false,
          status: resp.status,
          dados: null,
          mensagemErro: `Erro HTTP ${resp.status}: ${resp.statusText}`,
          duracaoMs: duracao
        };
      }

      const dadosJson = await resp.json() as T;
      const totalRegistros = Array.isArray(dadosJson) ? dadosJson.length : 1;

      registrarLogApi({
        servico: 'CGU_TRANSPARENCIA',
        nomeServico,
        metodo: 'GET',
        url: urlCompleta,
        parametros: opcoes?.parametros,
        status: 200,
        sucesso: true,
        duracaoMs: duracao,
        origem,
        detalhes: {
          totalRegistros,
          responsePreview: Array.isArray(dadosJson) ? dadosJson.slice(0, 2) : dadosJson
        }
      });

      return {
        sucesso: true,
        status: 200,
        dados: dadosJson,
        duracaoMs: duracao,
        totalRegistros
      };
    } catch (err: any) {
      const duracao = Date.now() - inicioReq;
      if (tentativas <= maxRetries) {
        await new Promise(r => setTimeout(r, 1000 * tentativas));
        continue;
      }

      registrarLogApi({
        servico: 'CGU_TRANSPARENCIA',
        nomeServico,
        metodo: 'GET',
        url: urlCompleta,
        parametros: opcoes?.parametros,
        status: err.name === 'AbortError' ? 408 : 500,
        sucesso: false,
        duracaoMs: duracao,
        origem,
        detalhes: {
          mensagem: err.message || 'Falha de comunicação com a API do Portal da Transparência'
        }
      });

      return {
        sucesso: false,
        status: err.name === 'AbortError' ? 408 : 500,
        dados: null,
        mensagemErro: err.message || 'Falha de comunicação com a API',
        duracaoMs: duracao
      };
    }
  }

  return {
    sucesso: false,
    status: 500,
    dados: null,
    mensagemErro: 'Excedido número de tentativas',
    duracaoMs: Date.now() - inicioReq
  };
}
