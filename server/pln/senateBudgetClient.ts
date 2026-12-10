/**
 * SenateBudgetClient: Cliente para dados orçamentários do Congresso Nacional e do Senado.
 * Acessa o Portal de Propostas Orçamentárias e Fichas Legislativas para extração
 * determinística de valores discriminados por Unidade Orçamentária (UO) e Órgão.
 * 
 * Regra obrigatória: Nenhuma utilização de IA ou OCR aproximado.
 */

import * as cheerio from "cheerio";
import { PLNDestinacao } from "../../src/types/pln";

const CONGRESSO_BASE_URL = "https://www.congressonacional.leg.br";
const PROPOSTAS_URL = `${CONGRESSO_BASE_URL}/web/orcamento/acompanhe/propostas`;
const FICHA_MATERIA_BASE = `${CONGRESSO_BASE_URL}/materias/pesquisa/-/materia`;
const TIMEOUT_MS = 15000;

export interface DadosOrcamentariosExtraidos {
  codigoMateria: string;
  numero: number;
  ano: number;
  tipoProposta?: string;
  tipoCredito?: string;
  valorTotalFormatado?: string;
  valorTotalCentavos?: string;
  valorLeiCentavos?: string;
  resumoOficial?: string;
  relator?: string;
  situacao?: string;
  destinacoes: PLNDestinacao[];
  totalAplicacaoCentavos: string;
  totalCancelamentoCentavos: string;
  fonte: string;
}

export class SenateBudgetClient {
  private static async fetchComTimeout(url: string, timeout = TIMEOUT_MS): Promise<Response> {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, {
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/json,*/*",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 (Consultoria Orçamentária PT Senado)"
        },
        signal: controller.signal
      });
      return res;
    } finally {
      clearTimeout(id);
    }
  }

  /**
   * Converte representação monetária brasileira (ex: "R$ 115.000.000,00" ou "115000000")
   * em centavos inteiros (string exata sem ponto flutuante).
   */
  public static converterValorParaCentavos(valorStr: string | number | undefined | null): string {
    if (valorStr === undefined || valorStr === null) return "0";
    if (typeof valorStr === "number") {
      return Math.round(valorStr * 100).toString();
    }
    const limpo = valorStr
      .toString()
      .replace(/R\$/g, "")
      .replace(/\s+/g, "")
      .trim();

    if (!limpo) return "0";

    // Se estiver no formato brasileiro "115.000.000,00"
    if (limpo.includes(",")) {
      const partes = limpo.split(",");
      const inteiros = partes[0].replace(/\./g, "").replace(/\D/g, "") || "0";
      const centavos = (partes[1].replace(/\D/g, "") + "00").slice(0, 2);
      const semZeroAEsquerda = (inteiros + centavos).replace(/^0+/, "");
      return semZeroAEsquerda || "0";
    }

    // Se estiver com ponto decimal "115000000.00"
    if (limpo.includes(".") && limpo.split(".").pop()?.length === 2) {
      const partes = limpo.split(".");
      const inteiros = partes[0].replace(/\D/g, "") || "0";
      const centavos = (partes[1].replace(/\D/g, "") + "00").slice(0, 2);
      const semZeroAEsquerda = (inteiros + centavos).replace(/^0+/, "");
      return semZeroAEsquerda || "0";
    }

    // Apenas dígitos inteiros sem centavos (ex: "115000000")
    const apenasDigitos = limpo.replace(/\D/g, "");
    if (!apenasDigitos) return "0";
    return (apenasDigitos + "00").replace(/^0+/, "") || "0";
  }

  /**
   * Formata centavos em string monetária padrão pt-BR: "R$ 115.000.000,00"
   */
  public static formatarCentavosParaReais(centavosStr: string): string {
    const limpo = centavosStr.replace(/\D/g, "") || "0";
    const pad = limpo.padStart(3, "0");
    const inteira = pad.slice(0, -2);
    const centavos = pad.slice(-2);
    const comPontos = inteira.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `R$ ${comPontos},${centavos}`;
  }

  /**
   * Formata valor para escala curta amigável (ex: "R$ 115 mi", "R$ 1,2 bi", "R$ 45 mil")
   */
  public static formatarCentavosCurto(centavosStr: string): string {
    const centavos = BigInt(centavosStr.replace(/\D/g, "") || "0");
    const reais = Number(centavos) / 100;
    if (reais >= 1_000_000_000) {
      const bi = (reais / 1_000_000_000).toFixed(1).replace(".", ",");
      return `R$ ${bi.replace(",0", "")} bi`;
    }
    if (reais >= 1_000_000) {
      const mi = (reais / 1_000_000).toFixed(1).replace(".", ",");
      return `R$ ${mi.replace(",0", "")} mi`;
    }
    if (reais >= 1_000) {
      const mil = (reais / 1_000).toFixed(0);
      return `R$ ${mil} mil`;
    }
    return this.formatarCentavosParaReais(centavosStr);
  }

  /**
   * Extrai dados orçamentários da ficha legislativa individual da matéria no Congresso Nacional.
   * Ex: https://www.congressonacional.leg.br/materias/pesquisa/-/materia/175941
   */
  public static async extrairFichaMateria(codigoMateria: string, numero: number, ano: number): Promise<DadosOrcamentariosExtraidos | null> {
    const url = `${FICHA_MATERIA_BASE}/${codigoMateria}`;
    try {
      const resp = await this.fetchComTimeout(url);
      if (!resp.ok) return null;
      const html = await resp.text();
      const $ = cheerio.load(html);

      const destinacoes: PLNDestinacao[] = [];
      let totalAplicacaoCentavos = BigInt(0);
      let totalCancelamentoCentavos = BigInt(0);

      // Localiza a tabela sob o título "Unidades Orçamentárias"
      $("table").each((_, tableElem) => {
        const tableHeader = $(tableElem).prevAll("h2, h3, h4, .portlet-title, strong").first().text().toLowerCase();
        const ths = $(tableElem).find("th").map((_, th) => $(th).text().trim().toLowerCase()).get().join(" ");
        
        const isTabelaUo = ths.includes("unidade") || ths.includes("órgão") || ths.includes("valor") || tableHeader.includes("unidades orçamentárias");

        if (isTabelaUo) {
          $(tableElem).find("tbody tr, tr").each((i, tr) => {
            const tds = $(tr).find("td");
            if (tds.length >= 2) {
              const orgaoTexto = tds.eq(0).text().trim();
              const uoTexto = tds.length >= 3 ? tds.eq(1).text().trim() : orgaoTexto;
              const valorTexto = tds.eq(tds.length - 1).text().trim();

              if (orgaoTexto && valorTexto && !orgaoTexto.toLowerCase().includes("total")) {
                const centavos = this.converterValorParaCentavos(valorTexto);
                const formatado = this.formatarCentavosParaReais(centavos);
                
                // Determina se é aplicação ou cancelamento
                const isCancelamento = tr.attribs["class"]?.includes("cancelamento") || 
                  tableHeader.includes("cancelamento") || 
                  valorTexto.includes("-");

                const tipoMovimento: "APLICACAO" | "CANCELAMENTO" = isCancelamento ? "CANCELAMENTO" : "APLICACAO";
                
                if (tipoMovimento === "APLICACAO") {
                  totalAplicacaoCentavos += BigInt(centavos);
                } else {
                  totalCancelamentoCentavos += BigInt(centavos);
                }

                destinacoes.push({
                  id: `DEST-${codigoMateria}-${destinacoes.length + 1}`,
                  orgaoNome: orgaoTexto,
                  uoNome: uoTexto || orgaoTexto,
                  valorCentavos: centavos,
                  valorFormatado: formatado,
                  tipoMovimento,
                  documentoOrigem: `Ficha Legislativa ${codigoMateria}`,
                  fonteInformacao: "Portal do Congresso Nacional"
                });
              }
            }
          });
        }
      });

      return {
        codigoMateria,
        numero,
        ano,
        destinacoes,
        totalAplicacaoCentavos: totalAplicacaoCentavos.toString(),
        totalCancelamentoCentavos: totalCancelamentoCentavos.toString(),
        fonte: url
      };
    } catch (err: any) {
      console.warn(`[SenateBudgetClient] Falha ao extrair ficha da matéria ${codigoMateria}:`, err?.message);
      return null;
    }
  }

  // Nenhuma referência hardcoded mantida no código.
}
