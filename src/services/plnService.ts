/**
 * plnService: Serviço client-side para o módulo de Projetos de Lei do Congresso Nacional (PLNs).
 * Gerencia réplica local em localStorage, sincronização com backend e Firestore
 * com proteção contra sobrescrita por respostas degradadas.
 */

import { PLNRegistro, RespostaConsultaPLN } from "../types/pln";
import { salvarUltimaAtualizacaoPlns } from "../utils/periodoAtualizacaoUtils";
import { db } from "../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

const LOCAL_STORAGE_KEY_PREFIX = "plns";

/**
 * Calcula um índice de qualidade/riqueza dos metadados legislativos de uma lista de PLNs.
 * Usado para impedir que uma resposta degradada (ex.: sem relatores, sem leis, sem links)
 * sobrescreva dados completos já armazenados no localStorage ou no Firestore.
 */
export function calcularQualidadePlns(plns: PLNRegistro[]): number {
  if (!Array.isArray(plns) || plns.length === 0) return 0;
  let score = 0;
  for (const p of plns) {
    if (p.relatorNome && p.relatorNome.trim().length > 1) score += 3;
    if (p.linkRelatorio) score += 2;
    if (p.linkNotaInformativa || p.linkNotaTecnicaConorf) score += 2;
    if (p.convertidoLei || p.normaResultante) score += 3;
    if (p.aprovadoCMO || p.aprovadoCongresso) score += 1;
    if (p.dataInicioEmendas || p.dataFimEmendas) score += 1;
    const st = (p.statusOficial || "").toLowerCase();
    if (st && st !== "em tramitação no congresso nacional" && st !== "em tramitação na cmo") {
      score += 1;
    }
  }
  return score;
}

/**
 * Combina novos PLNs recebidos do servidor com dados anteriores mais ricos (se houver),
 * garantindo que campos já conhecidos (relator, links, prazos de emendas, norma gerada)
 * nunca sejam apagados por instabilidade temporária de uma API externa.
 */
export function mesclarPlnsPreservandoRiqueza(
  novos: PLNRegistro[],
  existentes: PLNRegistro[]
): { plns: PLNRegistro[]; preservouAnterior: boolean } {
  if (!existentes || existentes.length === 0) {
    return { plns: novos, preservouAnterior: false };
  }
  if (!novos || novos.length === 0) {
    return { plns: existentes, preservouAnterior: true };
  }

  const qualNova = calcularQualidadePlns(novos);
  const qualExistente = calcularQualidadePlns(existentes);

  // Se o payload novo veio completamente degradado frente ao existente, preserva o existente
  if (qualExistente > 0 && qualNova < qualExistente * 0.4) {
    return { plns: existentes, preservouAnterior: true };
  }

  const mapaExist = new Map<number, PLNRegistro>();
  for (const item of existentes) {
    mapaExist.set(item.numero, item);
  }

  const mesclados = novos.map(novo => {
    const ant = mapaExist.get(novo.numero);
    if (!ant) return novo;

    const temCodigoSenadoNovo = (novo.sourceUrls || []).some(u => u.includes("legis.senado.leg.br"));
    const temCodigoSenadoAntigo = (ant.sourceUrls || []).some(u => u.includes("legis.senado.leg.br"));

    return {
      ...novo,
      codigoMateria: temCodigoSenadoNovo
        ? novo.codigoMateria
        : temCodigoSenadoAntigo
          ? ant.codigoMateria
          : novo.codigoMateria,
      dataInicioEmendas: novo.dataInicioEmendas || ant.dataInicioEmendas,
      dataFimEmendas: novo.dataFimEmendas || ant.dataFimEmendas,
      emendasFase: novo.emendasFase || ant.emendasFase,
      relatorNome: novo.relatorNome || ant.relatorNome,
      relatorTratamento: novo.relatorTratamento || ant.relatorTratamento,
      relatorPartidoUf: novo.relatorPartidoUf || ant.relatorPartidoUf,
      dataDesignacaoRelator: novo.dataDesignacaoRelator || ant.dataDesignacaoRelator,
      linkRelatorio: novo.linkRelatorio || ant.linkRelatorio,
      linkNotaInformativa: novo.linkNotaInformativa || ant.linkNotaInformativa,
      linkNotaTecnicaConorf: novo.linkNotaTecnicaConorf || ant.linkNotaTecnicaConorf,
      normaResultante: novo.normaResultante || ant.normaResultante,
      dataPromulgacao: novo.dataPromulgacao || ant.dataPromulgacao,
      sourceUrls: Array.from(new Set([...(novo.sourceUrls || []), ...(ant.sourceUrls || [])]))
    };
  });

  return { plns: mesclados, preservouAnterior: false };
}

export function obterPlnsLocais(ano: number): { plns: PLNRegistro[]; updatedAt: string } | null {
  try {
    const version = localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:version`);
    if (version !== "2.8") {
      return null;
    }
    const dataStr = localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:data`);
    const updatedAt = localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:updatedAt`) || "";
    if (dataStr) {
      const plns = JSON.parse(dataStr);
      if (Array.isArray(plns)) {
        return { plns, updatedAt };
      }
    }
  } catch (err) {
    console.warn("[plnService] Erro ao ler cache local:", err);
  }
  return null;
}

export function salvarPlnsLocais(ano: number, plns: PLNRegistro[]): void {
  try {
    if (!Array.isArray(plns) || plns.length === 0) return;
    const existente = obterPlnsLocais(ano);
    if (existente && existente.plns.length > 0) {
      const qualNova = calcularQualidadePlns(plns);
      const qualAnt = calcularQualidadePlns(existente.plns);
      if (qualAnt > 0 && qualNova < qualAnt * 0.4) {
        console.warn("[plnService] Bloqueada sobrescrita degradada no cache local de PLNs.");
        return;
      }
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:data`, JSON.stringify(plns));
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:updatedAt`, nowIso);
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}:${ano}:version`, "2.8");
    salvarUltimaAtualizacaoPlns(nowMs);
  } catch (err) {
    console.warn("[plnService] Erro ao salvar cache local:", err);
  }
}

/**
 * Persiste a base consolidada de PLNs no provedor (Firestore)
 */
export async function salvarPlnsFirestore(ano: number, plns: PLNRegistro[]): Promise<void> {
  try {
    if (!Array.isArray(plns) || plns.length === 0) return;
    const qualNova = calcularQualidadePlns(plns);
    if (qualNova === 0) {
      console.warn("[plnService] Payload sem metadados legislativos — persistência no Firestore ignorada.");
      return;
    }

    const moduloId = `pln_${ano}`;
    const docRef = doc(db, "bases_consolidadas", moduloId);

    // Verifica se já existe base mais rica no Firestore antes de sobrescrever
    try {
      const snapAtual = await getDoc(docRef);
      if (snapAtual.exists()) {
        const rawAtual = snapAtual.data()?.dadosJson;
        if (rawAtual) {
          const parsedAtual = JSON.parse(rawAtual);
          if (Array.isArray(parsedAtual) && parsedAtual.length > 0) {
            const qualAtual = calcularQualidadePlns(parsedAtual);
            if (qualAtual > 0 && qualNova < qualAtual * 0.4) {
              console.warn("[plnService] Bloqueada sobrescrita degradada no Firestore de PLNs.");
              return;
            }
          }
        }
      }
    } catch (_) {}

    const ts = Date.now();
    const nowIso = new Date(ts).toISOString();

    await setDoc(docRef, {
      modulo: "PLN",
      ano,
      timestampCarga: ts,
      totalRegistros: plns.length,
      dadosJson: JSON.stringify(plns),
      atualizadoEm: nowIso
    }, { merge: true });

    // Atualiza status do job de sincronização no Firestore
    const jobRef = doc(db, "pln_sync_jobs", String(ano));
    await setDoc(jobRef, {
      ano,
      status: "SUCCESS",
      recordCount: plns.length,
      lastSuccessAt: nowIso
    }, { merge: true });
  } catch (err) {
    console.warn("[plnService] Aviso ao persistir PLNs no provedor Firestore:", err);
  }
}

/**
 * Recupera os PLNs armazenados na base no provedor (Firestore)
 */
export async function obterPlnsFirestore(ano: number): Promise<{ plns: PLNRegistro[]; updatedAt: string } | null> {
  try {
    const moduloId = `pln_${ano}`;
    const docRef = doc(db, "bases_consolidadas", moduloId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data?.dadosJson) {
        const plns = JSON.parse(data.dadosJson);
        if (Array.isArray(plns)) {
          return { plns, updatedAt: data.atualizadoEm || "" };
        }
      }
    }
  } catch (err) {
    console.warn("[plnService] Aviso ao recuperar PLNs do Firestore:", err);
  }
  return null;
}

export async function consultarPlnsApi(ano: number, forcar = false): Promise<RespostaConsultaPLN> {
  const url = `/api/pln/consultar?ano=${ano}${forcar ? "&forcar=true" : ""}`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Falha na requisição ao servidor (${resp.status} ${resp.statusText})`);
  }
  const data: RespostaConsultaPLN = await resp.json();
  if (data.sucesso && Array.isArray(data.plns) && data.plns.length > 0) {
    const cacheLocal = obterPlnsLocais(ano);
    const { plns: plnsConsolidados, preservouAnterior } = mesclarPlnsPreservandoRiqueza(
      data.plns,
      cacheLocal?.plns || []
    );
    data.plns = plnsConsolidados;
    data.total = plnsConsolidados.length;
    if (!preservouAnterior && calcularQualidadePlns(plnsConsolidados) > 0) {
      salvarPlnsLocais(ano, plnsConsolidados);
      salvarPlnsFirestore(ano, plnsConsolidados).catch(e => console.warn(e));
    }
  }
  return data;
}

export async function dispararSincronizacaoPln(ano: number): Promise<RespostaConsultaPLN> {
  const resp = await fetch("/api/pln/sincronizar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ano })
  });
  if (!resp.ok) {
    throw new Error(`Falha ao disparar sincronização (${resp.status})`);
  }
  const data: RespostaConsultaPLN = await resp.json();
  if (data.sucesso && Array.isArray(data.plns) && data.plns.length > 0) {
    const cacheLocal = obterPlnsLocais(ano);
    const { plns: plnsConsolidados, preservouAnterior } = mesclarPlnsPreservandoRiqueza(
      data.plns,
      cacheLocal?.plns || []
    );
    data.plns = plnsConsolidados;
    data.total = plnsConsolidados.length;
    if (!preservouAnterior && calcularQualidadePlns(plnsConsolidados) > 0) {
      salvarPlnsLocais(ano, plnsConsolidados);
      salvarPlnsFirestore(ano, plnsConsolidados).catch(e => console.warn(e));
    }
  }
  return data;
}
