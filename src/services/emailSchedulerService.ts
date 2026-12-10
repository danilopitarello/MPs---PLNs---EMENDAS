/**
 * Serviço de Gerenciamento e Execução de Agendamentos de Relatórios por E-mail
 * Armazena as configurações no Firestore e dispara os relatórios HTML via Gmail API.
 */

import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  deleteDoc, 
  updateDoc, 
  query, 
  orderBy,
  onSnapshot 
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { gerarHtmlRelatorioMps } from "../utils/exportHtmlMpReport";
import { gerarHtmlRelatorioEmendas } from "../utils/exportHtmlEmendasReport";
import { gerarHtmlRelatorioPlns } from "../utils/exportHtmlPlnReport";
import { gerarStringExcelPlns } from "../utils/exportPlnUtils";
import { PLNRegistro } from "../types/pln";
import { enviarEmailGmailComAnexoHtml } from "./gmailSenderService";
import { obterCopiaLocalBaseMps, filtrarBaseLocalMps } from "../utils/baseLocalMpsManager";
import { medidaAtendeTodosFiltros } from "../utils/filtroMpUtils";
import { fetchJson } from "../utils/apiClient";
import { RespostaConsultaEmendas } from "../types";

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

export const MENSAGEM_PADRAO_EMAIL = `Prezado(a),

Segue em anexo o relatório analítico institucional gerado automaticamente pelo sistema de Acompanhamento Orçamentário (PT no Senado Federal), de acordo com os filtros previamente configurados.

Para visualizar o relatório com gráficos, indicadores e tabelas interativas completas, baixe o arquivo HTML anexo e abra-o em qualquer navegador de internet.

Atenciosamente,
Liderança do PT no Senado Federal`;

export type CanalDisparo = "EMAIL" | "WHATSAPP";
export type FormatoAnexo = "HTML" | "EXCEL";

export interface AgendamentoRelatorioEmail {
  id: string;
  titulo: string;
  modulo: "mps" | "emendas" | "plns";
  canais?: CanalDisparo[];          // ["EMAIL"], ["WHATSAPP"] ou ambos (padrão: ["EMAIL"])
  formatosAnexo?: FormatoAnexo[];   // ["HTML"], ["EXCEL"] ou ambos (padrão: ["HTML"])
  destinatarios: string[];          // E-mails dos destinatários (quando EMAIL ativo)
  telefones?: string[];             // Telefones com DDD dos destinatários (quando WHATSAPP ativo)
  diasSemana: number[];             // 0 = Domingo, 1 = Segunda, 2 = Terça, 3 = Quarta, 4 = Quinta, 5 = Sexta, 6 = Sábado
  horario: string;                  // "HH:mm" (Horário de Brasília)
  filtros: FiltrosAgendamentoMp | FiltrosAgendamentoEmendas | FiltrosAgendamentoPln;
  mensagemTexto?: string;           // Mensagem personalizada do corpo
  ativo: boolean;
  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
  ultimoEnvioEm?: string;
  ultimoStatus?: "sucesso" | "erro" | "pendente";
  ultimoErro?: string;
}

const COLECAO_AGENDAMENTOS = "agendamentos_relatorios_email";
const CHAVE_STORAGE_AGENDAMENTOS = "ptsenado_agendamentos_relatorios_email";
const CHAVE_STORAGE_EXCLUIDOS = "ptsenado_agendamentos_removidos_ids";

/**
 * Remove recursivamente campos com valor undefined para atender à restrição rígida do Firestore
 */
function sanitizarPayloadFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(sanitizarPayloadFirestore);
  if (typeof obj === "object") {
    const res: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      if (obj[key] !== undefined) {
        res[key] = sanitizarPayloadFirestore(obj[key]);
      }
    }
    return res;
  }
  return obj;
}

/**
 * Obtém a lista de IDs explicitamente excluídos para evitar ressuscitação por cache ou listeners
 */
export function obterIdsRemovidos(): Set<string> {
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_EXCLUIDOS);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

/**
 * Registra um ID de agendamento na lista de excluídos
 */
export function registrarIdRemovido(id: string): void {
  try {
    const set = obterIdsRemovidos();
    set.add(id);
    localStorage.setItem(CHAVE_STORAGE_EXCLUIDOS, JSON.stringify(Array.from(set)));
  } catch (e) {
    console.warn("Aviso ao registrar ID removido:", e);
  }
}

/**
 * Remove um ID da lista de excluídos (usado ao recriar ou editar)
 */
export function limparIdRemovido(id: string): void {
  try {
    const set = obterIdsRemovidos();
    if (set.has(id)) {
      set.delete(id);
      localStorage.setItem(CHAVE_STORAGE_EXCLUIDOS, JSON.stringify(Array.from(set)));
    }
  } catch {}
}

/**
 * Deduplica uma lista de agendamentos por ID
 */
export function deduplicarAgendamentos(lista: AgendamentoRelatorioEmail[]): AgendamentoRelatorioEmail[] {
  const excluidos = obterIdsRemovidos();
  const mapa = new Map<string, AgendamentoRelatorioEmail>();

  for (const item of lista) {
    if (!item || !item.id || excluidos.has(item.id)) continue;
    if (!mapa.has(item.id)) {
      mapa.set(item.id, item);
    } else {
      const anterior = mapa.get(item.id)!;
      if ((item.atualizadoEm || "") > (anterior.atualizadoEm || "")) {
        mapa.set(item.id, item);
      }
    }
  }

  return Array.from(mapa.values());
}

export interface ResultadoVerificacaoDuplicidade {
  duplicado: boolean;
  motivo?: string;
  conflitante?: AgendamentoRelatorioEmail;
}

/**
 * Verifica se um agendamento novo ou editado possui duplicidade em relação aos já existentes:
 * - Mesmo módulo e título idêntico
 * - Mesmo módulo, mesmo horário, com dias da semana em comum e destinatários em comum
 */
export function verificarDuplicidadeAgendamento(
  novo: {
    id?: string;
    titulo: string;
    modulo: "mps" | "emendas" | "plns";
    destinatarios: string[];
    diasSemana: number[];
    horario: string;
    filtros?: any;
  },
  existentes: AgendamentoRelatorioEmail[]
): ResultadoVerificacaoDuplicidade {
  const idAtual = novo.id;
  const moduloAtual = novo.modulo;
  const horarioAtual = (novo.horario || "08:00").trim();
  const diasAtuais = novo.diasSemana || [];
  const destsAtuais = (novo.destinatarios || []).map(d => d.trim().toLowerCase()).filter(Boolean);
  const tituloAtual = (novo.titulo || "").trim().toLowerCase();

  const nomeModuloStr = moduloAtual === "mps" ? "Medidas Provisórias" : moduloAtual === "emendas" ? "Emendas Parlamentares" : "Projetos de Lei (PLN)";

  for (const item of existentes) {
    // Não comparar com o próprio item em caso de edição
    if (idAtual && item.id === idAtual) continue;

    // Apenas do mesmo módulo pode ser considerado conflito
    if (item.modulo !== moduloAtual) continue;

    // 1. Título idêntico no mesmo módulo
    if (tituloAtual && item.titulo && tituloAtual === item.titulo.trim().toLowerCase()) {
      return {
        duplicado: true,
        motivo: `Já existe um agendamento com o mesmo título ("${item.titulo}") cadastrado no módulo de ${nomeModuloStr}.`,
        conflitante: item
      };
    }

    // 2. Colisão de horário, sobreposição de dias da semana e sobreposição de destinatários
    const itemHorario = (item.horario || "").trim();
    if (horarioAtual === itemHorario) {
      const diasEmComum = diasAtuais.filter(d => (item.diasSemana || []).includes(d));
      if (diasEmComum.length > 0) {
        const itemDests = (item.destinatarios || []).map(d => d.trim().toLowerCase());
        const destsEmComum = destsAtuais.filter(d => itemDests.includes(d));

        if (destsEmComum.length > 0) {
          const nomesDias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
          const diasStr = diasEmComum.map(d => nomesDias[d] || String(d)).join(", ");
          return {
            duplicado: true,
            motivo: `Já existe um agendamento conflitante ("${item.titulo}") para envio de ${moduloAtual === "mps" ? "MPs" : "Emendas"} no mesmo horário (${horarioAtual}), nos mesmos dias (${diasStr}) para o(s) destinatário(s) em comum: ${destsEmComum.join(", ")}.`,
            conflitante: item
          };
        }
      }
    }
  }

  return { duplicado: false };
}

/**
 * Lê os agendamentos persistidos localmente
 */
export function obterAgendamentosLocais(): AgendamentoRelatorioEmail[] {
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_AGENDAMENTOS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const excluidos = obterIdsRemovidos();
    return parsed.filter(a => a && a.id && !excluidos.has(a.id));
  } catch (e) {
    return [];
  }
}

/**
 * Salva a lista de agendamentos localmente garantindo deduplicação
 */
export function salvarAgendamentosLocais(lista: AgendamentoRelatorioEmail[]): void {
  try {
    const deduplicada = deduplicarAgendamentos(lista);
    localStorage.setItem(CHAVE_STORAGE_AGENDAMENTOS, JSON.stringify(deduplicada));
  } catch (e) {
    console.warn("Aviso ao salvar agendamentos no armazenamento local:", e);
  }
}

/**
 * Salva ou atualiza uma regra de agendamento de e-mail no Firestore com garantia local
 */
export async function salvarAgendamentoNoFirestore(
  agendamento: Partial<AgendamentoRelatorioEmail> & { titulo: string; modulo: "mps" | "emendas" | "plns"; destinatarios: string[] }
): Promise<string> {
  const id = agendamento.id || `agendamento_${agendamento.modulo}_${Date.now()}`;

  // Se estiver sendo salvo, remove da lista de excluídos caso estivesse
  limparIdRemovido(id);

  // 0. Validação estrita de duplicidade
  const locaisExistentes = obterAgendamentosLocais();
  const checagem = verificarDuplicidadeAgendamento({
    id: agendamento.id,
    titulo: agendamento.titulo,
    modulo: agendamento.modulo,
    destinatarios: agendamento.destinatarios,
    diasSemana: agendamento.diasSemana || [1, 2, 3, 4, 5],
    horario: agendamento.horario || "08:00",
    filtros: agendamento.filtros
  }, locaisExistentes);

  if (checagem.duplicado) {
    throw new Error(checagem.motivo || "Agendamento duplicado detectado em relação a um agendamento já existente.");
  }

  const canais = agendamento.canais && agendamento.canais.length > 0 ? agendamento.canais : (["EMAIL"] as CanalDisparo[]);
  const formatosAnexo = agendamento.formatosAnexo && agendamento.formatosAnexo.length > 0 ? agendamento.formatosAnexo : (["HTML"] as FormatoAnexo[]);
  const telefones = (agendamento.telefones || []).map(t => t.trim()).filter(Boolean);

  const payloadLimpo: Record<string, any> = {
    id,
    titulo: agendamento.titulo.trim(),
    modulo: agendamento.modulo,
    canais,
    formatosAnexo,
    destinatarios: (agendamento.destinatarios || []).map(e => e.trim().toLowerCase()).filter(Boolean),
    telefones,
    diasSemana: agendamento.diasSemana && agendamento.diasSemana.length > 0 ? agendamento.diasSemana : [1, 2, 3, 4, 5],
    horario: agendamento.horario || "08:00",
    filtros: agendamento.filtros ? sanitizarPayloadFirestore(agendamento.filtros) : {},
    mensagemTexto: agendamento.mensagemTexto !== undefined ? agendamento.mensagemTexto : MENSAGEM_PADRAO_EMAIL,
    ativo: agendamento.ativo !== undefined ? agendamento.ativo : true,
    criadoPor: agendamento.criadoPor || "DaniloPitarello@gmail.com",
    criadoEm: agendamento.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
    ultimoStatus: agendamento.ultimoStatus || "pendente",
    ultimoErro: agendamento.ultimoErro || ""
  };

  if (agendamento.ultimoEnvioEm) {
    payloadLimpo.ultimoEnvioEm = agendamento.ultimoEnvioEm;
  }

  // 1. Salva imediatamente no espelho local para garantia absoluta contra falhas
  const listaLocal = obterAgendamentosLocais();
  const idx = listaLocal.findIndex(a => a.id === id);
  const itemFinal = payloadLimpo as AgendamentoRelatorioEmail;
  if (idx >= 0) {
    listaLocal[idx] = itemFinal;
  } else {
    listaLocal.unshift(itemFinal);
  }
  salvarAgendamentosLocais(listaLocal);

  // 2. Sincroniza com o Cloud Firestore
  try {
    const docRef = doc(db, COLECAO_AGENDAMENTOS, id);
    await setDoc(docRef, sanitizarPayloadFirestore(payloadLimpo), { merge: true });
  } catch (err) {
    console.warn("[Firestore] Aviso ao gravar agendamento na nuvem (mantido no armazenamento local):", err);
  }

  // 3. Sincroniza imediatamente com o Servidor Node.js para garantir execução 24/7 sem navegador
  try {
    await fetch("/api/agendamentos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(itemFinal)
    });
  } catch (errServer) {
    console.warn("[Servidor] Aviso ao sincronizar agendamento no servidor 24/7:", errServer);
  }

  return id;
}

/**
 * Lista todos os agendamentos cadastrados no Firestore mesclando com cópia local e servidor
 */
export async function listarAgendamentosDoFirestore(): Promise<AgendamentoRelatorioEmail[]> {
  const excluidos = obterIdsRemovidos();
  const locais = obterAgendamentosLocais();
  const listaNuvem: AgendamentoRelatorioEmail[] = [];
  const idsNaNuvem = new Set<string>();

  try {
    const colRef = collection(db, COLECAO_AGENDAMENTOS);
    const snap = await getDocs(colRef);
    snap.forEach(d => {
      const data = d.data() as AgendamentoRelatorioEmail;
      if (data && data.id && !excluidos.has(data.id)) {
        listaNuvem.push(data);
        idsNaNuvem.add(data.id);
      }
    });
  } catch (err) {
    console.warn("[Firestore] Aviso ao consultar agendamentos na nuvem, mesclando com cópia local:", err);
  }

  let agsServidor: AgendamentoRelatorioEmail[] = [];
  try {
    const respServidor = await fetch("/api/agendamentos");
    if (respServidor.ok) {
      const json = await respServidor.json();
      if (json && Array.isArray(json.agendamentos)) {
        agsServidor = json.agendamentos.filter((a: any) => a && a.id && !excluidos.has(a.id));
      }
    }
  } catch (errServ) {
    console.warn("[Servidor] Aviso ao obter agendamentos do servidor:", errServ);
  }

  // Mescla todas as 3 camadas (Firestore + localStorage + Servidor) preservando a versão mais recente de cada ID
  const listaConsolidada = deduplicarAgendamentos([...listaNuvem, ...locais, ...agsServidor]);
  listaConsolidada.sort((a, b) => (b.atualizadoEm || "").localeCompare(a.atualizadoEm || ""));
  salvarAgendamentosLocais(listaConsolidada);

  // Re-persiste no Firestore qualquer agendamento local/servidor que não estava na nuvem
  for (const item of listaConsolidada) {
    if (!idsNaNuvem.has(item.id)) {
      setDoc(doc(db, COLECAO_AGENDAMENTOS, item.id), sanitizarPayloadFirestore(item), { merge: true }).catch(() => {});
    }
  }

  // Mantém o servidor sincronizado com a base consolidada
  try {
    fetch("/api/agendamentos/sincronizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agendamentos: listaConsolidada })
    }).catch(() => {});
  } catch (_) {}

  return listaConsolidada;
}

/**
 * Registra um listener em tempo real para sincronizar a lista de agendamentos
 */
export function escutarAgendamentosFirestore(
  callback: (agendamentos: AgendamentoRelatorioEmail[]) => void
): () => void {
  // Dispara a lista local imediatamente para feedback instantâneo da interface
  const locaisIniciais = obterAgendamentosLocais();
  callback(deduplicarAgendamentos(locaisIniciais).sort((a, b) => (b.atualizadoEm || "").localeCompare(a.atualizadoEm || "")));

  try {
    const colRef = collection(db, COLECAO_AGENDAMENTOS);
    return onSnapshot(colRef, (snap) => {
      const excluidos = obterIdsRemovidos();
      const locaisAtuais = obterAgendamentosLocais();
      const listaNuvem: AgendamentoRelatorioEmail[] = [];
      const idsNaNuvem = new Set<string>();
      snap.forEach(d => {
        const item = d.data() as AgendamentoRelatorioEmail;
        if (item && item.id && !excluidos.has(item.id)) {
          listaNuvem.push(item);
          idsNaNuvem.add(item.id);
        }
      });

      // Mescla nuvem com locais (evita que uma coleção vazia na nuvem apague agendamentos locais não excluídos)
      const consolidada = deduplicarAgendamentos([...listaNuvem, ...locaisAtuais]).sort((a, b) =>
        (b.atualizadoEm || "").localeCompare(a.atualizadoEm || "")
      );
      salvarAgendamentosLocais(consolidada);
      callback(consolidada);

      // Re-sobe para o Firestore itens locais que ainda não constavam na nuvem
      for (const item of consolidada) {
        if (!idsNaNuvem.has(item.id)) {
          setDoc(doc(db, COLECAO_AGENDAMENTOS, item.id), sanitizarPayloadFirestore(item), { merge: true }).catch(() => {});
        }
      }

      // Sincroniza em segundo plano com o servidor central
      fetch("/api/agendamentos/sincronizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agendamentos: consolidada })
      }).catch(() => {});
    }, (err) => {
      console.warn("Aviso no listener de agendamentos, utilizando base local:", err);
      callback(deduplicarAgendamentos(obterAgendamentosLocais()));
    });
  } catch (err) {
    console.warn("Erro ao registrar ouvinte de agendamentos:", err);
    return () => {};
  }
}

/**
 * Exclui um agendamento do Firestore, do armazenamento local e do servidor
 */
export async function excluirAgendamentoDoFirestore(id: string): Promise<void> {
  // 1. Marca explicitamente na lista de excluídos para evitar ressuscitação
  registrarIdRemovido(id);

  // 2. Remove imediatamente do armazenamento local
  const listaLocal = obterAgendamentosLocais().filter(a => a.id !== id);
  salvarAgendamentosLocais(listaLocal);

  // 3. Exclui do Servidor Node.js
  try {
    await fetch(`/api/agendamentos/${id}`, { method: "DELETE" });
  } catch (errServer) {
    console.warn("[Servidor] Aviso ao excluir agendamento do servidor:", errServer);
  }

  // 4. Exclui do Cloud Firestore
  try {
    const docRef = doc(db, COLECAO_AGENDAMENTOS, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn("[Firestore] Aviso ao excluir agendamento da nuvem:", err);
  }
}

/**
 * Alterna o estado ativo/inativo de um agendamento no Firestore, no local e no servidor
 */
export async function alternarStatusAgendamentoNoFirestore(id: string, ativo: boolean): Promise<void> {
  const listaLocal = obterAgendamentosLocais();
  const item = listaLocal.find(a => a.id === id);
  if (item) {
    item.ativo = ativo;
    item.atualizadoEm = new Date().toISOString();
    salvarAgendamentosLocais(listaLocal);
  }

  // Sincroniza com servidor
  try {
    await fetch(`/api/agendamentos/${id}/toggle`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo })
    });
  } catch (errServer) {
    console.warn("[Servidor] Aviso ao alternar status no servidor:", errServer);
  }

  // Sincroniza com Firestore
  try {
    const docRef = doc(db, COLECAO_AGENDAMENTOS, id);
    await updateDoc(docRef, {
      ativo,
      atualizadoEm: new Date().toISOString()
    });
  } catch (err) {
    console.warn("[Firestore] Aviso ao alternar status do agendamento na nuvem:", err);
  }
}

/**
 * Notifica e sincroniza o token OAuth do Gmail com o servidor central 24/7
 */
export async function notificarTokenGmailAoServidor(token: string, email?: string): Promise<void> {
  if (!token) return;
  try {
    await fetch("/api/agendamentos/token-gmail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, email, expiresInSecs: 3600 })
    });
  } catch (err) {
    console.warn("Aviso ao sincronizar token Gmail com servidor:", err);
  }
}

/**
 * Obtém telemetria e status do agendador 24/7 em execução no servidor
 */
export async function obterStatusSchedulerServidor(): Promise<any> {
  try {
    const resp = await fetch("/api/agendamentos/status");
    if (resp.ok) {
      const json = await resp.json();
      return json?.status || null;
    }
  } catch (err) {
    console.warn("Aviso ao obter status do scheduler do servidor:", err);
  }
  return null;
}

/**
 * Dispara teste imediato de agendamento diretamente pelo servidor
 */
export async function dispararAgendamentoNoServidor(
  id: string,
  token?: string,
  email?: string
): Promise<{ sucesso: boolean; mensagem: string; detalhes?: any }> {
  try {
    const resp = await fetch(`/api/agendamentos/${id}/disparar-agora`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: token || undefined,
        email: email || undefined
      })
    });
    const json = await resp.json();
    return json;
  } catch (err: any) {
    return {
      sucesso: false,
      mensagem: `Falha ao acionar disparo no servidor: ${err.message}`
    };
  }
}

const CHAVE_STORAGE_SMTP_BACKUP = "ptsenado_config_smtp_backup";

/**
 * Salva credenciais SMTP no servidor, no localStorage e no Firestore para garantir disparos 24/7 mesmo após atualização do app
 */
export async function salvarConfigSmtpNoServidor(config: {
  host: string;
  port: number;
  user: string;
  pass: string;
  from?: string;
  ativo?: boolean;
}): Promise<{ sucesso: boolean; mensagem: string }> {
  let configParaPersistir = { ...config, atualizadoEm: new Date().toISOString() };
  try {
    const salvoAnterior = localStorage.getItem(CHAVE_STORAGE_SMTP_BACKUP);
    if (salvoAnterior && !config.pass) {
      const parsed = JSON.parse(salvoAnterior);
      if (parsed?.pass) {
        configParaPersistir.pass = parsed.pass;
      }
    }
    localStorage.setItem(CHAVE_STORAGE_SMTP_BACKUP, JSON.stringify(configParaPersistir));
  } catch (_) {}

  try {
    await setDoc(doc(db, "configuracoes_sistema", "smtp"), sanitizarPayloadFirestore(configParaPersistir), { merge: true });
  } catch (e) {
    console.warn("[Firestore] Aviso ao fazer backup de config SMTP:", e);
  }

  try {
    const resp = await fetch("/api/agendamentos/config-smtp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(configParaPersistir)
    });
    return await resp.json();
  } catch (err: any) {
    return { sucesso: false, mensagem: err.message };
  }
}

/**
 * Obtém dados de configuração SMTP salva (restaurando automaticamente do Firestore/localStorage se o servidor reiniciou)
 */
export async function obterConfigSmtpDoServidor(): Promise<any> {
  let configServidor: any = null;
  try {
    const resp = await fetch("/api/agendamentos/config-smtp");
    if (resp.ok) {
      const json = await resp.json();
      configServidor = json?.config || null;
    }
  } catch (_) {}

  if (configServidor && configServidor.temSenhaSalva && configServidor.user) {
    return configServidor;
  }

  // Tenta recuperar backup do localStorage ou Firestore caso o servidor tenha sido republicado
  let backup: any = null;
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_SMTP_BACKUP);
    if (raw) backup = JSON.parse(raw);
  } catch (_) {}

  if (!backup || !backup.pass) {
    try {
      const { getDoc: fbGetDoc } = await import("firebase/firestore");
      const snap = await fbGetDoc(doc(db, "configuracoes_sistema", "smtp"));
      if (snap.exists()) {
        backup = snap.data();
        if (backup) {
          try {
            localStorage.setItem(CHAVE_STORAGE_SMTP_BACKUP, JSON.stringify(backup));
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  if (backup && backup.user && backup.pass) {
    try {
      await fetch("/api/agendamentos/config-smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backup)
      });
    } catch (_) {}
    return {
      host: backup.host || "smtp.gmail.com",
      port: backup.port || 465,
      user: backup.user,
      from: backup.from || backup.user,
      ativo: backup.ativo !== false,
      temSenhaSalva: true
    };
  }

  return configServidor;
}

/**
 * Testa parâmetros de conexão SMTP
 */
export async function testarSmtpNoServidor(config: {
  host: string;
  port: number;
  user: string;
  pass: string;
}): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    const resp = await fetch("/api/agendamentos/testar-smtp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config)
    });
    return await resp.json();
  } catch (err: any) {
    return { sucesso: false, mensagem: err.message };
  }
}

/**
 * Registra no Firestore o status da última tentativa de envio
 */
export async function atualizarStatusDisparoNoFirestore(
  id: string,
  status: "sucesso" | "erro",
  erroMsg?: string
): Promise<void> {
  try {
    const docRef = doc(db, COLECAO_AGENDAMENTOS, id);
    const updateData: Record<string, any> = {
      ultimoStatus: status,
      atualizadoEm: new Date().toISOString()
    };
    if (status === "sucesso") {
      updateData.ultimoEnvioEm = new Date().toISOString();
      updateData.ultimoErro = "";
    } else {
      updateData.ultimoErro = erroMsg || "Falha no envio";
    }
    await updateDoc(docRef, updateData);
  } catch (err) {
    console.warn("Aviso ao registrar status de disparo no Firestore:", err);
  }
}

/**
 * Gera o documento HTML autônomo com base nos filtros do agendamento
 */
export async function gerarHtmlDoAgendamento(
  agendamento: AgendamentoRelatorioEmail
): Promise<{ nomeArquivo: string; conteudoHtml: string; totalRegistros: number; anexos?: any[] }> {
  const agora = new Date();
  const dataHojeStr = agora.toISOString().slice(0, 10);
  const horaStr = agora.toTimeString().slice(0, 5).replace(":", "h");

  if (agendamento.modulo === "mps") {
    const f = agendamento.filtros as FiltrosAgendamentoMp;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;

    // 1. Recupera base de MPs
    const baseLocal = obterCopiaLocalBaseMps();
    let listaMps = baseLocal?.dados?.medidas || [];

    if (listaMps.length === 0) {
      try {
        const resp = await fetchJson<any>("/api/siop/consultar", {
          method: "POST",
          body: JSON.stringify({
            ano: anoExercicio,
            incluirReabertas: f.incluirReabertas !== undefined ? f.incluirReabertas : true
          })
        });
        if (resp && Array.isArray(resp.medidas)) {
          listaMps = resp.medidas;
        }
      } catch (err) {
        console.warn("Falha ao consultar API SIOP para relatório:", err);
      }
    }

    // 2. Aplica os filtros configurados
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
      // Filtro de busca textual se houver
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
    const formatos = agendamento.formatosAnexo || ["HTML"];
    const anexos: any[] = [];
    if (formatos.includes("HTML")) {
      anexos.push({
        nome: nomeArquivo,
        conteudoHtml,
        mimeType: "text/html; charset=utf-8"
      });
    }
    if (formatos.includes("EXCEL")) {
      // Para MPs, caso Excel seja solicitado, podemos gerar formato CSV/Excel correspondente ou ignorar se não aplicável
    }

    return {
      nomeArquivo,
      conteudoHtml,
      totalRegistros: medidasFiltradas.length,
      anexos
    };
  } else if (agendamento.modulo === "plns") {
    const f = (agendamento.filtros || {}) as FiltrosAgendamentoPln;
    const anoExercicio = parseInt(f.ano || "2026", 10) || 2026;

    let listaPlns: PLNRegistro[] = [];
    try {
      const resp = await fetchJson<any>(`/api/pln/consultar?ano=${anoExercicio}`);
      if (resp && resp.sucesso && Array.isArray(resp.plns)) {
        listaPlns = resp.plns;
      }
    } catch (err) {
      console.warn("Falha ao consultar PLNs para relatório agendado:", err);
    }

    const plnsFiltrados = listaPlns.filter(p => {
      if (f.tipoCredito && f.tipoCredito !== "TODOS" && p.tipoCredito !== f.tipoCredito) return false;
      if (f.status && f.status !== "TODOS" && p.statusNormalizado !== f.status) return false;
      if (f.busca && f.busca.trim()) {
        const termo = f.busca.trim().toLowerCase();
        const texto = `PLN ${p.numero}/${p.anoApresentacao} ${p.ementa || ""} ${p.relatorNome || ""}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });

    const formatos = agendamento.formatosAnexo || ["HTML"];
    const anexos: any[] = [];
    let htmlPrincipal = "";
    let nomePrincipal = `Relatorio_PLNs_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;

    if (formatos.includes("HTML")) {
      const conteudoHtml = gerarHtmlRelatorioPlns(plnsFiltrados, anoExercicio);
      htmlPrincipal = conteudoHtml;
      nomePrincipal = `Relatorio_PLNs_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;
      anexos.push({
        nome: nomePrincipal,
        conteudoHtml,
        mimeType: "text/html; charset=utf-8"
      });
    }

    if (formatos.includes("EXCEL")) {
      const conteudoExcel = gerarStringExcelPlns(plnsFiltrados, anoExercicio);
      const nomeExcel = `PLNs_Congresso_Nacional_${anoExercicio}_${dataHojeStr}_${horaStr}.xls`;
      if (!htmlPrincipal) {
        htmlPrincipal = conteudoExcel;
        nomePrincipal = nomeExcel;
      }
      anexos.push({
        nome: nomeExcel,
        conteudoHtml: conteudoExcel,
        mimeType: "application/vnd.ms-excel; charset=utf-8"
      });
    }

    return {
      nomeArquivo: nomePrincipal,
      conteudoHtml: htmlPrincipal,
      totalRegistros: plnsFiltrados.length,
      anexos
    };
  } else {
    // Módulo Emendas Parlamentares
    const f = agendamento.filtros as FiltrosAgendamentoEmendas;
    const anoExercicio = f.anoExercicio || parseInt(f.filtroAno || "2026", 10) || 2026;

    let dadosEmendas: RespostaConsultaEmendas | null = null;
    try {
      dadosEmendas = await fetchJson<RespostaConsultaEmendas>("/api/emendas/consultar", {
        method: "POST",
        body: JSON.stringify({
          anoExercicio,
          casas: f.casas || ["SENADO", "CAMARA"],
          tiposAutor: f.tiposAutor || ["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"],
          tiposEmenda: f.tiposEmenda || ["RP6", "RP7", "RP8"],
          partido: f.partido || "TODOS",
          autor: f.autor || "TODOS",
          orgao: f.orgao || "TODOS",
          acao: f.acao || "TODAS",
          municipio: f.municipio || "TODOS",
          busca: f.busca || ""
        })
      });
    } catch (err) {
      console.warn("Falha ao consultar API de Emendas para relatório:", err);
    }

    const senadores = dadosEmendas?.senadores || [];
    const conteudoHtml = gerarHtmlRelatorioEmendas(dadosEmendas || { senadores: [] }, anoExercicio);
    const nomeArquivo = `Relatorio_Emendas_${anoExercicio}_${dataHojeStr}_${horaStr}.html`;
    const formatos = agendamento.formatosAnexo || ["HTML"];
    const anexos: any[] = [];
    if (formatos.includes("HTML")) {
      anexos.push({
        nome: nomeArquivo,
        conteudoHtml,
        mimeType: "text/html; charset=utf-8"
      });
    }

    return {
      nomeArquivo,
      conteudoHtml,
      totalRegistros: senadores.length,
      anexos
    };
  }
}

/**
 * Executa o disparo do relatório agendado via Gmail API
 */
export async function executarDisparoAgendamento(
  agendamento: AgendamentoRelatorioEmail,
  accessToken: string,
  emailRemetente?: string
): Promise<{ sucesso: boolean; mensagem: string; detalhes?: any }> {
  try {
    if (!agendamento.destinatarios || agendamento.destinatarios.length === 0) {
      throw new Error("Agendamento sem destinatários configurados.");
    }

    // 1. Gera o arquivo HTML/Excel com base nos filtros
    const resGeracao = await gerarHtmlDoAgendamento(agendamento);

    // 2. Assunto e corpo do e-mail
    const moduloNome = agendamento.modulo === "mps" 
      ? "Medidas Provisórias" 
      : agendamento.modulo === "emendas" 
      ? "Emendas Parlamentares" 
      : "Projetos de Lei do Congresso (PLN)";
    const assunto = `[Relatório Automático] ${agendamento.titulo} - ${moduloNome} (${resGeracao.totalRegistros} itens)`;

    // 3. Dispara via Gmail API
    const resultadoEnvio = await enviarEmailGmailComAnexoHtml({
      to: agendamento.destinatarios,
      subject: assunto,
      bodyText: agendamento.mensagemTexto || MENSAGEM_PADRAO_EMAIL,
      nomeAnexo: resGeracao.nomeArquivo,
      conteudoHtmlAnexo: resGeracao.conteudoHtml,
      anexos: (resGeracao as any).anexos
    }, accessToken, emailRemetente);

    // 4. Atualiza o status no Firestore
    await atualizarStatusDisparoNoFirestore(agendamento.id, "sucesso");

    return {
      sucesso: true,
      mensagem: `Relatório "${resGeracao.nomeArquivo}" enviado com sucesso para ${agendamento.destinatarios.length} destinatário(s).`,
      detalhes: resultadoEnvio
    };
  } catch (err: any) {
    const msgErro = err?.message || String(err);
    await atualizarStatusDisparoNoFirestore(agendamento.id, "erro", msgErro);
    return {
      sucesso: false,
      mensagem: `Falha no envio: ${msgErro}`
    };
  }
}

/**
 * Obtém o dia da semana atual no horário de Brasília (0=Dom, 1=Seg, ..., 6=Sáb)
 */
export function obterDiaSemanaBrasilia(): number {
  const agora = new Date();
  const dataBr = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  return dataBr.getDay();
}

/**
 * Obtém a hora e minuto atual no horário de Brasília no formato "HH:mm"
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
 * Valida se um agendamento deve ser disparado neste momento
 */
export function agendamentoDeveDispararAgora(
  agendamento: AgendamentoRelatorioEmail,
  diaSemanaAtual: number,
  horarioAtual: string
): boolean {
  if (!agendamento.ativo) return false;
  if (!agendamento.diasSemana.includes(diaSemanaAtual)) return false;
  if (agendamento.horario !== horarioAtual) return false;

  // Evita reenvio duplicado dentro do mesmo minuto ou intervalo de 5 minutos
  if (agendamento.ultimoEnvioEm) {
    const ultimoEnvio = new Date(agendamento.ultimoEnvioEm).getTime();
    const agora = Date.now();
    const decorridoMinutos = (agora - ultimoEnvio) / (1000 * 60);
    if (decorridoMinutos < 3) {
      return false;
    }
  }

  return true;
}
