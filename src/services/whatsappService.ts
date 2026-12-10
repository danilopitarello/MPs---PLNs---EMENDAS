import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  updateDoc,
  onSnapshot,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { ContatoWhatsapp } from "../types/whatsapp";
import { normalizarTelefoneWhatsapp, formatarTelefoneVisual } from "../utils/whatsappFormatter";

const COLECAO_CONTATOS = "contatos_whatsapp";
const STORAGE_KEY_CONTATOS = "ptsenado_contatos_whatsapp_local";

function obterContatosLocais(): ContatoWhatsapp[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONTATOS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn("Erro ao ler contatos locais do WhatsApp:", err);
  }
  return [];
}

function salvarContatosLocais(contatos: ContatoWhatsapp[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CONTATOS, JSON.stringify(contatos));
  } catch (err) {
    console.warn("Erro ao salvar contatos locais do WhatsApp:", err);
  }
}

/**
 * Lista todos os contatos cadastrados (Firestore + fallback local)
 */
export async function listarContatosWhatsapp(): Promise<ContatoWhatsapp[]> {
  try {
    const colRef = collection(db, COLECAO_CONTATOS);
    const snap = await getDocs(colRef);
    const lista: ContatoWhatsapp[] = [];
    snap.forEach((d) => {
      lista.push(d.data() as ContatoWhatsapp);
    });

    if (lista.length > 0) {
      salvarContatosLocais(lista);
      return lista.sort((a, b) => a.nome.localeCompare(b.nome));
    }
  } catch (err) {
    console.warn("Falha ao buscar contatos no Firestore, usando fallback local:", err);
  }

  return obterContatosLocais().sort((a, b) => a.nome.localeCompare(b.nome));
}

/**
 * Escuta alterações em tempo real na coleção de contatos
 */
export function escutarContatosWhatsapp(
  callback: (contatos: ContatoWhatsapp[]) => void
): () => void {
  try {
    const colRef = collection(db, COLECAO_CONTATOS);
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const lista: ContatoWhatsapp[] = [];
        snapshot.forEach((d) => {
          lista.push(d.data() as ContatoWhatsapp);
        });
        if (lista.length > 0) {
          salvarContatosLocais(lista);
        }
        callback(lista.sort((a, b) => a.nome.localeCompare(b.nome)));
      },
      (error) => {
        console.warn("Aviso na escuta de contatos WhatsApp do Firestore:", error);
        callback(obterContatosLocais().sort((a, b) => a.nome.localeCompare(b.nome)));
      }
    );
    return unsubscribe;
  } catch (err) {
    console.warn("Erro ao inicializar snapshot de contatos WhatsApp:", err);
    callback(obterContatosLocais().sort((a, b) => a.nome.localeCompare(b.nome)));
    return () => {};
  }
}

/**
 * Salva ou atualiza um contato de WhatsApp
 */
export async function salvarContatoWhatsapp(
  dados: {
    id?: string;
    nome: string;
    telefone: string;
    setorNota?: string;
    ativo?: boolean;
    criadoPor?: string;
  }
): Promise<ContatoWhatsapp> {
  const telNormalizado = normalizarTelefoneWhatsapp(dados.telefone);
  const telVisual = formatarTelefoneVisual(dados.telefone);

  const agora = new Date().toISOString();
  const idFinal = dados.id || `ct_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const contatoFinal: ContatoWhatsapp = {
    id: idFinal,
    nome: dados.nome.trim(),
    telefone: telNormalizado,
    telefoneFormatado: telVisual,
    setorNota: dados.setorNota?.trim() || "",
    ativo: dados.ativo ?? true,
    criadoEm: agora,
    atualizadoEm: agora,
    criadoPor: dados.criadoPor || "",
  };

  // Atualiza cópia local imediatamente
  const locais = obterContatosLocais();
  const idx = locais.findIndex((c) => c.id === idFinal);
  if (idx >= 0) {
    contatoFinal.criadoEm = locais[idx].criadoEm || agora;
    locais[idx] = contatoFinal;
  } else {
    locais.push(contatoFinal);
  }
  salvarContatosLocais(locais);

  // Tenta persistir no Firestore
  try {
    const docRef = doc(db, COLECAO_CONTATOS, idFinal);
    await setDoc(docRef, contatoFinal, { merge: true });
  } catch (error) {
    console.warn("Aviso: Contato salvo localmente; falha ao sincronizar com Firestore:", error);
    try {
      handleFirestoreError(error, OperationType.WRITE, `${COLECAO_CONTATOS}/${idFinal}`);
    } catch {
      // mantém o fluxo sem travar a interface
    }
  }

  return contatoFinal;
}

/**
 * Exclui um contato de WhatsApp
 */
export async function excluirContatoWhatsapp(id: string): Promise<void> {
  // Remove do local
  const locais = obterContatosLocais().filter((c) => c.id !== id);
  salvarContatosLocais(locais);

  // Remove do Firestore
  try {
    const docRef = doc(db, COLECAO_CONTATOS, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.warn("Aviso ao remover contato do Firestore:", error);
  }
}

/**
 * Alterna status ativo/inativo de um contato
 */
export async function alternarStatusContatoWhatsapp(
  id: string,
  novoStatus: boolean
): Promise<void> {
  const locais = obterContatosLocais();
  const target = locais.find((c) => c.id === id);
  if (target) {
    target.ativo = novoStatus;
    target.atualizadoEm = new Date().toISOString();
    salvarContatosLocais(locais);
  }

  try {
    const docRef = doc(db, COLECAO_CONTATOS, id);
    await updateDoc(docRef, {
      ativo: novoStatus,
      atualizadoEm: new Date().toISOString(),
    });
  } catch (error) {
    console.warn("Aviso ao atualizar status no Firestore:", error);
  }
}
