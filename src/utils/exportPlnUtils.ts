import { PLNRegistro } from "../types/pln";
import { obterStatusPln } from "./plnStatusUtils";
import { obterUltimaAtualizacaoPlns } from "./periodoAtualizacaoUtils";
import { obterPartesDataHoraBrasilia } from "./dateUtils";

/**
 * Obtém a data de atualização dos dados de PLNs formatada no padrão DD/MM/AAAA
 */
function obterDataAtualizacaoPlnsFormatada(anoExercicio: number, dataManual?: string): string {
  if (dataManual && dataManual.trim().length > 0) {
    return dataManual.trim();
  }
  try {
    const cacheAno = localStorage.getItem(`plns:${anoExercicio}:updatedAt`);
    if (cacheAno) {
      const d = new Date(cacheAno);
      if (!isNaN(d.getTime())) {
        const { dia, mes, ano } = obterPartesDataHoraBrasilia(d);
        return `${dia}/${mes}/${ano}`;
      }
    }
    const ts = obterUltimaAtualizacaoPlns();
    if (ts > 0) {
      const { dia, mes, ano } = obterPartesDataHoraBrasilia(new Date(ts));
      return `${dia}/${mes}/${ano}`;
    }
  } catch {
    // fallback
  }
  const { dia, mes, ano } = obterPartesDataHoraBrasilia(new Date());
  return `${dia}/${mes}/${ano}`;
}

/**
 * Utilitários de exportação para Projetos de Lei do Congresso Nacional (PLN)
 */

export function exportarPlnsParaCsv(plns: PLNRegistro[], ano: number): void {
  if (!plns || plns.length === 0) return;

  const cabecalho = ["PLN", "Ano", "Tipo Proposição", "Tipo Crédito", "Valor Proposto", "Situação Oficial", "Data Apresentação", "Autor", "Órgãos Beneficiados", "Ementa"];
  
  const linhas = plns.map(p => [
    `PLN ${p.numero}/${p.anoApresentacao}`,
    p.anoApresentacao,
    `"${(p.tipoProposicao || "").replace(/"/g, '""')}"`,
    `"${(p.tipoCredito || "").replace(/"/g, '""')}"`,
    `"${(p.valorFormatado || "0").replace(/"/g, '""')}"`,
    `"${(p.statusOficial || "").replace(/"/g, '""')}"`,
    p.dataApresentacao || "",
    `"${(p.autor || "").replace(/"/g, '""')}"`,
    `"${(p.orgaosNomes || []).join(", ").replace(/"/g, '""')}"`,
    `"${(p.ementa || "").replace(/"/g, '""')}"`
  ]);

  const conteudoCsv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map(l => l.join(";"))].join("\r\n");
  const blob = new Blob([conteudoCsv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `PLNs_Congresso_Nacional_${ano}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export { exportarPlnsParaHtmlReport } from "./exportHtmlPlnReport";

export function gerarStringExcelPlns(plns: PLNRegistro[], ano: number): string {
  if (!plns || plns.length === 0) return "";
  const dataAtualizacao = obterDataAtualizacaoPlnsFormatada(ano);

  const linhasHtml = plns.map((p, idx) => {
    const st = obterStatusPln(p);
    const relatorDesc = p.relatorNome || (p.aprovadoCMO ? "Comissão Mista (CMO)" : "Aguardando designação");
    const relatorCompleto = p.relatorPartidoUf ? `${relatorDesc} (${p.relatorPartidoUf})` : relatorDesc;
    const valorCentavos = p.valorLeiCentavos || p.valorVigenteCentavos || p.valorOriginalCentavos;
    const valorNum = valorCentavos 
      ? (Number(valorCentavos.replace(/\D/g, "") || "0") / 100) 
      : 0;

    return `
    <tr>
      <td style="text-align: center;">${idx + 1}</td>
      <td style="font-weight: bold; mso-number-format:'\\@';">PLN ${p.numero}/${p.anoApresentacao}</td>
      <td style="text-align: center;">${p.anoApresentacao}</td>
      <td>${p.tipoCredito !== "Não Aplicável" ? p.tipoCredito : p.tipoProposicao}</td>
      <td style="mso-number-format:'\\@'; text-align: center;">${p.dataApresentacao ? p.dataApresentacao.split("T")[0].split("-").reverse().join("/") : ""}</td>
      <td style="font-weight: bold; text-align: center;">${st.textoCurto}</td>
      <td>${relatorCompleto}</td>
      <td style="text-align: right; font-weight: bold; mso-number-format:'\\#\\,\\#\\#0\\.00';">${valorNum > 0 ? valorNum.toFixed(2) : p.valorFormatado}</td>
      <td>${(p.orgaosNomes || []).join(" · ")}</td>
      <td>${p.autor || "Poder Executivo"}</td>
      <td>${p.ementa || ""}</td>
    </tr>
  `;
  }).join("");

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8"/>
      <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>PLNs ${ano}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
      <style>
        th { background-color: #003366; color: white; font-weight: bold; padding: 7px; text-align: center; }
        td { padding: 5px; border: 0.5pt solid #cccccc; vertical-align: top; }
      </style>
    </head>
    <body>
      <h2 style="color: #003366; margin-bottom: 2px;">Projetos de Lei do Congresso Nacional (PLN) - Exercício ${ano}</h2>
      <p style="color: #555555; font-size: 11px; margin-top: 0;">Liderança do PT no Senado &bull; Dados atualizados em ${dataAtualizacao}</p>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Proposição</th>
            <th>Ano</th>
            <th>Tipo de Crédito</th>
            <th>Data Apresentação</th>
            <th>Situação / Status</th>
            <th>Relator / Parecer</th>
            <th>Valor Proposto (R$)</th>
            <th>Órgãos Beneficiados</th>
            <th>Autor</th>
            <th>Ementa Oficial</th>
          </tr>
        </thead>
        <tbody>
          ${linhasHtml}
        </tbody>
      </table>
    </body>
    </html>
  `;
}

export function exportarPlnsParaExcel(plns: PLNRegistro[], ano: number): void {
  if (!plns || plns.length === 0) return;
  const template = gerarStringExcelPlns(plns, ano);
  const blob = new Blob([template], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `PLNs_Executivo_Congresso_${ano}_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function gerarTextoPlnsWhatsapp(
  plns: PLNRegistro[],
  ano: number,
  opcoes?: { 
    incluirEmentas?: boolean; 
    incluirCabecalho?: boolean;
    dataAtualizacao?: string;
  }
): string {
  if (!plns || plns.length === 0) return "Nenhum PLN selecionado.";

  const blocos = plns.map(p => {
    const titulo = `*PLN ${p.numero}/${p.anoApresentacao}*`;
    const tipo = p.tipoCredito !== "Não Aplicável" ? p.tipoCredito : p.tipoProposicao;
    const stInfo = obterStatusPln(p);
    const statusTexto = stInfo.linha1 && stInfo.linha2 
      ? `${stInfo.linha1} ${stInfo.linha2}` 
      : stInfo.textoCurto;
    const linhaValores = `Tipo: ${tipo} | Valor: ${p.valorFormatado} | Status: ${statusTexto}`;
    let bloco = `${titulo}\n${linhaValores}`;

    if (opcoes?.incluirEmentas && p.ementa && p.ementa.trim().length > 0) {
      bloco += `\n_Ementa: ${p.ementa.trim()}_`;
    }

    return bloco;
  });

  const textoPrincipal = blocos.join("\n\n");

  if (opcoes?.incluirCabecalho !== false) {
    const dataAtualizacao = obterDataAtualizacaoPlnsFormatada(ano, opcoes?.dataAtualizacao);
    const cabecalho = `*Projetos de Lei do Congresso - ${ano}*\n_Dados atualizados em ${dataAtualizacao}_\n\n`;
    return cabecalho + textoPrincipal;
  }

  return textoPrincipal;
}
