import * as XLSX from "xlsx";
import { SenadorPtEmendas, DestinoEmendaItem } from "../types";
import { obterSiglaOrgao } from "./siglaOrgaoUtils";
import { 
  classificarEnteFederativo, 
  calcularResumoPorEntes, 
  CategoriaEnteFederativo,
  formatarMunicipioEnte,
  formatarFavorecidoDestino
} from "./classificacaoEntesUtils";
import { gerarHtmlRelatorioEntes } from "./exportEntesHtmlTemplate";

export interface ParametrosExportacaoEntes {
  titulo: string;
  subtitulo?: string;
  parlamentar?: SenadorPtEmendas;
  destinos: DestinoEmendaItem[];
  anoExercicio: number;
}

function formatarMoeda(valor: number): string {
  return (valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatarNumero(valor: number): string {
  return (valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatarMilhoes(valor: number): string {
  if (!valor || isNaN(valor) || valor === 0) return "0,00";
  const mi = valor / 1_000_000;
  const abs = Math.abs(mi);
  if (abs < 0.01 && abs >= 0.0001) {
    return mi.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  }
  return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatarBilhoes(valor: number): string {
  if (!valor || isNaN(valor) || valor === 0) return "0,00";
  const bi = valor / 1_000_000_000;
  const abs = Math.abs(bi);
  if (abs < 0.01 && abs >= 0.0001) {
    return bi.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  }
  return bi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
}

function escapeHtml(str?: string | number | null): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function obterFotoBase64(url?: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:image")) return url;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);
    
    // Tenta primeiro via proxy seguro para contornar bloqueios de CORS e referrers
    const proxyUrl = `/api/parlamentares/foto?url=${encodeURIComponent(url)}`;
    let response = await fetch(proxyUrl, { signal: controller.signal }).catch(() => null);
    
    if (!response || !response.ok) {
      response = await fetch(url, { mode: "cors", signal: controller.signal }).catch(() => null);
    }
    
    clearTimeout(timeoutId);
    if (!response || !response.ok) return null;
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Exporta a planilha Excel (.xlsx) com visão dos destinos por Ente da Federação
 * (União, Estados, Municípios e Entidades Privadas/Fundações) e detalhamento.
 */
export function exportarEntesExcel(params: ParametrosExportacaoEntes): void {
  const { titulo, subtitulo, parlamentar, destinos, anoExercicio } = params;
  const wb = XLSX.utils.book_new();

  const resumo = calcularResumoPorEntes(destinos);

  // ABA 1: RESUMO POR ENTE DA FEDERAÇÃO
  const cabecalhoResumo: any[][] = [
    ["RELATÓRIO CONSOLIDADO DE DESTINAÇÕES POR ENTE DA FEDERAÇÃO E SETOR PRIVADO"],
    [`Exercício Orçamentário: ${anoExercicio} | Dados Oficiais do Orçamento da União (SIOP / Congresso)`]
  ];

  if (parlamentar) {
    const cargoRotulo = parlamentar.tipoAutor === "BANCADA"
      ? "Bancada Estadual"
      : parlamentar.tipoAutor === "COMISSAO"
      ? "Comissão Permanente"
      : parlamentar.casa === "CAMARA"
      ? "Deputado(a) Federal"
      : "Senador(a) da República";

    cabecalhoResumo.push([
      `Autor: ${parlamentar.nomeParlamentar} | Partido: ${parlamentar.partido || "S/PARTIDO"} - ${parlamentar.uf} | Função: ${cargoRotulo}`
    ]);
  } else {
    cabecalhoResumo.push([`Grupo/Visão: ${titulo} ${subtitulo ? `(${subtitulo})` : ""}`]);
  }

  cabecalhoResumo.push([]); // linha em branco

  const colunasTabelaResumo = [
    "Esfera / Categoria de Ente",
    "Descrição da Categoria",
    "Qtd. Destinações",
    "Qtd. Entes Distintos",
    "Dotação Atual (R$)",
    "Valor Empenhado (R$)",
    "% Empenhado",
    "Valor Liquidado (R$)",
    "Valor Pago (R$)",
    "% Pago",
    "Saldo a Pagar (R$)",
    "% do Total de Recursos"
  ];

  const linhasTabelaResumo: any[][] = resumo.listaCategorias.map(c => [
    c.rotulo,
    c.descricao,
    c.qtdDestinos,
    c.qtdEntesDistintos,
    c.dotacaoAtual,
    c.valorEmpenhado,
    `${c.percentualEmpenhado.toFixed(1)}%`,
    c.valorLiquidado,
    c.valorPago,
    `${c.percentualPago.toFixed(1)}%`,
    c.saldoAPagar,
    `${c.percentualDoTotal.toFixed(1)}%`
  ]);

  const linhaTotalResumo = [
    "TOTAL GERAL",
    "Consolidado de todas as esferas federativas e setor privado",
    resumo.totalGeral.qtdDestinos,
    resumo.totalGeral.qtdEntesDistintos,
    resumo.totalGeral.dotacaoAtual,
    resumo.totalGeral.valorEmpenhado,
    `${resumo.totalGeral.percentualEmpenhado.toFixed(1)}%`,
    resumo.totalGeral.valorLiquidado,
    resumo.totalGeral.valorPago,
    `${resumo.totalGeral.percentualPago.toFixed(1)}%`,
    resumo.totalGeral.saldoAPagar,
    "100.0%"
  ];

  const dadosAba1 = [...cabecalhoResumo, colunasTabelaResumo, ...linhasTabelaResumo, linhaTotalResumo];
  const wsResumo = XLSX.utils.aoa_to_sheet(dadosAba1);

  wsResumo["!cols"] = [
    { wch: 28 }, // Esfera
    { wch: 45 }, // Descrição
    { wch: 16 }, // Qtd Destinações
    { wch: 18 }, // Qtd Entes
    { wch: 20 }, // Dotação Atual
    { wch: 20 }, // Empenhado
    { wch: 14 }, // % Empenhado
    { wch: 20 }, // Liquidado
    { wch: 20 }, // Pago
    { wch: 14 }, // % Pago
    { wch: 20 }, // Saldo a Pagar
    { wch: 20 }  // % do Total
  ];

  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo por Ente");

  // ABA 2: DETALHAMENTO DE DESTINOS
  const cabecalhoDetalhado = [
    "Ente Federativo / Categoria",
    "Nro. Emenda",
    "Favorecido / Destinatário",
    "CNPJ",
    "Município",
    "UF",
    "Órgão Destinatário (Sigla)",
    "Ação Orçamentária",
    "Dotação Atual (R$)",
    "Empenhado (R$)",
    "Liquidado (R$)",
    "Pago (R$)",
    "Saldo a Pagar (R$)",
    "RP",
    "Nota de Empenho"
  ];

  const linhasDetalhe = destinos.map(d => {
    const classif = classificarEnteFederativo(d);
    const favorecidoFormatado = formatarFavorecidoDestino(d).principal;
    const munFormatado = formatarMunicipioEnte(d);
    const dot = d.dotacaoAtual ?? d.dotacaoTotal ?? d.dotacaoInicial ?? 0;
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const sal = Math.max(0, emp - pag);
    const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");

    return [
      classif.rotulo,
      d.nroEmenda || d.numeroEmenda || "-",
      favorecidoFormatado,
      d.cnpjFavorecido || "-",
      munFormatado,
      d.ufFavorecido || "-",
      sigla,
      d.acao || d.acaoOrcamentaria || "-",
      dot,
      emp,
      liq,
      pag,
      sal,
      d.rp || d.tipoEmenda || "RP6",
      d.notaEmpenho || "-"
    ];
  });

  const linhaTotalDetalhe = [
    "TOTAL GERAL",
    `${destinos.length} destinações`,
    "-",
    "-",
    "-",
    "-",
    "-",
    "-",
    resumo.totalGeral.dotacaoAtual,
    resumo.totalGeral.valorEmpenhado,
    resumo.totalGeral.valorLiquidado,
    resumo.totalGeral.valorPago,
    resumo.totalGeral.saldoAPagar,
    "-",
    "-"
  ];

  const dadosAba2 = [cabecalhoDetalhado, ...linhasDetalhe, linhaTotalDetalhe];
  const wsDetalhe = XLSX.utils.aoa_to_sheet(dadosAba2);

  wsDetalhe["!cols"] = [
    { wch: 25 }, // Ente
    { wch: 14 }, // Nro Emenda
    { wch: 45 }, // Favorecido
    { wch: 20 }, // CNPJ
    { wch: 25 }, // Município
    { wch: 8 },  // UF
    { wch: 14 }, // Órgão (Sigla)
    { wch: 30 }, // Ação
    { wch: 18 }, // Dotação Atual
    { wch: 18 }, // Empenhado
    { wch: 18 }, // Liquidado
    { wch: 18 }, // Pago
    { wch: 18 }, // Saldo a Pagar
    { wch: 10 }, // RP
    { wch: 18 }  // Nota de Empenho
  ];

  XLSX.utils.book_append_sheet(wb, wsDetalhe, "Destinos por Ente");

  // Nome do arquivo limpo e intuitivo
  const nomeSanitizado = (parlamentar?.nomeParlamentar || titulo || "Entes")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  XLSX.writeFile(wb, `Destinos_Entes_Federativos_${nomeSanitizado}_${anoExercicio}.xlsx`);
}

/**
 * Exporta o arquivo Word (.doc) em formato A4 Paisagem, com diagramação oficial,
 * foto do parlamentar (se houver), resumo por ente da federação e tabela detalhada.
 */
export async function exportarEntesWord(params: ParametrosExportacaoEntes): Promise<void> {
  const { titulo, subtitulo, parlamentar, destinos, anoExercicio } = params;

  let fotoBase64: string | null = null;
  if (parlamentar?.foto) {
    fotoBase64 = await obterFotoBase64(parlamentar.foto);
  }

  const resumo = calcularResumoPorEntes(destinos);

  const cargoRotulo = parlamentar
    ? parlamentar.tipoAutor === "BANCADA"
      ? "Bancada Estadual"
      : parlamentar.tipoAutor === "COMISSAO"
      ? "Comissão Permanente"
      : parlamentar.casa === "CAMARA"
      ? "Deputado(a) Federal"
      : "Senador(a) da República"
    : "Agrupamento Orçamentário";

  const dataHoraEmissao = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  // Linhas da tabela de resumo
  const linhasHtmlResumo = resumo.listaCategorias.map(c => `
    <tr>
      <td style="padding: 7px 9px; font-weight: bold; color: #1e293b; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(c.rotulo)}
      </td>
      <td style="padding: 7px 9px; color: #64748b; font-size: 8.5pt; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(c.descricao)}
      </td>
      <td style="padding: 7px 9px; text-align: center; font-weight: bold; border-bottom: 1px solid #e2e8f0;">
        ${c.qtdDestinos}
      </td>
      <td style="padding: 7px 9px; text-align: center; border-bottom: 1px solid #e2e8f0;">
        ${c.qtdEntesDistintos}
      </td>
      <td style="padding: 7px 9px; text-align: right; font-weight: bold; color: #003366; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(formatarMoeda(c.dotacaoAtual))}
      </td>
      <td style="padding: 7px 9px; text-align: right; font-weight: bold; color: #b45309; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(formatarMoeda(c.valorEmpenhado))}<br>
        <span style="font-size: 7.5pt; color: #92400e;">(${c.percentualEmpenhado.toFixed(1)}%)</span>
      </td>
      <td style="padding: 7px 9px; text-align: right; color: #1e40af; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(formatarMoeda(c.valorLiquidado))}
      </td>
      <td style="padding: 7px 9px; text-align: right; font-weight: bold; color: #047857; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(formatarMoeda(c.valorPago))}<br>
        <span style="font-size: 7.5pt; color: #065f46;">(${c.percentualPago.toFixed(1)}%)</span>
      </td>
      <td style="padding: 7px 9px; text-align: right; font-weight: bold; color: #475569; border-bottom: 1px solid #e2e8f0;">
        ${escapeHtml(formatarMoeda(c.saldoAPagar))}
      </td>
      <td style="padding: 7px 9px; text-align: center; font-weight: bold; color: #003366; border-bottom: 1px solid #e2e8f0;">
        ${c.percentualDoTotal.toFixed(1)}%
      </td>
    </tr>
  `).join("");

  // Linhas da tabela analítica
  const linhasHtmlDetalhe = destinos.map((d, index) => {
    const classif = classificarEnteFederativo(d);
    const favorecidoFormatado = formatarFavorecidoDestino(d).principal;
    const munFormatado = formatarMunicipioEnte(d);
    const dot = d.dotacaoAtual ?? d.dotacaoTotal ?? d.dotacaoInicial ?? 0;
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const sal = Math.max(0, emp - pag);
    const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");

    const bgLinha = index % 2 === 0 ? "#ffffff" : "#f8fafc";

    return `
      <tr style="background-color: ${bgLinha};">
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 8.5pt;">
          <strong style="color: #003366;">${escapeHtml(classif.rotuloCurto)}</strong>
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-family: Consolas, monospace; font-weight: bold; color: #003366; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(d.nroEmenda || d.numeroEmenda || `#${index + 1}`)}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 8.5pt;">
          <div style="font-weight: bold; color: #0f172a;">${escapeHtml(favorecidoFormatado)}</div>
          ${d.cnpjFavorecido ? `<div style="font-size: 7.5pt; color: #64748b;">CNPJ: ${escapeHtml(d.cnpjFavorecido)}</div>` : ""}
          ${d.ehSaldoPendente ? `<div style="font-size: 7.5pt; color: #64748b; font-style: italic;">Aguardando nota de empenho</div>` : ""}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 8.5pt; color: #334155; white-space: nowrap;">
          ${escapeHtml(munFormatado)}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; white-space: nowrap; font-size: 8.5pt;">
          <span style="font-weight: bold; padding: 2px 5px; background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px;">
            ${escapeHtml(sigla)}
          </span>
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold; color: #003366; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(formatarMoeda(dot))}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold; color: #b45309; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(formatarMoeda(emp))}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; color: #1e40af; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(formatarMoeda(liq))}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold; color: #047857; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(formatarMoeda(pag))}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold; color: #475569; white-space: nowrap; font-size: 8.5pt;">
          ${escapeHtml(formatarMoeda(sal))}
        </td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; white-space: nowrap; font-size: 8pt; font-weight: bold; color: #003366;">
          ${escapeHtml(d.rp || d.tipoEmenda || "RP6")}
        </td>
      </tr>
    `;
  }).join("");

  const htmlContent = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" 
          xmlns:w="urn:schemas-microsoft-com:office:word" 
          xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8">
      <title>Destinação por Ente da Federação - ${escapeHtml(parlamentar?.nomeParlamentar || titulo)}</title>
      <style>
        @page {
          size: 297mm 210mm landscape;
          margin: 14mm 14mm 14mm 14mm;
          mso-page-orientation: landscape;
        }
        @page Section1 {
          size: 297mm 210mm landscape;
          margin: 14mm 14mm 14mm 14mm;
          mso-header-margin: 10mm;
          mso-footer-margin: 10mm;
          mso-paper-source: 0;
        }
        div.Section1 {
          page: Section1;
        }
        body {
          font-family: Calibri, "Segoe UI", Arial, sans-serif;
          font-size: 9.5pt;
          line-height: 1.35;
          color: #1e293b;
          background-color: #ffffff;
          margin: 0;
          padding: 0;
        }
        table {
          border-collapse: collapse;
          width: 100%;
          margin-bottom: 14px;
        }
        th {
          background-color: #003366;
          color: #ffffff;
          font-size: 9pt;
          font-weight: bold;
          padding: 8px 8px;
          border: 1px solid #002244;
          text-align: left;
        }
        td {
          border: 1px solid #cbd5e1;
        }
        .header-box {
          background-color: #003366;
          color: #ffffff;
          padding: 16px 20px;
          border-radius: 6px;
          margin-bottom: 16px;
        }
        .section-title {
          font-size: 11pt;
          font-weight: bold;
          color: #003366;
          border-bottom: 2px solid #003366;
          padding-bottom: 4px;
          margin-top: 18px;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
      </style>
    </head>
    <body>
      <div class="Section1">
        <!-- Cabeçalho Oficial do Relatório -->
        <div class="header-box">
          <table style="width: 100%; border: none; margin: 0;">
            <tr>
              ${fotoBase64 ? `
                <td style="width: 90px; vertical-align: top; border: none; padding-right: 14px;">
                  <img src="${fotoBase64}" width="85" height="105" style="border-radius: 6px; border: 2px solid #ffffff; object-fit: cover;" alt="Foto Oficial" />
                </td>
              ` : `
                <td style="width: 60px; vertical-align: middle; border: none; padding-right: 14px;">
                  <div style="width: 50px; height: 50px; border-radius: 6px; background-color: #002244; border: 2px solid #ffffff; text-align: center; line-height: 50px; font-weight: bold; font-size: 16pt; color: #ffffff;">
                    🏛️
                  </div>
                </td>
              `}
              <td style="vertical-align: middle; border: none;">
                <div style="font-size: 15pt; font-weight: 900; letter-spacing: -0.3px; color: #ffffff;">
                  RELATÓRIO DE DESTINAÇÃO POR ENTE DA FEDERAÇÃO E SETOR PRIVADO
                </div>
                <div style="font-size: 10pt; font-weight: normal; color: #cbd5e1; margin-top: 3px;">
                  Orçamento Geral da União (LOA) • Exercício: <strong>${anoExercicio}</strong> • Base Oficial SIOP / Congresso Nacional
                </div>
                <div style="margin-top: 6px; font-size: 10.5pt; font-weight: bold; color: #ffffff;">
                  ${escapeHtml(parlamentar?.nomeParlamentar || titulo)} 
                  ${parlamentar?.partido ? `<span style="background-color: #ffffff; color: #003366; padding: 2px 7px; border-radius: 3px; font-size: 8.5pt; margin-left: 6px;">${escapeHtml(parlamentar.partido)} - ${escapeHtml(parlamentar.uf)}</span>` : ""}
                  <span style="background-color: #002244; color: #e2e8f0; padding: 2px 7px; border-radius: 3px; font-size: 8.5pt; margin-left: 6px;">${escapeHtml(cargoRotulo)}</span>
                </div>
                ${parlamentar?.nomeCompleto ? `
                  <div style="font-size: 8.5pt; color: #94a3b8; margin-top: 2px;">
                    Nome Completo: ${escapeHtml(parlamentar.nomeCompleto)}
                  </div>
                ` : ""}
              </td>
              <td style="width: 170px; text-align: right; vertical-align: middle; border: none;">
                <div style="background-color: #ffffff; color: #003366; padding: 8px 12px; border-radius: 6px; text-align: right; border: 1px solid #bfdbfe;">
                  <div style="font-size: 7.5pt; text-transform: uppercase; font-weight: bold; color: #64748b;">Total Destinado</div>
                  <div style="font-size: 12pt; font-weight: 900; color: #003366;">${escapeHtml(formatarMoeda(resumo.totalGeral.dotacaoAtual))}</div>
                  <div style="font-size: 7.5pt; color: #047857; font-weight: bold; margin-top: 2px;">${resumo.totalGeral.percentualPago.toFixed(1)}% Pago</div>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- 1. Tabela-Resumo por Ente da Federação -->
        <div class="section-title">
          1. Distribuição de Recursos por Esfera Federativa e Setor Privado
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 18%;">Esfera / Categoria</th>
              <th style="width: 24%;">Descrição</th>
              <th style="width: 7%; text-align: center;">Destinos</th>
              <th style="width: 7%; text-align: center;">Entes</th>
              <th style="width: 12%; text-align: right;">Dotação Atual</th>
              <th style="width: 12%; text-align: right;">Empenhado</th>
              <th style="width: 10%; text-align: right;">Liquidado</th>
              <th style="width: 10%; text-align: right;">Pago</th>
              <th style="width: 10%; text-align: right;">Saldo a Pagar</th>
              <th style="width: 8%; text-align: center;">% Total</th>
            </tr>
          </thead>
          <tbody>
            ${linhasHtmlResumo}
            <!-- Linha de Total Geral -->
            <tr style="background-color: #f1f5f9; font-weight: bold;">
              <td colspan="2" style="padding: 8px 9px; font-size: 9.5pt; color: #003366; border-top: 2px solid #003366;">
                TOTAL GERAL CONSOLIDADO
              </td>
              <td style="padding: 8px 9px; text-align: center; border-top: 2px solid #003366;">
                ${resumo.totalGeral.qtdDestinos}
              </td>
              <td style="padding: 8px 9px; text-align: center; border-top: 2px solid #003366;">
                ${resumo.totalGeral.qtdEntesDistintos}
              </td>
              <td style="padding: 8px 9px; text-align: right; color: #003366; border-top: 2px solid #003366;">
                ${escapeHtml(formatarMoeda(resumo.totalGeral.dotacaoAtual))}
              </td>
              <td style="padding: 8px 9px; text-align: right; color: #b45309; border-top: 2px solid #003366;">
                ${escapeHtml(formatarMoeda(resumo.totalGeral.valorEmpenhado))}<br>
                <span style="font-size: 7.5pt; color: #92400e;">(${resumo.totalGeral.percentualEmpenhado.toFixed(1)}%)</span>
              </td>
              <td style="padding: 8px 9px; text-align: right; color: #1e40af; border-top: 2px solid #003366;">
                ${escapeHtml(formatarMoeda(resumo.totalGeral.valorLiquidado))}
              </td>
              <td style="padding: 8px 9px; text-align: right; color: #047857; border-top: 2px solid #003366;">
                ${escapeHtml(formatarMoeda(resumo.totalGeral.valorPago))}<br>
                <span style="font-size: 7.5pt; color: #065f46;">(${resumo.totalGeral.percentualPago.toFixed(1)}%)</span>
              </td>
              <td style="padding: 8px 9px; text-align: right; color: #475569; border-top: 2px solid #003366;">
                ${escapeHtml(formatarMoeda(resumo.totalGeral.saldoAPagar))}
              </td>
              <td style="padding: 8px 9px; text-align: center; color: #003366; border-top: 2px solid #003366;">
                100.0%
              </td>
            </tr>
          </tbody>
        </table>

        <!-- 2. Tabela Detalhada dos Destinos por Ente -->
        <div class="section-title" style="margin-top: 20px;">
          2. Relação Analítica de Favorecidos e Situação de Empenho e Pagamento
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 10%;">Ente</th>
              <th style="width: 8%;">Nro. Emenda</th>
              <th style="width: 25%;">Favorecido / Destinatário</th>
              <th style="width: 14%;">Município / UF</th>
              <th style="width: 7%; text-align: center;">Órgão</th>
              <th style="width: 10%; text-align: right;">Dotação Atual</th>
              <th style="width: 10%; text-align: right;">Empenhado</th>
              <th style="width: 9%; text-align: right;">Liquidado</th>
              <th style="width: 9%; text-align: right;">Pago</th>
              <th style="width: 9%; text-align: right;">Saldo a Pagar</th>
              <th style="width: 5%; text-align: center;">RP</th>
            </tr>
          </thead>
          <tbody>
            ${linhasHtmlDetalhe}
          </tbody>
        </table>

        <!-- Rodapé Oficial do Relatório -->
        <div style="margin-top: 14px; font-size: 8pt; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 6px; display: flex; justify-content: space-between;">
          <span>Emissão: <strong>${dataHoraEmissao}</strong> • Sistema de Acompanhamento Orçamentário e Financeiro</span>
          <span style="float: right;">Página 1 de 1 • Formato A4 Paisagem</span>
        </div>
      </div>
    </body>
    </html>
  `;

  const blob = new Blob([htmlContent], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const nomeSanitizado = (parlamentar?.nomeParlamentar || titulo || "Entes")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  link.href = url;
  link.download = `Relatorio_Entes_Federativos_${nomeSanitizado}_${anoExercicio}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exporta um arquivo HTML autônomo e interativo da Visão de Destinos por Ente da Federação.
 * Possui layout e conteúdo idênticos ao do modal do app (cards dos 4 entes, tabela com badges),
 * com filtragem instantânea por abas e busca, além de BOTÕES EMBUTIDOS PARA
 * GERAR DIRETAMENTE WORD (.doc A4 Paisagem) E EXCEL (.xls) a partir do próprio HTML!
 */
export async function exportarEntesHtml(params: ParametrosExportacaoEntes): Promise<void> {
  const { titulo, subtitulo, parlamentar, destinos, anoExercicio } = params;

  let fotoBase64: string | null = null;
  if (parlamentar?.foto) {
    fotoBase64 = await obterFotoBase64(parlamentar.foto);
  }

  const resumoEntes = calcularResumoPorEntes(destinos);
  const totaisPorEnte = resumoEntes.totaisPorCategoria;

  const totalGeralDotacao = destinos.reduce((acc, d) => acc + (d.dotacaoAtual ?? d.dotacaoTotal ?? 0), 0);
  const totalGeralEmpenhado = destinos.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
  const totalGeralLiquidado = destinos.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
  const totalGeralPago = destinos.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);
  const totalGeralSaldo = totalGeralEmpenhado - totalGeralPago;

  const dataHoraEmissao = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const nomeSanitizado = (parlamentar?.nomeParlamentar || titulo || "Entes")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  const nomeArquivoBase = `Relatorio_Entes_Federativos_${nomeSanitizado}_${anoExercicio}`;

  // Dados JSON embutidos para exportação e filtragem interna no HTML
  const destinosJson = JSON.stringify(destinos.map((d, index) => {
    const dotAtual = d.dotacaoAtual ?? d.dotacaoTotal ?? 0;
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const saldo = emp - pag;
    const pct = dotAtual > 0 ? (pag / dotAtual) * 100 : 0;
    const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");
    const infoEnte = classificarEnteFederativo(d);

    return {
      num: d.nroEmenda || d.numeroEmenda || `#${index + 1}`,
      favorecido: d.nomeFavorecido || "Não especificado",
      cnpj: d.cnpjFavorecido || "—",
      categoria: infoEnte.categoria,
      categoriaRotulo: infoEnte.rotuloCurto || infoEnte.rotulo,
      municipio: d.municipioFavorecido || "—",
      uf: d.ufFavorecido || "—",
      siglaOrgao: sigla,
      orgaoCompleto: d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "",
      dotacao: dotAtual,
      empenhado: emp,
      liquidado: liq,
      pago: pag,
      saldo: saldo,
      pctPago: pct,
      rp: d.rp || "—"
    };
  }));

  const htmlCompleto = gerarHtmlRelatorioEntes({
    titulo,
    subtitulo,
    anoExercicio,
    destinos,
    fotoBase64,
    totaisPorEnte,
    totalGeralDotacao,
    totalGeralEmpenhado,
    totalGeralLiquidado,
    totalGeralPago,
    totalGeralSaldo,
    dataHoraEmissao,
    nomeArquivoBase,
    destinosJson
  });

  const blob = new Blob([htmlCompleto], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${nomeArquivoBase}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

