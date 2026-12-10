import { MedidaProvisoria } from "../types";

export interface OcorrenciaBusca {
  coluna: string;
  detalhe: string;
}

/**
 * Localiza em quais colunas e campos de uma Medida Provisória a palavra-chave aparece.
 */
export function localizarTermoNaMp(mp: MedidaProvisoria, termo: string): OcorrenciaBusca[] {
  if (!termo || !termo.trim()) return [];
  const t = termo.toLowerCase().trim();
  const ocorrencias: OcorrenciaBusca[] = [];

  // 1. Número da MP
  const numStr = `mpv ${mp.numero || ""}/${mp.ano || ""}`.toLowerCase();
  if (numStr.includes(t) || (mp.numero || "").toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Número da MP", detalhe: `MPV ${mp.numero}/${mp.ano}` });
  }

  // 2. Ementa
  if ((mp.ementa || "").toLowerCase().includes(t)) {
    ocorrencias.push({ 
      coluna: "Ementa", 
      detalhe: mp.ementa.length > 70 ? mp.ementa.slice(0, 70) + "..." : mp.ementa 
    });
  }

  // 3. Tipo de Crédito
  if ((mp.tipoCredito || "").toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Tipo de Crédito", detalhe: mp.tipoCredito });
  }

  // 4. Origem do Crédito
  if ((mp.origemCredito || "").toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Origem do Crédito", detalhe: mp.origemCredito });
  }

  // 5. Situação / Status Legislativo
  const status = (mp.situacaoAtual || mp.status || mp.statusLegislativo || "").trim();
  if (status.toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Status da MP", detalhe: status });
  }

  // 6. Órgãos Beneficiados
  const orgaosMatch = (mp.orgaosBeneficiados || []).filter(o => (o || "").toLowerCase().includes(t));
  if (orgaosMatch.length > 0) {
    ocorrencias.push({ coluna: "Órgãos Beneficiados", detalhe: orgaosMatch.join(", ") });
  }

  // 7. Norma Jurídica / Lei de Conversão
  const norma = (mp.leiConversao || mp.normaGerada || mp.normaPromulgada || "").trim();
  if (norma && norma.toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Lei / Norma Gerada", detalhe: norma });
  }

  // 8. Relator
  if (mp.relator && mp.relator.toLowerCase().includes(t)) {
    ocorrencias.push({ coluna: "Relator", detalhe: mp.relator });
  }

  // 9. Linhas Orçamentárias do SIOP (Ação, Plano Orçamentário, UO, Função, Fonte)
  if (mp.linhasSiop && mp.linhasSiop.length > 0) {
    const acoes = new Set<string>();
    const planos = new Set<string>();
    const uos = new Set<string>();
    const funcoes = new Set<string>();
    const fontes = new Set<string>();

    mp.linhasSiop.forEach(l => {
      if ((l.acao || "").toLowerCase().includes(t) || (l.tituloacao || "").toLowerCase().includes(t)) {
        acoes.add(`${l.acao}${l.tituloacao ? ` - ${l.tituloacao}` : ""}`);
      }
      if ((l.pidescricao || "").toLowerCase().includes(t) || (l.descricaopo || "").toLowerCase().includes(t) || (l.plano_interno || "").toLowerCase().includes(t)) {
        planos.add(l.pidescricao || l.descricaopo || l.plano_interno);
      }
      if ((l.descricaouo || "").toLowerCase().includes(t) || (l.uo || "").toLowerCase().includes(t)) {
        uos.add(l.descricaouo || l.uo);
      }
      if ((l.descricaofuncao || "").toLowerCase().includes(t) || (l.descricaosubfuncao || "").toLowerCase().includes(t)) {
        funcoes.add(l.descricaofuncao || l.descricaosubfuncao);
      }
      if ((l.descricaofonte || "").toLowerCase().includes(t) || (l.fonte || "").toLowerCase().includes(t)) {
        fontes.add(l.descricaofonte || l.fonte);
      }
    });

    if (acoes.size > 0) {
      ocorrencias.push({ coluna: "Ação Orçamentária", detalhe: Array.from(acoes).slice(0, 2).join("; ") });
    }
    if (planos.size > 0) {
      ocorrencias.push({ coluna: "Plano Orçamentário (PO/PI)", detalhe: Array.from(planos).slice(0, 2).join("; ") });
    }
    if (uos.size > 0) {
      ocorrencias.push({ coluna: "Unidade Orçamentária (UO)", detalhe: Array.from(uos).slice(0, 2).join("; ") });
    }
    if (funcoes.size > 0) {
      ocorrencias.push({ coluna: "Função / Subfunção", detalhe: Array.from(funcoes).slice(0, 2).join("; ") });
    }
    if (fontes.size > 0) {
      ocorrencias.push({ coluna: "Fonte de Recursos", detalhe: Array.from(fontes).slice(0, 2).join("; ") });
    }
  }

  return ocorrencias;
}
