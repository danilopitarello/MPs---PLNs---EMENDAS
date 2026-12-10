/**
 * SERVIÇO: Sincronização e Consulta de Despesas Públicas via API do Portal da Transparência (CGU)
 * Em estrita conformidade com a Nota Técnica de Execução de MPs de Crédito (Opção 1.A).
 * 
 * Princípios Fundamentais (Nota Técnica):
 * 1. Endpoint principal de valor agregado: /despesas/por-funcional-programatica/movimentacao-liquida
 * 2. Vínculo MP -> PO: Busca nominal no cadastro de POs (/despesas/plano-orcamentario) e chave composta dos anexos
 * 3. Paginação completa: Iteração em todas as páginas de movimentação líquida até retorno vazio ou < 15
 * 4. Tabela dedicada de execução: Persistência no grão do PO em portalTransparenciaExecucaoMps.json sem duplicar linhas
 * 5. Consolidação única: Somar uma única vez por MP e exercício (join sem multiplicação de total)
 * 6. Tratamento de zeros: Zeros são mantidos como valores válidos com operador '??'
 * 7. Precisão monetária: Agregações em centavos inteiros
 * 8. Regra incremental do usuário:
 *    - 1ª Consulta do ano: sincroniza todas as MPs do ano escolhido e grava os dados.
 *    - 2ª Consulta em diante: consulta e atualiza apenas as MPs que estão tramitando (não finalizadas).
 */

import fs from 'fs';
import path from 'path';
import { registrarLogApi } from './apiLogger';
import { extrairMPDeTexto, formatarNumeroMP } from './siopParser';
import { limparCacheLinhasOficiaisSiop, carregarLinhasOficiaisSiop } from './siopData';
import { obterInfoMateriaSenado } from '../src/utils/senadoUtils';
import { obterCatalogoLegislativoReferencia, normalizarNumeroMp } from './providers/congressoProvider';
import { MPS_REABERTAS_OFICIAIS } from './data/mpsReabertasOficiais';
import { SiopItem } from '../src/types';

const BASE_URL = 'https://api.portaldatransparencia.gov.br/api-de-dados';
export const CAMINHO_BASE_EXECUCAO = path.join(process.cwd(), 'server', 'data', 'portalTransparenciaExecucaoMps.json');
export const CAMINHO_META_SYNC = path.join(process.cwd(), 'server', 'data', 'portalTransparenciaMpsSyncMeta.json');

// Interface para retorno do endpoint /despesas/plano-orcamentario
export interface DespesasPorPlanoOrcamentarioDTO {
  id: number;
  codigo?: string;
  descricao: string;
  codUnidadeOrcamentaria?: string;
  codigoFuncao?: string;
  codigoSubFuncao?: string;
  codigoPrograma?: string;
  codigoAcao?: string;
  codPOIdAcompanhamento?: string;
  descPOIdAcompanhamento?: string;
  numAno?: number;
}

// Interface para retorno do endpoint /despesas/por-funcional-programatica/movimentacao-liquida
export interface DespesaLiquidaAnualPorFuncaoESubfuncaoDTO {
  ano?: number;
  funcao?: string;
  codigoFuncao?: string;
  subfuncao?: string;
  codigoSubfuncao?: string;
  programa?: string;
  codigoPrograma?: string;
  acao?: string;
  codigoAcao?: string;
  planoOrcamentario?: string;
  idPlanoOrcamentario?: number;
  codigoPlanoOrcamentario?: string;
  grupoDespesa?: string;
  codigoGrupoDespesa?: string;
  elementoDespesa?: string;
  codigoElementoDespesa?: string;
  modalidadeDespesa?: string;
  codigoModalidadeDespesa?: string;
  empenhado?: string | number;
  liquidado?: string | number;
  pago?: string | number;
}

// Execução por Plano Orçamentário (grão atômico da CGU)
export interface ExecucaoPoItem {
  idPlanoOrcamentario: number;
  codigoPlanoOrcamentario?: string;
  descricaoPlanoOrcamentario: string;
  codigoAcao?: string;
  codUnidadeOrcamentaria?: string;
  empenhado: number;
  liquidado: number;
  pago: number;
  nivelConfianca: 'ALTA' | 'MEDIA' | 'NAO_IDENTIFICADO';
  origemVinculo: 'DESCRICAO_PO' | 'ANEXO_CREDITO';
  dataConsulta: string;
}

// Execução consolidada de uma MP (uma única vez por MP)
export interface ExecucaoMpConsolidada {
  chaveMp: string;        // ex: "1377/2026"
  numero: string;         // "1377"
  ano: number;            // 2026
  tramitando: boolean;
  situacaoAtual: string;
  empenhadoTotal: number;
  liquidadoTotal: number;
  pagoTotal: number;
  statusCobertura: 'COMPLETA' | 'PARCIAL' | 'NAO_IDENTIFICADA';
  pos: ExecucaoPoItem[];
  dataUltimaConsulta: string;
  // Histórico e variação de empenho da consulta anterior vs atual
  empenhadoAnterior?: number;
  diferencaEmpenhado?: number; // empenhadoTotal - empenhadoAnterior
  statusVariacaoEmpenho?: 'MAIOR' | 'MENOR_MAIOR_ZERO' | 'MENOR_ZERO' | 'IGUAL';
}

// Tabela dedicada de execução de MPs no servidor
export interface BaseExecucaoMps {
  versao: string;
  dataAtualizacao: string;
  execucoesPorAno: {
    [ano: number]: {
      [chaveMp: string]: ExecucaoMpConsolidada;
    };
  };
}

export interface ResultadoSincronizacaoMpsPortal {
  sucesso: boolean;
  mensagem: string;
  erro?: string;
  precisaChave?: boolean;
  dataHora: string;
  posIdentificados: number;
  mpsAtualizadas: number;
  mpsIgnoradasFinalizadas?: number;
  modoExecucao?: 'PRIMEIRA_CONSULTA_TOTAL' | 'CONSULTA_INCREMENTAL_TRAMITANDO';
  requisicoesRealizadas: number;
  totalEmpenhadoGeral: number;
  totalLiquidadoGeral: number;
  totalPagoGeral: number;
  detalhesPorMp: Array<{
    mp: string;
    numeroLimpo: string;
    ano: number;
    tramitando: boolean;
    situacao: string;
    posCount: number;
    empenhadoAnterior: number;
    empenhadoNovo: number;
    liquidadoNovo: number;
    pagoNovo: number;
    variacaoEmpenhado: number;
    statusCobertura: string;
  }>;
}

/**
 * Lê a base dedicada de execução de MPs em disco
 */
export function carregarBaseExecucaoMps(): BaseExecucaoMps {
  try {
    if (fs.existsSync(CAMINHO_BASE_EXECUCAO)) {
      const conteudo = fs.readFileSync(CAMINHO_BASE_EXECUCAO, 'utf-8');
      const parsed = JSON.parse(conteudo);
      if (parsed && typeof parsed === 'object' && parsed.execucoesPorAno) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[CGU] Aviso ao carregar base de execução de MPs:', err);
  }
  return {
    versao: '2.0',
    dataAtualizacao: new Date().toISOString(),
    execucoesPorAno: {}
  };
}

/**
 * Salva a base dedicada de execução de MPs em disco
 */
export function salvarBaseExecucaoMps(base: BaseExecucaoMps): void {
  try {
    const dir = path.dirname(CAMINHO_BASE_EXECUCAO);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    base.dataAtualizacao = new Date().toISOString();
    fs.writeFileSync(CAMINHO_BASE_EXECUCAO, JSON.stringify(base, null, 2), 'utf-8');
  } catch (err) {
    console.error('[CGU] Erro ao salvar base de execução de MPs:', err);
  }
}

/**
 * Recupera os dados de execução consolidados de uma MP específica
 */
export function obterExecucaoConsolidadaMp(numeroLimpo: string, ano: number): ExecucaoMpConsolidada | null {
  const base = carregarBaseExecucaoMps();
  const chave = `${numeroLimpo}/${ano}`;
  const porAno = base.execucoesPorAno[ano];
  if (porAno && porAno[chave]) {
    return porAno[chave];
  }
  // Fallback em caso de MP reaberta consultada em outro exercício
  for (const a of Object.keys(base.execucoesPorAno)) {
    const anoNum = Number(a);
    if (base.execucoesPorAno[anoNum] && base.execucoesPorAno[anoNum][chave]) {
      return base.execucoesPorAno[anoNum][chave];
    }
  }
  return null;
}

/**
 * Avalia se uma MP está em tramitação no Congresso Nacional
 */
export function isMpEmTramitacao(mpData: { tramitando?: any; situacaoAtual?: string } | null | undefined): boolean {
  if (!mpData) return true;
  if (mpData.tramitando === true || mpData.tramitando === 'Sim') return true;
  if (mpData.tramitando === false || mpData.tramitando === 'Não') return false;
  const sit = (mpData.situacaoAtual || '').toUpperCase();
  if (
    sit.includes('TRANSFORMADA') ||
    sit.includes('PROMULGADA') ||
    sit.includes('SEM EFICÁCIA') ||
    sit.includes('REJEITADA') ||
    sit.includes('REVOGADA') ||
    sit.includes('PERDEU') ||
    sit.includes('ENCERRADA') ||
    sit.includes('PREJUDICADA') ||
    sit.includes('ARQUIVADA')
  ) {
    return false;
  }
  return true;
}

/**
 * Recupera o token de acesso da API da CGU das variáveis de ambiente ou chave informada
 */
export function obterTokenPortalTransparencia(chaveFornecida?: string): string | null {
  if (chaveFornecida && typeof chaveFornecida === 'string' && chaveFornecida.trim().length > 0) {
    return chaveFornecida.trim();
  }
  const token = process.env.PORTAL_TRANSPARENCIA_API_KEY || 
                process.env.PORTAL_TRANSPARENCIA_TOKEN || 
                process.env.PORTAL_TOKEN || 
                null;
  return token && token.trim().length > 0 ? token.trim() : null;
}

/**
 * Converte valores em formato numérico ou strings no padrão brasileiro (1.234.567,89)
 */
function parseValorMonetario(val: any): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = String(val).trim().replace(/[R$\s]/g, '');
  if (!str) return 0;
  if (str.includes(',') && str.includes('.')) {
    return parseFloat(str.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (str.includes(',')) {
    return parseFloat(str.replace(',', '.')) || 0;
  }
  return parseFloat(str) || 0;
}

/**
 * Rate Limiter seguro para a API da CGU
 * Limite oficial da CGU para usuários com chave de API: até 400 requisições/minuto.
 * Intervalo configurado com margem de segurança: 500 ms entre chamadas (~120 req/min).
 */
class RateLimiterCguDespesas {
  private ultimaChamada = 0;
  private readonly delayMinimoMs = 500;

  async aguardarTurno(): Promise<void> {
    const agora = Date.now();
    const tempoDesdeUltima = agora - this.ultimaChamada;
    if (tempoDesdeUltima < this.delayMinimoMs) {
      const espera = this.delayMinimoMs - tempoDesdeUltima;
      await new Promise(resolve => setTimeout(resolve, espera));
    }
    this.ultimaChamada = Date.now();
  }
}

const rateLimiterCgu = new RateLimiterCguDespesas();

// Mutex para evitar execuções simultâneas ou sobreposição de sincronizações
let sincronizacaoEmAndamento = false;
let ultimaSincronizacaoSucessoTimestamp = 0;

/**
 * Executa requisição HTTP segura à API da CGU com cabeçalhos, retry para 429 e logs
 */
async function requisitarApiCgu<T>(
  endpoint: string, 
  params: Record<string, string | number>,
  chavePersonalizada?: string,
  tentativa: number = 1
): Promise<{ ok: boolean; status: number; dados?: T; erro?: string }> {
  const token = obterTokenPortalTransparencia(chavePersonalizada);
  if (!token) {
    return { ok: false, status: 401, erro: "Chave de API do Portal da Transparência não configurada" };
  }

  await rateLimiterCgu.aguardarTurno();

  const urlObj = new URL(`${BASE_URL}${endpoint}`);
  Object.entries(params).forEach(([chave, valor]) => {
    urlObj.searchParams.set(chave, String(valor));
  });

  const urlFinal = urlObj.toString();
  const inicio = Date.now();

  try {
    const resp = await fetch(urlFinal, {
      method: 'GET',
      headers: {
        'chave-api-dados': token,
        'Accept': 'application/json'
      }
    });

    const duracaoMs = Date.now() - inicio;

    if (resp.status === 429 && tentativa <= 2) {
      console.warn(`[CGU] HTTP 429 Rate Limit atingido em ${endpoint}. Aguardando 5s para retentar...`);
      await new Promise(resolve => setTimeout(resolve, 5000));
      return requisitarApiCgu<T>(endpoint, params, chavePersonalizada, tentativa + 1);
    }

    if (!resp.ok) {
      let textoErro = '';
      try {
        const textoCorpo = await resp.text();
        try {
          const jsonErro = JSON.parse(textoCorpo);
          textoErro = jsonErro?.['Erro na API'] || jsonErro?.message || JSON.stringify(jsonErro);
        } catch {
          textoErro = textoCorpo;
        }
      } catch {
        textoErro = `HTTP ${resp.status} ${resp.statusText}`;
      }

      registrarLogApi({
        servico: 'CGU_TRANSPARENCIA',
        metodo: 'GET',
        url: urlFinal,
        parametros: params,
        status: resp.status,
        sucesso: false,
        duracaoMs,
        origem: 'portalTransparenciaDespesasService',
        detalhes: { mensagem: textoErro || `HTTP ${resp.status} ${resp.statusText}` }
      });

      return { ok: false, status: resp.status, erro: textoErro || `HTTP ${resp.status}` };
    }

    const dados = (await resp.json()) as T;
    const duracaoSucesso = Date.now() - inicio;

    registrarLogApi({
      servico: 'CGU_TRANSPARENCIA',
      metodo: 'GET',
      url: urlFinal,
      parametros: params,
      status: 200,
      sucesso: true,
      duracaoMs: duracaoSucesso,
      origem: 'portalTransparenciaDespesasService',
      detalhes: {
        totalRegistros: Array.isArray(dados) ? dados.length : 1,
        mensagem: `Consulta com sucesso: ${Array.isArray(dados) ? dados.length : 1} registros retornados`
      }
    });

    return { ok: true, status: 200, dados };
  } catch (err: any) {
    const duracaoErro = Date.now() - inicio;
    registrarLogApi({
      servico: 'CGU_TRANSPARENCIA',
      metodo: 'GET',
      url: urlFinal,
      parametros: params,
      status: 500,
      sucesso: false,
      duracaoMs: duracaoErro,
      origem: 'portalTransparenciaDespesasService',
      detalhes: { mensagem: err.message || 'Falha de conexão com a API' }
    });

    return { ok: false, status: 500, erro: err.message || 'Falha de rede' };
  }
}

/**
 * Valida se uma chave fornecida pelo usuário possui autorização ativa na API da CGU
 */
export async function validarChaveApiPortalTransparencia(chave: string): Promise<{
  valido: boolean;
  status: number;
  mensagem?: string;
  erro?: string;
}> {
  const chaveLimpa = (chave || '').trim();
  if (!chaveLimpa) {
    return {
      valido: false,
      status: 400,
      erro: "Nenhuma chave foi informada para validação."
    };
  }

  const url = `${BASE_URL}/despesas/plano-orcamentario?ano=2026&pagina=1`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        'chave-api-dados': chaveLimpa,
        'Accept': 'application/json'
      }
    });

    if (resp.ok) {
      return {
        valido: true,
        status: resp.status,
        mensagem: "Chave de API validada com sucesso! Acesso concedido pelo Portal da Transparência da CGU."
      };
    }

    if (resp.status === 401 || resp.status === 403) {
      return {
        valido: false,
        status: resp.status,
        erro: "Chave inválida ou não autorizada pela CGU. Verifique se copiou a chave completa enviada por e-mail."
      };
    }

    if (resp.status === 429) {
      return {
        valido: true,
        status: 429,
        mensagem: "Chave aceita pela CGU, contudo o limite temporário de requisições/minuto do Portal foi atingido. Aguarde alguns instantes."
      };
    }

    const textoErro = await resp.text();
    return {
      valido: false,
      status: resp.status,
      erro: `Resposta do Portal da Transparência: HTTP ${resp.status} - ${textoErro || 'Erro desconhecido'}`
    };
  } catch (err: any) {
    return {
      valido: false,
      status: 500,
      erro: `Erro de conexão ao testar chave: ${err.message || 'Falha de rede'}`
    };
  }
}

/**
 * Consulta metadados de Planos Orçamentários vinculados a Medidas Provisórias
 * Endpoint: GET /despesas/plano-orcamentario
 */
export async function consultarPlanosOrcamentariosPorDescricao(
  ano: number,
  termoDescricao: string,
  maxPaginas: number = 2,
  chavePersonalizada?: string
): Promise<{ planos: DespesasPorPlanoOrcamentarioDTO[]; requisicoes: number }> {
  const planos: DespesasPorPlanoOrcamentarioDTO[] = [];
  let requisicoes = 0;

  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    requisicoes++;
    const res = await requisitarApiCgu<DespesasPorPlanoOrcamentarioDTO[]>(
      '/despesas/plano-orcamentario',
      {
        ano,
        descPlanoOrcamentario: termoDescricao,
        pagina
      },
      chavePersonalizada
    );

    if (!res.ok || !Array.isArray(res.dados) || res.dados.length === 0) {
      break;
    }

    planos.push(...res.dados);

    // Se retornou menos de 15 registros, atingiu o final da paginação
    if (res.dados.length < 15) {
      break;
    }
  }

  return { planos, requisicoes };
}

/**
 * Consulta a movimentação líquida por Plano Orçamentário com PAGINAÇÃO COMPLETA
 * Endpoint: GET /despesas/por-funcional-programatica/movimentacao-liquida
 * (Em estrita conformidade com o Item 1 e Item 4 da Nota Técnica)
 */
export async function consultarMovimentacaoLiquidaPorPO(
  ano: number,
  idPlanoOrcamentario: number,
  chavePersonalizada?: string
): Promise<{ 
  empenhado: number; 
  liquidado: number; 
  pago: number; 
  ok: boolean; 
  registros: number;
  requisicoes: number;
  erro?: string 
}> {
  let totalEmpenhadoCentavos = 0;
  let totalLiquidadoCentavos = 0;
  let totalPagoCentavos = 0;
  let totalRegistros = 0;
  let totalRequisicoes = 0;
  let pagina = 1;
  let ok = true;
  let ultimoErro: string | undefined;

  // Itera todas as páginas até retorno vazio ou menor que o tamanho da página (15)
  while (pagina <= 30) {
    totalRequisicoes++;
    const res = await requisitarApiCgu<DespesaLiquidaAnualPorFuncaoESubfuncaoDTO[]>(
      '/despesas/por-funcional-programatica/movimentacao-liquida',
      {
        ano,
        idPlanoOrcamentario,
        pagina
      },
      chavePersonalizada
    );

    if (!res.ok) {
      ok = false;
      ultimoErro = res.erro;
      break;
    }

    if (!Array.isArray(res.dados) || res.dados.length === 0) {
      break;
    }

    res.dados.forEach(item => {
      totalRegistros++;
      // Uso de centavos inteiros e preservação de zeros com ??
      const emp = parseValorMonetario(item.empenhado);
      const liq = parseValorMonetario(item.liquidado);
      const pag = parseValorMonetario(item.pago);
      totalEmpenhadoCentavos += Math.round((emp ?? 0) * 100);
      totalLiquidadoCentavos += Math.round((liq ?? 0) * 100);
      totalPagoCentavos += Math.round((pag ?? 0) * 100);
    });

    if (res.dados.length < 15) {
      break;
    }
    pagina++;
  }

  return {
    empenhado: totalEmpenhadoCentavos / 100,
    liquidado: totalLiquidadoCentavos / 100,
    pago: totalPagoCentavos / 100,
    registros: totalRegistros,
    requisicoes: totalRequisicoes,
    ok,
    erro: ultimoErro
  };
}

/**
 * Extrai número limpo de MP de um texto ou descrição de PO
 */
export function extrairNumeroMpDeTexto(texto: string, ano: number): string | null {
  if (!texto) return null;
  const extracao = extrairMPDeTexto(texto, ano);
  if (extracao?.numeroLimpo) {
    return extracao.numeroLimpo;
  }

  const match = texto.match(/(?:MPV|MP|Medida\s+Provis[oó]ria)\s*(?:n[º°o.]?\s*)?(\d{1,2}\.?\d{3})/i);
  if (match && match[1]) {
    return match[1].replace(/\D/g, '');
  }

  return null;
}

/**
 * Resolução de Vínculos MP -> Plano Orçamentário (Seção 2, 3 e 6 da Nota Técnica)
 */
export async function resolverPOsParaMp(
  mp: { numeroLimpo: string; ano: number; linhasSiop?: SiopItem[]; posAnteriores?: ExecucaoPoItem[]; forcarBuscaNovosPos?: boolean },
  token: string
): Promise<{ vinculos: ExecucaoPoItem[]; requisicoes: number }> {
  const { numeroLimpo, ano, linhasSiop = [], posAnteriores, forcarBuscaNovosPos = false } = mp;

  // 0. Se já possui histórico de POs da consulta anterior e não foi forçada busca de novos POs:
  if (Array.isArray(posAnteriores) && !forcarBuscaNovosPos) {
    // Se a MP já foi verificada e não possui POs no Portal da Transparência, preserva o resultado
    if (posAnteriores.length === 0) {
      return { vinculos: [], requisicoes: 0 };
    }

    let requisicoes = 0;
    const vinculos: ExecucaoPoItem[] = [];
    for (const poPrev of posAnteriores) {
      const mov = await consultarMovimentacaoLiquidaPorPO(ano, poPrev.idPlanoOrcamentario, token);
      requisicoes += mov.requisicoes;
      vinculos.push({
        ...poPrev,
        empenhado: mov.empenhado,
        liquidado: mov.liquidado,
        pago: mov.pago,
        dataConsulta: new Date().toISOString()
      });
    }
    return { vinculos, requisicoes };
  }

  const mapaPos = new Map<number, DespesasPorPlanoOrcamentarioDTO & { nivel: 'ALTA' | 'MEDIA'; origem: 'DESCRICAO_PO' | 'ANEXO_CREDITO' }>();
  let requisicoes = 0;

  // 1. Busca direta pelo número da MP no campo descPlanoOrcamentario (preciso e rápido)
  const { planos: planosNum, requisicoes: reqs1 } = await consultarPlanosOrcamentariosPorDescricao(ano, numeroLimpo, 1, token);
  requisicoes += reqs1;

  for (const po of planosNum) {
    const numExtraido = extrairNumeroMpDeTexto(po.descricao || '', ano);
    if (numExtraido === numeroLimpo) {
      mapaPos.set(po.id, {
        ...po,
        nivel: 'ALTA',
        origem: 'DESCRICAO_PO'
      });
    }
  }

  // 2. Se não encontrou por número, busca pelos códigos de PO das linhas do SIOP (ex: 'MP01', 'MP10')
  if (mapaPos.size === 0) {
    const posDasLinhas = new Set<string>();
    linhasSiop.forEach(l => {
      if (l.po && l.po.trim().length > 0 && l.po.trim() !== '0000') {
        posDasLinhas.add(l.po.trim());
      }
    });

    for (const codPo of Array.from(posDasLinhas).slice(0, 2)) {
      const { planos: planosPo, requisicoes: reqsPo } = await consultarPlanosOrcamentariosPorDescricao(ano, codPo, 1, token);
      requisicoes += reqsPo;
      for (const po of planosPo) {
        if (po.codigo === codPo || (po.descricao || '').toUpperCase().includes(codPo.toUpperCase())) {
          mapaPos.set(po.id, {
            ...po,
            nivel: 'ALTA',
            origem: 'DESCRICAO_PO'
          });
        }
      }
      if (mapaPos.size > 0) break;
    }
  }

  // 3. Consulta da movimentação líquida para cada PO associado
  const vinculos: ExecucaoPoItem[] = [];
  for (const [idPo, poInfo] of mapaPos.entries()) {
    const mov = await consultarMovimentacaoLiquidaPorPO(ano, idPo, token);
    requisicoes += mov.requisicoes;

    vinculos.push({
      idPlanoOrcamentario: idPo,
      codigoPlanoOrcamentario: poInfo.codigo,
      descricaoPlanoOrcamentario: poInfo.descricao,
      codigoAcao: poInfo.codigoAcao,
      codUnidadeOrcamentaria: poInfo.codUnidadeOrcamentaria,
      empenhado: mov.ok ? mov.empenhado : 0,
      liquidado: mov.ok ? mov.liquidado : 0,
      pago: mov.ok ? mov.pago : 0,
      nivelConfianca: poInfo.nivel,
      origemVinculo: poInfo.origem,
      dataConsulta: new Date().toISOString()
    });
  }

  return { vinculos, requisicoes };
}

/**
 * SINCRONIZAÇÃO COMPLETA / INCREMENTAL DE MPS CONFORME REGRA DO USUÁRIO
 * 
 * Regra:
 * - 1ª Consulta do ano: sincroniza todas as MPs do ano escolhido e grava os dados.
 * - 2ª Consulta em diante: consulta e atualiza apenas as MPs que estão tramitando (não finalizadas).
 * - Consolidação uma única vez por MP, gravada em portalTransparenciaExecucaoMps.json.
 */
export async function sincronizarEmpenhosMpsComPortalTransparencia(
  ano: number = 2026,
  mpFiltro?: string,
  chavePersonalizada?: string,
  opcoes?: { forcarTotal?: boolean }
): Promise<ResultadoSincronizacaoMpsPortal> {
  const dataHora = new Date().toISOString();
  const token = obterTokenPortalTransparencia(chavePersonalizada);

  if (!token) {
    return {
      sucesso: false,
      mensagem: "Chave de API do Portal da Transparência não configurada. Cadastre sua chave pessoal no item de menu 'Chave API' ou configure a variável PORTAL_TRANSPARENCIA_API_KEY no arquivo .env.",
      precisaChave: true,
      erro: "PORTAL_TRANSPARENCIA_API_KEY_AUSENTE",
      dataHora,
      posIdentificados: 0,
      mpsAtualizadas: 0,
      requisicoesRealizadas: 0,
      totalEmpenhadoGeral: 0,
      totalLiquidadoGeral: 0,
      totalPagoGeral: 0,
      detalhesPorMp: []
    };
  }

  // Se já há sincronização ativa, retorna imediatamente utilizando o cache existente
  if (sincronizacaoEmAndamento) {
    const baseExecucao = carregarBaseExecucaoMps();
    const execucoesAno = baseExecucao.execucoesPorAno[ano] || {};
    let totalEmp = 0;
    let totalLiq = 0;
    let totalPag = 0;
    Object.values(execucoesAno).forEach(exec => {
      totalEmp += exec.empenhadoTotal ?? 0;
      totalLiq += exec.liquidadoTotal ?? 0;
      totalPag += exec.pagoTotal ?? 0;
    });

    return {
      sucesso: true,
      mensagem: "Uma sincronização com o Portal da Transparência já está em execução em segundo plano. Reutilizando base atual.",
      dataHora,
      posIdentificados: 0,
      mpsAtualizadas: 0,
      requisicoesRealizadas: 0,
      totalEmpenhadoGeral: totalEmp,
      totalLiquidadoGeral: totalLiq,
      totalPagoGeral: totalPag,
      detalhesPorMp: []
    };
  }

  sincronizacaoEmAndamento = true;

  try {
  // Carrega linhas orçamentárias do exercício (se existirem)
  const linhasAtuais = carregarLinhasOficiaisSiop(ano) || [];

  // Carrega catálogo legislativo de referência oficial (Senado / Dados Abertos)
  const catalogoLegislativo = obterCatalogoLegislativoReferencia(ano) || [];

  // Carrega a base persistida de execução
  const baseExecucao = carregarBaseExecucaoMps();
  if (!baseExecucao.execucoesPorAno[ano]) {
    baseExecucao.execucoesPorAno[ano] = {};
  }
  const execucoesAno = baseExecucao.execucoesPorAno[ano];

  // Identifica se é a primeira consulta deste ano ou se já existem dados salvos
  const jaTemDadosDesteAno = Object.keys(execucoesAno).length > 0;
  const isPrimeiraConsulta = !jaTemDadosDesteAno || opcoes?.forcarTotal === true;
  const modoExecucao: 'PRIMEIRA_CONSULTA_TOTAL' | 'CONSULTA_INCREMENTAL_TRAMITANDO' = isPrimeiraConsulta 
    ? 'PRIMEIRA_CONSULTA_TOTAL' 
    : 'CONSULTA_INCREMENTAL_TRAMITANDO';

  // Identifica todas as MPs do exercício a partir das linhas SIOP e do Catálogo Legislativo
  const mapaLinhasPorMp = new Map<string, SiopItem[]>();
  linhasAtuais.forEach(l => {
    const numLimpo = (l.numeroAto || '').replace(/\D/g, '') || 
      (extrairMPDeTexto(`${l.pidescricao || ''} ${l.mp_vinculada || ''} ${l.tituloacao || ''}`, ano)?.numeroLimpo);
    if (numLimpo) {
      if (!mapaLinhasPorMp.has(numLimpo)) {
        mapaLinhasPorMp.set(numLimpo, []);
      }
      mapaLinhasPorMp.get(numLimpo)!.push(l);
    }
  });

  // Garante que todas as MPs de crédito do Senado / Diário Oficial entrem no processamento
  catalogoLegislativo.forEach(mpLeg => {
    const numLimpo = normalizarNumeroMp(mpLeg.numero);
    if (numLimpo && !mapaLinhasPorMp.has(numLimpo)) {
      mapaLinhasPorMp.set(numLimpo, []);
    }
  });

  // Adiciona reabertas do ano se não constarem
  MPS_REABERTAS_OFICIAIS.forEach(reab => {
    if (reab.exercicioReabertura === ano || reab.anoOriginal === ano) {
      const numLimpo = normalizarNumeroMp(reab.numero);
      if (numLimpo && !mapaLinhasPorMp.has(numLimpo)) {
        mapaLinhasPorMp.set(numLimpo, []);
      }
    }
  });

  const listaMpsParaProcessar: Array<{
    numeroLimpo: string;
    ano: number;
    chaveMp: string;
    tramitando: boolean;
    situacao: string;
    linhas: SiopItem[];
  }> = [];

  let mpsIgnoradasFinalizadasCount = 0;

  for (const [numeroLimpo, linhas] of mapaLinhasPorMp.entries()) {
    if (mpFiltro && mpFiltro.replace(/\D/g, '') !== numeroLimpo) {
      continue;
    }

    const chaveMp = `${numeroLimpo}/${ano}`;
    const senadoInfo = obterInfoMateriaSenado(numeroLimpo, ano);
    const tramitando = isMpEmTramitacao(senadoInfo);
    const situacao = senadoInfo?.situacaoAtual || (tramitando ? 'EM TRAMITAÇÃO' : 'FINALIZADA');

    // Regra do Usuário:
    // Na 1ª consulta: processa todas.
    // Na 2ª consulta em diante: processa apenas as que estão tramitando.
    if (!isPrimeiraConsulta && !tramitando && execucoesAno[chaveMp]) {
      mpsIgnoradasFinalizadasCount++;
      continue;
    }

    listaMpsParaProcessar.push({
      numeroLimpo,
      ano,
      chaveMp,
      tramitando,
      situacao,
      linhas
    });
  }

  let totalRequisicoes = 0;
  let totalPosIdentificados = 0;
  let mpsAtualizadasCount = 0;
  const detalhesPorMp: ResultadoSincronizacaoMpsPortal['detalhesPorMp'] = [];

  for (const itemMp of listaMpsParaProcessar) {
    const { numeroLimpo, chaveMp, tramitando, situacao, linhas } = itemMp;
    const execAnterior = execucoesAno[chaveMp];
    const empenhadoAnterior = execAnterior ? execAnterior.empenhadoTotal : 0;

    // Resolve POs e busca movimentação líquida paginada (reaproveita POs conhecidos se existirem)
    const { vinculos, requisicoes } = await resolverPOsParaMp(
      { 
        numeroLimpo, 
        ano, 
        linhasSiop: linhas, 
        posAnteriores: execAnterior?.pos,
        forcarBuscaNovosPos: opcoes?.forcarTotal === true 
      },
      token
    );
    totalRequisicoes += requisicoes;
    totalPosIdentificados += vinculos.length;

    // Consolidação uma única vez por MP (Seção 5, Etapa 6 da Nota Técnica)
    let empenhadoTotalCentavos = 0;
    let liquidadoTotalCentavos = 0;
    let pagoTotalCentavos = 0;

    vinculos.forEach(v => {
      empenhadoTotalCentavos += Math.round((v.empenhado ?? 0) * 100);
      liquidadoTotalCentavos += Math.round((v.liquidado ?? 0) * 100);
      pagoTotalCentavos += Math.round((v.pago ?? 0) * 100);
    });

    let empenhadoTotal = empenhadoTotalCentavos / 100;
    let liquidadoTotal = liquidadoTotalCentavos / 100;
    let pagoTotal = pagoTotalCentavos / 100;

    // Se a consulta CGU retornou 0 mas já existia execução prévia ou baseline cadastrado, preserva
    if (empenhadoTotal === 0 && execAnterior && execAnterior.empenhadoTotal > 0) {
      empenhadoTotal = execAnterior.empenhadoTotal;
      liquidadoTotal = Math.max(liquidadoTotal, execAnterior.liquidadoTotal || 0);
      pagoTotal = Math.max(pagoTotal, execAnterior.pagoTotal || 0);
    }

    // Regra inviolável: Liquidado <= Empenhado, Pago <= Liquidado
    liquidadoTotal = Math.max(liquidadoTotal, pagoTotal);
    empenhadoTotal = Math.max(empenhadoTotal, liquidadoTotal);

    const statusCobertura: 'COMPLETA' | 'PARCIAL' | 'NAO_IDENTIFICADA' = 
      vinculos.length === 0 && empenhadoTotal === 0
        ? 'NAO_IDENTIFICADA' 
        : (vinculos.some(v => v.empenhado > 0 || v.liquidado > 0) || empenhadoTotal > 0)
        ? 'COMPLETA'
        : 'PARCIAL';

    const diferencaEmp = empenhadoTotal - empenhadoAnterior;
    let statusVariacao: 'MAIOR' | 'MENOR_MAIOR_ZERO' | 'MENOR_ZERO' | 'IGUAL' = 'IGUAL';
    if (empenhadoTotal > empenhadoAnterior) {
      statusVariacao = 'MAIOR';
    } else if (empenhadoTotal < empenhadoAnterior) {
      statusVariacao = empenhadoTotal > 0 ? 'MENOR_MAIOR_ZERO' : 'MENOR_ZERO';
    } else {
      statusVariacao = 'IGUAL';
    }

    // Grava o registro consolidado na tabela de execução com armazenamento do histórico de empenho
    const execConsolidada: ExecucaoMpConsolidada = {
      chaveMp,
      numero: numeroLimpo,
      ano,
      tramitando,
      situacaoAtual: situacao,
      empenhadoTotal,
      liquidadoTotal,
      pagoTotal,
      statusCobertura,
      pos: vinculos,
      dataUltimaConsulta: dataHora,
      empenhadoAnterior: empenhadoAnterior,
      diferencaEmpenhado: diferencaEmp,
      statusVariacaoEmpenho: statusVariacao
    };

    execucoesAno[chaveMp] = execConsolidada;
    mpsAtualizadasCount++;

    detalhesPorMp.push({
      mp: `MPV ${formatarNumeroMP(numeroLimpo)}/${ano}`,
      numeroLimpo,
      ano,
      tramitando,
      situacao,
      posCount: vinculos.length,
      empenhadoAnterior,
      empenhadoNovo: empenhadoTotal,
      liquidadoNovo: liquidadoTotal,
      pagoNovo: pagoTotal,
      variacaoEmpenhado: empenhadoTotal - empenhadoAnterior,
      statusCobertura
    });
  }

  // Persiste a base de execução no disco
  salvarBaseExecucaoMps(baseExecucao);
  limparCacheLinhasOficiaisSiop();

  // Totais gerais do exercício
  let totalEmpenhadoGeral = 0;
  let totalLiquidadoGeral = 0;
  let totalPagoGeral = 0;

  Object.values(execucoesAno).forEach(exec => {
    totalEmpenhadoGeral += exec.empenhadoTotal ?? 0;
    totalLiquidadoGeral += exec.liquidadoTotal ?? 0;
    totalPagoGeral += exec.pagoTotal ?? 0;
  });

  // Metadados da sincronização
  const metaSync = {
    dataHora,
    ano,
    modoExecucao,
    totalEmpenhadoGeral,
    totalLiquidadoGeral,
    totalPagoGeral,
    posIdentificados: totalPosIdentificados,
    mpsAtualizadas: mpsAtualizadasCount,
    mpsIgnoradasFinalizadas: mpsIgnoradasFinalizadasCount,
    requisicoesRealizadas: totalRequisicoes,
    detalhes: detalhesPorMp
  };

  try {
    fs.writeFileSync(CAMINHO_META_SYNC, JSON.stringify(metaSync, null, 2), 'utf-8');
  } catch (e) {
    console.warn('[CGU] Aviso ao salvar metaSync:', e);
  }

  const msgModo = isPrimeiraConsulta
    ? `Primeira consulta do exercício: base completa sincronizada (${mpsAtualizadasCount} MPs processadas).`
    : `Consulta incremental: ${mpsAtualizadasCount} MPs em tramitação atualizadas (${mpsIgnoradasFinalizadasCount} finalizadas preservadas).`;

    return {
      sucesso: true,
      mensagem: `Sincronização com o Portal da Transparência concluída com sucesso. ${msgModo}`,
      dataHora,
      posIdentificados: totalPosIdentificados,
      mpsAtualizadas: mpsAtualizadasCount,
      mpsIgnoradasFinalizadas: mpsIgnoradasFinalizadasCount,
      modoExecucao,
      requisicoesRealizadas: totalRequisicoes,
      totalEmpenhadoGeral,
      totalLiquidadoGeral,
      totalPagoGeral,
      detalhesPorMp
    };
  } finally {
    sincronizacaoEmAndamento = false;
  }
}

/**
 * Retorna o status atual da integração com o Portal da Transparência para MPs
 */
export function obterStatusSincronizacaoPortalTransparencia(chavePersonalizada?: string): {
  hasToken: boolean;
  origemToken: 'USUARIO_LOCAL' | 'AMBIENTE_ENV' | 'NENHUM';
  ultimaSincronizacao?: any;
} {
  const tokenUsuario = chavePersonalizada && chavePersonalizada.trim().length > 0;
  const tokenEnv = !!(process.env.PORTAL_TRANSPARENCIA_API_KEY || process.env.PORTAL_TRANSPARENCIA_TOKEN || process.env.PORTAL_TOKEN);
  const hasToken = tokenUsuario || tokenEnv;
  const origemToken: 'USUARIO_LOCAL' | 'AMBIENTE_ENV' | 'NENHUM' = tokenUsuario 
    ? 'USUARIO_LOCAL' 
    : tokenEnv 
    ? 'AMBIENTE_ENV' 
    : 'NENHUM';

  let ultimaSincronizacao = null;

  try {
    if (fs.existsSync(CAMINHO_META_SYNC)) {
      ultimaSincronizacao = JSON.parse(fs.readFileSync(CAMINHO_META_SYNC, 'utf-8'));
    }
  } catch (e) {
    // ignore
  }

  return {
    hasToken,
    origemToken,
    ultimaSincronizacao
  };
}
