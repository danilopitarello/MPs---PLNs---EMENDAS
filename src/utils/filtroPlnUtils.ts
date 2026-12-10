import { PLNRegistro, PLNFiltrosState, PLNFiltroRelatorio } from "../types/pln";
import { temRelatorDesignado } from "./plnStatusUtils";

function normalizarTexto(texto?: string | null): string {
  if (!texto) return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Identifica proposições de LDO e alterações da LDO (estruturado ou pela ementa/resumo).
 */
export function isPlnLdo(pln: PLNRegistro): boolean {
  if (pln.tipoProposicao === "LDO" || pln.tipoProposicao === "Alteração da LDO") {
    return true;
  }
  const texto = normalizarTexto(`${pln.ementa || ""} ${pln.resumoCurto || ""}`);
  if (!texto) return false;
  return (
    /\bldo\b/.test(texto) ||
    texto.includes("diretrizes orcamentarias")
  );
}

/**
 * Identifica proposições de LOA e alterações da LOA (estruturado ou pela ementa/resumo).
 */
export function isPlnLoa(pln: PLNRegistro): boolean {
  if (pln.tipoProposicao === "LOA" || pln.tipoProposicao === "Alteração da LOA") {
    return true;
  }
  const texto = normalizarTexto(`${pln.ementa || ""} ${pln.resumoCurto || ""}`);
  if (!texto) return false;
  return (
    /\bloa\b/.test(texto) ||
    texto.includes("lei orcamentaria anual") ||
    texto.includes("orcamento anual") ||
    texto.includes("estima a receita e fixa a despesa")
  );
}

/**
 * Verifica se um PLN contempla determinado órgão beneficiado.
 */
export function coincideOrgaoPln(pln: PLNRegistro, orgao: string): boolean {
  if (!orgao || orgao === "TODOS") return true;
  const alvo = orgao.trim();
  if (Array.isArray(pln.orgaosNomes) && pln.orgaosNomes.some(o => o.trim() === alvo)) {
    return true;
  }
  if (Array.isArray(pln.destinacoes) && pln.destinacoes.some(d => (d.orgaoNome || "").trim() === alvo)) {
    return true;
  }
  return false;
}

/**
 * Verifica se um PLN corresponde ao relator selecionado.
 */
export function coincideRelatorPln(pln: PLNRegistro, relator?: string): boolean {
  if (!relator || relator === "TODOS") return true;
  if (!temRelatorDesignado(pln)) return false;
  return normalizarTexto(pln.relatorNome) === normalizarTexto(relator);
}

/**
 * Verifica se o PLN possui relatório/parecer legislativo entregue.
 */
export function temRelatorioEntreguePln(pln: PLNRegistro): boolean {
  return Boolean(pln.linkRelatorio && pln.linkRelatorio.trim() !== "");
}

/**
 * Verifica se um PLN corresponde ao filtro de situação de Relatório:
 * - COM_RELATOR_ENTREGUE: Com relator - Entregue
 * - COM_RELATOR_PENDENTE: Com Relator - Pendente
 * - SEM_RELATOR: Sem Relator
 */
export function coincideRelatorioPln(pln: PLNRegistro, filtroRelatorio?: PLNFiltroRelatorio): boolean {
  if (!filtroRelatorio || filtroRelatorio === "TODOS") return true;
  const possuiRelator = temRelatorDesignado(pln);
  const possuiRelatorio = temRelatorioEntreguePln(pln);

  if (filtroRelatorio === "COM_RELATOR_ENTREGUE") {
    return possuiRelator && possuiRelatorio;
  }
  if (filtroRelatorio === "COM_RELATOR_PENDENTE") {
    return possuiRelator && !possuiRelatorio;
  }
  if (filtroRelatorio === "SEM_RELATOR") {
    return !possuiRelator;
  }
  return true;
}

/**
 * Verifica se a expressão textual buscada ocorre no número, ementa, resumo, autor, relator,
 * situação, tipo, órgãos ou unidades orçamentárias do PLN.
 */
export function coincideBuscaTextoPln(pln: PLNRegistro, termoRaw: string): boolean {
  const termo = normalizarTexto(termoRaw);
  if (!termo) return true;

  const numeroFmt = normalizarTexto(`pln ${pln.numero}/${pln.anoApresentacao}`);
  if (numeroFmt.includes(termo) || String(pln.numero).includes(termo)) {
    return true;
  }

  if (normalizarTexto(pln.ementa).includes(termo)) return true;
  if (normalizarTexto(pln.resumoCurto).includes(termo)) return true;
  if (normalizarTexto(pln.autor).includes(termo)) return true;
  if (normalizarTexto(pln.relatorNome).includes(termo)) return true;
  if (normalizarTexto(pln.statusOficial).includes(termo)) return true;
  if (normalizarTexto(pln.tipoProposicao).includes(termo)) return true;
  if (normalizarTexto(pln.tipoCredito).includes(termo)) return true;
  if (normalizarTexto(pln.normaResultante).includes(termo)) return true;

  if (Array.isArray(pln.orgaosNomes) && pln.orgaosNomes.some(o => normalizarTexto(o).includes(termo))) {
    return true;
  }

  if (
    Array.isArray(pln.destinacoes) &&
    pln.destinacoes.some(
      d =>
        normalizarTexto(d.orgaoNome).includes(termo) ||
        normalizarTexto(d.uoNome).includes(termo) ||
        (d.uoCodigo ? normalizarTexto(d.uoCodigo).includes(termo) : false)
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Aplica os filtros da seção BUSCA (Órgão, Relator, Relatório e busca textual) sobre a lista de PLNs.
 */
export function filtrarPlnsPorBusca(plns: PLNRegistro[], filtros: PLNFiltrosState): PLNRegistro[] {
  return plns.filter((item) => {
    if (!coincideOrgaoPln(item, filtros.orgao)) {
      return false;
    }

    if (!coincideRelatorPln(item, filtros.relator)) {
      return false;
    }

    if (!coincideRelatorioPln(item, filtros.relatorio)) {
      return false;
    }

    if (filtros.ldo && filtros.loa) {
      if (!isPlnLdo(item) && !isPlnLoa(item)) {
        return false;
      }
    } else if (filtros.ldo) {
      if (!isPlnLdo(item)) return false;
    } else if (filtros.loa) {
      if (!isPlnLoa(item)) return false;
    }

    if (filtros.busca && filtros.busca.trim() !== "") {
      if (!coincideBuscaTextoPln(item, filtros.busca)) {
        return false;
      }
    }

    return true;
  });
}
