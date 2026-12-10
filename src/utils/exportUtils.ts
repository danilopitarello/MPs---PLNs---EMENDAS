import * as XLSX from "xlsx";
import { RespostaConsultaSiop, MedidaProvisoria } from "../types";
import { 
  obterInfoMateriaSenado, 
  obterDadosPrazosEPromulgacao, 
  gerarLinkCongressoNacional, 
  gerarLinkPlanalto 
} from "./senadoUtils";
import { converterParaFormaCurtaCustomizada } from "./statusMappingUtils";
import { mapearDescricaoResultadoPrimario } from "./siopParser";

const TEXTO_FONTE_PADRAO = "Fonte: APIs SIOP e Senado Federal por meio do app Excecução Orçamentária de Medidas Provisórias de Crédito: https://alle-mp.ai.studio/";

// Cria planilha inserindo na primeira linha a fonte, na segunda linha em branco, e os dados a partir da linha 3 (cabeçalho na linha 3)
function criarPlanilhaComFonte(dadosJson: any[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([[TEXTO_FONTE_PADRAO], []]);
  XLSX.utils.sheet_add_json(ws, dadosJson, { origin: "A3" });
  if (ws["A1"]) {
    ws["A1"].l = { Target: "https://alle-mp.ai.studio/", Tooltip: "Acessar Sistema Alle MP - Liderança do PT" };
  }
  return ws;
}

function formatBRL(val: number): string {
  return "R$ " + (val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatarDataOficial(dataStr?: string): string {
  if (!dataStr || dataStr === "N/D") return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    const [ano, mes, dia] = dataStr.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  return dataStr;
}

function obterDataVencimento(m: MedidaProvisoria): string {
  if (m.dataVencimento && m.dataVencimento !== "N/D" && !m.dataVencimento.includes("120 dias")) {
    return m.dataVencimento;
  }
  if (!m.dataPublicacao) return "N/D";
  const partes = m.dataPublicacao.split("/");
  if (partes.length === 3) {
    const dia = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const anoPub = parseInt(partes[2], 10);
    const d = new Date(anoPub, mes, dia);
    if (!isNaN(d.getTime())) {
      d.setDate(d.getDate() + 120);
      const dStr = String(d.getDate()).padStart(2, "0");
      const mStr = String(d.getMonth() + 1).padStart(2, "0");
      return `${dStr}/${mStr}/${d.getFullYear()}`;
    }
  }
  return "N/D";
}

function obterStatusValidacao(m: MedidaProvisoria): string {
  if (m.validacaoConstitucional) {
    if (m.validacaoConstitucional.valido) {
      return m.isReaberta ? "Reabertura Conforme (Art. 167, § 2º CF)" : "Conforme";
    }
    return "Divergente";
  }
  return "Conforme";
}

function criarAbaPercentualEmpenhado(dados: RespostaConsultaSiop): XLSX.WorkSheet {
  const linhasTabela = dados.medidas.map((m) => {
    let numeroLimpo = String(m.numero || "").replace(/[^\d]/g, "");
    if (numeroLimpo.length === 3 && (numeroLimpo.startsWith('2') || numeroLimpo.startsWith('3') || numeroLimpo.startsWith('4'))) {
      numeroLimpo = '1' + numeroLimpo;
    }
    const numeroMPNumerico = numeroLimpo ? parseInt(numeroLimpo, 10) : 0;

    const dotacaoEfetiva = (m.dotacaoAnoConsultado && m.dotacaoAnoConsultado > 0)
      ? m.dotacaoAnoConsultado
      : (m.dotacaoTotalOriginal || 0);
    const empenhadoEfetivo = (m.empenhado !== undefined && m.empenhado > 0)
      ? m.empenhado
      : (m.empenhadoAcumuladoTotal || 0);
    const percNumerico = dotacaoEfetiva > 0 ? Math.min(1, empenhadoEfetivo / dotacaoEfetiva) : 0;

    return {
      "Número da MP": numeroMPNumerico,
      "Ano": m.anoOriginal || m.ano,
      "Data de Publicação": m.dataPublicacao || "N/D",
      "Valor da Dotação (R$)": dotacaoEfetiva,
      "Valor do Empenho (R$)": empenhadoEfetivo,
      "Percentual Empenhado (%)": percNumerico,
      "Data de Vencimento": obterDataVencimento(m),
      "Validação": obterStatusValidacao(m)
    };
  });

  const ws = criarPlanilhaComFonte(linhasTabela);

  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let R = range.s.r + 3; R <= range.e.r; ++R) {
    const cellA = ws[XLSX.utils.encode_cell({ r: R, c: 0 })];
    if (cellA && typeof cellA.v === "number") {
      cellA.t = "n";
      cellA.z = "0";
    }

    const cellD = ws[XLSX.utils.encode_cell({ r: R, c: 3 })];
    if (cellD && typeof cellD.v === "number") {
      cellD.t = "n";
      cellD.z = "#,##0.00";
    }

    const cellE = ws[XLSX.utils.encode_cell({ r: R, c: 4 })];
    if (cellE && typeof cellE.v === "number") {
      cellE.t = "n";
      cellE.z = "#,##0.00";
    }

    const cellF = ws[XLSX.utils.encode_cell({ r: R, c: 5 })];
    if (cellF && typeof cellF.v === "number") {
      cellF.t = "n";
      cellF.z = "0.00%";
    }
  }

  ws["!cols"] = [
    { wch: 16 }, // Número da MP
    { wch: 10 }, // Ano
    { wch: 18 }, // Data de Publicação
    { wch: 22 }, // Valor da Dotação (R$)
    { wch: 22 }, // Valor do Empenho (R$)
    { wch: 24 }, // Percentual Empenhado (%)
    { wch: 18 }, // Data de Vencimento
    { wch: 30 }  // Validação
  ];

  return ws;
}

export function exportToExcel(dados: RespostaConsultaSiop) {
  const wb = XLSX.utils.book_new();

  // Aba 1: Percentual Empenhado
  const wsEmpenhado = criarAbaPercentualEmpenhado(dados);
  XLSX.utils.book_append_sheet(wb, wsEmpenhado, "Percentual Empenhado");

  // Aba 2: Status e Prazos
  const wsStatusPrazos = criarAbaStatusEPrazos(dados);
  XLSX.utils.book_append_sheet(wb, wsStatusPrazos, "Status e Prazos");

  const anosSlug = dados.anosConsultados && dados.anosConsultados.length > 0
    ? [...dados.anosConsultados].sort((a, b) => b - a).join("_")
    : dados.anoConsultado;
  const nomeArquivo = `MPs_Percentual_Empenhado_e_Status_${anosSlug}.xlsx`;
  XLSX.writeFile(wb, nomeArquivo);
}

export interface ParametrosExportacaoBruta {
  busca?: string;
  filtroMp?: string;
  filtroOrgao?: string;
  filtroTipoCredito?: string;
  incluirReabertas?: boolean;
  totalLinhasGerais?: number;
}

export function exportRawDataToExcel(
  linhas: any[], 
  anoConsultado: number | number[],
  parametros?: ParametrosExportacaoBruta
) {
  const wb = XLSX.utils.book_new();

  // DADOS BRUTOS
  const linhasFormatadas = linhas.map((item, idx) => {
    const dotacaoInicial = item.dotacaoinicial || 0;
    const dotacaoAtual = item.dotacaoatual || 0;
    const empenhado = item.empenhado || 0;
    const liquidado = item.empenholiquidado || 0;
    const pago = item.pago || 0;
    const saldoAEmpenhar = dotacaoAtual - empenhado;
    const saldoAPagar = empenhado - pago;

    return {
      "Item": idx + 1,
      "Exercício": item.anoexercicio || "",
      "MP Vinculada": item.mp_vinculada || "Sem vínculo direto",
      "Código Órgão": item.orgao || "",
      "Órgão": item.descricaoorgao || "",
      "Código UO": item.uo || "",
      "Unidade Orçamentária": item.descricaouo || "",
      "Função": item.descricaofuncao || item.funcao || "",
      "Subfunção": item.descricaosubfuncao || item.subfuncao || "",
      "Programa": item.tituloprograma || item.programa || "",
      "Código Ação": item.acao || "",
      "Ação": item.tituloacao || "",
      "Localizador": item.descricaolocalizador || item.localizador || "",
      "Plano Interno (PI)": item.plano_interno || "",
      "Descrição PO / PI": item.pidescricao || "",
      "Esfera": item.descricaoesfera || item.esfera || "",
      "RP": item.rp_atual || "",
      "Origem do Crédito": item.origem_credito || "",
      "Tipo de Crédito": item.tipo_credito || "",
      "Dotação Inicial (R$)": dotacaoInicial,
      "Dotação Atual (R$)": dotacaoAtual,
      "Empenhado (R$)": empenhado,
      "Liquidado (R$)": liquidado,
      "Pago (R$)": pago,
      "Saldo a Empenhar (R$)": saldoAEmpenhar,
      "Saldo a Pagar (R$)": saldoAPagar
    };
  });

  const ws = criarPlanilhaComFonte(linhasFormatadas);

  // Formatação de colunas numéricas
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let R = range.s.r + 3; R <= range.e.r; ++R) {
    // Colunas de valores monetários: T (col 19) até Z (col 25)
    for (let C = 19; C <= 25; C++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell && typeof cell.v === "number") {
        cell.t = "n";
        cell.z = "#,##0.00";
      }
    }
  }

  // Largura das colunas
  ws["!cols"] = [
    { wch: 6 },  // Item
    { wch: 10 }, // Exercício
    { wch: 18 }, // MP Vinculada
    { wch: 12 }, // Código Órgão
    { wch: 30 }, // Órgão
    { wch: 12 }, // Código UO
    { wch: 30 }, // UO
    { wch: 20 }, // Função
    { wch: 20 }, // Subfunção
    { wch: 25 }, // Programa
    { wch: 12 }, // Código Ação
    { wch: 35 }, // Ação
    { wch: 20 }, // Localizador
    { wch: 16 }, // PI
    { wch: 30 }, // Descrição PO / PI
    { wch: 12 }, // Esfera
    { wch: 8 },  // RP
    { wch: 22 }, // Origem do Crédito
    { wch: 20 }, // Tipo de Crédito
    { wch: 20 }, // Dotação Inicial
    { wch: 20 }, // Dotação Atual
    { wch: 20 }, // Empenhado
    { wch: 20 }, // Liquidado
    { wch: 20 }, // Pago
    { wch: 20 }, // Saldo a Empenhar
    { wch: 20 }  // Saldo a Pagar
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Dados Brutos SIOP");

  const anoSlug = Array.isArray(anoConsultado) ? anoConsultado.join("_") : anoConsultado;
  const nomeArquivo = `Dados_Brutos_SIOP_MPs_${anoSlug}.xlsx`;
  XLSX.writeFile(wb, nomeArquivo);
}

export async function exportToWord(dados: RespostaConsultaSiop) {
  try {
    const response = await fetch("/api/export/word", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ dados })
    });

    if (!response.ok) {
      throw new Error("Falha ao gerar documento Word no servidor");
    }

    const anosSlug = dados.anosConsultados && dados.anosConsultados.length > 0
      ? dados.anosConsultados.sort((a,b)=>b-a).join("_")
      : dados.anoConsultado;
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Execucao_Orcamentaria_MPs_${anosSlug}.doc`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  } catch (error) {
    console.error("Erro no download Word:", error);
    alert("Não foi possível gerar o arquivo Word. Tente novamente.");
  }
}

export function exportActiveViewToExcel(
  abaAtiva: "CONSOLIDADO" | "PLANOS_ORCAMENTARIOS" | "RECONCILIACAO_CF" | "CRUZAMENTO_IA" | "VERIFICAR_DADOS",
  dados: RespostaConsultaSiop,
  parametros?: {
    busca?: string;
    filtroTipoCredito?: string;
    filtroStatus?: string;
    filtroReabertura?: string;
  }
) {
  const anoSlug = dados.anosConsultados && dados.anosConsultados.length > 0
    ? dados.anosConsultados.sort((a,b)=>b-a).join("_")
    : dados.anoConsultado;

  if (abaAtiva === "CONSOLIDADO") {
    let medidasFiltradas = dados.medidas;
    if (parametros) {
      const termo = (parametros.busca || "").toLowerCase().trim();
      const tipo = parametros.filtroTipoCredito || "TODOS";
      const status = parametros.filtroStatus || "TODOS";
      const reabertura = parametros.filtroReabertura || "TODOS";

      medidasFiltradas = medidasFiltradas.filter(m => {
        const coincideBusca = !termo ||
          m.numero.toLowerCase().includes(termo) ||
          m.ementa.toLowerCase().includes(termo) ||
          m.orgaosBeneficiados.some(o => o.toLowerCase().includes(termo));
        const coincideTipo = tipo === "TODOS" || m.tipoCredito === tipo;
        const statusMp = (m.situacaoAtual || m.status || m.statusLegislativo || "").trim();
        const coincideStatus = status === "TODOS" || statusMp === status.trim();
        const coincideReabertura = reabertura === "TODOS" ||
          (reabertura === "REABERTAS" && m.isReaberta) ||
          (reabertura === "ORIGINAIS" && !m.isReaberta);
        return coincideBusca && coincideTipo && coincideStatus && coincideReabertura;
      });
    }

    const dadosExportar: RespostaConsultaSiop = {
      ...dados,
      medidas: medidasFiltradas
    };
    exportToExcel(dadosExportar);
    return;
  }

  if (abaAtiva === "VERIFICAR_DADOS") {
    exportRawDataToExcel(dados.linhasSiopDetalhadas || [], dados.anoConsultado, {
      busca: parametros?.busca,
      filtroTipoCredito: parametros?.filtroTipoCredito,
      incluirReabertas: !!dados.anoAnteriorConsultado
    });
    return;
  }

  if (abaAtiva === "PLANOS_ORCAMENTARIOS") {
    const wb = XLSX.utils.book_new();
    const linhas = dados.linhasSiopDetalhadas || (dados.medidas ? dados.medidas.flatMap(m => m.linhasSiop || []) : []);
    const linhasTabela = (linhas || []).map((l, i) => ({
      "Item": i + 1,
      "Exercício": l.anoexercicio,
      "MP Vinculada": l.mp_vinculada || "Sem vínculo direto",
      "Órgão": l.descricaoorgao,
      "UO": l.descricaouo,
      "Função / Subfunção": `${l.descricaofuncao || ''} / ${l.descricaosubfuncao || ''}`,
      "Programa": l.tituloprograma || l.programa,
      "Ação": l.tituloacao || l.acao,
      "Plano Orçamentário": l.descricaopo || l.pidescricao,
      "Plano Interno": l.plano_interno,
      "GND": l.descricaognd || `GND ${l.gnd || '3'}`,
      "Fonte": l.descricaofonte || `Fonte ${l.fonte || '100'}`,
      "Dotação Atual (R$)": l.dotacaoatual || 0,
      "Empenhado (R$)": l.empenhado || 0,
      "Liquidado (R$)": l.empenholiquidado || 0,
      "Pago (R$)": l.pago || 0,
      "Saldo a Empenhar (R$)": Math.max(0, (l.dotacaoatual || 0) - (l.empenhado || 0)),
      "Saldo a Pagar (R$)": Math.max(0, (l.empenhado || 0) - (l.pago || 0))
    }));

    const ws = criarPlanilhaComFonte(linhasTabela);
    const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
    for (let R = range.s.r + 3; R <= range.e.r; ++R) {
      for (let C = 12; C <= 17; C++) {
        const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
        if (cell && typeof cell.v === "number") {
          cell.t = "n";
          cell.z = "#,##0.00";
        }
      }
    }
    XLSX.utils.book_append_sheet(wb, ws, "Outras Visões & PO");
    XLSX.writeFile(wb, `Outras_Visoes_Orcamentarias_PO_${anoSlug}.xlsx`);
    return;
  }

  if (abaAtiva === "RECONCILIACAO_CF") {
    const wb = XLSX.utils.book_new();
    const medidasLista = dados.medidas || [];
    const linhas = medidasLista.map((m, i) => ({
      "Item": i + 1,
      "MP": m.numero,
      "Ano": m.ano,
      "Tipo de Crédito": m.tipoCredito,
      "Status Legislativo": m.statusLegislativo,
      "Data de Publicação": m.dataPublicacao || "N/D",
      "Vencimento": obterDataVencimento(m),
      "Validação Constitucional": obterStatusValidacao(m),
      "Dotação (R$)": m.dotacaoTotalOriginal,
      "Empenhado (R$)": m.empenhadoAcumuladoTotal,
      "Pago (R$)": m.pagoAcumuladoTotal,
      "Reaberta": m.isReaberta ? "Sim (Art. 167, § 2º CF)" : "Não"
    }));

    const ws = criarPlanilhaComFonte(linhas);
    const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
    for (let R = range.s.r + 3; R <= range.e.r; ++R) {
      for (let C = 8; C <= 10; C++) {
        const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
        if (cell && typeof cell.v === "number") {
          cell.t = "n";
          cell.z = "#,##0.00";
        }
      }
    }
    XLSX.utils.book_append_sheet(wb, ws, "Auditoria Reconciliação");
    XLSX.writeFile(wb, `Auditoria_Reconciliacao_CF_${anoSlug}.xlsx`);
    return;
  }

  // Padrão
  exportToExcel(dados);
}

export function exportDivergenceReportToExcel(
  resultado: import("../types").ResultadoVerificacaoReconciliacao,
  anoConsultado: number | number[]
) {
  const wb = XLSX.utils.book_new();
  const { resumo, alertas, detalhesMps } = resultado;

  // 1. Resumo Executivo da Auditoria
  const dadosResumo = [
    { "Indicador": "Status Geral de Integridade", "Valor": resumo.statusGlobal === "CONFORME" ? "100% Conforme (Sem divergências)" : "Divergências Identificadas" },
    { "Indicador": "Taxa de Conformidade das MPs", "Valor": `${resumo.taxaConformidadePercentual}%` },
    { "Indicador": "Total de Linhas Detalhadas", "Valor": resumo.totalLinhasSiop },
    { "Indicador": "Total de Medidas Provisórias", "Valor": resumo.totalMedidas },
    { "Indicador": "Dotação Total (Linhas Detalhadas)", "Valor": formatBRL(resumo.totalDotacaoLinhasSiop) },
    { "Indicador": "Dotação Total Consolidada nas MPs", "Valor": formatBRL(resumo.totalDotacaoMedidas) },
    { "Indicador": "Divergência Líquida de Dotação", "Valor": formatBRL(resumo.divergenciaGlobalDotacao) },
    { "Indicador": "Total de Alertas Gerados", "Valor": resumo.totalAlertas },
    { "Indicador": "Omissões Detectadas", "Valor": resumo.qtdOmissoes },
    { "Indicador": "Duplicidades Detectadas", "Valor": resumo.qtdDuplicidades },
    { "Indicador": "Divergências de Valor", "Valor": resumo.qtdDivergenciasValor },
    { "Indicador": "Linhas Órfãs (Sem MP)", "Valor": resumo.qtdLinhasOrfas },
    { "Indicador": "Data/Hora da Execução da Verificação", "Valor": resultado.dataHoraExecucao }
  ];

  const wsResumo = criarPlanilhaComFonte(dadosResumo);
  wsResumo["!cols"] = [{ wch: 40 }, { wch: 45 }];
  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo da Reconciliação");

  // 2. Alertas de Divergência
  const dadosAlertas = alertas.map((a, i) => ({
    "Item": i + 1,
    "Gravidade": a.gravidade,
    "Tipo": a.tipo,
    "MP": a.mpNumeroAno || "Geral / Execução",
    "Título": a.titulo,
    "Descrição Detalhada": a.descricao,
    "Órgão / UO": a.orgao || "N/A",
    "Ação": a.acao || "N/A",
    "Plano Interno": a.planoInterno || "N/A",
    "Valor Esperado (R$)": a.valorEsperado ?? "",
    "Valor Encontrado (R$)": a.valorEncontrado ?? "",
    "Diferença (R$)": a.diferenca ?? "",
    "Recomendação Técnica": a.recomendacao
  }));

  const wsAlertas = criarPlanilhaComFonte(dadosAlertas);
  wsAlertas["!cols"] = [
    { wch: 6 }, { wch: 12 }, { wch: 18 }, { wch: 20 },
    { wch: 35 }, { wch: 55 }, { wch: 25 }, { wch: 20 },
    { wch: 15 }, { wch: 20 }, { wch: 20 }, { wch: 18 },
    { wch: 50 }
  ];
  XLSX.utils.book_append_sheet(wb, wsAlertas, "Alertas de Divergência");

  // 3. Auditoria Linha a Linha por MP
  const dadosMps = detalhesMps.map((m, i) => ({
    "Item": i + 1,
    "Medida Provisória": m.mpNumeroAno,
    "Tipo de Crédito": m.tipoCredito,
    "Qtd Linhas": m.qtdLinhasAssociadas,
    "Dotação Tabela (R$)": m.dotacaoInformada,
    "Dotação Soma Linhas (R$)": m.dotacaoLinhasSoma,
    "Divergência Dotação (R$)": m.diferencaDotacao,
    "Empenhado Tabela (R$)": m.empenhadoInformado,
    "Empenhado Soma Linhas (R$)": m.empenhadoLinhasSoma,
    "Divergência Empenhado (R$)": m.diferencaEmpenhado,
    "Pago Tabela (R$)": m.pagoInformado,
    "Pago Soma Linhas (R$)": m.pagoLinhasSoma,
    "Divergência Pago (R$)": m.diferencaPago,
    "Status de Integridade": m.status,
    "Parecer": m.motivoStatus || "Conforme com as linhas da base oficial"
  }));

  const wsMps = criarPlanilhaComFonte(dadosMps);
  wsMps["!cols"] = [
    { wch: 6 }, { wch: 20 }, { wch: 22 }, { wch: 15 },
    { wch: 20 }, { wch: 25 }, { wch: 22 }, { wch: 20 },
    { wch: 25 }, { wch: 22 }, { wch: 20 }, { wch: 22 },
    { wch: 20 }, { wch: 20 }, { wch: 45 }
  ];
  XLSX.utils.book_append_sheet(wb, wsMps, "Auditoria por MP");

  const anoSlug = Array.isArray(anoConsultado) ? anoConsultado.join("_") : anoConsultado;
  XLSX.writeFile(wb, `Relatorio_Reconciliacao_Divergencias_${anoSlug}.xlsx`);
}

function criarAbaStatusEPrazos(dados: RespostaConsultaSiop): XLSX.WorkSheet {
  // TABELA PRINCIPAL DE STATUS E PRAZOS POR MP
  const linhasTabela = dados.medidas.map((m, idx) => {
    const infoMateria = obterInfoMateriaSenado(m.numero, m.ano);
    
    // Extrai apenas os dígitos do número da MP para garantir célula puramente numérica
    let numeroLimpo = String(m.numero || "").replace(/[^\d]/g, "");
    if (numeroLimpo.length === 3 && (numeroLimpo.startsWith('2') || numeroLimpo.startsWith('3') || numeroLimpo.startsWith('4'))) {
      numeroLimpo = '1' + numeroLimpo;
    }
    const numeroMPNumerico = numeroLimpo ? parseInt(numeroLimpo, 10) : 0;

    const dataPublicacao = m.dataPublicacao || infoMateria?.dataPublicacao || "";
    const dadosPrazos = obterDadosPrazosEPromulgacao(m.numero, m.ano, dataPublicacao);
    
    const situacaoOficial = m.situacaoAtual || infoMateria?.situacaoAtual || m.status || m.statusLegislativo || "Em Tramitação";
    const dataSituacao = formatarDataOficial(m.dataSituacaoAtual || m.data_status || infoMateria?.dataSituacaoAtual || (infoMateria?.promulgada ? infoMateria?.dataPromulgacao : undefined));
    
    const dataVencimento = m.dataVencimento || dadosPrazos.dataVencimento || obterDataVencimento(m);
    const prorrogado = m.prazoProrrogado || dadosPrazos.prorrogado ? "Sim (120 dias)" : "Não (60 dias)";
    const fasePrazo = m.fasePrazo || dadosPrazos.fasePrazo || (dadosPrazos.isPromulgada ? "Encerrado" : "Vigente");
    const tramitando = (m.tramitando === 'Sim' || m.tramitando === true || infoMateria?.tramitando === 'Sim') ? "Sim" : "Não";

    // Prazo de emendas
    const prazoEmendasObj = m.prazoEmendas || infoMateria?.prazoEmendas;
    let prazoEmendasStr = "N/D";
    if (prazoEmendasObj?.dataInicioPrazo && prazoEmendasObj?.dataFimPrazo) {
      prazoEmendasStr = `${formatarDataOficial(prazoEmendasObj.dataInicioPrazo)} a ${formatarDataOficial(prazoEmendasObj.dataFimPrazo)}`;
    }

    const relator = m.relator || infoMateria?.relator || "Aguardando designação";
    const orgaoLocal = m.orgaoLocalAtual || infoMateria?.orgaoLocalAtual || "Congresso Nacional";
    
    const isPromulgada = Boolean(
      m.isPromulgada || 
      dadosPrazos.isPromulgada || 
      infoMateria?.promulgada || 
      infoMateria?.dataPromulgacao || 
      infoMateria?.normaPromulgada
    );

    const normaPromulgada = m.normaPromulgada || dadosPrazos.normaPromulgada || infoMateria?.normaPromulgada || m.normaGerada || m.leiConversao || (isPromulgada ? "Lei Ordinária" : "N/A");
    const dataPromulgacao = formatarDataOficial(m.dataPromulgacao || dadosPrazos.dataPromulgacao || infoMateria?.dataPromulgacao);
    const decisao = infoMateria?.decisao || (isPromulgada ? "Aprovada na íntegra / Convertida em Lei" : (situacaoOficial.includes("REJEITADA") ? "Rejeitada" : (situacaoOficial.includes("PERDA") ? "Perda de Eficácia" : "Em Tramitação")));
    const dataDecisao = formatarDataOficial(infoMateria?.dataDecisao);

    const linkCongresso = m.linkCongresso || gerarLinkCongressoNacional(m.numero, m.ano);
    const linkPlanalto = m.linkPlanalto || gerarLinkPlanalto(m.numero, m.ano);

    const statusCurto = isPromulgada 
      ? converterParaFormaCurtaCustomizada('TRANSFORMADA EM NORMA JURÍDICA') 
      : converterParaFormaCurtaCustomizada(situacaoOficial);

    return {
      "Item": idx + 1,
      "Número da MP": numeroMPNumerico,
      "Medida Provisória": `MP ${m.numero}/${m.ano}`,
      "Ano": m.ano,
      "Situação / Status (De/Para)": statusCurto,
      "Descrição Oficial na API": situacaoOficial,
      "Data da Situação": dataSituacao || "N/D",
      "Data de Publicação (DOU)": dataPublicacao || "N/D",
      "Data de Vencimento (Vigência)": dataVencimento || "N/D",
      "Prorrogada?": prorrogado,
      "Fase do Prazo": fasePrazo,
      "Em Tramitação?": tramitando,
      "Prazo Apresentação Emendas": prazoEmendasStr,
      "Relator Designado": relator,
      "Local / Colegiado Atual": orgaoLocal,
      "Decisão do Congresso": decisao,
      "Data da Decisão": dataDecisao || "N/D",
      "Promulgada (Convertida em Lei)?": isPromulgada ? "Sim" : "Não",
      "Norma Gerada / Lei": normaPromulgada,
      "Data de Promulgação": dataPromulgacao || "N/D",
      "Tipo de Crédito": m.tipoCredito,
      "Ementa Oficial": m.ementa || infoMateria?.ementa || "",
      "Link Congresso Nacional": linkCongresso,
      "Link Portal Planalto": linkPlanalto
    };
  });

  const ws = criarPlanilhaComFonte(linhasTabela);

  // Formatação de tipos de dados nas células
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let R = range.s.r + 3; R <= range.e.r; ++R) {
    const cellA = ws[XLSX.utils.encode_cell({ r: R, c: 0 })];
    if (cellA && typeof cellA.v === "number") {
      cellA.t = "n";
      cellA.z = "0";
    }

    const cellB = ws[XLSX.utils.encode_cell({ r: R, c: 1 })];
    if (cellB && typeof cellB.v === "number") {
      cellB.t = "n";
      cellB.z = "0";
    }

    const cellD = ws[XLSX.utils.encode_cell({ r: R, c: 3 })];
    if (cellD && typeof cellD.v === "number") {
      cellD.t = "n";
      cellD.z = "0";
    }
  }

  ws["!cols"] = [
    { wch: 6 },  // Item
    { wch: 15 }, // Número da MP
    { wch: 20 }, // Medida Provisória
    { wch: 8 },  // Ano
    { wch: 30 }, // Situação / Status (De/Para)
    { wch: 40 }, // Descrição Oficial na API
    { wch: 18 }, // Data da Situação
    { wch: 24 }, // Data de Publicação (DOU)
    { wch: 26 }, // Data de Vencimento (Vigência)
    { wch: 18 }, // Prorrogada?
    { wch: 15 }, // Fase do Prazo
    { wch: 16 }, // Em Tramitação?
    { wch: 28 }, // Prazo Apresentação Emendas
    { wch: 30 }, // Relator Designado
    { wch: 25 }, // Local / Colegiado Atual
    { wch: 35 }, // Decisão do Congresso
    { wch: 18 }, // Data da Decisão
    { wch: 30 }, // Promulgada (Convertida em Lei)?
    { wch: 26 }, // Norma Gerada / Lei
    { wch: 20 }, // Data de Promulgação
    { wch: 20 }, // Tipo de Crédito
    { wch: 60 }, // Ementa Oficial
    { wch: 50 }, // Link Congresso Nacional
    { wch: 50 }  // Link Portal Planalto
  ];

  return ws;
}

export function exportStatusAndPrazosToExcel(dados: RespostaConsultaSiop) {
  exportToExcel(dados);
}

export function exportStatusAndPrazosToCsv(dados: RespostaConsultaSiop) {
  let csv = "Item;Número da MP;Medida Provisória;Ano;Situação / Status (De/Para);Descrição Oficial na API;Data da Situação;Data de Publicação (DOU);Data de Vencimento (Vigência);Prorrogada?;Fase do Prazo;Em Tramitação?;Prazo Apresentação Emendas;Relator Designado;Local / Colegiado Atual;Decisão do Congresso;Data da Decisão;Promulgada (Convertida em Lei)?;Norma Gerada / Lei;Data de Promulgação;Tipo de Crédito;Ementa Oficial;Link Congresso Nacional;Link Portal Planalto\n";

  dados.medidas.forEach((m, idx) => {
    const infoMateria = obterInfoMateriaSenado(m.numero, m.ano);
    let numeroLimpo = String(m.numero || "").replace(/[^\d]/g, "");
    if (numeroLimpo.length === 3 && (numeroLimpo.startsWith('2') || numeroLimpo.startsWith('3') || numeroLimpo.startsWith('4'))) {
      numeroLimpo = '1' + numeroLimpo;
    }
    const numeroMPNumerico = numeroLimpo ? parseInt(numeroLimpo, 10) : 0;
    const dataPublicacao = m.dataPublicacao || infoMateria?.dataPublicacao || "";
    const dadosPrazos = obterDadosPrazosEPromulgacao(m.numero, m.ano, dataPublicacao);
    
    const situacaoOficial = m.situacaoAtual || infoMateria?.situacaoAtual || m.status || m.statusLegislativo || "Em Tramitação";
    const dataSituacao = formatarDataOficial(m.dataSituacaoAtual || m.data_status || infoMateria?.dataSituacaoAtual || (infoMateria?.promulgada ? infoMateria?.dataPromulgacao : undefined));
    const dataVencimento = m.dataVencimento || dadosPrazos.dataVencimento || obterDataVencimento(m);
    const prorrogado = m.prazoProrrogado || dadosPrazos.prorrogado ? "Sim (120 dias)" : "Não (60 dias)";
    const fasePrazo = m.fasePrazo || dadosPrazos.fasePrazo || (dadosPrazos.isPromulgada ? "Encerrado" : "Vigente");
    const tramitando = (m.tramitando === 'Sim' || m.tramitando === true || infoMateria?.tramitando === 'Sim') ? "Sim" : "Não";

    const prazoEmendasObj = m.prazoEmendas || infoMateria?.prazoEmendas;
    let prazoEmendasStr = "N/D";
    if (prazoEmendasObj?.dataInicioPrazo && prazoEmendasObj?.dataFimPrazo) {
      prazoEmendasStr = `${formatarDataOficial(prazoEmendasObj.dataInicioPrazo)} a ${formatarDataOficial(prazoEmendasObj.dataFimPrazo)}`;
    }

    const relator = m.relator || infoMateria?.relator || "Aguardando designação";
    const orgaoLocal = m.orgaoLocalAtual || infoMateria?.orgaoLocalAtual || "Congresso Nacional";
    
    const isPromulgada = Boolean(
      m.isPromulgada || 
      dadosPrazos.isPromulgada || 
      infoMateria?.promulgada || 
      infoMateria?.dataPromulgacao || 
      infoMateria?.normaPromulgada
    );

    const normaPromulgada = m.normaPromulgada || dadosPrazos.normaPromulgada || infoMateria?.normaPromulgada || m.normaGerada || m.leiConversao || (isPromulgada ? "Lei Ordinária" : "N/A");
    const dataPromulgacao = formatarDataOficial(m.dataPromulgacao || dadosPrazos.dataPromulgacao || infoMateria?.dataPromulgacao);
    const decisao = infoMateria?.decisao || (isPromulgada ? "Aprovada na íntegra / Convertida em Lei" : (situacaoOficial.includes("REJEITADA") ? "Rejeitada" : (situacaoOficial.includes("PERDA") ? "Perda de Eficácia" : "Em Tramitação")));
    const dataDecisao = formatarDataOficial(infoMateria?.dataDecisao);
    const linkCongresso = m.linkCongresso || gerarLinkCongressoNacional(m.numero, m.ano);
    const linkPlanalto = m.linkPlanalto || gerarLinkPlanalto(m.numero, m.ano);
    const statusCurto = isPromulgada 
      ? converterParaFormaCurtaCustomizada('TRANSFORMADA EM NORMA JURÍDICA') 
      : converterParaFormaCurtaCustomizada(situacaoOficial);
    const ementa = (m.ementa || infoMateria?.ementa || "").replace(/"/g, '""').replace(/\r?\n/g, ' ');

    csv += `"${idx + 1}";"${numeroMPNumerico}";"MP ${m.numero}/${m.ano}";"${m.ano}";"${statusCurto.replace(/"/g, '""')}";"${situacaoOficial.replace(/"/g, '""')}";"${dataSituacao || ''}";"${dataPublicacao || ''}";"${dataVencimento || ''}";"${prorrogado}";"${fasePrazo}";"${tramitando}";"${prazoEmendasStr}";"${relator.replace(/"/g, '""')}";"${orgaoLocal.replace(/"/g, '""')}";"${decisao.replace(/"/g, '""')}";"${dataDecisao || ''}";"${isPromulgada ? 'Sim' : 'Não'}";"${normaPromulgada.replace(/"/g, '""')}";"${dataPromulgacao || ''}";"${m.tipoCredito || ''}";"${ementa}";"${linkCongresso}";"${linkPlanalto}"\n`;
  });

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const anosSlug = dados.anosConsultados && dados.anosConsultados.length > 0
    ? dados.anosConsultados.sort((a, b) => b - a).join("_")
    : (dados.anoConsultado || new Date().getFullYear());
  link.setAttribute("href", url);
  link.setAttribute("download", `Status_e_Prazos_MPs_${anosSlug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportMpsToCsv(medidas: MedidaProvisoria[], ano?: number | string) {
  let csv = "Ano;Número;Medida Provisória;Tipo de Crédito;Situação / Status;Data Publicação;Data Vencimento;Dotação Atualizada (R$);Empenhado (R$);% Empenhado;Liquidado (R$);Pago (R$);% Pago;Saldo a Empenhar (R$);Saldo a Pagar (R$);Órgãos Beneficiados;Ementa\n";
  
  medidas.forEach(m => {
    const dotacao = m.dotacaoTotalOriginal || m.dotacaoAnoConsultado || 0;
    const empenhado = m.empenhadoAcumuladoTotal !== undefined ? m.empenhadoAcumuladoTotal : (m.empenhado || 0);
    const liquidado = (m.linhasSiop || []).reduce((acc, l) => acc + (l.empenholiquidado || 0), 0);
    const pago = m.pagoAcumuladoTotal !== undefined ? m.pagoAcumuladoTotal : (m.pago || 0);
    const percEmp = dotacao > 0 ? ((empenhado / dotacao) * 100) : 0;
    const percPago = empenhado > 0 ? ((pago / empenhado) * 100) : 0;
    const saldoEmp = dotacao - empenhado;
    const saldoPag = empenhado - pago;
    const orgaos = (m.orgaosBeneficiados || []).join(", ");
    const ementa = (m.ementa || "").replace(/"/g, '""').replace(/\r?\n/g, ' ');

    csv += `"${m.ano}";"${m.numero}";"MP ${m.numero}/${m.ano}";"${m.tipoCredito || ''}";"${(m.situacaoAtual || m.status || '').replace(/"/g, '""')}";"${m.dataPublicacao || ''}";"${m.dataVencimento || ''}";"${dotacao}";"${empenhado}";"${percEmp}%";"${liquidado}";"${pago}";"${percPago}%";"${saldoEmp}";"${saldoPag}";"${orgaos.replace(/"/g, '""')}";"${ementa}"\n`;
  });

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `Medidas_Provisorias_Credito_${ano || new Date().getFullYear()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportBudgetPlanToCsv(
  linhasSiop: any[],
  dimensaoAtiva: string = "ORGAO"
) {
  let csv = "";
  if (dimensaoAtiva === "TODAS_LINHAS") {
    csv = "Ano;MP;Órgão;UO;Função;Subfunção;Programa;Ação;Plano Orçamentário;Plano Interno;GND;Fonte;Dotação Atualizada (R$);Empenhado (R$);Liquidado (R$);Pago (R$)\n";
    (linhasSiop || []).forEach(l => {
      csv += `"${l.anoexercicio || ''}";"${l.mp_vinculada || ''}";"${l.descricaoorgao || ''}";"${l.descricaouo || ''}";"${l.descricaofuncao || ''}";"${l.descricaosubfuncao || ''}";"${l.tituloprograma || ''}";"${l.tituloacao || ''}";"${l.descricaopo || l.pidescricao || ''}";"${l.plano_interno || ''}";"${l.descricaognd || ''}";"${l.descricaofonte || ''}";"${l.dotacaoatual || 0}";"${l.empenhado || 0}";"${l.empenholiquidado || 0}";"${l.pago || 0}"\n`;
    });
  } else {
    csv = `Dimensão;Código;Descrição;Qtd Linhas;Dotação Atualizada (R$);Empenhado (R$);% Empenhado;Liquidado (R$);Pago (R$);% Pago;Saldo a Empenhar (R$)\n`;
    const map = new Map<string, { codigo: string; descricao: string; totalLinhas: number; dotacaoAtual: number; empenhado: number; liquidado: number; pago: number }>();
    
    (linhasSiop || []).forEach(l => {
      let cod = "";
      let desc = "";
      if (dimensaoAtiva === "ORGAO") {
        cod = l.orgao || "";
        desc = l.descricaoorgao || "Órgão Não Informado";
      } else if (dimensaoAtiva === "UO") {
        cod = l.uo || "";
        desc = l.descricaouo || "UO Não Informada";
      } else if (dimensaoAtiva === "FUNCAO_SUBFUNCAO") {
        cod = `${l.funcao || ''}.${l.subfuncao || ''}`;
        desc = `${l.descricaofuncao || ''} / ${l.descricaosubfuncao || ''}`;
      } else if (dimensaoAtiva === "PROGRAMA") {
        cod = l.programa || "";
        desc = l.tituloprograma || "Programa Não Informado";
      } else if (dimensaoAtiva === "ACAO") {
        cod = l.acao || "";
        desc = l.tituloacao || "Ação Não Informada";
      } else if (dimensaoAtiva === "PO") {
        cod = l.po || "";
        desc = l.descricaopo || "Plano Orçamentário Não Informado";
      } else if (dimensaoAtiva === "PI") {
        cod = l.plano_interno || "";
        desc = l.pidescricao || "Plano Interno Não Informado";
      } else if (dimensaoAtiva === "GND") {
        cod = l.gnd || "";
        desc = l.descricaognd || "GND Não Informado";
      } else if (dimensaoAtiva === "FONTE") {
        cod = l.fonte || "";
        desc = l.descricaofonte || "Fonte Não Informada";
      } else if (dimensaoAtiva === "RP") {
        const rawRp = l.rp_atual ? String(l.rp_atual).trim().replace(/^rp\s*/i, '') : "2";
        cod = `RP ${rawRp}`;
        desc = `RP ${rawRp} - ${mapearDescricaoResultadoPrimario(rawRp)}`;
      } else {
        cod = l.orgao || "";
        desc = l.descricaoorgao || "";
      }
      const chave = cod + "_" + desc;

      const atual = map.get(chave) || { codigo: cod, descricao: desc, totalLinhas: 0, dotacaoAtual: 0, empenhado: 0, liquidado: 0, pago: 0 };
      atual.totalLinhas++;
      atual.dotacaoAtual += l.dotacaoatual || 0;
      atual.empenhado += l.empenhado || 0;
      atual.liquidado += l.empenholiquidado || 0;
      atual.pago += l.pago || 0;
      map.set(chave, atual);
    });

    Array.from(map.values()).forEach(item => {
      const percEmp = item.dotacaoAtual > 0 ? ((item.empenhado / item.dotacaoAtual) * 100) : 0;
      const percPago = item.empenhado > 0 ? ((item.pago / item.empenhado) * 100) : 0;
      const saldoAEmpenhar = item.dotacaoAtual - item.empenhado;
      csv += `"${dimensaoAtiva}";"${item.codigo}";"${item.descricao.replace(/"/g, '""')}";"${item.totalLinhas}";"${item.dotacaoAtual}";"${item.empenhado}";"${percEmp}%";"${item.liquidado}";"${item.pago}";"${percPago}%";"${saldoAEmpenhar}"\n`;
    });
  }

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `Execucao_Orcamentaria_${dimensaoAtiva.toLowerCase()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Exporta dados das Emendas Parlamentares para Excel (.xlsx), incluindo visão consolidada
 */
export function exportarEmendasToExcel(dados: any) {
  if (!dados) return;

  const wb = XLSX.utils.book_new();

  // Se estiver na visão consolidada (ex: PARTIDO, ACAO, MUNICIPIO, ORGAO)
  if (dados.itensConsolidados && dados.itensConsolidados.length > 0 && dados.tipoDestino !== "PARLAMENTAR") {
    const rotuloAba = dados.tipoDestino === "PARTIDO" 
      ? "Consolidado por Partido"
      : dados.tipoDestino === "ACAO"
      ? "Consolidado por Ação"
      : dados.tipoDestino === "MUNICIPIO"
      ? "Consolidado por Município"
      : "Consolidação";

    const linhasConsolidadas = dados.itensConsolidados.map((it: any) => ({
      "Identificador / Título": it.titulo,
      "Subtítulo / Detalhe": it.subtitulo || "",
      "Autores / Bancada": (it.autores || []).map((a: any) => `${a.casa === "CAMARA" ? "Dep." : "Sen."} ${a.nome} (${a.uf})`).join("; "),
      "Qtd. Destinações": it.qtdIndicacoes,
      "Dotação Total (R$)": it.dotacaoTotal,
      "Valor Empenhado (R$)": it.valorEmpenhado,
      "% Empenhado": `${it.percentualEmpenhado}%`,
      "Valor Pago (R$)": it.valorPago,
      "% Pago": `${it.percentualPago}%`,
      "Saldo a Pagar (R$)": it.saldoAPagar
    }));

    const wsConsolidado = XLSX.utils.json_to_sheet(linhasConsolidadas);
    XLSX.utils.book_append_sheet(wb, wsConsolidado, rotuloAba);
  }

  // Aba dos Parlamentares
  if (dados.senadores && dados.senadores.length > 0) {
    const linhasParlamentares = dados.senadores.map((s: any) => ({
      "Casa": s.casa === "CAMARA" ? "Câmara dos Deputados" : "Senado Federal",
      "Parlamentar": s.nomeParlamentar,
      "Nome Completo": s.nomeCompleto || s.nomeParlamentar,
      "Partido": s.partido,
      "UF": s.uf,
      "Cargo / Liderança": s.cargoLideranca || (s.casa === "CAMARA" ? "Deputado Federal" : "Senador da República"),
      "Código Autor (Congresso/CMO)": s.codigoAutorOrcamento,
      "Qtd. Emendas LOA": s.quantidadeEmendas,
      "Dotação Aprovada (R$)": s.dotacaoTotal,
      "Valor Empenhado (R$)": s.valorEmpenhado,
      "% Empenhado": `${s.percentualEmpenhado}%`,
      "Valor Pago (R$)": s.valorPago,
      "% Pago": `${s.percentualPago}%`,
      "Saldo a Pagar (R$)": s.saldoAPagar,
      "Qtd. Destinações": s.destinos?.length || 0
    }));

    const wsParlamentares = XLSX.utils.json_to_sheet(linhasParlamentares);
    XLSX.utils.book_append_sheet(wb, wsParlamentares, "Parlamentares");

    const linhasDestinos: any[] = [];
    dados.senadores.forEach((s: any) => {
      (s.destinos || []).forEach((d: any) => {
        linhasDestinos.push({
          "Casa": s.casa === "CAMARA" ? "Câmara" : "Senado",
          "Parlamentar": s.nomeParlamentar,
          "Partido": s.partido,
          "UF": s.uf,
          "Favorecido / Beneficiário": d.nomeFavorecido,
          "CNPJ Favorecido": d.cnpjFavorecido,
          "Tipo de Ente": d.tipoEnte || "Público",
          "Órgão Executor Federal": d.nomeOrgaoUge,
          "Ação Orçamentária": d.acaoOrcamentaria,
          "Nota de Empenho (SIAFI)": d.notaEmpenho
        });
      });
    });

    if (linhasDestinos.length > 0) {
      const wsDestinos = XLSX.utils.json_to_sheet(linhasDestinos);
      XLSX.utils.book_append_sheet(wb, wsDestinos, "Destinações e Municípios");
    }
  }

  const sufixo = dados.tipoDestino && dados.tipoDestino !== "PARLAMENTAR" ? `_${dados.tipoDestino}` : "";
  XLSX.writeFile(wb, `Emendas_Parlamentares_${dados.anoExercicio || new Date().getFullYear()}${sufixo}.xlsx`);
}

/**
 * Exporta dados das Emendas Parlamentares para CSV
 */
export function exportarEmendasToCsv(dados: any) {
  if (!dados) return;

  let csv = "";

  if (dados.itensConsolidados && dados.itensConsolidados.length > 0 && dados.tipoDestino !== "PARLAMENTAR") {
    csv = "Item;Subtitulo;Autores;Qtd_Destinacoes;Dotacao_Total;Valor_Empenhado;Perc_Empenhado;Valor_Pago;Perc_Pago;Saldo_A_Pagar\n";
    dados.itensConsolidados.forEach((it: any) => {
      const autores = (it.autores || []).map((a: any) => `${a.casa === "CAMARA" ? "Dep." : "Sen."} ${a.nome} (${a.uf})`).join(", ");
      csv += `"${it.titulo.replace(/"/g, '""')}";"${(it.subtitulo || '').replace(/"/g, '""')}";"${autores.replace(/"/g, '""')}";"${it.qtdIndicacoes}";"${it.dotacaoTotal}";"${it.valorEmpenhado}";"${it.percentualEmpenhado}%";"${it.valorPago}";"${it.percentualPago}%";"${it.saldoAPagar}"\n`;
    });
  } else if (dados.senadores) {
    csv = "Casa;Parlamentar;Partido;UF;Codigo_Autor;Qtd_Emendas;Dotacao_Aprovada;Valor_Empenhado;Perc_Empenhado;Valor_Pago;Perc_Pago;Saldo_A_Pagar;Qtd_Destinacoes\n";
    dados.senadores.forEach((s: any) => {
      const casa = s.casa === "CAMARA" ? "Câmara" : "Senado";
      csv += `"${casa}";"${s.nomeParlamentar}";"${s.partido}";"${s.uf}";"${s.codigoAutorOrcamento}";"${s.quantidadeEmendas}";"${s.dotacaoTotal}";"${s.valorEmpenhado}";"${s.percentualEmpenhado}%";"${s.valorPago}";"${s.percentualPago}%";"${s.saldoAPagar}";"${s.destinos?.length || 0}"\n`;
    });
  }

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  const sufixo = dados.tipoDestino && dados.tipoDestino !== "PARLAMENTAR" ? `_${dados.tipoDestino}` : "";
  link.setAttribute("download", `Emendas_Parlamentares_${dados.anoExercicio || new Date().getFullYear()}${sufixo}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export { exportarRelatorioHtmlMps, exportarRelatorioHtmlMps as exportToHtmlMps, gerarHtmlRelatorioMps } from "./exportHtmlMpReport";
export { exportarEmendasToHtml, exportarEmendasToHtml as exportToHtmlEmendas, gerarHtmlRelatorioEmendas } from "./exportHtmlEmendasReport";

import { exportarRelatorioHtmlMps } from "./exportHtmlMpReport";
import { exportarEmendasToHtml } from "./exportHtmlEmendasReport";

/**
 * Função utilitária unificada de exportação para HTML:
 * Detecta se os dados são da tabela de Medidas Provisórias ou de Emendas Parlamentares
 * e gera o respectivo relatório HTML executivo com total fidelidade aos dados atuais.
 */
export function exportToHtml(dados: any, anoExercicio?: number): void {
  if (!dados) return;

  const ehArrayMps = Array.isArray(dados) && dados.length > 0 && ('numero' in dados[0] || 'tipoCredito' in dados[0] || 'ementa' in dados[0]);
  const ehObjetoMps = Boolean(dados && Array.isArray(dados.medidas));
  const ehRespostaMps = Boolean(dados && !dados.senadores && ('totalMedidas' in dados || 'anoConsultado' in dados));

  if (ehArrayMps || ehObjetoMps || ehRespostaMps) {
    exportarRelatorioHtmlMps(dados, anoExercicio);
  } else {
    exportarEmendasToHtml(dados, anoExercicio);
  }
}


