import * as XLSX from "xlsx";
import { SenadorPtEmendas, DestinoEmendaItem } from "../types";
import { obterSiglaOrgao } from "./siglaOrgaoUtils";
import { formatarFavorecidoDestino, formatarMunicipioEnte } from "./classificacaoEntesUtils";
import { obterUltimaAtualizacaoMps, obterUltimaAtualizacaoEmendas } from "./periodoAtualizacaoUtils";
import { formatarDataHoraObservacao } from "./dateUtils";
import { obterUsuarioLogado } from "./googleAuthUtils";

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
  const mi = (valor || 0) / 1000000;
  return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

/**
 * Tenta converter uma URL de imagem para Base64 Data URI para embutir no documento Word.
 * Retorna null em caso de falha ou CORS.
 */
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
 * Exporta a planilha Excel (.xlsx) com a situação de empenho e pagamento das emendas do parlamentar.
 */
export function exportarEmendasAutorExcel(senador: SenadorPtEmendas, anoExercicio: number): void {
  const wb = XLSX.utils.book_new();

  const cargoRotulo = senador.tipoAutor === "BANCADA"
    ? "Bancada Estadual"
    : senador.tipoAutor === "COMISSAO"
    ? "Comissão Permanente"
    : senador.casa === "CAMARA"
    ? "Deputado(a) Federal"
    : "Senador(a) da República";

  const destinos = Array.isArray(senador.destinos) ? senador.destinos : [];
  const totalDotacao = (senador.dotacaoTotal && senador.dotacaoTotal > 0)
    ? senador.dotacaoTotal
    : destinos.reduce((acc, d) => {
        const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
        const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);
        return acc + dot;
      }, 0);
  const totalEmpenhado = (senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null)
    ? senador.valorEmpenhado
    : destinos.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
  const totalLiquidado = (senador.valorLiquidado !== undefined && senador.valorLiquidado !== null)
    ? senador.valorLiquidado
    : destinos.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
  const totalPago = (senador.valorPago !== undefined && senador.valorPago !== null)
    ? senador.valorPago
    : destinos.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);
  const totalSaldoAPagar = (senador.saldoAPagar !== undefined && senador.saldoAPagar !== null)
    ? senador.saldoAPagar
    : Math.max(0, totalEmpenhado - totalPago);
  const pctEmp = (senador.percentualEmpenhado !== undefined && senador.percentualEmpenhado !== null && senador.percentualEmpenhado > 0)
    ? senador.percentualEmpenhado
    : (totalDotacao > 0 ? (totalEmpenhado / totalDotacao) * 100 : 0);
  const pctPag = (senador.percentualPago !== undefined && senador.percentualPago !== null && senador.percentualPago > 0)
    ? senador.percentualPago
    : (totalDotacao > 0 ? (totalPago / totalDotacao) * 100 : 0);

  // Linhas de cabeçalho informativo
  const cabecalhoLinhas: any[][] = [
    ["RELATÓRIO DE EXECUÇÃO DE EMENDAS PARLAMENTARES - SITUAÇÃO DE EMPENHO E PAGAMENTO"],
    [`Exercício Orçamentário: ${anoExercicio} | Dados Oficiais SIOP / Congresso Nacional`],
    [`Parlamentar: ${senador.nomeParlamentar} | Partido: ${senador.partido || "S/PARTIDO"} - ${senador.uf} | Função: ${cargoRotulo}`],
    [`Nome Completo: ${senador.nomeCompleto}`],
    [
      `Dotação Atual: ${formatarMoeda(totalDotacao)}`,
      `Empenhado: ${formatarMoeda(totalEmpenhado)} (${pctEmp.toFixed(1)}%)`,
      `Liquidado: ${formatarMoeda(totalLiquidado)}`,
      `Pago: ${formatarMoeda(totalPago)} (${pctPag.toFixed(1)}%)`,
      `Saldo a Pagar: ${formatarMoeda(totalSaldoAPagar)}`
    ],
    [] // Linha em branco
  ];

  // Cabeçalho das colunas da tabela
  const cabecalhoColunas = [
    "Nro. Emenda",
    "Beneficiário / Favorecido",
    "CNPJ",
    "Município",
    "UF",
    "Tipo Ente",
    "Órgão (Sigla)",
    "Órgão Completo",
    "Ação Orçamentária",
    "RP",
    "Dotação Inicial (R$)",
    "Dotação Atual (R$)",
    "Empenhado (R$)",
    "% Empenhado",
    "Liquidado (R$)",
    "Pago (R$)",
    "% Pago",
    "Saldo a Pagar (R$)",
    "Nota de Empenho / Documento",
    "Origem do Dado"
  ];

  // Dados das linhas
  const linhasDados = senador.destinos.map((d, index) => {
    const dotIni = d.dotacaoInicial ?? d.dotacaoAtual ?? d.dotacaoTotal ?? 0;
    const dotAtual = d.dotacaoAtual ?? d.dotacaoTotal ?? 0;
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const saldoPagar = emp - pag;
    const pctEmp = dotAtual > 0 ? (emp / dotAtual) * 100 : 0;
    const pctPag = dotAtual > 0 ? (pag / dotAtual) * 100 : 0;

    const nomeOrgao = d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "";
    const siglaOrgao = d.siglaOrgao || obterSiglaOrgao(nomeOrgao);

    const favFormatado = formatarFavorecidoDestino(d).principal;
    const munFormatado = formatarMunicipioEnte(d);
    const origemFormatada = d.origemDestino === 'SIAFI_PORTAL' 
      ? 'SIAFI / Portal Transparência (CGU)' 
      : d.origemDestino === 'TRANSFEREGOV_PIX' 
      ? 'Transferegov.br (Pix Art. 166-A)' 
      : 'SIOP / LOA Oficial';

    return [
      d.nroEmenda || d.numeroEmenda || `#${index + 1}`,
      favFormatado,
      d.cnpjFavorecido || "",
      munFormatado,
      d.ufFavorecido || "",
      d.tipoEnte || "",
      siglaOrgao,
      nomeOrgao,
      d.acao || d.acaoOrcamentaria || "",
      d.rp || d.tipoEmenda || "RP6",
      dotIni,
      dotAtual,
      emp,
      pctEmp / 100,
      liq,
      pag,
      pctPag / 100,
      saldoPagar,
      d.notaEmpenho || "",
      origemFormatada
    ];
  });

  // Linha de totais
  const linhaTotais = [
    "TOTAL GERAL",
    `${senador.destinos.length} destinação(ões)`,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    senador.destinos.reduce((acc, d) => acc + (d.dotacaoInicial ?? d.dotacaoAtual ?? d.dotacaoTotal ?? 0), 0),
    totalDotacao,
    totalEmpenhado,
    totalDotacao > 0 ? (totalEmpenhado / totalDotacao) : 0,
    totalLiquidado,
    totalPago,
    totalDotacao > 0 ? (totalPago / totalDotacao) : 0,
    totalSaldoAPagar,
    ""
  ];

  const sheetData = [...cabecalhoLinhas, cabecalhoColunas, ...linhasDados, linhaTotais];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // Largura das colunas
  ws["!cols"] = [
    { wch: 14 }, // Nro Emenda
    { wch: 38 }, // Beneficiário
    { wch: 20 }, // CNPJ
    { wch: 22 }, // Município
    { wch: 6 },  // UF
    { wch: 22 }, // Tipo Ente
    { wch: 14 }, // Órgão (Sigla)
    { wch: 34 }, // Órgão Completo
    { wch: 28 }, // Ação Orçamentária
    { wch: 8 },  // RP
    { wch: 18 }, // Dotação Inicial
    { wch: 18 }, // Dotação Atual
    { wch: 18 }, // Empenhado
    { wch: 14 }, // % Empenhado
    { wch: 18 }, // Liquidado
    { wch: 18 }, // Pago
    { wch: 14 }, // % Pago
    { wch: 18 }, // Saldo a Pagar
    { wch: 20 }  // Nota de Empenho
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Emendas do Autor");

  const nomeArquivoLimpo = senador.nomeParlamentar
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  XLSX.writeFile(wb, `Emendas_${nomeArquivoLimpo}_${anoExercicio}.xlsx`);
}

/**
 * Exporta o documento Microsoft Word (.doc) em formato A4 Paisagem,
 * contendo foto oficial do parlamentar, cabeçalho institucional,
 * quadro numérico de resumo e tabela de destinações com colunas bem distribuídas e fonte legível.
 */
export async function exportarEmendasAutorWord(senador: SenadorPtEmendas, anoExercicio: number): Promise<void> {
  // Tenta obter foto em Base64 para garantir incorporação no Word
  const fotoBase64 = await obterFotoBase64(senador.foto);

  const cargoRotulo = senador.tipoAutor === "BANCADA"
    ? "Bancada Estadual"
    : senador.tipoAutor === "COMISSAO"
    ? "Comissão Permanente"
    : senador.casa === "CAMARA"
    ? "Deputado(a) Federal"
    : "Senador(a) da República";

  const destinos = Array.isArray(senador.destinos) ? senador.destinos : [];
  const totalDotacao = (senador.dotacaoTotal && senador.dotacaoTotal > 0)
    ? senador.dotacaoTotal
    : destinos.reduce((acc, d) => {
        const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
        const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);
        return acc + dot;
      }, 0);
  const totalEmpenhado = (senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null)
    ? senador.valorEmpenhado
    : destinos.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
  const totalLiquidado = (senador.valorLiquidado !== undefined && senador.valorLiquidado !== null)
    ? senador.valorLiquidado
    : destinos.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
  const totalPago = (senador.valorPago !== undefined && senador.valorPago !== null)
    ? senador.valorPago
    : destinos.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);
  const totalSaldoAPagar = (senador.saldoAPagar !== undefined && senador.saldoAPagar !== null)
    ? senador.saldoAPagar
    : Math.max(0, totalEmpenhado - totalPago);
  const pctEmp = (senador.percentualEmpenhado !== undefined && senador.percentualEmpenhado !== null && senador.percentualEmpenhado > 0)
    ? senador.percentualEmpenhado
    : (totalDotacao > 0 ? (totalEmpenhado / totalDotacao) * 100 : 0);
  const pctPag = (senador.percentualPago !== undefined && senador.percentualPago !== null && senador.percentualPago > 0)
    ? senador.percentualPago
    : (totalDotacao > 0 ? (totalPago / totalDotacao) * 100 : 0);

  // Iniciais para avatar caso não haja foto
  const iniciais = senador.nomeParlamentar
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "PL";

  // Gerador de linhas HTML da tabela
  const linhasTabelaHtml = destinos.map((d, index) => {
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const dotAtual = (d.dotacaoAtual && d.dotacaoAtual > 0)
      ? d.dotacaoAtual
      : ((d.dotacaoTotal && d.dotacaoTotal > 0)
        ? d.dotacaoTotal
        : emp);
    const saldoPagar = Math.max(0, emp - pag);
    const pctP = dotAtual > 0 ? (pag / dotAtual) * 100 : (emp > 0 ? (pag / emp) * 100 : 0);

    const nomeOrgao = d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "";
    const siglaOrgao = d.siglaOrgao || obterSiglaOrgao(nomeOrgao);

    const favFormatado = formatarFavorecidoDestino(d).principal;
    const munFormatado = formatarMunicipioEnte(d);

    return `
      <tr style="background-color: ${index % 2 === 0 ? '#ffffff' : '#f8fafc'};">
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: center; font-weight: bold; color: #003366; font-size: 8.5pt;">
          ${escapeHtml(d.nroEmenda || d.numeroEmenda || `#${index + 1}`)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; font-size: 8.5pt;">
          <div style="font-weight: bold; color: #0f172a;">${escapeHtml(favFormatado)}</div>
          ${munFormatado ? `<div style="font-size: 7.5pt; color: #64748b; margin-top: 1pt;">${escapeHtml(munFormatado)} ${d.cnpjFavorecido ? `• CNPJ: ${escapeHtml(d.cnpjFavorecido)}` : ''}</div>` : ''}
          ${d.notaEmpenho ? `<div style="font-size: 7pt; color: #0284c7; font-family: monospace; margin-top: 1pt;">NE/Doc: ${escapeHtml(d.notaEmpenho)} ${d.origemDestino === 'SIAFI_PORTAL' ? '(SIAFI)' : d.origemDestino === 'TRANSFEREGOV_PIX' ? '(Transferegov)' : ''}</div>` : ''}
          ${d.ehSaldoPendente ? `<div style="font-size: 7.5pt; color: #64748b; font-style: italic;">Aguardando nota de empenho</div>` : ''}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: center; font-weight: bold; color: #1e293b; font-size: 8.5pt; background-color: #f1f5f9;">
          ${escapeHtml(siglaOrgao)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; font-size: 8pt; color: #334155;">
          ${escapeHtml(d.acao || d.acaoOrcamentaria || "-")}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: center; font-size: 8pt; font-weight: bold; color: #0369a1;">
          ${escapeHtml(d.rp || d.tipoEmenda || "RP6")}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: right; font-size: 8.5pt; color: #003366; font-weight: bold; white-space: nowrap;">
          ${formatarMoeda(dotAtual)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: right; font-size: 8.5pt; color: #92400e; font-weight: bold; white-space: nowrap;">
          ${formatarMoeda(emp)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: right; font-size: 8.5pt; color: #1e40af; white-space: nowrap;">
          ${formatarMoeda(liq)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: right; font-size: 8.5pt; color: #065f46; font-weight: bold; white-space: nowrap;">
          ${formatarMoeda(pag)}
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: center; font-size: 8pt; font-weight: bold; color: #065f46; white-space: nowrap;">
          ${pctP.toFixed(1)}%
        </td>
        <td style="padding: 5pt 4pt; border: 0.5pt solid #cbd5e1; text-align: right; font-size: 8.5pt; color: #b45309; white-space: nowrap;">
          ${formatarMoeda(saldoPagar)}
        </td>
      </tr>
    `;
  }).join("");

  // Conteúdo completo em formato compatível com MS Word (A4 Paisagem / Landscape)
  const conteudoWord = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office'
          xmlns:w='urn:schemas-microsoft-com:office:word'
          xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>Relatório de Emendas - ${escapeHtml(senador.nomeParlamentar)}</title>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        @page Section1 {
          size: 297mm 210mm; /* A4 Paisagem (29.7cm x 21.0cm) */
          mso-page-orientation: landscape;
          margin: 12mm 12mm 12mm 12mm;
        }
        div.Section1 {
          page: Section1;
        }
        body {
          font-family: 'Segoe UI', Calibri, Arial, sans-serif;
          font-size: 9pt;
          color: #0f172a;
          background-color: #ffffff;
          margin: 0;
          padding: 0;
        }
        table {
          border-collapse: collapse;
          width: 100%;
          mso-table-lspace: 0pt;
          mso-table-rspace: 0pt;
        }
        .kpi-box {
          border: 1pt solid #cbd5e1;
          background-color: #f8fafc;
          padding: 6pt 8pt;
          text-align: center;
        }
      </style>
    </head>
    <body>
      <div class="Section1">
        
        <!-- CABEÇALHO INSTITUCIONAL COM FOTO OFICIAL -->
        <table style="width: 100%; margin-bottom: 12pt; border-bottom: 2pt solid #003366; padding-bottom: 8pt;">
          <tr>
            <!-- Coluna da Foto Oficial -->
            <td style="width: 80pt; vertical-align: middle; padding-right: 12pt;">
              ${fotoBase64 ? `
                <img src="${fotoBase64}" alt="${escapeHtml(senador.nomeParlamentar)}" style="width: 70pt; height: 70pt; border-radius: 6pt; border: 1.5pt solid #003366; object-fit: cover;" width="93" height="93" />
              ` : `
                <div style="width: 70pt; height: 70pt; border-radius: 6pt; background-color: #003366; color: #ffffff; font-size: 20pt; font-weight: bold; text-align: center; line-height: 70pt; border: 1.5pt solid #002244;">
                  ${escapeHtml(iniciais)}
                </div>
              `}
            </td>

            <!-- Coluna de Identificação do Parlamentar -->
            <td style="vertical-align: middle;">
              <div style="font-size: 8.5pt; font-weight: bold; color: #64748b; text-transform: uppercase; letter-spacing: 0.5pt;">
                Congresso Nacional • Exercício Orçamentário ${anoExercicio}
              </div>
              <div style="font-size: 16pt; font-weight: 900; color: #003366; line-height: 1.2; margin: 2pt 0;">
                ${escapeHtml(senador.nomeParlamentar)}
              </div>
              <div style="font-size: 9.5pt; font-weight: bold; color: #334155;">
                <span style="background-color: #003366; color: #ffffff; padding: 2pt 6pt; border-radius: 3pt; font-size: 8.5pt;">
                  ${escapeHtml(senador.partido || "S/PARTIDO")} - ${escapeHtml(senador.uf)}
                </span>
                &nbsp;•&nbsp; ${escapeHtml(cargoRotulo)}
              </div>
              <div style="font-size: 8.5pt; color: #64748b; margin-top: 3pt;">
                ${escapeHtml(senador.nomeCompleto)}
              </div>
            </td>

            <!-- Coluna da Fonte e Data de Emissão -->
            <td style="vertical-align: middle; text-align: right; width: 170pt;">
              <div style="font-size: 8pt; color: #64748b;">
                Relatório Oficial de Emendas
              </div>
              <div style="font-size: 8.5pt; font-weight: bold; color: #003366; margin-top: 1pt;">
                Situação de Empenho e Pagamento
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8; margin-top: 3pt;">
                Fonte: SIOP / Ministério do Planejamento<br/>
                Emitido em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </td>
          </tr>
        </table>

        <!-- QUADRO DE RESUMO DA EXECUÇÃO (KPIS) -->
        <table style="width: 100%; margin-bottom: 12pt;">
          <tr>
            <td class="kpi-box" style="width: 20%; border-left: 3pt solid #003366;">
              <div style="font-size: 7.5pt; font-weight: bold; color: #64748b; text-transform: uppercase;">Dotação Atual</div>
              <div style="font-size: 11pt; font-weight: 900; color: #003366; margin-top: 2pt;">
                R$ ${formatarMilhoes(totalDotacao)} mi
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8;">${formatarMoeda(totalDotacao)}</div>
            </td>
            <td style="width: 5pt;"></td>
            <td class="kpi-box" style="width: 20%; border-left: 3pt solid #b45309;">
              <div style="font-size: 7.5pt; font-weight: bold; color: #b45309; text-transform: uppercase;">Empenhado (${pctEmp.toFixed(1)}%)</div>
              <div style="font-size: 11pt; font-weight: 900; color: #92400e; margin-top: 2pt;">
                R$ ${formatarMilhoes(totalEmpenhado)} mi
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8;">${formatarMoeda(totalEmpenhado)}</div>
            </td>
            <td style="width: 5pt;"></td>
            <td class="kpi-box" style="width: 20%; border-left: 3pt solid #1d4ed8;">
              <div style="font-size: 7.5pt; font-weight: bold; color: #1d4ed8; text-transform: uppercase;">Liquidado</div>
              <div style="font-size: 11pt; font-weight: 900; color: #1e40af; margin-top: 2pt;">
                R$ ${formatarMilhoes(totalLiquidado)} mi
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8;">${formatarMoeda(totalLiquidado)}</div>
            </td>
            <td style="width: 5pt;"></td>
            <td class="kpi-box" style="width: 20%; border-left: 3pt solid #059669;">
              <div style="font-size: 7.5pt; font-weight: bold; color: #059669; text-transform: uppercase;">Pago (${pctPag.toFixed(1)}%)</div>
              <div style="font-size: 11pt; font-weight: 900; color: #065f46; margin-top: 2pt;">
                R$ ${formatarMilhoes(totalPago)} mi
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8;">${formatarMoeda(totalPago)}</div>
            </td>
            <td style="width: 5pt;"></td>
            <td class="kpi-box" style="width: 20%; border-left: 3pt solid #d97706;">
              <div style="font-size: 7.5pt; font-weight: bold; color: #d97706; text-transform: uppercase;">Saldo a Pagar</div>
              <div style="font-size: 11pt; font-weight: 900; color: #b45309; margin-top: 2pt;">
                R$ ${formatarMilhoes(totalSaldoAPagar)} mi
              </div>
              <div style="font-size: 7.5pt; color: #94a3b8;">${formatarMoeda(totalSaldoAPagar)}</div>
            </td>
          </tr>
        </table>

        <!-- TÍTULO DA TABELA -->
        <div style="font-size: 10pt; font-weight: bold; color: #003366; margin-bottom: 5pt; padding-left: 2pt;">
          Demonstrativo Detalhado de Emendas e Destinações (${senador.destinos.length} registros)
        </div>

        <!-- TABELA DE SITUAÇÃO DE EMPENHO E PAGAMENTO DAS EMENDAS (A4 PAISAGEM) -->
        <table style="width: 100%; border: 1pt solid #cbd5e1; font-size: 8.5pt;">
          <thead>
            <tr style="background-color: #003366; color: #ffffff;">
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: center; width: 55pt; font-size: 8pt; text-transform: uppercase;">Nº Emenda</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: left; width: 170pt; font-size: 8pt; text-transform: uppercase;">Favorecido / Destino</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: center; width: 50pt; font-size: 8pt; text-transform: uppercase;">Órgão</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: left; width: 100pt; font-size: 8pt; text-transform: uppercase;">Ação</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: center; width: 35pt; font-size: 8pt; text-transform: uppercase;">RP</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: right; width: 68pt; font-size: 8pt; text-transform: uppercase;">Dotação Atual</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: right; width: 68pt; font-size: 8pt; text-transform: uppercase;">Empenhado</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: right; width: 68pt; font-size: 8pt; text-transform: uppercase;">Liquidado</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: right; width: 68pt; font-size: 8pt; text-transform: uppercase;">Pago</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: center; width: 42pt; font-size: 8pt; text-transform: uppercase;">% Pago</th>
              <th style="padding: 6pt 4pt; border: 0.5pt solid #002244; text-align: right; width: 68pt; font-size: 8pt; text-transform: uppercase;">Saldo a Pagar</th>
            </tr>
          </thead>
          <tbody>
            ${linhasTabelaHtml}
          </tbody>
          <tfoot>
            <tr style="background-color: #0f172a; color: #ffffff; font-weight: bold;">
              <td colspan="5" style="padding: 6pt 5pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; text-transform: uppercase;">
                TOTAIS CONSOLIDADOS (${senador.destinos.length} destinações):
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; white-space: nowrap;">
                ${formatarMoeda(totalDotacao)}
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; color: #fde68a; white-space: nowrap;">
                ${formatarMoeda(totalEmpenhado)}
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; white-space: nowrap;">
                ${formatarMoeda(totalLiquidado)}
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; color: #a7f3d0; white-space: nowrap;">
                ${formatarMoeda(totalPago)}
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: center; font-size: 8.5pt; color: #a7f3d0; white-space: nowrap;">
                ${pctPag.toFixed(1)}%
              </td>
              <td style="padding: 6pt 4pt; border: 0.5pt solid #0f172a; text-align: right; font-size: 8.5pt; color: #fde68a; white-space: nowrap;">
                ${formatarMoeda(totalSaldoAPagar)}
              </td>
            </tr>
          </tfoot>
        </table>

        <!-- RODAPÉ DE RASTREABILIDADE -->
        <table style="width: 100%; margin-top: 10pt; font-size: 7.5pt; color: #64748b; border-top: 0.5pt solid #e2e8f0; padding-top: 4pt;">
          <tr>
            <td>
              Documento gerado automaticamente pelo Sistema de Acompanhamento Orçamentário e Emendas Parlamentares.
            </td>
            <td style="text-align: right;">
              Página 1 de 1 • Formato A4 Paisagem (Landscape)
            </td>
          </tr>
        </table>

      </div>
    </body>
    </html>
  `;

  // Cria o Blob com MIME type do MS Word e faz o download
  const blob = new Blob(["\ufeff", conteudoWord], {
    type: "application/msword;charset=utf-8"
  });

  const urlBlob = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlBlob;

  const nomeArquivoLimpo = senador.nomeParlamentar
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  link.download = `Relatorio_Emendas_${nomeArquivoLimpo}_${anoExercicio}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(urlBlob), 3000);
}

/**
 * Exporta um arquivo HTML autônomo e interativo do relatório de emendas do parlamentar.
 * O arquivo HTML possui layout e conteúdo idênticos ao do app, incluindo foto oficial,
 * cards resumo, tabela completa com filtros em tempo real e BOTÕES EMBUTIDOS PARA
 * GERAR OS ARQUIVOS WORD (.doc A4 Paisagem) E EXCEL (.xls) diretamente a partir dele!
 */
export async function exportarEmendasAutorHtml(senador: SenadorPtEmendas, anoExercicio: number): Promise<void> {
  let fotoBase64: string | null = null;
  if (senador.foto) {
    fotoBase64 = await obterFotoBase64(senador.foto);
  }

  let destinos = Array.isArray(senador.destinos) ? [...senador.destinos] : [];
  if (destinos.length === 0 && Array.isArray(senador.emendasDetalhadas) && senador.emendasDetalhadas.length > 0) {
    destinos = senador.emendasDetalhadas.map((e: any, idx: number) => ({
      nroEmenda: e.numeroEmenda || e.numero || `${senador.codigoAutorOrcamento || 'EMENDA'}-${String(idx + 1).padStart(4, '0')}`,
      nomeFavorecido: e.beneficiario || e.favorecido || e.objeto || "Execução Orçamentária",
      cnpjFavorecido: e.cnpjFavorecido || e.cnpj || "",
      municipioFavorecido: e.municipio || senador.uf,
      ufFavorecido: e.uf || senador.uf,
      tipoEnte: e.tipoEnte || "Público",
      orgao: e.orgao || e.nomeOrgao || "Órgão Executor",
      nomeOrgaoUge: e.nomeOrgaoUge || e.nomeOrgao || e.orgao || "Órgão Executor",
      siglaOrgao: e.siglaOrgao || (e.orgao ? obterSiglaOrgao(e.orgao) : "OGU"),
      acao: e.funcao || e.acaoOrcamentaria || "Apoio a Políticas Públicas",
      acaoOrcamentaria: e.acaoOrcamentaria || e.acao || "Apoio a Políticas Públicas",
      rp: e.rp || e.resultadoPrimario || senador.tipoEmenda || "RP6",
      dotacaoAtual: e.dotacaoAtual || e.dotacao || 0,
      dotacaoTotal: e.dotacaoTotal || e.dotacaoAtual || e.dotacao || 0,
      empenhado: e.valorEmpenhado || e.empenhado || 0,
      liquidado: e.valorLiquidado || e.liquidado || 0,
      pago: e.valorPago || e.pago || 0,
      notaEmpenho: e.notaEmpenho || "",
      ehSaldoPendente: false
    }));
  }

  const cargoRotulo = senador.tipoAutor === "BANCADA"
    ? "Bancada Estadual"
    : senador.tipoAutor === "COMISSAO"
    ? "Comissão Permanente"
    : senador.casa === "CAMARA"
    ? "Deputado(a) Federal"
    : "Senador(a) da República";

  const totalDotacao = (senador.dotacaoTotal && senador.dotacaoTotal > 0)
    ? senador.dotacaoTotal
    : destinos.reduce((acc, d) => {
        const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
        const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);
        return acc + dot;
      }, 0);
  const totalEmpenhado = (senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null)
    ? senador.valorEmpenhado
    : destinos.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
  const totalLiquidado = (senador.valorLiquidado !== undefined && senador.valorLiquidado !== null)
    ? senador.valorLiquidado
    : destinos.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
  const totalPago = (senador.valorPago !== undefined && senador.valorPago !== null)
    ? senador.valorPago
    : destinos.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);
  const totalSaldoAPagar = (senador.saldoAPagar !== undefined && senador.saldoAPagar !== null)
    ? senador.saldoAPagar
    : Math.max(0, totalEmpenhado - totalPago);
  const pctEmp = (senador.percentualEmpenhado !== undefined && senador.percentualEmpenhado !== null && senador.percentualEmpenhado > 0)
    ? senador.percentualEmpenhado
    : (totalDotacao > 0 ? (totalEmpenhado / totalDotacao) * 100 : 0);
  const pctPag = (senador.percentualPago !== undefined && senador.percentualPago !== null && senador.percentualPago > 0)
    ? senador.percentualPago
    : (totalDotacao > 0 ? (totalPago / totalDotacao) * 100 : 0);

  // Se destinos estiver vazio mas o parlamentar possuir valores oficiais, sintetiza linha de execução oficial
  if (destinos.length === 0 && (totalDotacao > 0 || totalEmpenhado > 0 || totalPago > 0)) {
    destinos = [{
      nroEmenda: `${senador.codigoAutorOrcamento || 'LOA'}-${anoExercicio}`,
      nomeFavorecido: `Execução Orçamentária Oficial - ${senador.nomeParlamentar}`,
      cnpjFavorecido: "",
      municipioFavorecido: senador.uf === 'BR' ? 'Nacional' : `Estado (${senador.uf})`,
      ufFavorecido: senador.uf,
      tipoEnte: 'Orçamento Geral da União',
      orgao: 'Órgãos Setoriais da União',
      nomeOrgaoUge: 'Órgãos Setoriais da União',
      siglaOrgao: 'OGU',
      acao: 'Execução de Emendas no Orçamento',
      acaoOrcamentaria: 'Execução de Emendas no Orçamento',
      rp: senador.tipoEmenda || 'RP6',
      dotacaoAtual: totalDotacao,
      dotacaoTotal: totalDotacao,
      empenhado: totalEmpenhado,
      liquidado: totalLiquidado,
      pago: totalPago,
      notaEmpenho: "",
      ehSaldoPendente: false
    }];
  }

  const tsMps = obterUltimaAtualizacaoMps() || Date.now();
  const tsEmendas = obterUltimaAtualizacaoEmendas() || Date.now();

  const notaSenado = formatarDataHoraObservacao(tsMps);
  const notaBase = formatarDataHoraObservacao(tsEmendas);
  const notaRelatorio = formatarDataHoraObservacao(new Date());
  const usuarioLogado = obterUsuarioLogado();
  const nomeUsuarioRelatorio = (usuarioLogado?.nome || usuarioLogado?.primeiroNome || "Visitante").trim();

  const dataHoraAtual = `${notaRelatorio.data}, às ${notaRelatorio.hora}`;

  const nomeArquivoBase = `Relatorio_Emendas_${(senador.nomeParlamentar || "Parlamentar")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")}_${anoExercicio}`;

  // Prepara os dados JSON embutidos para exportação interna
  const dadosExportacaoJson = JSON.stringify(destinos.map((d, i) => {
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const dotAtual = (d.dotacaoAtual && d.dotacaoAtual > 0)
      ? d.dotacaoAtual
      : ((d.dotacaoTotal && d.dotacaoTotal > 0)
        ? d.dotacaoTotal
        : emp);
    const saldo = Math.max(0, emp - pag);
    const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");
    const favFormatado = formatarFavorecidoDestino(d).principal;
    const munFormatado = formatarMunicipioEnte(d);
    return {
      num: d.nroEmenda || d.numeroEmenda || `#${i + 1}`,
      favorecido: favFormatado || d.nomeFavorecido || "",
      cnpj: d.cnpjFavorecido || "",
      municipio: munFormatado || d.municipioFavorecido || "",
      uf: d.ufFavorecido || senador.uf || "",
      tipoEnte: d.tipoEnte || "",
      siglaOrgao: sigla,
      orgaoCompleto: d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "",
      acao: d.acao || "",
      rp: d.rp || senador.tipoEmenda || "RP6",
      dotacao: dotAtual,
      empenhado: emp,
      liquidado: liq,
      pago: pag,
      saldo: saldo,
      pctEmp: dotAtual > 0 ? (emp / dotAtual) * 100 : (emp > 0 ? 100 : 0),
      pctPag: dotAtual > 0 ? (pag / dotAtual) * 100 : (emp > 0 ? (pag / emp) * 100 : 0),
      notaEmpenho: d.notaEmpenho || ""
    };
  }));

  const htmlDocumento = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relatório de Emendas - ${escapeHtml(senador.nomeParlamentar)} (${anoExercicio})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    body { background-color: #f8fafc; color: #0f172a; padding: 24px; line-height: 1.5; }
    .container { max-width: 1440px; margin: 0 auto; background: #ffffff; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); overflow: hidden; border: 1px solid #e2e8f0; }
    .header { background: #003366; color: #ffffff; padding: 24px 32px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
    .header-left { display: flex; align-items: center; gap: 20px; }
    .avatar { width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: 3px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.2); background: #ffffff; }
    .avatar-fallback { width: 72px; height: 72px; border-radius: 50%; border: 3px solid #ffffff; background: #002244; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: bold; color: #ffffff; }
    .header-title h1 { font-size: 24px; font-weight: 900; letter-spacing: -0.5px; margin-bottom: 4px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-right: 6px; }
    .badge-bancada { background: #1e293b; color: #ffffff; border: 1px solid #334155; }
    .badge-cargo { background: #1d4ed8; color: #ffffff; border: 1px solid #2563eb; }
    .badge-partido { background: #ffffff; color: #003366; border: 1px solid #cbd5e1; }
    .header-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .btn-export { display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; border: none; transition: all 0.15s ease; box-shadow: 0 2px 4px rgba(0,0,0,0.12); }
    .btn-word { background: #1e40af; color: #ffffff; }
    .btn-word:hover { background: #1d4ed8; }
    .btn-excel { background: #065f46; color: #ffffff; }
    .btn-excel:hover { background: #047857; }
    .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; padding: 24px 32px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
    .card { background: #ffffff; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .card-label { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
    .card-value { font-size: 20px; font-weight: 900; color: #0f172a; }
    .card-pct { font-size: 12px; font-weight: 700; margin-top: 4px; }
    .pct-amber { color: #b45309; }
    .pct-emerald { color: #047857; }
    .toolbar { padding: 16px 32px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; background: #ffffff; border-bottom: 1px solid #e2e8f0; }
    .search-box { flex: 1; min-width: 260px; max-width: 480px; position: relative; }
    .search-input { width: 100%; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; outline: none; }
    .search-input:focus { border-color: #003366; box-shadow: 0 0 0 3px rgba(0,51,102,0.15); }
    .counter { font-size: 13px; color: #64748b; font-weight: 600; }
    .table-container { overflow-x: auto; padding: 0 32px 32px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; text-align: left; }
    th { background: #003366; color: #ffffff; padding: 12px 10px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #002244; white-space: nowrap; }
    td { padding: 12px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    tr:nth-child(even) td { background-color: #f8fafc; }
    tr:hover td { background-color: #f1f5f9; }
    .tag-orgao { display: inline-block; padding: 3px 8px; border-radius: 6px; font-weight: 800; font-size: 11px; background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; }
    .tag-situacao { display: inline-block; padding: 3px 8px; border-radius: 9999px; font-weight: 800; font-size: 10px; }
    .situacao-pago { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
    .situacao-empenhado { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .situacao-pendente { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .val-num { font-weight: 700; text-align: right; white-space: nowrap; }
    .footer { padding: 16px 32px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; align-items: center; flex-wrap: gap; }
    @media print {
      body { padding: 0; background: #fff; }
      .header-actions, .toolbar { display: none; }
      .container { box-shadow: none; border: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Cabeçalho Institucional -->
    <div class="header">
      <div class="header-left">
        ${fotoBase64 ? `<img src="${fotoBase64}" alt="${escapeHtml(senador.nomeParlamentar)}" class="avatar">` : `<div class="avatar-fallback">${escapeHtml((senador.nomeParlamentar || "PT").substring(0, 2))}</div>`}
        <div class="header-title">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px;">
            <span class="badge ${senador.tipoAutor === 'BANCADA' ? 'badge-bancada' : 'badge-cargo'}">${escapeHtml(cargoRotulo)}</span>
            <span class="badge badge-partido">${escapeHtml(senador.partido || "S/PARTIDO")} - ${escapeHtml(senador.uf)}</span>
            <span style="font-size: 12px; opacity: 0.85; font-weight: 600;">Exercício ${anoExercicio}</span>
          </div>
          <h1>${escapeHtml(senador.nomeParlamentar)}</h1>
          <div style="font-size: 13px; opacity: 0.9;">${escapeHtml(senador.nomeCompleto)}</div>
        </div>
      </div>
      
      <!-- Ações Embutidas: Geração de Word e Excel DIRETO do HTML -->
      <div class="header-actions">
        <button type="button" class="btn-export btn-word" onclick="gerarWordEmbutido()" title="Baixar documento Word formatado em A4 Paisagem">
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM6 20V4h7v5h5v11H6z"/></svg>
          <span>Baixar Word (.doc)</span>
        </button>
        <button type="button" class="btn-export btn-excel" onclick="gerarExcelEmbutido()" title="Baixar planilha Excel com os dados de empenho e pagamento">
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM6 20V4h7v5h5v11H6z"/></svg>
          <span>Baixar Excel (.xls)</span>
        </button>
      </div>
    </div>

    <!-- Cards Resumo Orçamentário -->
    <div class="cards-grid">
      <div class="card">
        <div class="card-label">Dotação Atualizada</div>
        <div class="card-value">${formatarMoeda(totalDotacao)}</div>
        <div class="card-pct" style="color: #003366;">100% autorizado</div>
      </div>
      <div class="card">
        <div class="card-label">Valor Empenhado</div>
        <div class="card-value">${formatarMoeda(totalEmpenhado)}</div>
        <div class="card-pct pct-amber">${pctEmp.toFixed(1)}% empenhado</div>
      </div>
      <div class="card">
        <div class="card-label">Valor Liquidado</div>
        <div class="card-value">${formatarMoeda(totalLiquidado)}</div>
        <div class="card-pct" style="color: #64748b;">${totalDotacao > 0 ? ((totalLiquidado / totalDotacao) * 100).toFixed(1) : "0.0"}% liquidado</div>
      </div>
      <div class="card">
        <div class="card-label">Valor Pago</div>
        <div class="card-value" style="color: #047857;">${formatarMoeda(totalPago)}</div>
        <div class="card-pct pct-emerald">${pctPag.toFixed(1)}% pago</div>
      </div>
      <div class="card">
        <div class="card-label">Saldo a Pagar</div>
        <div class="card-value" style="color: #b45309;">${formatarMoeda(totalSaldoAPagar)}</div>
        <div class="card-pct pct-amber">Restos a Pagar</div>
      </div>
    </div>

    <!-- Barra de Ferramentas / Busca Interativa -->
    <div class="toolbar">
      <div class="search-box">
        <input type="text" id="campoBusca" class="search-input" placeholder="Filtrar por emenda, favorecido, órgão, município ou CNPJ..." onkeyup="filtrarTabela(this.value)">
      </div>
      <div class="counter">
        Exibindo <strong id="contadorVisiveis">${destinos.length}</strong> de <strong>${destinos.length}</strong> emendas
      </div>
    </div>

    <!-- Tabela de Emendas -->
    <div class="table-container">
      <table id="tabelaEmendas">
        <thead>
          <tr>
            <th>Nº Emenda</th>
            <th>Beneficiário / Favorecido</th>
            <th>Município / UF</th>
            <th>Órgão</th>
            <th style="text-align: right;">Dotação (R$)</th>
            <th style="text-align: right;">Empenhado (R$)</th>
            <th style="text-align: right;">Liquidado (R$)</th>
            <th style="text-align: right;">Pago (R$)</th>
            <th style="text-align: center;">% Pago</th>
            <th style="text-align: right;">Saldo a Pagar (R$)</th>
            <th style="text-align: center;">Situação</th>
          </tr>
        </thead>
        <tbody>
          ${destinos.map((d, i) => {
            const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
            const liq = d.liquidado ?? d.valorLiquidado ?? 0;
            const pag = d.pago ?? d.valorPago ?? 0;
            const dotAtual = (d.dotacaoAtual && d.dotacaoAtual > 0)
              ? d.dotacaoAtual
              : ((d.dotacaoTotal && d.dotacaoTotal > 0)
                ? d.dotacaoTotal
                : emp);
            const saldo = Math.max(0, emp - pag);
            const pct = dotAtual > 0 ? (pag / dotAtual) * 100 : (emp > 0 ? (pag / emp) * 100 : 0);
            const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");
            const favFormatado = formatarFavorecidoDestino(d).principal;
            const munFormatado = formatarMunicipioEnte(d);
            const ehPago = pag > 0 && pag >= (dotAtual > 0 ? dotAtual * 0.9 : emp * 0.9);
            const ehEmpenhado = emp > 0;
            const situacaoClass = ehPago ? "situacao-pago" : ehEmpenhado ? "situacao-empenhado" : "situacao-pendente";
            const situacaoTexto = d.ehSaldoPendente ? "A Definir" : ehPago ? "Pago Integral" : ehEmpenhado ? "Empenhado" : "Aguardando";

            return `<tr class="linha-emenda">
              <td style="font-weight: 800; color: #003366;">${escapeHtml(d.nroEmenda || d.numeroEmenda || `#${i + 1}`)}</td>
              <td>
                <div style="font-weight: 700; color: #0f172a;">${escapeHtml(favFormatado)}</div>
                <div style="font-size: 11px; color: #64748b;">${d.cnpjFavorecido ? `CNPJ: ${escapeHtml(d.cnpjFavorecido)} • ` : ""}${escapeHtml(d.tipoEnte || "")}</div>
                ${d.ehSaldoPendente ? `<div style="font-size: 11px; color: #b45309; font-style: italic;">Aguardando nota de empenho</div>` : ""}
              </td>
              <td>${escapeHtml(munFormatado)}</td>
              <td><span class="tag-orgao" title="${escapeHtml(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "")}">${escapeHtml(sigla)}</span></td>
              <td class="val-num">${formatarMoeda(dotAtual)}</td>
              <td class="val-num" style="color: #b45309;">${formatarMoeda(emp)}</td>
              <td class="val-num">${formatarMoeda(liq)}</td>
              <td class="val-num" style="color: #047857;">${formatarMoeda(pag)}</td>
              <td style="text-align: center; font-weight: 700;">${pct.toFixed(1)}%</td>
              <td class="val-num" style="color: #b45309;">${formatarMoeda(saldo)}</td>
              <td style="text-align: center;"><span class="tag-situacao ${situacaoClass}">${situacaoTexto}</span></td>
            </tr>`;
          }).join("")}
        </tbody>
        <tfoot>
          <tr style="background: #003366; color: #ffffff; font-weight: 800;">
            <td colspan="4" style="padding: 12px 10px;">TOTAL GERAL (${destinos.length} emendas)</td>
            <td class="val-num" style="color: #ffffff;">${formatarMoeda(totalDotacao)}</td>
            <td class="val-num" style="color: #fde68a;">${formatarMoeda(totalEmpenhado)}</td>
            <td class="val-num" style="color: #ffffff;">${formatarMoeda(totalLiquidado)}</td>
            <td class="val-num" style="color: #a7f3d0;">${formatarMoeda(totalPago)}</td>
            <td style="text-align: center; color: #a7f3d0;">${pctPag.toFixed(1)}%</td>
            <td class="val-num" style="color: #fde68a;">${formatarMoeda(totalSaldoAPagar)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Grid de Notas de Rodapé em 3 Cartões -->
    <div id="grid-notas-rodape-relatorio" style="margin-top: 20px; margin-bottom: 20px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; font-size: 11px; color: #334155; line-height: 1.4;">
        <div style="background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #cbd5e1; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
          Informações sobre dotação e tramitação no Congresso Nacional atualizadas em <strong>${notaSenado.data}</strong>, às <strong>${notaSenado.hora}</strong>.
        </div>
        <div style="background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #cbd5e1; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
          Informações sobre empenho, liquidação e pagamento atualizadas em <strong>${notaBase.data}</strong>, às <strong>${notaBase.hora}</strong>.
        </div>
        <div style="background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #cbd5e1; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
          Relatório produzido por <strong>${escapeHtml(nomeUsuarioRelatorio)}</strong> em <strong>${notaRelatorio.data}</strong>, às <strong>${notaRelatorio.hora}</strong>.
        </div>
      </div>
    </div>
  </div>

  <!-- SCRIPT EMBUTIDO PARA EXPORTAÇÃO NATIVA DE WORD E EXCEL DIRETAMENTE DO ARQUIVO HTML -->
  <script>
    var DADOS_EMENDAS = ${dadosExportacaoJson};
    var NOME_AUTOR = "${escapeHtml(senador.nomeParlamentar)}";
    var NOME_COMPLETO = "${escapeHtml(senador.nomeCompleto)}";
    var CARGO_ROTULO = "${escapeHtml(cargoRotulo)}";
    var PARTIDO_UF = "${escapeHtml(senador.partido || 'S/PARTIDO')} - ${escapeHtml(senador.uf)}";
    var ANO_EXERCICIO = "${anoExercicio}";
    var FOTO_BASE64 = ${fotoBase64 ? `"${fotoBase64}"` : 'null'};

    function filtrarTabela(termo) {
      var t = (termo || '').toLowerCase().trim();
      var linhas = document.querySelectorAll('.linha-emenda');
      var visiveis = 0;
      linhas.forEach(function(linha) {
        var texto = linha.textContent.toLowerCase();
        if (!t || texto.indexOf(t) > -1) {
          linha.style.display = '';
          visiveis++;
        } else {
          linha.style.display = 'none';
        }
      });
      document.getElementById('contadorVisiveis').innerText = visiveis;
    }

    // Geração Embutida do Documento Word (A4 Paisagem)
    function gerarWordEmbutido() {
      var htmlWord = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
        '<head><meta charset="utf-8"><title>Relatório Word</title>' +
        '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:DoNotOptimizeForBrowser/><w:Orientation>Landscape</w:Orientation></w:WordDocument></xml><![endif]-->' +
        '<style>' +
        '@page Section1 { size: 841.9pt 595.3pt; mso-page-orientation: landscape; margin: 1.0cm; }' +
        'div.Section1 { page: Section1; }' +
        'body { font-family: "Segoe UI", Arial, sans-serif; font-size: 8.5pt; color: #0f172a; }' +
        'table { border-collapse: collapse; width: 100%; }' +
        'th { background-color: #003366; color: #ffffff; font-size: 8pt; font-weight: bold; padding: 4pt; border: 0.5pt solid #002244; }' +
        'td { padding: 4pt; border: 0.5pt solid #cbd5e1; font-size: 8pt; vertical-align: middle; }' +
        '</style></head><body><div class="Section1">' +
        '<h2 style="color: #003366; margin: 0 0 4pt 0;">RELATÓRIO DE EXECUÇÃO DE EMENDAS PARLAMENTARES</h2>' +
        '<div style="font-size: 9pt; margin-bottom: 8pt;">Parlamentar: <b>' + NOME_AUTOR + '</b> (' + PARTIDO_UF + ') • ' + CARGO_ROTULO + ' • Exercício ' + ANO_EXERCICIO + '</div>' +
        '<table><thead><tr>' +
        '<th>Nº Emenda</th><th>Favorecido</th><th>Município/UF</th><th>Órgão</th><th style="text-align:right;">Dotação (R$)</th><th style="text-align:right;">Empenhado (R$)</th><th style="text-align:right;">Pago (R$)</th><th style="text-align:center;">% Pago</th><th style="text-align:right;">Saldo (R$)</th>' +
        '</tr></thead><tbody>';

      DADOS_EMENDAS.forEach(function(d) {
        htmlWord += '<tr>' +
          '<td><b>' + d.num + '</b></td>' +
          '<td>' + d.favorecido + '<br><span style="font-size:7pt;color:#64748b;">CNPJ: ' + d.cnpj + '</span></td>' +
          '<td>' + d.municipio + '/' + d.uf + '</td>' +
          '<td>' + d.siglaOrgao + '</td>' +
          '<td style="text-align:right;">' + d.dotacao.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;color:#b45309;">' + d.empenhado.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;color:#047857;">' + d.pago.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:center;">' + d.pctPag.toFixed(1) + '%</td>' +
          '<td style="text-align:right;color:#b45309;">' + d.saldo.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '</tr>';
      });

      htmlWord += '</tbody></table></div></body></html>';

      var blob = new Blob(["\\ufeff", htmlWord], { type: "application/msword;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "${nomeArquivoBase}.doc";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }

    // Geração Embutida de Planilha Excel (.xls XML formatado)
    function gerarExcelEmbutido() {
      var parts = [
        '<?xml version="1.0"?>',
        '<?mso-application progid="Excel.Sheet"?>',
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
        '<Styles>',
        '  <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#003366" ss:Pattern="Solid"/></Style>',
        '  <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="14" ss:Color="#003366"/></Style>',
        '  <Style ss:ID="Money"><NumberFormat ss:Format="R$ #,##0.00"/></Style>',
        '  <Style ss:ID="Pct"><NumberFormat ss:Format="0.0%"/></Style>',
        '</Styles>',
        '<Worksheet ss:Name="Emendas">',
        '<Table>',
        '<Row><Cell ss:StyleID="Title"><Data ss:Type="String">Relatório de Emendas - ' + NOME_AUTOR + ' (' + ANO_EXERCICIO + ')</Data></Cell></Row>',
        '<Row><Cell><Data ss:Type="String">' + CARGO_ROTULO + ' | ' + PARTIDO_UF + '</Data></Cell></Row>',
        '<Row></Row>',
        '<Row>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Nº Emenda</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Favorecido</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">CNPJ</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Município</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">UF</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Tipo Ente</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Órgão (Sigla)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Órgão Completo</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Dotação (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Empenhado (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Liquidado (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Pago (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Saldo a Pagar (R$)</Data></Cell>',
        '</Row>'
      ];

      DADOS_EMENDAS.forEach(function(d) {
        parts.push('<Row>');
        parts.push('  <Cell><Data ss:Type="String">' + d.num + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.favorecido + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.cnpj + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.municipio + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.uf + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.tipoEnte + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.siglaOrgao + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.orgaoCompleto + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.dotacao + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.empenhado + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.liquidado + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.pago + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.saldo + '</Data></Cell>');
        parts.push('</Row>');
      });

      parts.push('</Table></Worksheet></Workbook>');

      var blob = new Blob(["\\ufeff" + parts.join("\\n")], { type: "application/vnd.ms-excel;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "${nomeArquivoBase}.xls";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }
  </script>
</body>
</html>`;

  const blob = new Blob([htmlDocumento], { type: "text/html;charset=utf-8" });
  const urlBlob = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlBlob;
  link.download = `${nomeArquivoBase}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(urlBlob), 3000);
}

