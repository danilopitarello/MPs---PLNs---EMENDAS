import { PLNRegistro } from "../types/pln";

export interface StatusPlnInfo {
  linha1: string;
  linha2: string;
  textoCurto: string;
  tipo: "sucesso" | "destaque" | "aprovado" | "tramitacao";
  fase?: string;
}

export function estaEmFaseEmendas(pln: PLNRegistro): boolean {
  if (pln.emendasFase === "V") return true;
  const stLower = (pln.statusOficial || "").toLowerCase();
  if (
    stLower.includes("emenda") || 
    stLower.includes("recebimento") || 
    stLower.includes("apresentação") ||
    stLower.includes("apresentacao")
  ) {
    return true;
  }
  return false;
}

export function temRelatorDesignado(pln: PLNRegistro): boolean {
  if (!pln.relatorNome) return false;
  const r = pln.relatorNome.trim().toLowerCase();
  if (
    r.length === 0 || 
    r === "—" || 
    r.includes("aguardando") || 
    r.includes("sem relator") || 
    r.includes("não designado") || 
    r.includes("nao designado") ||
    r.includes("pendente")
  ) {
    return false;
  }
  return true;
}

export function obterVersaoCurtaCadastrada(statusOficial: string): string {
  if (!statusOficial) return "Em Tramitação";
  const trimmed = statusOficial.trim();
  try {
    const local = localStorage.getItem("tabela_status_pln_v1");
    if (local) {
      const items = JSON.parse(local);
      const match = items.find((i: any) => i.status.trim().toLowerCase() === trimmed.toLowerCase());
      if (match && match.versaoCurta && match.versaoCurta.trim() !== "") {
        return match.versaoCurta;
      }
    }
  } catch {}

  try {
    const local = localStorage.getItem("tabela_status_pln_v1");
    let items = local ? JSON.parse(local) : [];
    if (!items.some((i: any) => i.status.trim().toLowerCase() === trimmed.toLowerCase())) {
      items.push({
        id: `auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        status: trimmed,
        versaoCurta: "",
        fase: "Detectado Automaticamente"
      });
      localStorage.setItem("tabela_status_pln_v1", JSON.stringify(items));
    }
  } catch {}

  return trimmed;
}

export function obterFaseCadastrada(statusOficial: string): string {
  if (!statusOficial) return "Tramitação";
  const trimmed = statusOficial.trim();
  try {
    const local = localStorage.getItem("tabela_status_pln_v1");
    if (local) {
      const items = JSON.parse(local);
      const match = items.find((i: any) => i.status.trim().toLowerCase() === trimmed.toLowerCase());
      if (match && match.fase && match.fase.trim() !== "") {
        return match.fase.replace(/^Fase\s*\d+\s*[:\-]\s*/i, "").trim();
      }
    }
  } catch {}
  return "Tramitação";
}

export function obterStatusPln(pln: PLNRegistro): StatusPlnInfo {
  const fase = obterFaseCadastrada(pln.statusOficial);
  const statusOficial = pln.statusOficial || "Em tramitação na Comissão Mista de Orçamento (CMO)";

  const palavras = statusOficial.trim().split(/\s+/);
  let linha1 = "";
  let linha2 = "";
  if (palavras.length <= 2) {
    linha1 = palavras[0] || "";
    linha2 = palavras[1] || "";
  } else {
    const meio = Math.ceil(palavras.length / 2);
    linha1 = palavras.slice(0, meio).join(" ");
    linha2 = palavras.slice(meio).join(" ");
  }

  let tipo: "sucesso" | "destaque" | "aprovado" | "tramitacao" = "tramitacao";
  const stUpper = statusOficial.toUpperCase();
  if (pln.convertidoLei || stUpper.includes("LEI") || stUpper.includes("SANCIONADA") || stUpper.includes("PROMULGADA")) {
    tipo = "sucesso";
  } else if (
    stUpper.includes("APROVADO") || 
    stUpper.includes("ORDEM DO DIA") || 
    stUpper.includes("PLENÁRIO") || 
    stUpper.includes("PRONTA") || 
    stUpper.includes("REMETIDA")
  ) {
    tipo = "destaque";
  }

  return {
    linha1: linha1.toUpperCase(),
    linha2: linha2.toUpperCase(),
    textoCurto: statusOficial,
    tipo,
    fase
  };
}
