import fs from 'fs';
import path from 'path';

export type ServicoApiDestino = 
  | 'CGU_TRANSPARENCIA' 
  | 'CAMARA_DEPUTADOS' 
  | 'SENADO_FEDERAL' 
  | 'SIOP_SOF' 
  | 'TRANSFEREGOV' 
  | 'TESOURO_SIAFI' 
  | 'GEMINI_IA' 
  | 'OUTRO';

export interface LogRequisicaoApi {
  id: string;
  timestamp: string; // ISO string
  timestampFormatado: string; // "DD/MM/AAAA HH:mm:ss.SSS"
  servico: ServicoApiDestino;
  nomeServico: string;
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'WS' | 'DOWNLOAD';
  url: string;
  parametros?: Record<string, any> | string;
  status: number | string;
  sucesso: boolean;
  duracaoMs: number;
  tamanhoBytes?: number;
  tamanhoFormatado?: string;
  origem: string;
  detalhes?: {
    headers?: Record<string, string>;
    requestBody?: any;
    responsePreview?: string | any;
    totalRegistros?: number;
    mensagem?: string;
  };
}

const CAMINHO_ARQUIVO_LOGS = path.join(process.cwd(), 'server', 'logsRequisicoesApis.json');
const MAX_LOGS = 800;

// Buffer em memória
let LOGS_CACHE: LogRequisicaoApi[] = [];

function formatarBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatarTimestamp(date: Date): string {
  const dia = String(date.getDate()).padStart(2, '0');
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const ano = date.getFullYear();
  const hora = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const seg = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${dia}/${mes}/${ano} ${hora}:${min}:${seg}.${ms}`;
}

export function mapearNomeServico(servico: ServicoApiDestino): string {
  switch (servico) {
    case 'CGU_TRANSPARENCIA':
      return 'Portal da Transparência / CGU';
    case 'CAMARA_DEPUTADOS':
      return 'Câmara dos Deputados (Dados Abertos)';
    case 'SENADO_FEDERAL':
      return 'Senado Federal (API Legislativa)';
    case 'SIOP_SOF':
      return 'SIOP / SOF (Ministério do Planejamento)';
    case 'TRANSFEREGOV':
      return 'Transferegov.br (Transferências e Convênios)';
    case 'TESOURO_SIAFI':
      return 'Tesouro Nacional & SIAFI';
    case 'GEMINI_IA':
      return 'Google Gemini AI';
    default:
      return 'Base Externa Oficial';
  }
}

/**
 * Inicializa a base de logs carregando do arquivo persistido sem inventar consultas simuladas
 */
export function inicializarLoggerApis(): void {
  try {
    if (fs.existsSync(CAMINHO_ARQUIVO_LOGS)) {
      const conteudo = fs.readFileSync(CAMINHO_ARQUIVO_LOGS, 'utf-8');
      const parsed = JSON.parse(conteudo);
      if (Array.isArray(parsed)) {
        // Remove quaisquer registros antigos simulados (com prefixos de seeds inventadas)
        LOGS_CACHE = parsed.filter(l => 
          !l.id?.endsWith('_01') && 
          !l.id?.endsWith('_02') && 
          !l.id?.endsWith('_03') && 
          !l.id?.endsWith('_04') && 
          !l.id?.endsWith('_05') && 
          !l.id?.endsWith('_06')
        );
        return;
      }
    }
  } catch (e) {
    console.warn('[Logger Integrações] Falha ao carregar arquivo de logs:', e);
  }

  LOGS_CACHE = [];
}

function salvarLogsEmArquivo(): void {
  try {
    fs.writeFileSync(CAMINHO_ARQUIVO_LOGS, JSON.stringify(LOGS_CACHE.slice(0, MAX_LOGS), null, 2), 'utf-8');
  } catch (e) {
    console.warn('[Logger Integrações] Falha ao persistir logs em arquivo:', e);
  }
}

/**
 * Registra uma requisição externa realizada pelo backend ou reportada pelo frontend
 */
export function registrarLogApi(item: {
  servico: ServicoApiDestino;
  nomeServico?: string;
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'WS' | 'DOWNLOAD';
  url: string;
  parametros?: any;
  status: number | string;
  sucesso?: boolean;
  duracaoMs: number;
  tamanhoBytes?: number;
  origem: string;
  detalhes?: {
    headers?: Record<string, string>;
    requestBody?: any;
    responsePreview?: any;
    totalRegistros?: number;
    mensagem?: string;
  };
}): LogRequisicaoApi {
  const agora = new Date();
  const id = `REQ_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const statusNum = typeof item.status === 'number' ? item.status : 200;
  const sucesso = item.sucesso !== undefined 
    ? item.sucesso 
    : (statusNum >= 200 && statusNum < 400);

  const novoLog: LogRequisicaoApi = {
    id,
    timestamp: agora.toISOString(),
    timestampFormatado: formatarTimestamp(agora),
    servico: item.servico,
    nomeServico: item.nomeServico || mapearNomeServico(item.servico),
    metodo: item.metodo,
    url: item.url,
    parametros: item.parametros,
    status: item.status,
    sucesso,
    duracaoMs: Math.max(1, Math.round(item.duracaoMs)),
    tamanhoBytes: item.tamanhoBytes,
    tamanhoFormatado: formatarBytes(item.tamanhoBytes),
    origem: item.origem,
    detalhes: item.detalhes
  };

  LOGS_CACHE.unshift(novoLog);
  if (LOGS_CACHE.length > MAX_LOGS) {
    LOGS_CACHE = LOGS_CACHE.slice(0, MAX_LOGS);
  }

  salvarLogsEmArquivo();
  return novoLog;
}

/**
 * Obtém os logs com filtros e estatísticas consolidadas
 */
export function obterLogsApis(filtros?: {
  servico?: string;
  metodo?: string;
  status?: string;
  busca?: string;
  limite?: number;
}): {
  logs: LogRequisicaoApi[];
  totalGeral: number;
  totalFiltrado: number;
  estatisticas: {
    totalSucessos: number;
    totalFalhas: number;
    taxaSucesso: number;
    latenciaMediaMs: number;
    totalBytesTrafegados: number;
    totalBytesFormatado: string;
    porServico: Record<string, { total: number; sucessos: number; latenciaMediaMs: number }>;
  };
} {
  if (LOGS_CACHE.length === 0) {
    inicializarLoggerApis();
  }

  let filtrados = [...LOGS_CACHE];

  if (filtros) {
    if (filtros.servico && filtros.servico !== 'TODOS') {
      filtrados = filtrados.filter(l => l.servico === filtros.servico);
    }
    if (filtros.metodo && filtros.metodo !== 'TODOS') {
      filtrados = filtrados.filter(l => l.metodo === filtros.metodo);
    }
    if (filtros.status && filtros.status !== 'TODOS') {
      if (filtros.status === 'SUCESSO') {
        filtrados = filtrados.filter(l => l.sucesso);
      } else if (filtros.status === 'ERRO') {
        filtrados = filtrados.filter(l => !l.sucesso);
      }
    }
    if (filtros.busca && filtros.busca.trim()) {
      const b = filtros.busca.toLowerCase().trim();
      filtrados = filtrados.filter(l => 
        l.url.toLowerCase().includes(b) ||
        l.nomeServico.toLowerCase().includes(b) ||
        l.origem.toLowerCase().includes(b) ||
        l.id.toLowerCase().includes(b) ||
        (l.detalhes?.mensagem && l.detalhes.mensagem.toLowerCase().includes(b))
      );
    }
  }

  // Estatísticas gerais calculadas sobre todo o histórico
  let totalSucessos = 0;
  let totalFalhas = 0;
  let somaLatencia = 0;
  let totalBytes = 0;
  const porServico: Record<string, { total: number; sucessos: number; latenciaMediaMs: number; somaLat: number }> = {};

  for (const log of LOGS_CACHE) {
    if (log.sucesso) totalSucessos++;
    else totalFalhas++;
    somaLatencia += log.duracaoMs;
    totalBytes += (log.tamanhoBytes || 0);

    if (!porServico[log.servico]) {
      porServico[log.servico] = { total: 0, sucessos: 0, latenciaMediaMs: 0, somaLat: 0 };
    }
    porServico[log.servico].total++;
    if (log.sucesso) porServico[log.servico].sucessos++;
    porServico[log.servico].somaLat += log.duracaoMs;
  }

  const taxaSucesso = LOGS_CACHE.length > 0 ? Number(((totalSucessos / LOGS_CACHE.length) * 100).toFixed(1)) : 100;
  const latenciaMediaMs = LOGS_CACHE.length > 0 ? Math.round(somaLatencia / LOGS_CACHE.length) : 0;

  const porServicoFormatado: Record<string, { total: number; sucessos: number; latenciaMediaMs: number }> = {};
  for (const [k, v] of Object.entries(porServico)) {
    porServicoFormatado[k] = {
      total: v.total,
      sucessos: v.sucessos,
      latenciaMediaMs: v.total > 0 ? Math.round(v.somaLat / v.total) : 0
    };
  }

  const limite = filtros?.limite || 100;

  return {
    logs: filtrados.slice(0, limite),
    totalGeral: LOGS_CACHE.length,
    totalFiltrado: filtrados.length,
    estatisticas: {
      totalSucessos,
      totalFalhas,
      taxaSucesso,
      latenciaMediaMs,
      totalBytesTrafegados: totalBytes,
      totalBytesFormatado: formatarBytes(totalBytes),
      porServico: porServicoFormatado
    }
  };
}

/**
 * Limpa todos os logs e reinicia a lista
 */
export function limparLogsApis(): void {
  LOGS_CACHE = [];
  salvarLogsEmArquivo();
}

/**
 * Executa testes reais de conectividade com as bases externas oficiais sem inventar dados
 */
export async function testarTodasConexoesApis(): Promise<Array<{ servico: string; nome: string; online: boolean; latenciaMs: number; status: string }>> {
  const resultados: Array<{ servico: string; nome: string; online: boolean; latenciaMs: number; status: string }> = [];

  const endpoints = [
    {
      servico: 'CGU_TRANSPARENCIA' as ServicoApiDestino,
      nome: 'Portal da Transparência / CGU',
      url: 'https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/2024',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    },
    {
      servico: 'CAMARA_DEPUTADOS' as ServicoApiDestino,
      nome: 'Câmara dos Deputados (Dados Abertos)',
      url: 'https://dadosabertos.camara.leg.br/api/v2/deputados?ordem=ASC&ordenarPor=nome',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    },
    {
      servico: 'SENADO_FEDERAL' as ServicoApiDestino,
      nome: 'Senado Federal (API Legislativa)',
      url: 'https://legis.senado.leg.br/dadosabertos/senador/lista/atual',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    },
    {
      servico: 'SIOP_SOF' as ServicoApiDestino,
      nome: 'SIOP / SOF (Ministério do Planejamento)',
      url: 'https://www.siop.planejamento.gov.br/modulo/impositivo/itens/',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    },
    {
      servico: 'TRANSFEREGOV' as ServicoApiDestino,
      nome: 'Transferegov.br (Transferências Especiais)',
      url: 'https://api.transferegov.sistema.gov.br/v1/transferencias-especiais/planos-acao',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    },
    {
      servico: 'GEMINI_IA' as ServicoApiDestino,
      nome: 'Google Gemini AI',
      url: 'https://generativelanguage.googleapis.com/v1beta/models',
      metodo: 'GET' as const,
      origem: 'Diagnóstico Ativo de Integração'
    }
  ];

  for (const ep of endpoints) {
    const inicio = Date.now();
    let sucesso = false;
    let statusCode: number | string = 0;
    let bytes: number | undefined = undefined;
    let duracao = 0;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      
      const res = await fetch(ep.url, { 
        method: 'GET',
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Monitor-Orcamentario/1.0' }
      });
      clearTimeout(timeoutId);

      duracao = Date.now() - inicio;
      statusCode = res.status;
      sucesso = res.ok || (res.status >= 200 && res.status < 400);
      const contentLength = res.headers.get('content-length');
      if (contentLength) {
        const parsedLen = parseInt(contentLength, 10);
        if (!isNaN(parsedLen)) bytes = parsedLen;
      }
    } catch (err: any) {
      duracao = Date.now() - inicio;
      statusCode = 503;
      sucesso = false;
    }

    registrarLogApi({
      servico: ep.servico,
      metodo: ep.metodo,
      url: ep.url,
      status: statusCode,
      sucesso,
      duracaoMs: duracao,
      tamanhoBytes: bytes,
      origem: ep.origem,
      detalhes: {
        mensagem: sucesso
          ? `Resposta oficial HTTP ${statusCode} recebida em ${duracao}ms.`
          : `Falha na requisição pública oficial (Status ${statusCode}) após ${duracao}ms.`
      }
    });

    resultados.push({
      servico: ep.servico,
      nome: ep.nome,
      online: sucesso,
      latenciaMs: duracao,
      status: String(statusCode)
    });
  }

  return resultados;
}

// Inicialização automática ao carregar módulo
inicializarLoggerApis();
