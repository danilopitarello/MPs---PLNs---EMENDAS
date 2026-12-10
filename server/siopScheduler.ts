/**
 * Gerenciador do Agendador Automático e Painel Administrativo do SIOP / Dados Abertos
 * 
 * Implementação dos 3 Pilares Arquiteturais:
 * 1. Pipeline de Ingestão Automatizada com Agendador Diário (Cron/Interval)
 * 2. Tabela e Estatísticas de Mapeamento Canônico (Parlamentar ↔ Código CMO/SIOP)
 * 3. Cache em Memória Resiliente e Telemetria para o Painel Administrativo
 */

import fs from 'fs';
import path from 'path';
import { 
  processarBaseOficialEmendas,
  sincronizarDadosApiSiop,
  limparCacheAutoresSiop
} from './siopApiClient';
import { 
  REGISTROS_SIOP_DINAMICOS, 
  limparRegistrosSiopDinamicos 
} from './siopEmendasOficial';
import { limparCacheEmendas } from './emendasService';
import { 
  verificarEAtualizarBaseSeNecessario, 
  obterStatusBaseOficial, 
  StatusBaseOficial 
} from './baseOficialManager';

export interface LogSincronizacaoItem {
  id: string;
  timestamp: string;
  tipo: 'AUTOMATICA' | 'MANUAL';
  status: 'SUCESSO' | 'ERRO' | 'EXECUTANDO';
  duracaoMs: number;
  mensagem: string;
  anoExercicio: number;
  totalAutores: number;
  totalEmendas: number;
}

export interface StatusSincronizacaoAdmin {
  agendadorAtivo: boolean;
  statusExecucao: 'OCIOSO' | 'EXECUTANDO' | 'SUCESSO' | 'ERRO';
  intervaloHoras: number;
  ultimaSincronizacao: string | null;
  proximaSincronizacao: string | null;
  totalLinhasArquivoBase: number;
  tamanhoArquivoBaseBytes: number;
  tamanhoArquivoBaseFormatado: string;
  dataModificacaoArquivoBase: string | null;
  totalRegistrosCache: number;
  taxaCoberturaCanonico: {
    totalParlamentaresVerificados: number;
    comCodigoOficialCmo: number;
    percentualCobertura: number;
  };
  historicoLogs: LogSincronizacaoItem[];
  statusBaseOficial?: StatusBaseOficial;
}

const CAMINHO_BASE_OFICIAL = path.join(process.cwd(), 'server', 'emendasBaseOficial.csv');
const ARQUIVO_LOGS_SYNC = path.join(process.cwd(), 'server', 'historicoSincronizacoes.json');

// Estado interno do agendador
let agendadorAtivo = true;
let intervaloHorasConfig = 24; // Padrão: 1 vez ao dia (24h)
let timerAgendador: NodeJS.Timeout | null = null;
let statusExecucaoAtual: 'OCIOSO' | 'EXECUTANDO' | 'SUCESSO' | 'ERRO' = 'OCIOSO';
let ultimaSincronizacaoTimestamp: string | null = null;
let proximaSincronizacaoTimestamp: string | null = null;
let historicoLogsMemoria: LogSincronizacaoItem[] = [];

function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function carregarLogsDisco(): void {
  try {
    if (fs.existsSync(ARQUIVO_LOGS_SYNC)) {
      const raw = fs.readFileSync(ARQUIVO_LOGS_SYNC, 'utf-8');
      historicoLogsMemoria = JSON.parse(raw);
      if (!Array.isArray(historicoLogsMemoria)) {
        historicoLogsMemoria = [];
      }
    }
  } catch {
    historicoLogsMemoria = [];
  }
}

function salvarLogsDisco(): void {
  try {
    // Mantém no máximo os últimos 50 logs
    const limpo = historicoLogsMemoria.slice(0, 50);
    fs.writeFileSync(ARQUIVO_LOGS_SYNC, JSON.stringify(limpo, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Scheduler] Erro ao salvar histórico de logs:', err);
  }
}

// Inicializa lendo logs prévios
carregarLogsDisco();

/**
 * Executa uma sincronização (manual ou automática)
 */
export async function executarSincronizacaoServidor(
  tipo: 'AUTOMATICA' | 'MANUAL' = 'MANUAL', 
  ano: number = 2026
): Promise<{
  sucesso: boolean;
  mensagem: string;
  totalAutores: number;
  totalEmendas: number;
  duracaoMs: number;
}> {
  const inicio = Date.now();
  statusExecucaoAtual = 'EXECUTANDO';

  const logId = `SYNC_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const novoLog: LogSincronizacaoItem = {
    id: logId,
    timestamp: new Date().toISOString(),
    tipo,
    status: 'EXECUTANDO',
    duracaoMs: 0,
    mensagem: 'Sincronização iniciada com a base oficial de dados orçamentários.',
    anoExercicio: ano,
    totalAutores: 0,
    totalEmendas: 0
  };

  historicoLogsMemoria.unshift(novoLog);

  try {
    // Verifica e garante atualização diária da base oficial da CGU / Dados Abertos
    await verificarEAtualizarBaseSeNecessario(false);

    // Limpa cache anterior para garantir leitura limpa
    limparCacheEmendas();
    
    // Processa a base de dados oficial
    const resultado = await processarBaseOficialEmendas(ano);
    const duracao = Date.now() - inicio;

    statusExecucaoAtual = 'SUCESSO';
    ultimaSincronizacaoTimestamp = new Date().toISOString();
    calcularProximaExecucao();

    novoLog.status = 'SUCESSO';
    novoLog.duracaoMs = duracao;
    novoLog.totalAutores = resultado.totalAutores;
    novoLog.totalEmendas = resultado.totalEmendas;
    novoLog.mensagem = `Sincronização diária concluída: ${resultado.totalAutores} autores parlamentares e ${resultado.totalEmendas} emendas oficiais processadas.`;

    salvarLogsDisco();

    return {
      sucesso: true,
      mensagem: novoLog.mensagem,
      totalAutores: resultado.totalAutores,
      totalEmendas: resultado.totalEmendas,
      duracaoMs: duracao
    };
  } catch (error: any) {
    const duracao = Date.now() - inicio;
    statusExecucaoAtual = 'ERRO';

    novoLog.status = 'ERRO';
    novoLog.duracaoMs = duracao;
    novoLog.mensagem = `Falha na sincronização: ${error.message || 'Erro interno de processamento'}`;

    salvarLogsDisco();

    return {
      sucesso: false,
      mensagem: novoLog.mensagem,
      totalAutores: 0,
      totalEmendas: 0,
      duracaoMs: duracao
    };
  }
}

function calcularProximaExecucao(): void {
  if (!agendadorAtivo) {
    proximaSincronizacaoTimestamp = null;
    return;
  }
  const prox = new Date(Date.now() + intervaloHorasConfig * 60 * 60 * 1000);
  proximaSincronizacaoTimestamp = prox.toISOString();
}

/**
 * Inicia o ciclo do agendador diário automático
 */
export function iniciarAgendadorDiario(intervaloHoras: number = 24): void {
  intervaloHorasConfig = intervaloHoras;
  agendadorAtivo = true;

  if (timerAgendador) {
    clearInterval(timerAgendador);
    timerAgendador = null;
  }

  calcularProximaExecucao();

  const msIntervalo = intervaloHorasConfig * 60 * 60 * 1000;
  timerAgendador = setInterval(async () => {
    console.log(`[SIOP Scheduler] Executando rotina periódica automática (a cada ${intervaloHorasConfig}h)...`);
    await executarSincronizacaoServidor('AUTOMATICA', 2026);
  }, msIntervalo);

  console.log(`[SIOP Scheduler] Agendador automático ativado com ciclo de ${intervaloHorasConfig} horas.`);

  // Verificação inicial em segundo plano após inicialização do servidor
  setTimeout(async () => {
    try {
      console.log('[SIOP Scheduler] Checando status de atualização diária da base oficial...');
      await verificarEAtualizarBaseSeNecessario(false);
    } catch (e) {
      console.warn('[SIOP Scheduler] Verificação de inicialização diária:', e);
    }
  }, 4000);
}

/**
 * Pausa ou cancela o agendador automático
 */
export function pararAgendador(): void {
  agendadorAtivo = false;
  if (timerAgendador) {
    clearInterval(timerAgendador);
    timerAgendador = null;
  }
  proximaSincronizacaoTimestamp = null;
  console.log('[SIOP Scheduler] Agendador automático pausado.');
}

/**
 * Limpa todos os logs de sincronização
 */
export function limparHistoricoLogs(): void {
  historicoLogsMemoria = [];
  try {
    if (fs.existsSync(ARQUIVO_LOGS_SYNC)) {
      fs.unlinkSync(ARQUIVO_LOGS_SYNC);
    }
  } catch {}
}

/**
 * Limpa todos os caches de dados em memória
 */
export function limparTodosOsCaches(): void {
  limparCacheEmendas();
  limparRegistrosSiopDinamicos();
  limparCacheAutoresSiop();
}

/**
 * Obtém diagnóstico completo e métricas para o Painel Administrativo
 */
export function obterDiagnosticoAdmin(): StatusSincronizacaoAdmin {
  let tamanhoBytes = 0;
  let dataModificacao: string | null = null;
  let totalLinhas = 0;

  // Arquitetura Oficial Pública ABERTA: O arquivo estático legado foi expurgado
  if (fs.existsSync(CAMINHO_BASE_OFICIAL)) {
    try {
      const stats = fs.statSync(CAMINHO_BASE_OFICIAL);
      tamanhoBytes = stats.size;
      dataModificacao = stats.mtime.toISOString();
      const buffer = fs.readFileSync(CAMINHO_BASE_OFICIAL);
      let count = 0;
      for (let i = 0; i < buffer.length; i++) {
        if (buffer[i] === 10) count++;
      }
      totalLinhas = count;
    } catch {}
  } else {
    dataModificacao = new Date().toISOString();
  }

  // Estatística de mapeamento canônico nos registros atualmente em memória
  const registros = Array.from(REGISTROS_SIOP_DINAMICOS.values());
  const autoresUnicos = new Set<string>();
  let comCodigo = 0;

  for (const reg of registros) {
    if (reg.codigoAutor && !autoresUnicos.has(reg.codigoAutor)) {
      autoresUnicos.add(reg.codigoAutor);
      comCodigo++;
    }
  }

  const totalVerificados = Math.max(autoresUnicos.size, 1);
  const percentual = Number(((comCodigo / totalVerificados) * 100).toFixed(1));

  return {
    agendadorAtivo,
    statusExecucao: statusExecucaoAtual,
    intervaloHoras: intervaloHorasConfig,
    ultimaSincronizacao: ultimaSincronizacaoTimestamp || (historicoLogsMemoria[0]?.timestamp || null),
    proximaSincronizacao: proximaSincronizacaoTimestamp,
    totalLinhasArquivoBase: totalLinhas,
    tamanhoArquivoBaseBytes: tamanhoBytes,
    tamanhoArquivoBaseFormatado: formatarBytes(tamanhoBytes),
    dataModificacaoArquivoBase: dataModificacao,
    totalRegistrosCache: REGISTROS_SIOP_DINAMICOS.size,
    taxaCoberturaCanonico: {
      totalParlamentaresVerificados: autoresUnicos.size,
      comCodigoOficialCmo: comCodigo,
      percentualCobertura: percentual
    },
    historicoLogs: historicoLogsMemoria.slice(0, 30),
    statusBaseOficial: obterStatusBaseOficial()
  };
}
