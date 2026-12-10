import { StatusTableItem, defaultPlnStatusTable, defaultMpStatusTable } from "../data/defaultStatusTables";
import { db } from "../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

const STORAGE_KEY_PLN = "tabela_status_pln_v2";
const STORAGE_KEY_MP = "tabela_status_mp_v2";

export async function obterTabelaStatus(modulo: "PLN" | "MP"): Promise<StatusTableItem[]> {
  const key = modulo === "PLN" ? STORAGE_KEY_PLN : STORAGE_KEY_MP;
  const defaultTable = modulo === "PLN" ? defaultPlnStatusTable : defaultMpStatusTable;

  // 1. Tenta carregar do Firestore primeiro para garantir persistência sincronizada no provedor
  try {
    const docRef = doc(db, "bases_consolidadas", `tabela_status_${modulo.toLowerCase()}`);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data?.itens && Array.isArray(data.itens) && data.itens.length > 0) {
        localStorage.setItem(key, JSON.stringify(data.itens));
        return data.itens;
      }
    }
  } catch (err) {
    console.warn(`[statusTableService] Aviso ao carregar do Firestore (${modulo}):`, err);
  }

  // 2. Tenta carregar do localStorage
  try {
    const local = localStorage.getItem(key);
    if (local) {
      const parsed = JSON.parse(local);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn(`[statusTableService] Erro ao ler localStorage (${modulo}):`, err);
  }

  // 3. Fallback e inicialização com a tabela padrão fornecida
  try {
    localStorage.setItem(key, JSON.stringify(defaultTable));
    const docRef = doc(db, "bases_consolidadas", `tabela_status_${modulo.toLowerCase()}`);
    await setDoc(docRef, {
      modulo,
      itens: defaultTable,
      atualizadoEm: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn(`[statusTableService] Erro ao inicializar tabela padrão no provedor:`, err);
  }

  return defaultTable;
}

export async function salvarTabelaStatus(modulo: "PLN" | "MP", itens: StatusTableItem[]): Promise<void> {
  const key = modulo === "PLN" ? STORAGE_KEY_PLN : STORAGE_KEY_MP;
  try {
    localStorage.setItem(key, JSON.stringify(itens));
  } catch (err) {
    console.warn(`[statusTableService] Erro ao salvar localStorage (${modulo}):`, err);
  }

  try {
    const docRef = doc(db, "bases_consolidadas", `tabela_status_${modulo.toLowerCase()}`);
    await setDoc(docRef, {
      modulo,
      itens,
      atualizadoEm: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn(`[statusTableService] Aviso ao salvar no Firestore (${modulo}):`, err);
  }
}

/**
 * Verifica se um status oficial já existe na tabela correspondente.
 * Se não existir, insere automaticamente na tabela com Versão Curta vazia
 * e persiste no provedor (Firestore/localStorage).
 */
export async function registrarEObterVersaoCurta(modulo: "PLN" | "MP", statusOficial: string): Promise<string> {
  if (!statusOficial || !statusOficial.trim()) return "Em Tramitação";
  const statusLimpo = statusOficial.trim();

  const tabela = await obterTabelaStatus(modulo);
  
  const encontrado = tabela.find(item => item.status.trim().toLowerCase() === statusLimpo.toLowerCase());
  if (encontrado) {
    return encontrado.versaoCurta && encontrado.versaoCurta.trim() !== "" ? encontrado.versaoCurta : encontrado.status;
  }

  const novoId = `${modulo.toLowerCase()}_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const novoItem: StatusTableItem = {
    id: novoId,
    status: statusLimpo,
    versaoCurta: "", 
    fase: "Status Detectado Automaticamente"
  };

  tabela.push(novoItem);
  await salvarTabelaStatus(modulo, tabela);

  return statusLimpo;
}
