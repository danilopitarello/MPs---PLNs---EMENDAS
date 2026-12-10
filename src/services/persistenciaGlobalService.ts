/**
 * Serviço de Persistência Multi-Camada (Cloud Firestore + localStorage + Servidor Node.js)
 * Garante que em qualquer atualização ou republicação do aplicativo:
 * 1. Agendamentos de envio de e-mails e configurações SMTP não sejam perdidos;
 * 2. Usuários cadastrados e administradores secundários sejam preservados e restaurados no servidor;
 * 3. Preferências individuais dos usuários e configurações globais do sistema sejam mantidas.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  listarAgendamentosDoFirestore,
  obterConfigSmtpDoServidor
} from "./emailSchedulerService";
import { EMAILS_ADMIN_PRINCIPAL } from "../utils/googleAuthUtils";

export interface UsuarioCadastradoPersistente {
  id: string;
  email: string;
  nome: string;
  nivelAcesso: "usuario" | "administrador" | "master";
  criadoEm: string;
  criadoPor: string;
  status: "ativo" | "inativo";
  origem: "google" | "cadastro";
  fotoUrl?: string;
  ultimoAcessoEm?: string;
}

const COLECAO_USUARIOS_SISTEMA = "usuarios_sistema";
const CHAVE_STORAGE_USUARIOS_BACKUP = "ptsenado_usuarios_cadastrados_backup";
const CHAVE_STORAGE_USUARIOS_REMOVIDOS = "ptsenado_usuarios_removidos_ids";

// Chaves de preferências individuais e configurações do sistema no localStorage
const CHAVES_PREFERENCIAS_USUARIO = [
  "siop_pref_anoCorrente",
  "siop_pref_incluirReabertas",
  "siop_pref_valorTotal",
  "siop_pref_abaAtiva",
  "siop_pref_busca",
  "siop_pref_filtroAtributo",
  "siop_pref_filtroValorAtributo",
  "siop_pref_filtroTipoCredito",
  "siop_pref_filtroStatus",
  "siop_pref_filtroReabertura",
  "ptsenado_historico_emails"
];

const CHAVES_CONFIGURACOES_GLOBAIS = [
  "painel_orcamento_mps_reabertas_customizadas",
  "painel_orcamento_config_inicial_emendas",
  "painel_orcamento_config_inicial_mps",
  "app_config_atualizacao_bases",
  "portal_transparencia_chave_api",
  "siop_status_custom_mapping_v2",
  "senado_situacoes_ativas_mp_v2",
  "senado_situacoes_data_consulta_v2",
  "senado_mps_marcadores_status_v3",
  "ptsenado_config_smtp_backup",
  "ptsenado_agendamentos_relatorios_email"
];

function sanitizarIdDocumento(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
}

function sanitizarObjetoFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(sanitizarObjetoFirestore);
  if (typeof obj === "object") {
    const res: Record<string, any> = {};
    for (const k of Object.keys(obj)) {
      if (obj[k] !== undefined) {
        res[k] = sanitizarObjetoFirestore(obj[k]);
      }
    }
    return res;
  }
  return obj;
}

export function obterIdsUsuariosRemovidos(): Set<string> {
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_USUARIOS_REMOVIDOS);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function registrarUsuarioRemovidoLocal(id: string, email?: string): void {
  try {
    const set = obterIdsUsuariosRemovidos();
    if (id) set.add(id);
    if (email) set.add(email.trim().toLowerCase());
    localStorage.setItem(CHAVE_STORAGE_USUARIOS_REMOVIDOS, JSON.stringify(Array.from(set)));
  } catch {}
}

export function limparUsuarioRemovidoLocal(id?: string, email?: string): void {
  try {
    const set = obterIdsUsuariosRemovidos();
    if (id) set.delete(id);
    if (email) set.delete(email.trim().toLowerCase());
    localStorage.setItem(CHAVE_STORAGE_USUARIOS_REMOVIDOS, JSON.stringify(Array.from(set)));
  } catch {}
}

export function obterUsuariosBackupLocal(): UsuarioCadastradoPersistente[] {
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_USUARIOS_BACKUP);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const removidos = obterIdsUsuariosRemovidos();
    return parsed.filter(
      (u: UsuarioCadastradoPersistente) =>
        u &&
        u.email &&
        !removidos.has(u.id) &&
        !removidos.has(u.email.trim().toLowerCase())
    );
  } catch {
    return [];
  }
}

export function salvarUsuariosBackupLocal(usuarios: UsuarioCadastradoPersistente[]): void {
  try {
    const removidos = obterIdsUsuariosRemovidos();
    const filtrados = usuarios.filter(
      u =>
        u &&
        u.email &&
        !removidos.has(u.id) &&
        !removidos.has(u.email.trim().toLowerCase())
    );
    localStorage.setItem(CHAVE_STORAGE_USUARIOS_BACKUP, JSON.stringify(filtrados));
  } catch (e) {
    console.warn("Aviso ao salvar backup local de usuários:", e);
  }
}

/**
 * Salva ou atualiza um único usuário no backup local e no Cloud Firestore
 */
export async function persistirUsuarioNoProvedorELocal(usuario: UsuarioCadastradoPersistente): Promise<void> {
  if (!usuario || !usuario.email) return;
  const emailLower = usuario.email.trim().toLowerCase();
  if (emailLower === "visitante@ptsenado.leg.br") return;

  limparUsuarioRemovidoLocal(usuario.id, emailLower);

  const ehMaster = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLower);
  const itemNormalizado: UsuarioCadastradoPersistente = {
    ...usuario,
    id: usuario.id || `usr_${sanitizarIdDocumento(emailLower)}`,
    email: emailLower,
    nivelAcesso: ehMaster ? "master" : usuario.nivelAcesso || "usuario",
    status: usuario.status || "ativo",
    origem: usuario.origem || "google",
    criadoEm: usuario.criadoEm || new Date().toISOString(),
    criadoPor: usuario.criadoPor || "sistema"
  };

  const locais = obterUsuariosBackupLocal();
  const idx = locais.findIndex(u => u.email.trim().toLowerCase() === emailLower || u.id === itemNormalizado.id);
  if (idx >= 0) {
    locais[idx] = itemNormalizado;
  } else {
    locais.push(itemNormalizado);
  }
  salvarUsuariosBackupLocal(locais);

  try {
    const docId = sanitizarIdDocumento(emailLower);
    await setDoc(
      doc(db, COLECAO_USUARIOS_SISTEMA, docId),
      sanitizarObjetoFirestore(itemNormalizado),
      { merge: true }
    );
  } catch (e) {
    console.warn("[Firestore] Aviso ao persistir usuário em usuarios_sistema:", e);
  }
}

/**
 * Remove um usuário do backup local e do Cloud Firestore
 */
export async function removerUsuarioDoProvedorELocal(id: string, email?: string): Promise<void> {
  registrarUsuarioRemovidoLocal(id, email);
  const emailLower = email?.trim().toLowerCase();
  const locais = obterUsuariosBackupLocal().filter(
    u => u.id !== id && (!emailLower || u.email.trim().toLowerCase() !== emailLower)
  );
  salvarUsuariosBackupLocal(locais);

  try {
    if (emailLower) {
      await deleteDoc(doc(db, COLECAO_USUARIOS_SISTEMA, sanitizarIdDocumento(emailLower)));
    }
    if (id) {
      await deleteDoc(doc(db, COLECAO_USUARIOS_SISTEMA, sanitizarIdDocumento(id)));
    }
  } catch (e) {
    console.warn("[Firestore] Aviso ao remover usuário de usuarios_sistema:", e);
  }
}

/**
 * Sincroniza bidirecionalmente a lista de usuários cadastrados entre:
 * Cloud Firestore (usuarios_sistema) ↔ localStorage ↔ Servidor Node.js (/api/admin/usuarios/sincronizar)
 */
export async function sincronizarUsuariosCadastradosGlobal(): Promise<UsuarioCadastradoPersistente[]> {
  const removidos = obterIdsUsuariosRemovidos();
  const locais = obterUsuariosBackupLocal();
  const nuvem: UsuarioCadastradoPersistente[] = [];
  const emailsNaNuvem = new Set<string>();

  try {
    const snap = await getDocs(collection(db, COLECAO_USUARIOS_SISTEMA));
    snap.forEach(d => {
      const data = d.data() as UsuarioCadastradoPersistente;
      if (
        data &&
        data.email &&
        !removidos.has(data.id) &&
        !removidos.has(data.email.trim().toLowerCase())
      ) {
        nuvem.push(data);
        emailsNaNuvem.add(data.email.trim().toLowerCase());
      }
    });
  } catch (e) {
    console.warn("[Firestore] Aviso ao ler usuarios_sistema:", e);
  }

  // Mescla nuvem e local por e-mail
  const mapa = new Map<string, UsuarioCadastradoPersistente>();
  for (const item of [...locais, ...nuvem]) {
    if (!item || !item.email) continue;
    const emailKey = item.email.trim().toLowerCase();
    if (emailKey === "visitante@ptsenado.leg.br") continue;
    if (removidos.has(item.id) || removidos.has(emailKey)) continue;

    const ehMaster = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailKey);
    const existente = mapa.get(emailKey);
    if (!existente) {
      mapa.set(emailKey, {
        ...item,
        email: emailKey,
        nivelAcesso: ehMaster ? "master" : item.nivelAcesso || "usuario"
      });
    } else {
      const nivelMaisAlto =
        ehMaster
          ? "master"
          : item.nivelAcesso === "administrador" || existente.nivelAcesso === "administrador"
          ? "administrador"
          : "usuario";
      mapa.set(emailKey, {
        ...existente,
        ...item,
        email: emailKey,
        nivelAcesso: nivelMaisAlto
      });
    }
  }

  let listaConsolidada = Array.from(mapa.values());

  // Envia para o servidor Node.js para hidratar /server/data/usuariosCadastrados.json
  try {
    const resp = await fetch("/api/admin/usuarios/sincronizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usuarios: listaConsolidada,
        idsRemovidos: Array.from(removidos)
      })
    });
    if (resp.ok) {
      const json = await resp.json();
      if (json?.sucesso && Array.isArray(json.usuarios)) {
        listaConsolidada = json.usuarios.filter(
          (u: UsuarioCadastradoPersistente) =>
            u &&
            u.email &&
            !removidos.has(u.id) &&
            !removidos.has(u.email.trim().toLowerCase())
        );
      }
    }
  } catch (e) {
    console.warn("[Servidor] Aviso ao sincronizar usuários com o servidor:", e);
  }

  salvarUsuariosBackupLocal(listaConsolidada);

  // Garante que todos os usuários consolidados estejam gravados no Firestore
  for (const u of listaConsolidada) {
    const emailKey = u.email.trim().toLowerCase();
    if (!emailsNaNuvem.has(emailKey)) {
      const docId = sanitizarIdDocumento(emailKey);
      setDoc(doc(db, COLECAO_USUARIOS_SISTEMA, docId), sanitizarObjetoFirestore(u), { merge: true }).catch(() => {});
    }
  }

  return listaConsolidada;
}

/**
 * Salva as preferências atuais do localStorage no Cloud Firestore (por usuário e configurações globais)
 */
export async function salvarPreferenciasEConfiguracoesNoProvedor(emailUsuario?: string): Promise<void> {
  try {
    const payloadGlobal: Record<string, string> = {};
    for (const chave of CHAVES_CONFIGURACOES_GLOBAIS) {
      const val = localStorage.getItem(chave);
      if (val !== null) {
        payloadGlobal[chave] = val;
      }
    }

    if (Object.keys(payloadGlobal).length > 0) {
      await setDoc(
        doc(db, "configuracoes_sistema", "global"),
        {
          chaves: payloadGlobal,
          atualizadoEm: new Date().toISOString()
        },
        { merge: true }
      );
    }

    const emailKey =
      emailUsuario && emailUsuario.trim().toLowerCase() !== "visitante@ptsenado.leg.br"
        ? sanitizarIdDocumento(emailUsuario)
        : "padrao";

    const payloadUsuario: Record<string, string> = {};
    for (const chave of CHAVES_PREFERENCIAS_USUARIO) {
      const val = localStorage.getItem(chave);
      if (val !== null) {
        payloadUsuario[chave] = val;
      }
    }

    if (Object.keys(payloadUsuario).length > 0) {
      await setDoc(
        doc(db, "preferencias_usuarios", emailKey),
        {
          email: emailUsuario || "padrao",
          preferencias: payloadUsuario,
          atualizadoEm: new Date().toISOString()
        },
        { merge: true }
      );
    }
  } catch (e) {
    console.warn("[Persistência] Aviso ao salvar preferências no provedor:", e);
  }
}

/**
 * Restaura preferências do usuário e configurações globais a partir do Cloud Firestore
 * caso o armazenamento local esteja vazio (ex.: após atualização/mudança de instância)
 * e faz o backup inverso das chaves locais já existentes para o provedor.
 */
export async function restaurarESincronizarPreferenciasDoProvedor(
  emailUsuario?: string
): Promise<Record<string, string>> {
  const restauradas: Record<string, string> = {};

  try {
    // 1. Configurações globais do sistema
    const snapGlobal = await getDoc(doc(db, "configuracoes_sistema", "global"));
    if (snapGlobal.exists()) {
      const chavesNuvem = snapGlobal.data()?.chaves as Record<string, string> | undefined;
      if (chavesNuvem && typeof chavesNuvem === "object") {
        for (const chave of CHAVES_CONFIGURACOES_GLOBAIS) {
          const valorNuvem = chavesNuvem[chave];
          const valorLocal = localStorage.getItem(chave);
          if (valorNuvem !== undefined && valorNuvem !== null && valorLocal === null) {
            localStorage.setItem(chave, valorNuvem);
            restauradas[chave] = valorNuvem;
          }
        }
      }
    }

    // 2. Preferências individuais do usuário
    const emailKey =
      emailUsuario && emailUsuario.trim().toLowerCase() !== "visitante@ptsenado.leg.br"
        ? sanitizarIdDocumento(emailUsuario)
        : "padrao";

    const snapUser = await getDoc(doc(db, "preferencias_usuarios", emailKey));
    if (snapUser.exists()) {
      const prefsNuvem = snapUser.data()?.preferencias as Record<string, string> | undefined;
      if (prefsNuvem && typeof prefsNuvem === "object") {
        for (const chave of CHAVES_PREFERENCIAS_USUARIO) {
          const valorNuvem = prefsNuvem[chave];
          const valorLocal = localStorage.getItem(chave);
          if (valorNuvem !== undefined && valorNuvem !== null && valorLocal === null) {
            localStorage.setItem(chave, valorNuvem);
            restauradas[chave] = valorNuvem;
          }
        }
      }
    }

    // 3. Salva o estado consolidado atual de volta no provedor para manter backup sempre em dia
    await salvarPreferenciasEConfiguracoesNoProvedor(emailUsuario);
  } catch (e) {
    console.warn("[Persistência] Aviso ao restaurar preferências do provedor:", e);
  }

  return restauradas;
}

/**
 * Executa a sincronização completa de inicialização do aplicativo:
 * - Restaura e sincroniza usuários cadastrados e administradores
 * - Restaura e sincroniza agendamentos de e-mails e credenciais SMTP no servidor 24/7
 * - Restaura e sincroniza preferências dos usuários e configurações do sistema
 */
export async function inicializarPersistenciaGlobalApp(emailUsuario?: string): Promise<void> {
  await Promise.allSettled([
    sincronizarUsuariosCadastradosGlobal(),
    listarAgendamentosDoFirestore(),
    obterConfigSmtpDoServidor(),
    restaurarESincronizarPreferenciasDoProvedor(emailUsuario)
  ]);
}
