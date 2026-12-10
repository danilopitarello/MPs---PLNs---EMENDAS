/**
 * Agendador Autônomo de Relatórios por E-mail no Servidor (Execução 24/7 Headless)
 * 
 * Garante que os envios automáticos ocorram pontualmente nos dias e horários configurados
 * (Horário Oficial de Brasília), MESMO COM O NAVEGADOR FECHADO E O APLICATIVO DESCONECTADO.
 * 
 * Suporta:
 * 1. Envio autônomo via Nodemailer (SMTP / Senha de App Google / Servidor Institucional Senado)
 * 2. Envio via API Oficial do Gmail com token OAuth persistido
 * 3. Geração completa dos relatórios HTML com todas as tabelas e gráficos em anexo
 */

import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';
import { consultarSiopMedidasProvisorias } from './siopService';
import { consultarEmendasParlamentares } from './emendasService';
import { PLNSyncService } from './pln/plnSyncService';
import { gerarHtmlRelatorioMps } from '../src/utils/exportHtmlMpReport';
import { gerarHtmlRelatorioEmendas } from '../src/utils/exportHtmlEmendasReport';
import { gerarHtmlRelatorioPlns } from '../src/utils/exportHtmlPlnReport';
import { PLNRegistro } from '../src/types/pln';
import { medidaAtendeTodosFiltros } from '../src/utils/filtroMpUtils';
import { construirMensagemMimeRfc2822, encodeUtf8ToBase64, base64UrlEncode } from '../src/services/gmailSenderService';
import { enviarMensagemComAnexosWhatsApp, AnexoDocumentoWhatsApp } from './whatsappService';

export type CanalDisparo = "EMAIL" | "WHATSAPP";
export type FormatoAnexo = "HTML" | "EXCEL";

export interface FiltrosAgendamentoMp {
  numero?: string;
  ano?: string;
  tipoCredito?: string;
  status?: string;
  orgao?: string;
  relator?: string;
  busca?: string;
  incluirReabertas?: boolean;
}

export interface FiltrosAgendamentoEmendas {
  anoExercicio?: number;
  filtroAno?: string;
  casas?: ("SENADO" | "CAMARA")[];
  tiposAutor?: ("DEPUTADO" | "SENADOR" | "BANCADA" | "COMISSAO")[];
  tiposEmenda?: ("RP6" | "RP7" | "RP8")[];
  partido?: string;
  autor?: string;
  orgao?: string;
  acao?: string;
  municipio?: string;
  busca?: string;
}

export interface FiltrosAgendamentoPln {
  ano?: string;
  tipoCredito?: string;
  status?: string;
  orgao?: string;
  relator?: string;
  busca?: string;
}

export interface AgendamentoRelatorioEmail {
  id: string;
  titulo: string;
  modulo: "mps" | "emendas" | "plns";
  canais?: CanalDisparo[];          // ["EMAIL"], ["WHATSAPP"] ou ambos
  formatosAnexo?: FormatoAnexo[];   // ["HTML"], ["EXCEL"] ou ambos
  destinatarios: string[];          // E-mails (quando EMAIL habilitado)
  telefones?: string[];             // Telefones com DDD (quando WHATSAPP habilitado)
  diasSemana: number[];
  horario: string;
  filtros: FiltrosAgendamentoMp | FiltrosAgendamentoEmendas | FiltrosAgendamentoPln;
  mensagemTexto?: string;
  ativo: boolean;
  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
  ultimoEnvioEm?: string;
  ultimoStatus?: "sucesso" | "erro" | "pendente";
  ultimoErro?: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from?: string;
  ativo?: boolean;
}

export interface EmailAuthConfig {
  gmailAccessToken?: string;
  gmailSenderEmail?: string;
  gmailTokenExpiresAt?: number;
  smtpConfig?: SmtpConfig;
}

export interface LogDisparoEmail {
  id: string;
  timestamp: string;
  agendamentoId: string;
  titulo: string;
  modulo: string;
  destinatarios: string[];
  status: "sucesso" | "erro";
  mensagem: string;
  metodoEnvio: "SMTP" | "GMAIL_API";
  duracaoMs: number;
}

const DATA_DIR = path.join(process.cwd(), 'server', 'data');
const ARQUIVO_AGENDAMENTOS = path.join(DATA_DIR, 'agendamentos_relatorios_email.json');
const ARQUIVO_AUTH = path.join(DATA_DIR, 'email_auth.json');
const ARQUIVO_LOGS = path.join(DATA_DIR, 'email_scheduler_logs.json');

// Memória do agendador
let agendamentosMemoria: AgendamentoRelatorioEmail[] = [];
let authConfigMemoria: EmailAuthConfig = {};
let logsDisparoMemoria: LogDisparoEmail[] = [];
let intervalTimer: NodeJS.Timeout | null = null;
let agendadorIniciado = false;
let ultimaVerificacaoTimestamp: string | null = null;

function garantirDiretorio(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function carregarDadosDoDisco(): void {
  garantirDiretorio();

  // 1. Agendamentos
  try {
    if (fs.existsSync(ARQUIVO_AGENDAMENTOS)) {
      const raw = fs.readFileSync(ARQUIVO_AGENDAMENTOS, 'utf-8');
      const parsed = JSON.parse(raw);
      agendamentosMemoria = Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.warn('[EmailSchedulerServer] Erro ao ler agendamentos do disco:', err);
  }

  // 2. Auth e SMTP
  try {
    if (fs.existsSync(ARQUIVO_AUTH)) {
      const raw = fs.readFileSync(ARQUIVO_AUTH, 'utf-8');
      authConfigMemoria = JSON.parse(raw) || {};
      // Descarta token OAuth expirado ao inicializar o servidor
      if (authConfigMemoria.gmailTokenExpiresAt && Date.now() >= authConfigMemoria.gmailTokenExpiresAt) {
        authConfigMemoria.gmailAccessToken = undefined;
        authConfigMemoria.gmailTokenExpiresAt = undefined;
        salvarAuthEmDisco();
      }
    }
  } catch (err) {
    console.warn('[EmailSchedulerServer] Erro ao ler auth do disco:', err);
  }

  // Se houver credenciais SMTP em variáveis de ambiente, mescla como padrão
  if (process.env.SMTP_USER && process.env.SMTP_PASS && (!authConfigMemoria.smtpConfig || !authConfigMemoria.smtpConfig.user)) {
    const hostEnv = process.env.SMTP_HOST || 'smtp.gmail.com';
    const passEnv = hostEnv.toLowerCase().includes('gmail')
      ? process.env.SMTP_PASS.replace(/\s+/g, '')
      : process.env.SMTP_PASS;
    authConfigMemoria.smtpConfig = {
      host: hostEnv,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (process.env.SMTP_SECURE === 'true') || true,
      user: process.env.SMTP_USER,
      pass: passEnv,
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      ativo: true
    };
  }

  // 3. Logs de envio
  try {
    if (fs.existsSync(ARQUIVO_LOGS)) {
      const raw = fs.readFileSync(ARQUIVO_LOGS, 'utf-8');
      const parsed = JSON.parse(raw);
      logsDisparoMemoria = Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.warn('[EmailSchedulerServer] Erro ao ler logs do disco:', err);
  }
}

export function salvarAgendamentosEmDisco(): void {
  try {
    garantirDiretorio();
    fs.writeFileSync(ARQUIVO_AGENDAMENTOS, JSON.stringify(agendamentosMemoria, null, 2), 'utf-8');
  } catch (err) {
    console.error('[EmailSchedulerServer] Erro ao salvar agendamentos em disco:', err);
  }
}

export function salvarAuthEmDisco(): void {
  try {
    garantirDiretorio();
    fs.writeFileSync(ARQUIVO_AUTH, JSON.stringify(authConfigMemoria, null, 2), 'utf-8');
  } catch (err) {
    console.error('[EmailSchedulerServer] Erro ao salvar auth em disco:', err);
  }
}

export function salvarLogsEmDisco(): void {
  try {
    garantirDiretorio();
    const limpo = logsDisparoMemoria.slice(0, 100);
    fs.writeFileSync(ARQUIVO_LOGS, JSON.stringify(limpo, null, 2), 'utf-8');
  } catch (err) {
    console.error('[EmailSchedulerServer] Erro ao salvar logs em disco:', err);
  }
}

/**
 * Retorna o horário de Brasília no formato HH:mm
 */
export function obterHorarioBrasilia(): string {
  const agora = new Date();
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(agora);
  const h = partes.find(p => p.type === "hour")?.value.padStart(2, "0") || "00";
  const m = partes.find(p => p.type === "minute")?.value.padStart(2, "0") || "00";
  return `${h}:${m}`;
}

/**
 * Retorna o dia da semana atual no horário de Brasília (0=Dom, 1=Seg, ..., 6=Sáb)
 */
export function obterDiaSemanaBrasilia(): number {
  const agora = new Date();
  const dataBr = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  return dataBr.getDay();
}

/**
 * Lista todos os agendamentos cadastrados no servidor
 */
export function obterAgendamentosServidor(): AgendamentoRelatorioEmail[] {
  return [...agendamentosMemoria];
}

/**
 * Salva ou atualiza um agendamento no servidor
 */
export function salvarAgendamentoServidor(item: AgendamentoRelatorioEmail): AgendamentoRelatorioEmail {
  const idx = agendamentosMemoria.findIndex(a => a.id === item.id);
  const dataIso = new Date().toISOString();
  const sanitizado: AgendamentoRelatorioEmail = {
    ...item,
    atualizadoEm: dataIso
  };

  if (idx >= 0) {
    agendamentosMemoria[idx] = sanitizado;
  } else {
    agendamentosMemoria.unshift(sanitizado);
  }

  salvarAgendamentosEmDisco();
  console.log(`[EmailSchedulerServer] Agendamento salvo: "${item.titulo}" (${item.modulo}) - ${item.horario} nos dias [${item.diasSemana.join(',')}]`);
  return sanitizado;
}

/**
 * Sincroniza em lote a lista de agendamentos vinda do cliente
 */
export function sincronizarListaAgendamentosServidor(lista: AgendamentoRelatorioEmail[]): void {
  if (!Array.isArray(lista)) return;
  const mapa = new Map<string, AgendamentoRelatorioEmail>();
  
  // Mantém os existentes primeiro
  for (const a of agendamentosMemoria) {
    if (a && a.id) mapa.set(a.id, a);
  }
  
  // Atualiza ou adiciona novos
  for (const item of lista) {
    if (!item || !item.id) continue;
    mapa.set(item.id, item);
  }

  agendamentosMemoria = Array.from(mapa.values());
  salvarAgendamentosEmDisco();
}

/**
 * Exclui um agendamento no servidor
 */
export function excluirAgendamentoServidor(id: string): boolean {
  const antes = agendamentosMemoria.length;
  agendamentosMemoria = agendamentosMemoria.filter(a => a.id !== id);
  const alterado = agendamentosMemoria.length < antes;
  if (alterado) {
    salvarAgendamentosEmDisco();
    console.log(`[EmailSchedulerServer] Agendamento excluído: ${id}`);
  }
  return alterado;
}

/**
 * Alterna status ativo/inativo de um agendamento no servidor
 */
export function alternarStatusAgendamentoServidor(id: string, ativo: boolean): boolean {
  const item = agendamentosMemoria.find(a => a.id === id);
  if (item) {
    item.ativo = ativo;
    item.atualizadoEm = new Date().toISOString();
    salvarAgendamentosEmDisco();
    return true;
  }
  return false;
}

/**
 * Registra o token OAuth do Gmail enviado pelo cliente
 */
export function salvarTokenGmailServidor(token: string, email?: string, expiresInSecs: number = 3600): void {
  if (!token) return;
  authConfigMemoria.gmailAccessToken = token;
  if (email) authConfigMemoria.gmailSenderEmail = email;
  authConfigMemoria.gmailTokenExpiresAt = Date.now() + (expiresInSecs * 1000);
  salvarAuthEmDisco();
  console.log(`[EmailSchedulerServer] Token Gmail registrado para ${email || 'usuário'}, expira em ${new Date(authConfigMemoria.gmailTokenExpiresAt).toLocaleTimeString()}`);
}

/**
 * Normaliza Senhas de App do Google (remove espaços em branco de senhas de 16 caracteres)
 */
function normalizarSenhaSmtp(host: string, pass: string): string {
  const senhaLimpa = (pass || '').trim();
  if ((host || '').toLowerCase().includes('gmail') || (host || '').toLowerCase().includes('googlemail')) {
    return senhaLimpa.replace(/\s+/g, '');
  }
  return senhaLimpa;
}

/**
 * Salva a configuração de SMTP no servidor
 */
export function salvarConfigSmtpServidor(config: SmtpConfig): void {
  const hostFinal = (config.host || 'smtp.gmail.com').trim();
  const passInformada = (config.pass && config.pass !== '********')
    ? config.pass
    : (authConfigMemoria.smtpConfig?.pass || '');
  const passFinal = normalizarSenhaSmtp(hostFinal, passInformada);

  authConfigMemoria.smtpConfig = {
    ...config,
    host: hostFinal,
    port: Number(config.port) || 465,
    secure: Number(config.port) === 465 || config.secure === true,
    user: (config.user || '').trim(),
    pass: passFinal,
    from: (config.from || config.user || '').trim(),
    ativo: config.ativo !== false
  };
  salvarAuthEmDisco();
  console.log(`[EmailSchedulerServer] Configuração SMTP atualizada: ${hostFinal}:${authConfigMemoria.smtpConfig.port} (${authConfigMemoria.smtpConfig.user})`);
}

/**
 * Retorna a configuração de SMTP sem expor a senha completa
 */
export function obterConfigSmtpServidor(): any {
  const c = authConfigMemoria.smtpConfig;
  if (!c || !c.user) {
    return { configurado: false };
  }
  return {
    configurado: true,
    host: c.host,
    port: c.port,
    secure: c.secure,
    user: c.user,
    from: c.from || c.user,
    ativo: c.ativo !== false,
    temSenha: Boolean(c.pass && c.pass.length > 0)
  };
}

/**
 * Testa uma conexão SMTP com o servidor (com fallback automático de porta 465/587 para Gmail)
 */
export async function testarConexaoSmtp(config: SmtpConfig): Promise<{ sucesso: boolean; mensagem: string }> {
  const hostFinal = (config.host || 'smtp.gmail.com').trim();
  const userFinal = (config.user || '').trim();
  const passInformada = (config.pass && config.pass !== '********')
    ? config.pass
    : (authConfigMemoria.smtpConfig?.pass || '');
  const passFinal = normalizarSenhaSmtp(hostFinal, passInformada);
  const portaInicial = Number(config.port) || 465;

  const tentarPorta = async (porta: number) => {
    const transporter = nodemailer.createTransport({
      host: hostFinal,
      port: porta,
      secure: porta === 465,
      auth: {
        user: userFinal,
        pass: passFinal
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000
    });
    await transporter.verify();
    return porta;
  };

  try {
    const portaValidada = await tentarPorta(portaInicial);
    return {
      sucesso: true,
      mensagem: `Conexão SMTP validada com sucesso com ${hostFinal}:${portaValidada} (${userFinal})!`
    };
  } catch (errPrimario: any) {
    // Se for Gmail e falhou por conexão/porta, tenta a porta alternativa (587 <-> 465)
    if (hostFinal.toLowerCase().includes('gmail')) {
      const portaAlternativa = portaInicial === 465 ? 587 : 465;
      try {
        const portaOk = await tentarPorta(portaAlternativa);
        return {
          sucesso: true,
          mensagem: `Conexão SMTP validada com sucesso com ${hostFinal}:${portaOk} (${userFinal})!`
        };
      } catch (_) {}
    }

    console.error('[EmailSchedulerServer] Falha no teste SMTP:', errPrimario);
    const msgOriginal = String(errPrimario?.message || '');
    if (msgOriginal.includes('535') || msgOriginal.toLowerCase().includes('username and password not accepted') || msgOriginal.toLowerCase().includes('invalid login')) {
      return {
        sucesso: false,
        mensagem: 'Credenciais recusadas pelo Gmail (Erro 535). Para contas Gmail, é obrigatório utilizar uma "Senha de App" de 16 letras gerada em myaccount.google.com/apppasswords (não use a senha comum da conta).'
      };
    }
    return {
      sucesso: false,
      mensagem: `Falha na conexão SMTP: ${msgOriginal || 'Verifique o host, porta, usuário e Senha de App de 16 letras.'}`
    };
  }
}

/**
 * Gera o documento HTML do relatório no servidor
 */
export async function gerarHtmlRelatorioServidor(
  agendamento: AgendamentoRelatorioEmail
): Promise<{ nomeArquivo: string; conteudoHtml: string; totalRegistros: number }> {
  const agora = new Date();
  const dataHojeStr = agora.toISOString().slice(0, 10);
  const horaStr = agora.toTimeString().slice(0, 5).replace(":", "h");

  if (agendamento.modulo === "mps") {
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoMp;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;
    const incluirReabertas = f.incluirReabertas !== false;

    // Consulta direta dos dados oficiais de MPs no servidor
    const respSiop = await consultarSiopMedidasProvisorias([anoExercicio], incluirReabertas);
    const listaMps = respSiop?.medidas || [];

    const filtrosState = {
      numero: f.numero || "TODOS",
      ano: f.ano || "TODOS",
      tipoCredito: f.tipoCredito || "TODOS",
      status: f.status || "TODOS",
      orgao: f.orgao || "TODOS",
      reabertura: "TODOS",
      prazo: "TODOS",
      relator: f.relator || "TODOS"
    };

    const medidasFiltradas = listaMps.filter(m => {
      if (f.busca && f.busca.trim()) {
        const termo = f.busca.trim().toLowerCase();
        const orgaosStr = (m.orgaosBeneficiados || []).join(" ");
        const relatorStr = m.relator || m.relatoriaAtual?.nomeParlamentar || "";
        const textoMp = `${m.numero} ${m.ementa || ""} ${orgaosStr} ${relatorStr}`.toLowerCase();
        if (!textoMp.includes(termo)) return false;
      }
      return medidaAtendeTodosFiltros(m, filtrosState, anoExercicio);
    });

    const conteudoHtml = gerarHtmlRelatorioMps(medidasFiltradas, anoExercicio);
    const nomeArquivo = `Relatorio_MPs_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;

    return {
      nomeArquivo,
      conteudoHtml,
      totalRegistros: medidasFiltradas.length
    };
  } else if (agendamento.modulo === "plns") {
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoPln;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;
    const respPln = await PLNSyncService.consultarPlns(anoExercicio);
    const listaPlns = respPln?.plns || [];

    const plnsFiltrados = listaPlns.filter(p => {
      if (f.tipoCredito && f.tipoCredito !== "TODOS" && p.tipoCredito !== f.tipoCredito) return false;
      if (f.status && f.status !== "TODOS" && p.statusNormalizado !== f.status) return false;
      if (f.busca && f.busca.trim()) {
        const termo = f.busca.trim().toLowerCase();
        const texto = `${p.numero} ${p.ementa || ""} ${p.relatorNome || ""} ${(p.orgaosNomes || []).join(" ")}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });

    const conteudoHtml = gerarHtmlRelatorioPlns(plnsFiltrados, anoExercicio);
    const nomeArquivo = `Relatorio_PLNs_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;

    return {
      nomeArquivo,
      conteudoHtml,
      totalRegistros: plnsFiltrados.length
    };
  } else {
    // Módulo Emendas
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoEmendas;
    const anoExercicio = f.anoExercicio || parseInt(f.filtroAno || "2026", 10) || 2026;
    const casas = f.casas || ["SENADO", "CAMARA"];
    const partido = f.partido || "TODOS";
    const rps = (f.tiposEmenda || ["RP6", "RP7", "RP8"]).filter(r => ["RP6", "RP7", "RP8"].includes(r)) as Array<'RP6' | 'RP7' | 'RP8'>;

    const dadosEmendas = await consultarEmendasParlamentares(anoExercicio, casas, partido, rps.length > 0 ? rps : ['RP6']);
    const senadores = dadosEmendas?.senadores || [];

    const conteudoHtml = gerarHtmlRelatorioEmendas(dadosEmendas || { senadores: [] }, anoExercicio);
    const nomeArquivo = `Relatorio_Emendas_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;

    return {
      nomeArquivo,
      conteudoHtml,
      totalRegistros: senadores.length
    };
  }
}

/**
 * Gera o documento Excel (.xlsx) do relatório no servidor
 */
export async function gerarExcelRelatorioServidor(
  agendamento: AgendamentoRelatorioEmail
): Promise<{ nomeArquivo: string; buffer: Buffer; totalRegistros: number }> {
  const agora = new Date();
  const dataHojeStr = agora.toISOString().slice(0, 10);
  const horaStr = agora.toTimeString().slice(0, 5).replace(":", "h");
  const wb = XLSX.utils.book_new();

  if (agendamento.modulo === "mps") {
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoMp;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;
    const incluirReabertas = f.incluirReabertas !== false;

    const respSiop = await consultarSiopMedidasProvisorias([anoExercicio], incluirReabertas);
    const listaMps = respSiop?.medidas || [];

    const filtrosState = {
      numero: f.numero || "TODOS",
      ano: f.ano || "TODOS",
      tipoCredito: f.tipoCredito || "TODOS",
      status: f.status || "TODOS",
      orgao: f.orgao || "TODOS",
      reabertura: "TODOS",
      prazo: "TODOS",
      relator: f.relator || "TODOS"
    };

    const medidasFiltradas = listaMps.filter(m => {
      if (f.busca && f.busca.trim()) {
        const termo = f.busca.trim().toLowerCase();
        const orgaosStr = (m.orgaosBeneficiados || []).join(" ");
        const relatorStr = m.relator || m.relatoriaAtual?.nomeParlamentar || "";
        const textoMp = `${m.numero} ${m.ementa || ""} ${orgaosStr} ${relatorStr}`.toLowerCase();
        if (!textoMp.includes(termo)) return false;
      }
      return medidaAtendeTodosFiltros(m, filtrosState, anoExercicio);
    });

    const linhasMps = medidasFiltradas.map(m => ({
      "Número da MP": m.numero,
      "Ano": m.ano,
      "Data Publicação": m.dataPublicacao || "",
      "Situação Legislativa": m.status || "",
      "Tipo de Crédito": m.tipoCredito || "",
      "Órgão(s) Beneficiado(s)": (m.orgaosBeneficiados || []).join("; "),
      "Relator(a)": m.relator || m.relatoriaAtual?.nomeParlamentar || "Não designado",
      "Dotação Atual (R$)": m.dotacaoAnoConsultado || m.dotacaoTotalOriginal || 0,
      "Valor Empenhado (R$)": m.empenhado || 0,
      "Valor Liquidado (R$)": m.empenholiquidado || 0,
      "Valor Pago (R$)": m.pago || 0,
      "% Empenhado": m.percentualEmpenhado ? `${m.percentualEmpenhado}%` : "0.00%",
      "Ementa Oficial": m.ementa || ""
    }));

    const wsMps = XLSX.utils.json_to_sheet(linhasMps);
    XLSX.utils.book_append_sheet(wb, wsMps, "Execução Medidas Provisórias");

    const nomeArquivo = `Relatorio_MPs_${anoExercicio}_${dataHojeStr}_${horaStr}.xlsx`;
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });

    return {
      nomeArquivo,
      buffer,
      totalRegistros: medidasFiltradas.length
    };
  } else if (agendamento.modulo === "plns") {
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoPln;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;
    const respPln = await PLNSyncService.consultarPlns(anoExercicio);
    const listaPlns = respPln?.plns || [];

    const plnsFiltrados = listaPlns.filter(p => {
      if (f.tipoCredito && f.tipoCredito !== "TODOS" && p.tipoCredito !== f.tipoCredito) return false;
      if (f.status && f.status !== "TODOS" && p.statusNormalizado !== f.status) return false;
      if (f.busca && f.busca.trim()) {
        const termo = f.busca.trim().toLowerCase();
        const texto = `${p.numero} ${p.ementa || ""} ${p.relatorNome || ""} ${(p.orgaosNomes || []).join(" ")}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });

    const linhasPlns = plnsFiltrados.map(p => ({
      "PLN": `PLN ${p.numero}/${p.anoApresentacao}`,
      "Ano": p.anoApresentacao,
      "Tipo de Crédito": p.tipoCredito,
      "Status CMO": p.statusNormalizado,
      "Relator": p.relatorNome || "Não designado",
      "Valor Proposto": p.valorFormatado,
      "Órgãos": (p.orgaosNomes || []).join(" · "),
      "Ementa": p.ementa || ""
    }));

    const wsPlns = XLSX.utils.json_to_sheet(linhasPlns);
    XLSX.utils.book_append_sheet(wb, wsPlns, `PLNs ${anoExercicio}`);

    const nomeArquivo = `Relatorio_PLNs_${anoExercicio}_${dataHojeStr}_${horaStr}.xlsx`;
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });

    return {
      nomeArquivo,
      buffer,
      totalRegistros: plnsFiltrados.length
    };
  } else {
    // Módulo Emendas
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoEmendas;
    const anoExercicio = f.anoExercicio || parseInt(f.filtroAno || "2026", 10) || 2026;
    const casas = f.casas || ["SENADO", "CAMARA"];
    const partido = f.partido || "TODOS";
    const rps = (f.tiposEmenda || ["RP6", "RP7", "RP8"]).filter(r => ["RP6", "RP7", "RP8"].includes(r)) as Array<'RP6' | 'RP7' | 'RP8'>;

    const dadosEmendas = await consultarEmendasParlamentares(anoExercicio, casas, partido, rps.length > 0 ? rps : ['RP6']);
    const senadores = dadosEmendas?.senadores || [];

    const linhasParlamentares = senadores.map(s => ({
      "Casa": s.casa === "CAMARA" ? "Câmara dos Deputados" : "Senado Federal",
      "Parlamentar": s.nomeParlamentar,
      "Partido": s.partido,
      "UF": s.uf,
      "Cargo / Liderança": s.cargoLideranca || (s.casa === "CAMARA" ? "Deputado Federal" : "Senador"),
      "Qtd. Emendas LOA": s.quantidadeEmendas || 0,
      "Dotação Aprovada (R$)": s.dotacaoTotal || 0,
      "Valor Empenhado (R$)": s.valorEmpenhado || 0,
      "% Empenhado": `${s.percentualEmpenhado || 0}%`,
      "Valor Pago (R$)": s.valorPago || 0,
      "% Pago": `${s.percentualPago || 0}%`,
      "Saldo a Pagar (R$)": s.saldoAPagar || 0
    }));

    const wsParlamentares = XLSX.utils.json_to_sheet(linhasParlamentares);
    XLSX.utils.book_append_sheet(wb, wsParlamentares, "Parlamentares e Bancadas");

    const linhasDestinos: any[] = [];
    senadores.forEach(s => {
      (s.destinos || []).forEach((d: any) => {
        linhasDestinos.push({
          "Casa": s.casa === "CAMARA" ? "Câmara" : "Senado",
          "Parlamentar": s.nomeParlamentar,
          "Partido": s.partido,
          "UF": s.uf,
          "Favorecido": d.nomeFavorecido || "",
          "CNPJ": d.cnpjFavorecido || "",
          "Órgão Executor": d.nomeOrgaoUge || "",
          "Ação Orçamentária": d.acaoOrcamentaria || "",
          "Valor Empenhado (R$)": d.valorEmpenhado || 0,
          "Valor Pago (R$)": d.valorPago || 0
        });
      });
    });

    if (linhasDestinos.length > 0) {
      const wsDestinos = XLSX.utils.json_to_sheet(linhasDestinos);
      XLSX.utils.book_append_sheet(wb, wsDestinos, "Destinações e Municípios");
    }

    const nomeArquivo = `Relatorio_Emendas_${anoExercicio}_${dataHojeStr}_${horaStr}.xlsx`;
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });

    return {
      nomeArquivo,
      buffer,
      totalRegistros: senadores.length
    };
  }
}

/**
 * Envia o e-mail no servidor utilizando SMTP ou Gmail API com suporte a múltiplos anexos
 */
export async function enviarEmailServidor(
  agendamento: AgendamentoRelatorioEmail,
  anexos: Array<{ filename: string; content: Buffer | string; contentType: string }>
): Promise<{ sucesso: boolean; mensagem: string; metodo: "SMTP" | "GMAIL_API" }> {
  const moduloNome = agendamento.modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares";
  const agoraFormatada = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const assunto = `[Relatório Automático] ${agendamento.titulo} - ${moduloNome} (${agoraFormatada})`;

  const nomesArquivos = anexos.map(a => a.filename).join(", ");

  // Prioridade 1: SMTP Configurado (Garante 24/7 sem expiração de token de navegador)
  const smtp = authConfigMemoria.smtpConfig;
  if (smtp && smtp.ativo !== false && smtp.host && smtp.user && smtp.pass) {
    try {
      const hostLimpo = smtp.host.trim();
      const passLimpa = normalizarSenhaSmtp(hostLimpo, smtp.pass);
      console.log(`[EmailSchedulerServer] Enviando via SMTP (${hostLimpo}) para: ${agendamento.destinatarios.join(', ')}`);
      const transporter = nodemailer.createTransport({
        host: hostLimpo,
        port: smtp.port,
        secure: smtp.port === 465 || smtp.secure === true,
        auth: {
          user: smtp.user.trim(),
          pass: passLimpa
        },
        connectionTimeout: 15000
      });

      const remetente = smtp.from || smtp.user;
      const textoFinal = agendamento.mensagemTexto || `Prezado(a),\n\nSegue em anexo o relatório analítico institucional gerado automaticamente pelo sistema de Acompanhamento Orçamentário (PT no Senado).\n\nMódulo: ${moduloNome}\nTítulo: ${agendamento.titulo}\nData/Hora de Geração: ${agoraFormatada}\nArquivos Anexos: ${nomesArquivos}\n\n---\nLiderança do PT no Senado Federal`;
      const htmlCorpoFormatado = (agendamento.mensagemTexto || "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");

      await transporter.sendMail({
        from: `PT no Senado Federal <${remetente}>`,
        to: agendamento.destinatarios.join(', '),
        subject: assunto,
        text: textoFinal,
        html: `
          <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; line-height: 1.6;">
            <div style="background-color: #003366; padding: 16px 20px; border-radius: 6px 6px 0 0; color: #ffffff;">
              <h2 style="margin: 0; font-size: 18px; font-weight: bold;">Liderança do PT no Senado Federal</h2>
              <p style="margin: 4px 0 0 0; font-size: 13px; color: #cbd5e1;">Acompanhamento Orçamentário • Relatório Automático</p>
            </div>
            <div style="padding: 20px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 6px 6px; background-color: #ffffff;">
              <div style="font-size: 14px; color: #334155; line-height: 1.6; margin-bottom: 16px;">
                ${htmlCorpoFormatado || "<p>Prezado(a),</p><p>Segue em anexo o relatório analítico institucional gerado de forma autônoma e programada pelo servidor.</p>"}
              </div>
              <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; background-color: #f8fafc; border-radius: 6px; border: 1px solid #e2e8f0;">
                <tr><td style="padding: 6px 12px; color: #64748b; width: 140px;"><strong>Título:</strong></td><td style="padding: 6px 12px; color: #0f172a;">${agendamento.titulo}</td></tr>
                <tr><td style="padding: 6px 12px; color: #64748b;"><strong>Módulo:</strong></td><td style="padding: 6px 12px; color: #0f172a;">${moduloNome}</td></tr>
                <tr><td style="padding: 6px 12px; color: #64748b;"><strong>Data de Geração:</strong></td><td style="padding: 6px 12px; color: #0f172a;">${agoraFormatada} (Horário de Brasília)</td></tr>
                <tr><td style="padding: 6px 12px; color: #64748b;"><strong>Arquivos Anexos:</strong></td><td style="padding: 6px 12px; color: #0f172a;"><code>${nomesArquivos}</code></td></tr>
              </table>
              <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 12px; margin: 16px 0; font-size: 13px; color: #166534;">
                <strong>Instruções de Visualização:</strong> Baixe os arquivos anexos. O arquivo <code>.html</code> possui tabelas dinâmicas, gráficos e filtros interativos; o arquivo <code>.xlsx</code> pode ser editado no Microsoft Excel ou LibreOffice.
              </div>
              <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0; border-top: 1px solid #f1f5f9; padding-top: 12px;">
                Este e-mail foi disparado de forma 100% autônoma pelo servidor central da Liderança do PT no Senado.
              </p>
            </div>
          </div>
        `,
        attachments: anexos.map(a => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType
        }))
      });

      return {
        sucesso: true,
        mensagem: `E-mail enviado com sucesso via SMTP para ${agendamento.destinatarios.length} destinatário(s) (${anexos.length} anexo(s)).`,
        metodo: "SMTP"
      };
    } catch (errSmtp: any) {
      console.warn('[EmailSchedulerServer] Falha no envio via SMTP, tentando fallback para Gmail API:', errSmtp.message);
    }
  }

  // Prioridade 2: Gmail API com Token OAuth (somente se disponível e NÃO expirado)
  const tokenExpirado = Boolean(authConfigMemoria.gmailTokenExpiresAt && Date.now() >= authConfigMemoria.gmailTokenExpiresAt);
  if (tokenExpirado && authConfigMemoria.gmailAccessToken) {
    authConfigMemoria.gmailAccessToken = undefined;
    authConfigMemoria.gmailTokenExpiresAt = undefined;
    salvarAuthEmDisco();
  }

  const token = authConfigMemoria.gmailAccessToken;
  if (token) {
    try {
      console.log(`[EmailSchedulerServer] Enviando via Gmail API para: ${agendamento.destinatarios.join(', ')}`);
      const anexosFormatados = anexos.map(a => ({
        nome: a.filename,
        base64: Buffer.isBuffer(a.content) ? a.content.toString('base64') : encodeUtf8ToBase64(String(a.content)),
        mimeType: a.contentType
      }));

      const mime = construirMensagemMimeRfc2822({
        to: agendamento.destinatarios,
        subject: assunto,
        bodyText: agendamento.mensagemTexto,
        anexos: anexosFormatados
      }, authConfigMemoria.gmailSenderEmail);

      const rawBase64 = encodeUtf8ToBase64(mime);
      const rawBase64Url = base64UrlEncode(rawBase64);

      const resposta = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ raw: rawBase64Url })
      });

      if (!resposta.ok) {
        const erroJson = await resposta.json().catch(() => ({}));
        if (resposta.status === 401 || resposta.status === 403) {
          authConfigMemoria.gmailAccessToken = undefined;
          authConfigMemoria.gmailTokenExpiresAt = undefined;
          salvarAuthEmDisco();
        }
        throw new Error(erroJson?.error?.message || `Erro HTTP ${resposta.status}`);
      }

      return {
        sucesso: true,
        mensagem: `E-mail enviado com sucesso via Gmail API para ${agendamento.destinatarios.length} destinatário(s) (${anexos.length} anexo(s)).`,
        metodo: "GMAIL_API"
      };
    } catch (errGmail: any) {
      console.error('[EmailSchedulerServer] Falha no envio via Gmail API:', errGmail.message);
      throw new Error(`Sessão OAuth do Gmail expirada ou não autorizada (${errGmail.message}). Clique em "Autorizar Gmail" ou configure a aba "Servidor SMTP".`);
    }
  }

  throw new Error("Aguardando autorização do Gmail ou configuração da aba Servidor SMTP.");
}

/**
 * Dispara um agendamento imediatamente a partir do servidor (E-mail e/ou WhatsApp com anexos HTML e/ou Excel)
 */
export async function dispararAgendamentoServidor(
  id: string,
  origem: "MANUAL" | "AUTOMATICA" = "MANUAL"
): Promise<{ sucesso: boolean; mensagem: string; detalhes?: any }> {
  const inicioMs = Date.now();
  const agendamento = agendamentosMemoria.find(a => a.id === id);
  if (!agendamento) {
    return { sucesso: false, mensagem: `Agendamento com ID "${id}" não encontrado no servidor.` };
  }

  const canais = agendamento.canais && agendamento.canais.length > 0 ? agendamento.canais : (["EMAIL"] as CanalDisparo[]);
  const formatosAnexo = agendamento.formatosAnexo && agendamento.formatosAnexo.length > 0 ? agendamento.formatosAnexo : (["HTML"] as FormatoAnexo[]);

  try {
    console.log(`[EmailSchedulerServer] Iniciando disparo (${origem}) do agendamento "${agendamento.titulo}" [Canais: ${canais.join(", ")}, Formatos: ${formatosAnexo.join(", ")}]...`);

    // 1. Gera os relatórios conforme os formatos selecionados
    let nomeArquivoHtml = "";
    let conteudoHtml = "";
    let nomeArquivoExcel = "";
    let bufferExcel: Buffer | null = null;
    let totalItens = 0;

    if (formatosAnexo.includes("HTML")) {
      const resHtml = await gerarHtmlRelatorioServidor(agendamento);
      nomeArquivoHtml = resHtml.nomeArquivo;
      conteudoHtml = resHtml.conteudoHtml;
      totalItens = resHtml.totalRegistros;
    }

    if (formatosAnexo.includes("EXCEL")) {
      const resExcel = await gerarExcelRelatorioServidor(agendamento);
      nomeArquivoExcel = resExcel.nomeArquivo;
      bufferExcel = resExcel.buffer;
      if (totalItens === 0) totalItens = resExcel.totalRegistros;
    }

    const anexosEmail: Array<{ filename: string; content: Buffer | string; contentType: string }> = [];
    const anexosWhatsApp: AnexoDocumentoWhatsApp[] = [];

    if (nomeArquivoHtml && conteudoHtml) {
      anexosEmail.push({
        filename: nomeArquivoHtml,
        content: conteudoHtml,
        contentType: "text/html; charset=utf-8"
      });
      anexosWhatsApp.push({
        nome: nomeArquivoHtml,
        buffer: Buffer.from(conteudoHtml, "utf-8"),
        mimeType: "text/html"
      });
    }

    if (nomeArquivoExcel && bufferExcel) {
      anexosEmail.push({
        filename: nomeArquivoExcel,
        content: bufferExcel,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
      anexosWhatsApp.push({
        nome: nomeArquivoExcel,
        buffer: bufferExcel,
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
    }

    const resultadosCanais: string[] = [];
    const errosCanais: string[] = [];
    let metodoGeral = "";

    // 2. Disparo de E-mail se habilitado
    if (canais.includes("EMAIL")) {
      if (!agendamento.destinatarios || agendamento.destinatarios.length === 0) {
        errosCanais.push("Canal E-mail ativo mas nenhum e-mail cadastrado.");
      } else {
        try {
          const resEmail = await enviarEmailServidor(agendamento, anexosEmail);
          resultadosCanais.push(resEmail.mensagem);
          metodoGeral = resEmail.metodo;
        } catch (errEmail: any) {
          errosCanais.push(`Falha no E-mail: ${errEmail.message}`);
        }
      }
    }

    // 3. Disparo de WhatsApp se habilitado
    if (canais.includes("WHATSAPP")) {
      const telefones = (agendamento.telefones || []).filter(Boolean);
      if (telefones.length === 0) {
        errosCanais.push("Canal WhatsApp ativo mas nenhum telefone cadastrado.");
      } else {
        try {
          const resWhats = await enviarMensagemComAnexosWhatsApp({
            telefones,
            mensagemTexto: agendamento.mensagemTexto || `Prezado(a), segue em anexo o relatório analítico institucional (${agendamento.titulo}) gerado pelo sistema do PT no Senado.`,
            anexos: anexosWhatsApp,
            titulo: agendamento.titulo,
            modulo: agendamento.modulo,
            agendamentoId: agendamento.id
          });

          if (resWhats.sucesso) {
            resultadosCanais.push(`WhatsApp enviado para ${resWhats.totalEnviados} contato(s).`);
            metodoGeral = metodoGeral ? `${metodoGeral} + WHATSAPP` : "WHATSAPP";
          } else {
            errosCanais.push(`Falha no WhatsApp: ${resWhats.erros.join("; ")}`);
          }
        } catch (errWhats: any) {
          errosCanais.push(`Falha no WhatsApp: ${errWhats.message}`);
        }
      }
    }

    const houveSucesso = resultadosCanais.length > 0;
    const dataIso = new Date().toISOString();

    agendamento.ultimoEnvioEm = dataIso;
    agendamento.ultimoStatus = houveSucesso ? "sucesso" : "erro";
    agendamento.ultimoErro = errosCanais.join(" | ");
    agendamento.atualizadoEm = dataIso;
    salvarAgendamentosEmDisco();

    const logItem: LogDisparoEmail = {
      id: `log_${Date.now()}`,
      timestamp: dataIso,
      agendamentoId: agendamento.id,
      titulo: agendamento.titulo,
      modulo: agendamento.modulo,
      destinatarios: agendamento.destinatarios,
      status: houveSucesso ? "sucesso" : "erro",
      mensagem: houveSucesso 
        ? `${resultadosCanais.join(" • ")} (${totalItens} itens orçamentários, anexos: ${anexosEmail.map(a => a.filename).join(", ")})`
        : `Erro: ${errosCanais.join(" • ")}`,
      metodoEnvio: (metodoGeral || "DESCONHECIDO") as any,
      duracaoMs: Date.now() - inicioMs
    };
    logsDisparoMemoria.unshift(logItem);
    salvarLogsEmDisco();

    if (!houveSucesso) {
      return {
        sucesso: false,
        mensagem: `Erro ao enviar relatório agendado: ${errosCanais.join(" • ")}`
      };
    }

    return {
      sucesso: true,
      mensagem: `Relatório "${agendamento.titulo}" disparado com sucesso! [${resultadosCanais.join(" • ")}]`,
      detalhes: {
        anexos: anexosEmail.map(a => a.filename),
        totalItens,
        canais,
        duracaoMs: logItem.duracaoMs
      }
    };
  } catch (err: any) {
    const erroMsg = err?.message || String(err);
    console.error(`[EmailSchedulerServer] Erro no disparo do agendamento "${agendamento.titulo}":`, erroMsg);

    const dataIso = new Date().toISOString();
    agendamento.ultimoStatus = "erro";
    agendamento.ultimoErro = erroMsg;
    agendamento.atualizadoEm = dataIso;
    salvarAgendamentosEmDisco();

    return {
      sucesso: false,
      mensagem: `Erro no disparo do agendamento: ${erroMsg}`
    };
  }
}

/**
 * Loop de checagem periódico do servidor (executado a cada 30 segundos)
 */
export async function verificarDisparosServidor(): Promise<void> {
  const diaSemana = obterDiaSemanaBrasilia();
  const horarioAtual = obterHorarioBrasilia();
  ultimaVerificacaoTimestamp = new Date().toISOString();

  for (const ag of agendamentosMemoria) {
    if (!ag.ativo) continue;
    if (!ag.diasSemana.includes(diaSemana)) continue;
    if (ag.horario !== horarioAtual) continue;

    // Evita reenvio duplicado se já foi enviado há menos de 3 minutos
    if (ag.ultimoEnvioEm) {
      const ms = Date.now() - new Date(ag.ultimoEnvioEm).getTime();
      if (ms < 3 * 60 * 1000) {
        continue;
      }
    }

    console.log(`[EmailSchedulerServer] >>> DISPARO PROGRAMADO ATINGIDO: "${ag.titulo}" (${ag.modulo}) no horário ${horarioAtual} (Brasília) <<<`);
    // Dispara em background assíncrono para não travar o loop
    dispararAgendamentoServidor(ag.id, "AUTOMATICA").catch(err => {
      console.error(`[EmailSchedulerServer] Erro no disparo assíncrono:`, err);
    });
  }
}

/**
 * Inicia o serviço do agendador 24/7 no servidor Express
 */
export function iniciarAgendadorEmailServidor(): void {
  if (agendadorIniciado) return;
  carregarDadosDoDisco();
  agendadorIniciado = true;

  console.log(`[EmailSchedulerServer] Serviço de agendamento automático 24/7 iniciado no servidor Node.js.`);
  console.log(`[EmailSchedulerServer] Agendamentos cadastrados: ${agendamentosMemoria.length}`);
  console.log(`[EmailSchedulerServer] Horário atual de Brasília: ${obterHorarioBrasilia()} (Dia da semana: ${obterDiaSemanaBrasilia()})`);

  // Executa checagem a cada 30 segundos para precisão no minuto
  intervalTimer = setInterval(() => {
    verificarDisparosServidor().catch(e => {
      console.warn('[EmailSchedulerServer] Aviso na verificação:', e);
    });
  }, 30000);

  // Primeira checagem após 5 segundos da subida do servidor
  setTimeout(() => {
    verificarDisparosServidor().catch(() => {});
  }, 5000);
}

/**
 * Para o serviço caso necessário
 */
export function pararAgendadorEmailServidor(): void {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
  agendadorIniciado = false;
  console.log('[EmailSchedulerServer] Serviço de agendamento pausado.');
}

/**
 * Retorna status completo do agendador do servidor
 */
export function obterStatusSchedulerServidor(): any {
  const agoraBrasilia = obterHorarioBrasilia();
  const diaSemanaBrasilia = obterDiaSemanaBrasilia();
  const nomesDias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

  const proximoAgendamento = agendamentosMemoria
    .filter(a => a.ativo)
    .sort((a, b) => a.horario.localeCompare(b.horario))[0];

  return {
    servidorAtivo: true,
    agendadorIniciado,
    horarioAtualBrasilia: agoraBrasilia,
    diaSemanaAtualBrasilia: `${nomesDias[diaSemanaBrasilia]} (${diaSemanaBrasilia})`,
    ultimaVerificacaoTimestamp,
    totalAgendamentos: agendamentosMemoria.length,
    totalAtivos: agendamentosMemoria.filter(a => a.ativo).length,
    proximoAgendamento: proximoAgendamento ? {
      id: proximoAgendamento.id,
      titulo: proximoAgendamento.titulo,
      horario: proximoAgendamento.horario,
      modulo: proximoAgendamento.modulo
    } : null,
    autenticacao: {
      smtpConfigurado: Boolean(authConfigMemoria.smtpConfig?.user && authConfigMemoria.smtpConfig?.pass),
      smtpUser: authConfigMemoria.smtpConfig?.user || null,
      smtpHost: authConfigMemoria.smtpConfig?.host || null,
      gmailTokenAtivo: Boolean(authConfigMemoria.gmailAccessToken && (!authConfigMemoria.gmailTokenExpiresAt || authConfigMemoria.gmailTokenExpiresAt > Date.now())),
      gmailSenderEmail: authConfigMemoria.gmailSenderEmail || null,
      metodoRecomendado24h: Boolean(authConfigMemoria.smtpConfig?.user && authConfigMemoria.smtpConfig?.pass)
        ? "SMTP_ATIVO"
        : (authConfigMemoria.gmailAccessToken ? "GMAIL_TOKEN_ATIVO" : "PENDENTE_CONFIGURACAO")
    },
    ultimosLogs: logsDisparoMemoria.slice(0, 10)
  };
}
