import { RespostaConsultaSiop, MedidaProvisoria, SiopItem } from "../types";
import { 
  obterInfoMateriaSenado, 
  obterLinkCongressoOficial, 
  gerarLinkLeiPromulgada, 
  obterDataPublicacao,
  calcularDataVencimento
} from "./senadoUtils";
import { obterSiglaOrgao, normalizarTipoCreditoPalavra } from "./siglaOrgaoUtils";
import { isMpTramitando, isMpReaberta, deveOcultarMp, obterDotacaoMp } from "./filtroMpUtils";
import { formatarDataHoraObservacao } from "./dateUtils";
import { obterUsuarioLogado } from "./googleAuthUtils";
import { obterUltimaAtualizacaoMps, obterUltimaAtualizacaoEmendas } from "./periodoAtualizacaoUtils";
import { obterDescricaoStatusBadge } from "../components/StatusBadgeWithTooltip";
import { encontrarMarcadorSituacao, obterSvgIconeMarcador } from "./marcadoresStatusManager";

function escapeHtml(str?: string | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatBRL(valor: number): string {
  return "R$ " + (valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatMilhoes(valor: number): string {
  const milhoes = (valor || 0) / 1_000_000;
  return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatBilhoes(valor: number): string {
  const bilhoes = (valor || 0) / 1_000_000_000;
  return bilhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseDataBr(str?: string | null): Date | null {
  if (!str || str === "N/D") return null;
  const match = str.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const dia = parseInt(match[1], 10);
  const mes = parseInt(match[2], 10) - 1;
  const ano = parseInt(match[3], 10);
  const d = new Date(ano, mes, dia);
  return isNaN(d.getTime()) ? null : d;
}

function getDotacaoExibir(mp: MedidaProvisoria): number {
  return obterDotacaoMp(mp);
}

function getEmpenhadoExibir(mp: MedidaProvisoria): number {
  if (mp.isReaberta) {
    return mp.empenhado !== undefined && mp.empenhado !== null ? mp.empenhado : (mp.empenhadoAcumuladoTotal || 0);
  }
  return (mp.empenhado !== undefined && mp.empenhado !== null)
    ? mp.empenhado
    : (mp.empenhadoAcumuladoTotal || 0);
}

/**
 * Retorna as cores e o ícone SVG do marcador de status idênticos ao app (StatusBadgeWithTooltip.tsx)
 * Conforme a lista oficial de situações legislativas do PDF.
 */
function obterMarcadorStatus(descricao: string = ""): { 
  hex: string; 
  nomeCor: string; 
  iconeSvg: string; 
  strokeWidth: number;
  situacao: string; 
  rotuloCurto: string;
  fase: string;
  itemOficial: any;
} {
  const item = encontrarMarcadorSituacao(descricao);
  return {
    hex: item.corHex,
    nomeCor: item.situacao,
    iconeSvg: item.innerSvg,
    strokeWidth: item.strokeWidth || 2,
    situacao: item.situacao,
    rotuloCurto: item.rotuloCurto,
    fase: item.faseProcesso,
    itemOficial: item
  };
}

/**
 * Remove menções redundantes ao tipo de crédito na coluna Tema
 */
function limparTextoTema(texto?: string | null): string {
  if (!texto) return "Não informado";
  let limpo = texto.trim();

  // 1. Remover prefixos de abertura de crédito (maiúsculo, minúsculo, acentos)
  limpo = limpo.replace(/^(abre\s+)?cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");
  limpo = limpo.replace(/^abertura\s+de\s+cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");
  limpo = limpo.replace(/^(autoriza\s+a\s+abertura\s+de\s+)?cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");

  // 2. Limpar pontuações e conectores residuais no início
  limpo = limpo.replace(/^[\s\-\:\,\—\–]+/, "").trim();

  if (limpo.length > 0) {
    limpo = limpo.charAt(0).toUpperCase() + limpo.slice(1);
  }

  return limpo || "Não informado";
}

/**
 * Gera o novo relatório HTML standalone idêntico à tela de resultados de uma consulta do app,
 * com Tailwind CSS nativo, layout tabular limpo (sem tags soltas no tbody), sub-tabelas estáticas
 * de planos orçamentários, modais posicionados fora da tabela e filtro TRAMITAÇÃO por padrão em TRAMITANDO.
 */
export function gerarHtmlRelatorioMps(dados: RespostaConsultaSiop | MedidaProvisoria[] | any, anoExercicio?: number): string {
  let listaMps: MedidaProvisoria[] = [];
  if (Array.isArray(dados)) {
    listaMps = dados;
  } else if (dados && Array.isArray(dados.medidas)) {
    listaMps = dados.medidas;
  } else if (dados && typeof dados === "object") {
    listaMps = Object.values(dados).filter(v => v && typeof v === "object" && ("numero" in (v as any))) as MedidaProvisoria[];
  }

  // As MPs que têm DOTAÇÃO menor que R$ 5,00 ou que venceram sem empenho não devem aparecer no resultado das consultas
  listaMps = listaMps.filter(m => {
    const dot = getDotacaoExibir(m);
    return !deveOcultarMp(m, dot) && dot >= 5;
  });

  const todasMps = listaMps;
  const anoReferencia = anoExercicio || (todasMps[0]?.anoOriginal || todasMps[0]?.ano || (dados && !Array.isArray(dados) ? dados.anoConsultado : undefined) || new Date().getFullYear());
  const dataElaboracao = (dados && !Array.isArray(dados) && dados.dataHoraConsulta)
    ? String(dados.dataHoraConsulta)
    : new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  const tsMps = (dados && !Array.isArray(dados) && dados.dataHoraConsulta) ? dados.dataHoraConsulta : (obterUltimaAtualizacaoMps() || new Date());
  const notaBase = formatarDataHoraObservacao(tsMps);
  const notaSenado = notaBase; // Sincronizado com a data da carga dos dados financeiros do SIOP
  const notaRelatorio = formatarDataHoraObservacao(new Date());
  const usuarioLogado = obterUsuarioLogado();
  const nomeUsuarioRelatorio = (usuarioLogado?.nome || usuarioLogado?.primeiroNome || "Visitante").trim();

  // Métricas gerais iniciais
  const totalMpsGeral = todasMps.length;
  let dotacaoTotalGeral = 0;
  let empenhadoTotalGeral = 0;
  let pagoTotalGeral = 0;
  todasMps.forEach(m => {
    dotacaoTotalGeral += getDotacaoExibir(m);
    empenhadoTotalGeral += getEmpenhadoExibir(m);
    pagoTotalGeral += (Number(m.pagoAcumuladoTotal ?? m.pago ?? 0) || 0);
  });
  const saldoTotalGeral = Math.max(0, dotacaoTotalGeral - empenhadoTotalGeral);
  const percEmpenhadoGeral = dotacaoTotalGeral > 0 ? (empenhadoTotalGeral / dotacaoTotalGeral) * 100 : 0;
  const percPagoGeral = dotacaoTotalGeral > 0 ? (pagoTotalGeral / dotacaoTotalGeral) * 100 : 0;

  const mpsAnoCount = todasMps.filter(m => !Boolean(m.isReaberta || isMpReaberta(m, Number(anoReferencia)))).length;
  const mpsReabertasCount = todasMps.filter(m => Boolean(m.isReaberta || isMpReaberta(m, Number(anoReferencia)))).length;

  // Extrair listas únicas para os filtros
  const conjuntoNumeros = new Set<string>();
  const conjuntoAnos = new Set<number>();
  const conjuntoCreditos = new Set<string>();
  const conjuntoSituacoes = new Set<string>();
  const conjuntoOrgaos = new Set<string>();

  todasMps.forEach(mp => {
    if (mp.numero) conjuntoNumeros.add(mp.numero);
    const ano = mp.anoOriginal || mp.ano;
    if (ano) conjuntoAnos.add(Number(ano));
    const tc = normalizarTipoCreditoPalavra(mp.tipoCredito, mp.origemCredito);
    if (tc) conjuntoCreditos.add(tc);
    const st = (mp.situacaoAtual || mp.status || mp.statusLegislativo || "").trim();
    if (st) conjuntoSituacoes.add(st);

    const orgaos = (mp.orgaosBeneficiados && mp.orgaosBeneficiados.length > 0)
      ? mp.orgaosBeneficiados
      : ((mp.linhasSiop || []).map(l => l.descricaoorgao).filter(Boolean) as string[]);
    orgaos.forEach(org => {
      const sigla = obterSiglaOrgao(org);
      if (sigla) conjuntoOrgaos.add(sigla);
    });
  });

  const listaNumeros = Array.from(conjuntoNumeros).sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));
  const listaAnos = Array.from(conjuntoAnos).sort((a, b) => b - a);
  const listaCreditos = Array.from(conjuntoCreditos).sort();
  const listaSituacoes = Array.from(conjuntoSituacoes).sort();
  const listaOrgaos = Array.from(conjuntoOrgaos).sort();

  // Totais consolidados para os 3 Blocos de Totais (layout idêntico a MpSummaryMetrics.tsx)
  const totaisTramitando = todasMps.filter(m => isMpTramitando(m));
  const tramitandoCount = totaisTramitando.length;
  const finalizadasCount = todasMps.length - tramitandoCount;

  const promulgadasCount = todasMps.filter(m => {
    if (isMpTramitando(m)) return false;
    const desc = (obterDescricaoStatusBadge(m) || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return Boolean(
      m.isPromulgada || 
      (m.situacaoAtual && m.situacaoAtual.toUpperCase().includes("TRANSFORMADA")) || 
      (m.normaPromulgada && m.normaPromulgada.trim().length > 0) ||
      desc.includes("TRANSFORMADA") ||
      desc.includes("PROMULGADA") ||
      desc.includes("CONVERTIDA")
    );
  }).length;

  const semEficaciaCount = todasMps.filter(m => {
    if (isMpTramitando(m)) return false;
    const desc = (obterDescricaoStatusBadge(m) || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return Boolean(
      desc.includes("EFICACIA") || 
      desc.includes("REVOGADA") || 
      desc.includes("REJEITADA") || 
      desc.includes("PREJUDICADA") || 
      desc.includes("ENCERRADA") || 
      desc.includes("ARQUIVADA") || 
      desc.includes("VENCIDO") || 
      m.semEficaciaSemEmpenho
    );
  }).length;

  // Agrupamento flexível dos totais por status considerando todos os status possíveis (apenas count > 0)
  const mapaStatusHtml = new Map<string, { id: string; situacao: string; rotuloCurto: string; corHex: string; strokeWidth: number; innerSvg: string; count: number }>();
  todasMps.forEach(m => {
    const desc = (obterDescricaoStatusBadge(m) || m.situacaoAtual || m.status || m.statusLegislativo || '').trim();
    const st = encontrarMarcadorSituacao(desc);
    const ex = mapaStatusHtml.get(st.id);
    if (ex) {
      ex.count += 1;
    } else {
      mapaStatusHtml.set(st.id, {
        id: st.id,
        situacao: st.situacao,
        rotuloCurto: st.rotuloCurto,
        corHex: st.corHex,
        strokeWidth: st.strokeWidth || 2,
        innerSvg: st.innerSvg,
        count: 1
      });
    }
  });
  const statusComMpsList = Array.from(mapaStatusHtml.values())
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const statusTramitandoComMpsList = statusComMpsList.filter(st => {
    const idUpper = st.id.toUpperCase();
    const sitUpper = st.situacao.toUpperCase();
    if (
      idUpper.includes("TRANSFORMADA") ||
      idUpper.includes("PROMULGADA") ||
      idUpper.includes("EFICACIA") ||
      idUpper.includes("REJEITADA") ||
      idUpper.includes("REVOGADA") ||
      idUpper.includes("APROVADA")
    ) {
      return false;
    }
    if (
      sitUpper.includes("TRANSFORMADA") ||
      sitUpper.includes("PROMULGADA") ||
      sitUpper.includes("CONVERTIDA") ||
      sitUpper.includes("EFICÁCIA") ||
      sitUpper.includes("EFICACIA") ||
      sitUpper.includes("REVOGADA") ||
      sitUpper.includes("REJEITADA")
    ) {
      return false;
    }
    return true;
  });

  const emp100Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    return dot > 0 && (emp >= dot || (emp / dot) >= 0.9999);
  }).length;

  const emp50a100Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    if (dot <= 0) return false;
    const pct = (emp / dot) * 100;
    return pct >= 50 && emp < dot && pct < 99.99;
  }).length;

  const empMenor50Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    if (dot <= 0) return false;
    const pct = (emp / dot) * 100;
    return pct < 50;
  }).length;

  const empMenor100Count = emp50a100Count + empMenor50Count;

  const semEmpenhoCount = totaisTramitando.filter(m => {
    const emp = getEmpenhadoExibir(m);
    return emp === 0 || !emp;
  }).length;

  const prazo15Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
    let dataVenc = m.dataVencimento && m.dataVencimento !== "N/D" ? m.dataVencimento : "";
    if (!dataVenc) {
      let dataPub = m.dataPublicacao || "";
      if (dataPub) dataVenc = calcularDataVencimento(dataPub, Boolean(m.prazoProrrogado));
    }
    const dObj = parseDataBr(dataVenc);
    if (!dObj) return false;
    const diff = Math.ceil((dObj.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff <= 15;
  }).length;

  const prazo30Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
    let dataVenc = m.dataVencimento && m.dataVencimento !== "N/D" ? m.dataVencimento : "";
    if (!dataVenc) {
      let dataPub = m.dataPublicacao || "";
      if (dataPub) dataVenc = calcularDataVencimento(dataPub, Boolean(m.prazoProrrogado));
    }
    const dObj = parseDataBr(dataVenc);
    if (!dObj) return false;
    const diff = Math.ceil((dObj.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff > 15 && diff <= 30;
  }).length;

  const prazoMaior30Count = totaisTramitando.filter(m => {
    const dot = getDotacaoExibir(m);
    const emp = getEmpenhadoExibir(m);
    if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
    let dataVenc = m.dataVencimento && m.dataVencimento !== "N/D" ? m.dataVencimento : "";
    if (!dataVenc) {
      let dataPub = m.dataPublicacao || "";
      if (dataPub) dataVenc = calcularDataVencimento(dataPub, Boolean(m.prazoProrrogado));
    }
    const dObj = parseDataBr(dataVenc);
    if (!dObj) return false;
    const diff = Math.ceil((dObj.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff > 30;
  }).length;

  const prorrogadasCount = totaisTramitando.filter(m => Boolean(m.prazoProrrogado)).length;

  // 1. Linhas da Tabela (estritamente <tr> e <tr class="sub-table-row">)
  const linhasTabelaHtml = todasMps.map((mp, index) => {
    const dotacao = getDotacaoExibir(mp);
    const empenhado = getEmpenhadoExibir(mp);
    const saldo = Math.max(0, dotacao - empenhado);
    const perc = dotacao > 0 ? Math.min(100, (empenhado / dotacao) * 100) : 0;
    const percReal = dotacao > 0 ? (empenhado / dotacao) * 100 : 0;
    const emTramitacao = isMpTramitando(mp);
    const tipoPalavra = normalizarTipoCreditoPalavra(mp.tipoCredito, mp.origemCredito);
    const anoMp = mp.anoOriginal || mp.ano;
    const infoMat = obterInfoMateriaSenado(mp.numero, mp.ano);

    // Datas
    let dataPub = mp.dataPublicacao && mp.dataPublicacao !== "DOU" && mp.dataPublicacao !== "N/D" ? mp.dataPublicacao : "";
    if (!dataPub) dataPub = obterDataPublicacao(mp.numero, mp.ano) || "";
    let dataVenc = mp.dataVencimento && mp.dataVencimento !== "N/D" && !mp.dataVencimento.includes("120 dias") ? mp.dataVencimento : "";
    if (!dataVenc && infoMat?.dataVencimento && infoMat.dataVencimento !== "N/D" && !infoMat.dataVencimento.includes("120 dias")) {
      dataVenc = infoMat.dataVencimento;
    }
    const isProrrogado = Boolean(mp.prazoProrrogado || infoMat?.prorrogado);
    if (!dataVenc && dataPub) {
      dataVenc = calcularDataVencimento(dataPub, isProrrogado);
    }
    const situacaoTexto = (obterDescricaoStatusBadge(mp) || "AGUARDANDO DESIGNAÇÃO DO RELATOR").trim();
    const marcadorStatus = obterMarcadorStatus(situacaoTexto);

    const situacaoTextoNorm = situacaoTexto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

    const isAguardandoEmendas = situacaoTextoNorm === "AGUARDANDO RECEBIMENTO DE EMENDAS" || situacaoTextoNorm.includes("FASE DE EMENDAS");
    const prazoEmendasObj = isAguardandoEmendas ? (mp.prazoEmendas || (infoMat as any)?.prazoEmendas) : null;

    // Lei promulgada
    const foiPromulgada = Boolean(
      mp.isPromulgada || 
      infoMat?.promulgada || 
      (mp.situacaoAtual && mp.situacaoAtual.toUpperCase().includes("TRANSFORMADA")) ||
      (mp.normaPromulgada && mp.normaPromulgada.trim().length > 0)
    );
    const nomeNorma = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || infoMat?.normaPromulgada || "Lei Ordinária";
    const dataProm = mp.dataPromulgacao || infoMat?.dataPromulgacao;
    const linkLei = foiPromulgada ? gerarLinkLeiPromulgada(nomeNorma, dataProm, mp.ano, mp.numero) : null;

    // Flags para os filtros de badges do Grid de Totais
    const isSemEficaciaLinha = !emTramitacao && (
      situacaoTextoNorm.includes("EFICACIA") || 
      situacaoTextoNorm.includes("REVOGADA") || 
      situacaoTextoNorm.includes("REJEITADA") || 
      situacaoTextoNorm.includes("PREJUDICADA") || 
      situacaoTextoNorm.includes("ENCERRADA") || 
      situacaoTextoNorm.includes("ARQUIVADA") || 
      situacaoTextoNorm.includes("VENCIDO") ||
      Boolean(mp.semEficaciaSemEmpenho)
    );

    const isFaseRelatorLinha = emTramitacao && (
      situacaoTextoNorm.includes("AGUARDANDO DESIGNACAO DO RELATOR") || 
      situacaoTextoNorm.includes("AGUARDANDO RELATOR") || 
      situacaoTextoNorm.includes("AGUARDANDO NOMEACAO")
    );

    const isFaseEmendasLinha = emTramitacao && (
      situacaoTextoNorm.includes("RECEBIMENTO DE EMENDAS") || 
      situacaoTextoNorm.includes("FASE DE EMENDAS")
    );

    const isFaseLeituraLinha = emTramitacao && (
      situacaoTextoNorm.includes("AGUARDANDO LEITURA") || 
      situacaoTextoNorm.includes("LEITURA DE PARECER") || 
      situacaoTextoNorm.includes("LEITURA DO RELATORIO")
    );

    const isFaseRelatoriaLinha = emTramitacao && (
      situacaoTextoNorm.includes("COM A RELATORIA") || 
      situacaoTextoNorm.includes("MATERIA COM A RELATORIA") || 
      situacaoTextoNorm.includes("COM O RELATOR") ||
      situacaoTextoNorm.includes("RELATORIA")
    );

    // 2. Alerta de Vencimento Constitucional a menos de 15 dias (< 15 dias)
    const vencimentoDate = parseDataBr(dataVenc);
    let emAlertaVencimento = false;
    let msgAlertaVencimento = "";
    if (emTramitacao && !foiPromulgada && vencimentoDate) {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const dataVencObj = new Date(vencimentoDate.getTime());
      dataVencObj.setHours(0, 0, 0, 0);
      const diffDias = Math.ceil((dataVencObj.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDias < 15) {
        emAlertaVencimento = true;
        if (diffDias < 0) {
          msgAlertaVencimento = `Atenção: Prazo de vencimento constitucional expirado em ${dataVenc} (há ${Math.abs(diffDias)} dias)`;
        } else if (diffDias === 0) {
          msgAlertaVencimento = `Atenção: Prazo de vencimento constitucional vence hoje (${dataVenc})`;
        } else if (diffDias === 1) {
          msgAlertaVencimento = `Atenção: Prazo de vencimento constitucional vence em menos de 15 dias: ${dataVenc} (falta 1 dia)`;
        } else {
          msgAlertaVencimento = `Atenção: Prazo de vencimento constitucional vence em menos de 15 dias: ${dataVenc} (faltam ${diffDias} dias)`;
        }
      }
    }

    const isEmp100Linha = emTramitacao && dotacao > 0 && (empenhado >= dotacao || (empenhado / dotacao) >= 0.9999);
    const isEmp50a100Linha = emTramitacao && dotacao > 0 && !isEmp100Linha && ((empenhado / dotacao) * 100) >= 50;
    const isEmpMenor50Linha = emTramitacao && dotacao > 0 && !isEmp100Linha && ((empenhado / dotacao) * 100) < 50;
    const isEmpMenor100Linha = isEmp50a100Linha || isEmpMenor50Linha;
    const isSemEmpenhoLinha = emTramitacao && (empenhado === 0 || !empenhado);
    const isPrazo15Linha = emTramitacao && emAlertaVencimento && !isEmp100Linha;

    // Tema limpo (retira menções redundantes ao tipo de crédito na coluna Tema)
    const temaOriginal = mp.apelido || mp.ementa || infoMat?.ementa || "";
    let temaExibir = limparTextoTema(mp.apelido);
    if (!temaExibir || temaExibir === "Não informado") {
      temaExibir = limparTextoTema(mp.ementa || infoMat?.ementa || "");
    }
    if (!temaExibir || temaExibir === "Não informado") {
      temaExibir = temaOriginal || "Não informado";
    }

    // Órgãos
    const orgaos = (mp.orgaosBeneficiados && mp.orgaosBeneficiados.length > 0)
      ? mp.orgaosBeneficiados
      : ((mp.linhasSiop || []).map(l => l.descricaoorgao).filter(Boolean) as string[]);
    const orgaosUnicos = Array.from(new Set(orgaos));

    const idLinha = `mp-row-${index}`;
    const idSubTabela = `mp-sub-${index}`;
    const idModal = `mp-modal-${index}`;

    const linkPlanalto = mp.linkPlanalto || `http://www.planalto.gov.br/ccivil_03/_Ato2023-2026/${anoMp}/Mpv/mpv${mp.numero.replace(/\D/g, '')}.htm`;
    const linkCongresso = obterLinkCongressoOficial(mp.linkCongresso, mp.numero, mp.ano);

    // 1. Agrupamento e cálculo de execução por órgão para a coluna "Por órgão"
    interface OrgaoResumoMp {
      nome: string;
      sigla: string;
      dotacao: number;
      empenhado: number;
      perc: number;
    }

    const mapaOrgaosDet: Record<string, { nome: string; dotacao: number; empenhado: number }> = {};
    if (Array.isArray(mp.linhasSiop) && mp.linhasSiop.length > 0) {
      mp.linhasSiop.forEach(l => {
        const nome = l.descricaoorgao || (l.orgao ? `Órgão ${l.orgao}` : "Órgão Não Identificado");
        if (!mapaOrgaosDet[nome]) {
          mapaOrgaosDet[nome] = { nome, dotacao: 0, empenhado: 0 };
        }
        mapaOrgaosDet[nome].dotacao += (l.dotacaoatual || 0);
        mapaOrgaosDet[nome].empenhado += (l.empenhado || 0);
      });
    } else if (orgaosUnicos.length > 0) {
      const qtd = orgaosUnicos.length;
      orgaosUnicos.forEach(org => {
        mapaOrgaosDet[org] = {
          nome: org,
          dotacao: dotacao / qtd,
          empenhado: empenhado / qtd,
        };
      });
    } else {
      mapaOrgaosDet["UNIÃO"] = { nome: "Governo Federal / União", dotacao, empenhado };
    }

    const orgaosListados: OrgaoResumoMp[] = Object.values(mapaOrgaosDet)
      .sort((a, b) => b.empenhado - a.empenhado || b.dotacao - a.dotacao)
      .slice(0, 4)
      .map(item => {
        const percOrg = item.dotacao > 0 ? (item.empenhado / item.dotacao) * 100 : 0;
        return {
          nome: item.nome,
          sigla: obterSiglaOrgao(item.nome),
          dotacao: item.dotacao,
          empenhado: item.empenhado,
          perc: percOrg,
        };
      });

    const orgaosBarrasHtml = orgaosListados.length > 0
      ? orgaosListados.map(org => {
          const percClamp = Math.min(100, Math.max(0, org.perc));
          return `
            <div class="flex items-center gap-1.5 w-full py-[1px]" title="${escapeHtml(org.nome)}: Dotação R$ ${formatMilhoes(org.dotacao)} mi | Empenhado R$ ${formatMilhoes(org.empenhado)} mi (${org.perc.toFixed(1)}%)">
              <span class="text-[7.5px] font-bold bg-slate-100 border border-slate-300 text-slate-700 px-1 py-[0.5px] rounded leading-tight shrink-0 min-w-[32px] text-center" title="${escapeHtml(org.nome)}">
                ${escapeHtml(org.sigla)}
              </span>
              <div class="flex-1 min-w-[65px] max-w-[105px]">
                <div class="flex items-center justify-between gap-1 text-[8px] leading-none mb-0.5">
                  <span class="font-bold text-slate-800 font-mono">R$ ${formatMilhoes(org.empenhado)} mi</span>
                  <span class="font-bold text-amber-900 bg-amber-50 border border-amber-200 px-0.5 rounded text-[7px] shrink-0 font-mono">${org.perc.toFixed(0)}%</span>
                </div>
                <div class="w-full bg-slate-200 rounded-full h-1 overflow-hidden">
                  <div class="bg-amber-500 h-full rounded-full transition-all duration-300" style="width: ${percClamp}%;"></div>
                </div>
              </div>
            </div>
          `;
        }).join("")
      : `<span class="text-[8px] text-slate-400 italic">Sem dados</span>`;

    // Linhas de planos orçamentários
    const linhasSiop = mp.linhasSiop || [];
    const temLinhasSiop = linhasSiop.length > 0;

    const linhasPlanosHtml = temLinhasSiop ? linhasSiop.map(linha => `
      <tr class="hover:bg-slate-50 border-b border-slate-100">
        <td class="py-2 px-3 font-medium text-slate-800">
          <div class="font-semibold text-slate-900">${escapeHtml(linha.descricaoorgao || "Órgão")}</div>
          <div class="text-[10px] text-slate-500">${escapeHtml(linha.descricaouo || "")}</div>
        </td>
        <td class="py-2 px-3">
          <div class="font-semibold text-slate-900">${escapeHtml(linha.acao || "")}</div>
          <div class="text-[10px] text-slate-500" title="${escapeHtml(linha.tituloacao || "")}">${escapeHtml(linha.tituloacao || "")}</div>
        </td>
        <td class="py-2 px-3 text-[#003366] font-semibold">
          <div>${escapeHtml(linha.pidescricao || linha.descricaopo || "Plano Orçamentário")}</div>
          <div class="text-[10px] text-slate-500 font-normal">${escapeHtml(linha.plano_interno || "")} • ${escapeHtml(linha.descricaofuncao || "")}</div>
        </td>
        <td class="py-2 px-3 text-right text-slate-600 font-mono">${formatMilhoes(linha.dotacaoinicial)} mi</td>
        <td class="py-2 px-3 text-right font-bold text-slate-900 font-mono">${formatMilhoes(linha.dotacaoatual)} mi</td>
        <td class="py-2 px-3 text-right font-bold text-emerald-700 font-mono">${formatMilhoes(linha.empenhado)} mi</td>
        <td class="py-2 px-3 text-center">
          <span class="text-[9.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded">Ativo no Orçamento</span>
        </td>
      </tr>
    `).join("") : `
      <tr>
        <td colspan="7" class="py-4 text-center text-slate-500 italic">
          Dotação orçamentária global de R$ ${formatMilhoes(dotacao)} mi em processo de execução e detalhamento de PO/PI no SIOP.
        </td>
      </tr>
    `;

    return `
      <!-- Linha Principal da MP -->
      <tr 
        id="${idLinha}"
        class="mp-row transition-colors border-b border-slate-200 ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'} hover:bg-blue-50/40"
        data-numero="${escapeHtml(mp.numero)}"
        data-ano="${anoMp}"
        data-credito="${escapeHtml(tipoPalavra)}"
        data-orgaos="${escapeHtml(orgaosUnicos.map(o => obterSiglaOrgao(o)).join(' '))}"
        data-orgaos-nomes="${escapeHtml(orgaosUnicos.join('; '))}"
        data-status="${escapeHtml(situacaoTexto)}"
        data-status-id="${escapeHtml(marcadorStatus.itemOficial?.id || '')}"
        data-tramitando="${emTramitacao ? 'true' : 'false'}"
        data-finalizada="${!emTramitacao ? 'true' : 'false'}"
        data-promulgada="${foiPromulgada ? 'true' : 'false'}"
        data-sem-eficacia="${isSemEficaciaLinha ? 'true' : 'false'}"
        data-fase-relator="${isFaseRelatorLinha ? 'true' : 'false'}"
        data-fase-emendas="${isFaseEmendasLinha ? 'true' : 'false'}"
        data-fase-leitura="${isFaseLeituraLinha ? 'true' : 'false'}"
        data-fase-relatoria="${isFaseRelatoriaLinha ? 'true' : 'false'}"
        data-emp-100="${isEmp100Linha ? 'true' : 'false'}"
        data-emp-50a100="${isEmp50a100Linha ? 'true' : 'false'}"
        data-emp-menor50="${isEmpMenor50Linha ? 'true' : 'false'}"
        data-emp-menor-100="${isEmpMenor100Linha ? 'true' : 'false'}"
        data-prazo-15="${isPrazo15Linha ? 'true' : 'false'}"
        data-sem-empenho="${isSemEmpenhoLinha ? 'true' : 'false'}"
        data-prorrogada="${isProrrogado ? 'true' : 'false'}"
        data-dotacao="${dotacao}"
        data-empenhado="${empenhado}"
        data-saldo="${saldo}"
        data-publicacao="${dataPub || ''}"
        data-vencimento="${dataVenc || ''}"
        data-emendas="${(isAguardandoEmendas && prazoEmendasObj?.dataFimPrazo) ? prazoEmendasObj.dataFimPrazo : ''}"
        data-finalidade="${escapeHtml(mp.ementa || infoMat?.ementa || mp.apelido || temaExibir)}"
        data-busca="${escapeHtml((mp.numero + ' ' + (mp.ementa || '') + ' ' + (mp.apelido || '') + ' ' + temaExibir + ' ' + situacaoTexto + ' ' + orgaosUnicos.join(' ')).toLowerCase())}"
      >
        <!-- 1. Aviso / Atenção (Primeira coluna antes das MPs) -->
        <td class="py-2 px-1 text-center align-middle w-8 min-w-[32px] max-w-[36px]">
          ${emAlertaVencimento ? `
            <span 
              class="inline-flex items-center justify-center text-amber-500 hover:text-amber-600 cursor-help"
              title="${escapeHtml(msgAlertaVencimento)}"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 text-amber-500 inline-block">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </span>
          ` : `
            <span class="text-slate-300 text-xs select-none">-</span>
          `}
        </td>

        <!-- 2. MPs (Alinhada à esquerda, largura adequada para evitar sobreposição) -->
        <td class="py-2 px-2 font-semibold text-slate-900 align-middle text-left whitespace-nowrap min-w-[95px] max-w-[125px]">
          <div class="flex flex-col items-start justify-center gap-0.5">
            <div class="flex items-center justify-start gap-1 flex-wrap">
              <span 
                class="text-[13.5px] sm:text-sm font-black text-slate-900 cursor-help hover:text-[#003366] transition-colors underline decoration-dotted decoration-slate-400 underline-offset-4 tracking-tight leading-none" 
                title="${escapeHtml(mp.ementa || infoMat?.ementa || 'Ementa oficial')}"
              >
                MP ${escapeHtml(mp.numero)}/${anoMp}
              </span>
              ${mp.isReaberta ? '<span class="text-[8px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-1 py-[0.5px] rounded shadow-2xs" title="Saldo reaberto no exercício">Reaberta</span>' : ''}
            </div>
            
            <div class="flex items-center justify-start gap-1 text-[9px] font-semibold">
              <a href="${linkPlanalto}" target="_blank" rel="noreferrer" class="text-blue-700 hover:underline">
                Planalto ↗
              </a>
              <span class="text-slate-300">•</span>
              <a href="${linkCongresso}" target="_blank" rel="noreferrer" class="text-emerald-700 hover:underline">
                Congresso ↗
              </a>
            </div>

            <!-- Badge do tipo de crédito abaixo dos links da matéria -->
            <div class="flex items-center justify-start mt-0.5">
              <span 
                class="font-black px-1.5 py-[0.5px] rounded border uppercase tracking-tight bg-white text-[#14532D] border-[#14532D] shadow-2xs" 
                style="font-size: 6.5px; line-height: 1.1;"
                title="Tipo de Crédito: ${escapeHtml(tipoPalavra)}"
              >
                ${escapeHtml(tipoPalavra)}
              </span>
            </div>
          </div>
        </td>

        <!-- 3. Datas -->
        <td class="py-2 px-1 text-center align-middle whitespace-nowrap min-w-[85px] max-w-[105px]">
          <div class="flex flex-col items-center justify-center gap-0.5 w-full text-center">
            <span class="text-[9.5px] text-slate-600 flex items-center justify-center gap-1 font-medium" title="Data de Publicação no DOU: ${dataPub || 'N/D'}">
              <span class="text-slate-400">🗓</span> ${dataPub || "N/D"}
            </span>
            <span 
              class="text-[9.5px] ${emAlertaVencimento ? 'text-amber-700 font-bold' : 'text-slate-700 font-medium'} flex items-center justify-center gap-1" 
              title="${isProrrogado ? `Prazo constitucional prorrogado por mais 60 dias (total de 120 dias) por Ato da Mesa do Congresso Nacional: ${dataVenc}` : `Prazo constitucional de deliberação (60 dias): ${dataVenc}`}"
            >
              <span class="${emAlertaVencimento ? 'text-amber-600' : 'text-slate-500'}">⌛</span> ${dataVenc || "N/D"}
              ${isProrrogado ? '<span class="inline-flex items-center text-sky-600 font-bold" title="Prazo constitucional prorrogado por 60 dias adicionais (total de 120 dias)">🔄</span>' : ''}
            </span>
            ${isAguardandoEmendas && prazoEmendasObj?.dataFimPrazo ? `
              <span class="text-[8.5px] text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded flex items-center justify-center gap-0.5 cursor-help" title="Prazo regimental para apresentação de emendas perante a Comissão Mista / Congresso Nacional: até ${prazoEmendasObj.dataFimPrazo} (${prazoEmendasObj.descricaoTipoFundamento || 'Art. 4º da Resolução nº 1/2002-CN'}) • Situação: Aguardando recebimento de emendas">
                <span class="text-amber-600">📝</span> ${prazoEmendasObj.dataFimPrazo}
              </span>
            ` : ''}
            ${linkLei ? `
              <a href="${linkLei}" target="_blank" rel="noreferrer" class="text-[9.5px] font-bold text-emerald-700 hover:underline flex items-center justify-center gap-0.5" title="Convertida em Lei (${nomeNorma}): ${dataProm || 'Promulgada'} (Clique para ver no Planalto)">
                ✓ ${dataProm || "Promulgada"} ↗
              </a>
            ` : foiPromulgada ? `
              <span class="text-[9.5px] font-semibold text-emerald-700 flex items-center justify-center gap-0.5" title="Convertida em Lei">✓ ${dataProm || "Promulgada"}</span>
            ` : ''}
          </div>
        </td>

        <!-- 4. Status (layout idêntico à tabela do app com marcador oficial e ícone) -->
        <td class="col-status py-2 px-1 text-center align-middle w-[175px] min-w-[170px] max-w-[185px]">
          <div class="inline-flex justify-center items-center w-full">
            <span 
              class="status-badge-app"
              title="Situação Oficial: ${escapeHtml(situacaoTexto.toUpperCase())} | Fase: ${escapeHtml(marcadorStatus.fase)}"
            >
              <!-- Marcador visual oficial com ícone SVG e cor do PDF -->
              <span class="status-marker-wrap" style="background-color: ${marcadorStatus.hex}18; border: 1px solid ${marcadorStatus.hex}40;" aria-hidden="true" title="${escapeHtml(marcadorStatus.situacao)} (${escapeHtml(marcadorStatus.hex)})">
                <svg class="status-marker-svg" viewBox="0 0 24 24" fill="none" stroke="${marcadorStatus.hex}" stroke-width="${marcadorStatus.strokeWidth || 2}" stroke-linecap="round" stroke-linejoin="round">
                  ${marcadorStatus.iconeSvg}
                </svg>
              </span>

              <span class="status-badge-text">
                ${escapeHtml(situacaoTexto)}
              </span>

              ${linkLei ? `
                <a href="${linkLei}" target="_blank" rel="noreferrer" class="status-badge-link" title="Ver no Planalto">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-slate-600 inline-block">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                    <polyline points="15 3 21 3 21 9"></polyline>
                    <line x1="10" y1="14" x2="21" y2="3"></line>
                  </svg>
                </a>
              ` : ''}
            </span>
          </div>
        </td>

        <!-- 5. Dotação -->
        <td class="py-2 px-1.5 text-center tracking-tight min-w-[90px] max-w-[105px] align-middle">
          <div class="flex flex-col items-center justify-center" title="Valor integral: ${formatBRL(dotacao)}">
            <div class="font-black text-slate-900 text-xs">
              R$ ${formatMilhoes(dotacao)} mi
            </div>
            <div class="text-[9.5px] text-slate-400 font-medium font-mono">
              ${formatBRL(dotacao)}
            </div>
          </div>
        </td>

        <!-- 6. Empenhado (largura aumentada, valor e barra de evolução confortáveis) -->
        <td class="py-2 px-2 text-center min-w-[155px] max-w-[180px] align-middle">
          <div class="space-y-1 mx-auto max-w-[170px]" title="Valor integral: ${formatBRL(empenhado)}">
            <div class="flex items-center justify-between gap-1">
              <div class="text-left">
                <div class="font-black text-slate-900 text-xs tracking-tight">
                  R$ ${formatMilhoes(empenhado)} mi
                </div>
                <div class="text-[9px] text-slate-400 font-medium font-mono">
                  ${formatBRL(empenhado)}
                </div>
              </div>
              <span class="text-[9.5px] font-bold text-amber-900 px-1 py-0.5 rounded bg-amber-50 border border-amber-200 shrink-0" title="${percReal.toFixed(2)}%">
                ${percReal.toFixed(1)}%
              </span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
              <div class="bg-amber-500 h-full rounded-full transition-all duration-300" style="width: ${Math.min(100, Math.max(0, perc))}%;"></div>
            </div>
          </div>
        </td>

        <!-- 7. Finalidade (reduzida 40%, alinhada à esquerda e com tooltip completo) -->
        <td class="py-2 px-1.5 align-middle text-left min-w-[95px] max-w-[125px]" title="${escapeHtml(mp.ementa || infoMat?.ementa || mp.apelido || temaExibir)}">
          <div 
            class="text-[10px] font-medium text-slate-800 leading-[1.25] break-words text-left cursor-help" 
            style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 2.5em; word-break: break-word;"
            title="${escapeHtml(mp.ementa || infoMat?.ementa || mp.apelido || temaExibir)}"
          >
            ${escapeHtml(temaExibir)}
          </div>
        </td>

        <!-- 8. Por órgão (badges dos ministérios empilhados com barra de empenhado à frente) -->
        <td class="py-1.5 px-1.5 align-middle text-left min-w-[135px] max-w-[155px]">
          <div class="flex flex-col gap-0.5 w-full justify-center">
            ${orgaosBarrasHtml}
          </div>
        </td>

        <!-- 9. Card (estilo SVG compacto) -->
        <td class="py-2 px-1 text-center min-w-[36px] w-9 align-middle no-print">
          <div class="flex items-center justify-center w-full">
            <button 
              type="button"
              class="p-1.5 text-slate-500 hover:text-[#003366] hover:bg-slate-100 rounded-md transition cursor-pointer inline-flex items-center justify-center group"
              onclick="abrirModalCard('${idModal}')"
              title="Visualizar card e gráficos da MP ${escapeHtml(mp.numero)}"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 transition-transform group-hover:scale-110">
                <path d="M3 3v18h18"/>
                <path d="M18 17V9"/>
                <path d="M13 17V5"/>
                <path d="M8 17v-3"/>
              </svg>
            </button>
          </div>
        </td>

        <!-- 10. Botão Expansor # (última coluna à direita) -->
        <td class="py-2 px-1 w-7 text-center align-middle no-print">
          <button 
            type="button"
            class="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-[#003366] transition inline-flex items-center justify-center cursor-pointer" 
            onclick="toggleSubTabela('${idSubTabela}', this)"
            title="Ver planos orçamentários da dotação"
          >
            <span class="icon-arrow text-[10px] font-bold">▼</span>
          </button>
        </td>
      </tr>

      <!-- Sub-Tabela Estática Expansível (estritamente dentro de <tr class="sub-table-row"> com <td colspan="10">) -->
      <tr id="${idSubTabela}" class="sub-table-row bg-slate-50 border-b border-slate-300" style="display: none;">
        <td colspan="10" class="p-3 sm:p-4">
          <div class="bg-white rounded-lg border border-slate-200 p-3.5 shadow-xs">
            
            ${mp.isReaberta ? `
              <!-- Demonstrativo Constitucional para MPs Reabertas -->
              <div class="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div class="font-bold text-xs text-amber-900 uppercase tracking-wide mb-2 flex items-center justify-between">
                  <span>⚖ Demonstrativo de Reabertura Constitucional (Art. 167, § 2º da CF)</span>
                  <span class="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded">100% Conciliada</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 my-2 text-xs">
                  <div class="bg-white p-2 rounded border border-amber-200">
                    <div class="text-[9.5px] font-bold text-slate-500 uppercase">1. Dotação Total Original</div>
                    <div class="font-extrabold text-slate-900 mt-0.5">R$ ${formatMilhoes(mp.dotacaoTotalOriginal)} mi</div>
                    <div class="text-[9px] text-slate-400">Aprovada em ${mp.anoOriginal || Number(mp.ano) - 1}</div>
                  </div>
                  <div class="bg-white p-2 rounded border border-amber-200">
                    <div class="text-[9.5px] font-bold text-slate-500 uppercase">2. Empenhado Anterior</div>
                    <div class="font-extrabold text-slate-700 mt-0.5">R$ ${formatMilhoes(mp.empenhadoAnoAnterior || 0)} mi</div>
                    <div class="text-[9px] text-slate-400">Exercício ${mp.anoOriginal || Number(mp.ano) - 1}</div>
                  </div>
                  <div class="bg-white p-2 rounded border border-amber-300 ring-1 ring-amber-200">
                    <div class="text-[9.5px] font-bold text-amber-800 uppercase">3. Saldo Reaberto</div>
                    <div class="font-extrabold text-amber-900 mt-0.5">R$ ${formatMilhoes(mp.dotacaoReabertaAnoSeguinte || dotacao)} mi</div>
                    <div class="text-[9px] text-amber-700">Saldo no exercício</div>
                  </div>
                  <div class="bg-white p-2 rounded border border-emerald-300 ring-1 ring-emerald-200">
                    <div class="text-[9.5px] font-bold text-emerald-800 uppercase">4. Empenhado no Ano</div>
                    <div class="font-extrabold text-emerald-700 mt-0.5">R$ ${formatMilhoes(empenhado)} mi</div>
                    <div class="text-[9px] text-emerald-600">Execução atual</div>
                  </div>
                </div>
              </div>
            ` : ''}

            ${mp.validacaoConstitucional ? `
              <div class="mt-3 p-2.5 bg-blue-50 border border-blue-200 rounded text-[11px] text-slate-800">
                <span class="font-bold text-[#003366]">${escapeHtml(mp.validacaoConstitucional.statusTexto)}:</span> ${escapeHtml(mp.validacaoConstitucional.parecerJuridico)}
              </div>
            ` : ''}

          </div>
        </td>
      </tr>
    `;
  }).join("\n");

  // 2. Modais das MPs (posicionados fora da tabela, no final do documento para NUNCA interferir no grid da tabela!)
  const modaisHtml = todasMps.map((mp, index) => {
    const dotacao = getDotacaoExibir(mp);
    const empenhado = getEmpenhadoExibir(mp);
    const saldo = Math.max(0, dotacao - empenhado);
    const percReal = dotacao > 0 ? (empenhado / dotacao) * 100 : 0;
    const tipoPalavra = normalizarTipoCreditoPalavra(mp.tipoCredito, mp.origemCredito);
    const anoMp = mp.anoOriginal || mp.ano;
    const infoMat = obterInfoMateriaSenado(mp.numero, mp.ano);

    let dataPub = mp.dataPublicacao && mp.dataPublicacao !== "DOU" && mp.dataPublicacao !== "N/D" ? mp.dataPublicacao : "";
    if (!dataPub) dataPub = obterDataPublicacao(mp.numero, mp.ano) || "";
    const dataVenc = mp.dataVencimento && mp.dataVencimento !== "N/D" && !mp.dataVencimento.includes("120 dias") ? mp.dataVencimento : "";

    const foiPromulgada = Boolean(
      mp.isPromulgada || 
      infoMat?.promulgada || 
      (mp.situacaoAtual && mp.situacaoAtual.toUpperCase().includes("TRANSFORMADA")) ||
      (mp.normaPromulgada && mp.normaPromulgada.trim().length > 0)
    );
    const nomeNorma = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || infoMat?.normaPromulgada || "Lei Ordinária";
    const dataProm = mp.dataPromulgacao || infoMat?.dataPromulgacao;
    const linkLei = foiPromulgada ? gerarLinkLeiPromulgada(nomeNorma, dataProm, mp.ano, mp.numero) : null;
    const situacaoTexto = (mp.situacaoAtual || mp.status || mp.statusLegislativo || "AGUARDANDO DESIGNAÇÃO DO RELATOR").trim();

    const linkPlanalto = mp.linkPlanalto || `http://www.planalto.gov.br/ccivil_03/_Ato2023-2026/${anoMp}/Mpv/mpv${mp.numero.replace(/\D/g, '')}.htm`;
    const linkCongresso = obterLinkCongressoOficial(mp.linkCongresso, mp.numero, mp.ano);

    const idModal = `mp-modal-${index}`;

    return `
      <!-- Modal Dossiê MP ${escapeHtml(mp.numero)} -->
      <div id="${idModal}" class="modal-overlay fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" style="display: none;" onclick="fecharModalCardSeFundo(event, '${idModal}')">
        <div class="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
          
          <!-- Cabeçalho do Modal -->
          <div class="bg-[#003366] text-white p-4 sm:p-5 flex items-center justify-between border-b border-[#002244]">
            <div>
              <div class="text-lg sm:text-xl font-black">
                Medida Provisória nº ${escapeHtml(mp.numero)}/${anoMp}
              </div>
              <div class="text-xs text-blue-200 mt-0.5">
                ${escapeHtml(tipoPalavra)} • ${escapeHtml(situacaoTexto)}
              </div>
            </div>
            <button 
              type="button" 
              class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base font-bold cursor-pointer transition"
              onclick="fecharModalCard('${idModal}')"
            >
              ✕
            </button>
          </div>

          <!-- Conteúdo do Modal -->
          <div class="p-5 overflow-y-auto space-y-4 text-xs">
            
            <!-- Ementa -->
            <div>
              <div class="font-bold uppercase tracking-wider text-slate-500 text-[10.5px] mb-1.5">Ementa Oficial</div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed">
                ${escapeHtml(mp.ementa || infoMat?.ementa || "Ementa oficial não disponível.")}
              </div>
            </div>

            <!-- Resumo Financeiro -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Dotação Total</div>
                <div class="text-base font-black text-slate-900 mt-0.5">R$ ${formatMilhoes(dotacao)} mi</div>
                <div class="text-[10px] text-slate-400 font-mono">${formatBRL(dotacao)}</div>
              </div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Empenhado</div>
                <div class="text-base font-black text-amber-700 mt-0.5">R$ ${formatMilhoes(empenhado)} mi</div>
                <div class="text-[10px] text-slate-400 font-mono">${percReal.toFixed(1)}% executado</div>
              </div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Saldo a Empenhar</div>
                <div class="text-base font-black text-emerald-700 mt-0.5">R$ ${formatMilhoes(saldo)} mi</div>
                <div class="text-[10px] text-slate-400 font-mono">${formatBRL(saldo)}</div>
              </div>
            </div>

            <!-- Dados de Tramitação -->
            <div>
              <div class="font-bold uppercase tracking-wider text-slate-500 text-[10.5px] mb-1.5">Dados de Tramitação & Legislação</div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <div><span class="text-slate-500 font-medium">Publicação:</span> <strong class="text-slate-800">${dataPub || "N/D"}</strong></div>
                <div><span class="text-slate-500 font-medium">Vencimento:</span> <strong class="text-slate-800">${dataVenc || "N/D"}</strong></div>
                <div><span class="text-slate-500 font-medium">Relator:</span> <strong class="text-slate-800">${escapeHtml(mp.relator || mp.relatoriaAtual?.nomeParlamentar || "A designar")}</strong></div>
                <div><span class="text-slate-500 font-medium">Comissão:</span> <strong class="text-slate-800">${escapeHtml(mp.relatoriaAtual?.nomeColegiado || mp.relatoriaAtual?.siglaColegiado || "Comissão Mista")}</strong></div>
              </div>
              ${linkLei ? `
                <div class="mt-2 p-2 bg-emerald-50 border border-emerald-200 rounded text-emerald-900 font-semibold flex items-center gap-2">
                  <span>✓ Promulgada em Lei:</span>
                  <a href="${linkLei}" target="_blank" class="underline hover:text-emerald-950 font-bold">${escapeHtml(nomeNorma)} ↗</a>
                </div>
              ` : ''}
            </div>

            <!-- Links Oficiais -->
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <a href="${linkPlanalto}" target="_blank" rel="noreferrer" class="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-md transition shadow-2xs">
                Abrir no Planalto ↗
              </a>
              <a href="${linkCongresso}" target="_blank" rel="noreferrer" class="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-md transition shadow-2xs">
                Abrir no Congresso ↗
              </a>
            </div>

          </div>
        </div>
      </div>
    `;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>MPs de Crédito - % EMPENHADO</title>
  
  <!-- Favicon com a Estrela em Azul Escuro em SVG -->
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 818 720'%3E%3Cg transform='translate(0,720) scale(0.1,-0.1)' fill='%23003366'%3E%3Cpath d='M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z'/%3E%3Cpath d='M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z'/%3E%3C/g%3E%3C/svg%3E">

  <!-- Tailwind CSS via CDN para renderização 100% idêntica ao app -->
  <script src="https://cdn.tailwindcss.com"></script>

  <style>
    /* Estilos essenciais para garantir visual idêntico offline ou online */
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f1f5f9;
      color: #0f172a;
    }
    .btn-tramitacao.active {
      background-color: #003366 !important;
      color: #ffffff !important;
    }
    /* Status Badge com Layout Idêntico ao App */
    .status-badge-app {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      padding: 2px 7px;
      border-radius: 6px;
      border: 1px solid #334155;
      background: rgba(255, 255, 255, 0.85);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
      width: 165px;
      min-width: 165px;
      max-width: 165px;
      height: 38px;
      min-height: 38px;
      max-height: 38px;
      box-sizing: border-box;
      overflow: hidden;
      text-transform: uppercase;
      text-align: left;
      cursor: help;
      transition: all 0.15s ease;
    }
    .status-badge-app:hover {
      border-color: #0f172a;
      background: #ffffff;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    .status-marker-wrap {
      width: 20px;
      height: 20px;
      border-radius: 9999px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-right: 6px;
      box-shadow: none;
      filter: none;
    }
    .status-marker-svg {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
    }
    .status-badge-text {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      text-overflow: ellipsis;
      word-break: break-word;
      text-align: left;
      flex: 1;
      font-size: 9px;
      font-weight: 800;
      color: #1e293b;
      line-height: 1.15;
      letter-spacing: -0.2px;
    }
    .status-badge-link {
      margin-left: 3px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      color: #475569;
    }
    .status-badge-link:hover {
      color: #003366;
    }
    /* Botões do Grid de Totais */
    .btn-badge-grid {
      transition: all 0.15s ease;
      cursor: pointer;
    }
    .btn-badge-grid:hover {
      transform: translateY(-1px);
    }
    .btn-badge-grid.active-badge-grid {
      border-color: #2563eb !important;
      background-color: #dbeafe !important;
      box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.4) !important;
    }
    @page {
      size: landscape;
      margin: 8mm 6mm;
    }
    @media print {
      body {
        background-color: #ffffff !important;
        color: #0f172a !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      header, .filtros-container, footer, .btn-expand, button, .no-print, .modal-overlay {
        display: none !important;
      }
      .sub-table-row {
        display: none !important;
      }
      main {
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      #container-tabela-scroll {
        overflow: visible !important;
        width: 100% !important;
        max-width: 100% !important;
      }
      .print-visible {
        display: block !important;
      }
      table {
        width: 100% !important;
        page-break-inside: auto;
      }
      thead {
        display: table-header-group !important;
      }
      tr {
        page-break-inside: avoid !important;
      }
      th, td {
        word-break: normal;
      }
    }
  </style>
</head>
<body class="min-h-screen flex flex-col justify-between">

  <div>
    <!-- 1. Faixa Azul Superior do App com o Logo Oficial PT no Senado -->
    <header class="bg-[#003366] border-b border-[#002244] text-white py-3 px-4 sm:px-6 shadow-sm sticky top-0 z-40">
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        
        <!-- Esquerda: Badge do Exercício -->
        <div class="flex items-center">
          <span class="text-[11px] sm:text-xs font-semibold bg-white/10 border border-white/20 px-2.5 py-1 rounded-md text-blue-100 whitespace-nowrap">
            Exercício ${anoReferencia}
          </span>
        </div>

        <!-- Logo Oficial PT no Senado no Centro Exato com Glow Suave -->
        <div 
          class="flex items-center justify-center select-none"
          style="filter: drop-shadow(0 0 2px rgba(185, 28, 28, 0.95)) drop-shadow(0 0 6px rgba(153, 27, 27, 0.8));"
          title="Liderança do PT no Senado"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 72" class="h-6 sm:h-7 md:h-8 w-auto overflow-visible">
            <g transform="scale(0.1)" fill="#FFFFFF">
              <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
                <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
                <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
              </g>
            </g>
            <text x="92" y="55" fill="#FFFFFF" font-family="'Arial Rounded MT Bold', 'Helvetica Rounded', Arial, sans-serif" font-size="60" font-weight="bold" letter-spacing="-1.5">ptnosenado</text>
          </svg>
        </div>

        <!-- Direita: Badge da Data de Elaboração -->
        <div class="flex items-center">
          <span class="text-[11px] sm:text-xs font-semibold bg-white/10 border border-white/20 px-2.5 py-1 rounded-md text-blue-100 whitespace-nowrap" title="Data de elaboração do relatório">
            Elaborado em ${dataElaboracao}
          </span>
        </div>

      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">

      <!-- Grid de Título 'Medidas Provisórias de Crédito' com Botões de Impressão e CSV -->
      <section class="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs">
        <div class="flex items-center justify-between gap-4">
          <div>
            <h2 class="text-base sm:text-lg font-black text-[#003366] tracking-tight">
              <span class="hidden sm:inline">Medidas Provisórias de Crédito</span>
              <span class="inline sm:hidden">MPs de Crédito</span>
            </h2>
            <div class="text-[11px] text-slate-500 font-medium hidden print:block">
              Exercício ${anoReferencia} • Relatório gerado em ${dataElaboracao}
            </div>
          </div>
          <div class="flex items-center gap-2 no-print">
            <button 
              id="btn-imprimir-relatorio"
              type="button" 
              onclick="imprimirRelatorio()" 
              class="p-2 text-slate-600 hover:text-[#003366] hover:bg-slate-100 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer" 
              title="Imprimir tabela em formato paisagem"
              aria-label="Imprimir tabela em formato paisagem"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                <rect x="6" y="14" width="12" height="8"></rect>
              </svg>
            </button>
            <button 
              id="btn-exportar-csv"
              type="button" 
              onclick="exportarCsvTabela()" 
              class="p-2 text-slate-600 hover:text-[#003366] hover:bg-slate-100 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer" 
              title="Exportar dados da tabela para CSV"
              aria-label="Exportar dados da tabela para CSV"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
            </button>
          </div>
        </div>
      </section>

      <!-- 2. Grid de Totais Consolidado em 4 Blocos (SUMÁRIO) -->
      <section class="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 shadow-md mb-3.5">
        <!-- Top bar: Identificação SUMÁRIO e Totais Gerais de Dotação e Empenhado -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-2.5 mb-2.5 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <span class="text-xs font-black text-[#003366] tracking-tight uppercase flex items-center gap-1.5" id="contador-resultados">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#003366" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.9a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>
              <span>SUMÁRIO</span>
              <span class="text-slate-400 font-normal ml-1">(${totalMpsGeral} MPs)</span>
            </span>
            <div id="indicador-badge-filtro" class="items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-100 text-[#003366] border border-blue-200 shadow-xs" style="display: none;">
              <span>Filtrado: <span id="indicador-badge-texto"></span></span>
              <button type="button" onclick="limparFiltroBadgeGrid()" class="text-blue-800 hover:text-red-900 font-black cursor-pointer ml-1" title="Remover filtro do grid">✕</button>
            </div>
          </div>
        </div>

        <!-- GRID DO PAINEL DIVIDIDO EM 4 COLUNAS (Cards com itens abaixo do título) -->
        <div id="grid-totais-colunas-sumario" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full select-none">
          <!-- COLUNA 1: PUBLICADAS & FINALIZADAS (Finalizadas abaixo de Publicadas) -->
          <div class="flex flex-col gap-2.5 justify-between">
            <!-- BLOCO 1: PUBLICADAS -->
            <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <button
                type="button"
                data-badge-id="todas_mps"
                onclick="limparFiltroBadgeGrid()"
                class="btn-badge-grid w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs text-white"
                style="background-color: #003366;"
                title="Exibir todas as MPs sem filtro"
              >
                <span class="whitespace-nowrap">PUBLICADAS:</span>
                <span style="font-size: 12px; font-weight: 900; color: #003366; background-color: #ffffff; padding: 2px 8px; border-radius: 4px; line-height: 1;">${totalMpsGeral}</span>
              </button>

              <div class="pt-2 flex-1 flex flex-col justify-center">
                <div class="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-badge-id="mps_ano"
                    onclick="toggleFiltroBadgeGrid('mps_ano', 'de ${anoReferencia}')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm"
                    title="Filtrar apenas MPs editadas em ${anoReferencia}"
                  >
                    <strong class="text-sm font-black text-[#003366] leading-none">${mpsAnoCount}</strong>
                    <span class="text-[9.5px] text-slate-600 mt-0.5">de ${anoReferencia}</span>
                  </button>

                  <button
                    type="button"
                    data-badge-id="mps_reabertas"
                    onclick="toggleFiltroBadgeGrid('mps_reabertas', 'de 2025')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm"
                    title="Filtrar MPs de 2025 (Reabertas)"
                  >
                    <strong class="text-sm font-black text-[#003366] leading-none">${mpsReabertasCount}</strong>
                    <span class="text-[9.5px] text-slate-600 mt-0.5">de 2025</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- BLOCO 2: FINALIZADAS -->
            <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <button
                type="button"
                data-badge-id="finalizadas"
                onclick="toggleFiltroBadgeGrid('finalizadas', 'Finalizadas')"
                class="btn-badge-grid w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs text-white"
                style="background-color: #000000;"
                title="Filtrar todas as MPs finalizadas"
              >
                <span class="whitespace-nowrap">FINALIZADAS:</span>
                <span style="font-size: 12px; font-weight: 900; color: #000000; background-color: #ffffff; padding: 2px 8px; border-radius: 4px; line-height: 1;">${finalizadasCount}</span>
              </button>

              <div class="pt-2 flex-1 flex flex-col gap-1.5">
                <div class="grid grid-cols-2 gap-1.5">
                  <!-- Convertidas em Lei -->
                  <button
                    type="button"
                    data-badge-id="promulgadas"
                    onclick="toggleFiltroBadgeGrid('promulgadas', 'Convertidas em Lei')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50/60 text-slate-700 font-semibold text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm"
                    title="MPs convertidas em Lei / Promulgadas"
                  >
                    <div class="flex items-center gap-3 leading-none">
                      <span style="width: 10px; height: 10px; border-radius: 9999px; background-color: #236B4518; border: 1px solid #236B4540; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="#236B45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M12 3v18"/><path d="M5 6h14"/><path d="m5 6-3 6h6Z"/><path d="m19 6-3 6h6Z"/><path d="M8 21h8"/>
                        </svg>
                      </span>
                      <strong class="text-base font-black text-emerald-700 leading-none">${promulgadasCount}</strong>
                    </div>
                    <span class="text-[9.5px] font-semibold text-slate-600 mt-1">Convertidas</span>
                  </button>

                  <!-- Sem eficácia -->
                  <button
                    type="button"
                    data-badge-id="sem_eficacia"
                    onclick="toggleFiltroBadgeGrid('sem_eficacia', 'Sem Eficácia')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-rose-50/60 text-slate-700 font-semibold text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm"
                    title="MPs rejeitadas, revogadas ou com perda de eficácia"
                  >
                    <div class="flex items-center gap-3 leading-none">
                      <span style="width: 10px; height: 10px; border-radius: 9999px; background-color: #64748B18; border: 1px solid #64748B40; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                      </span>
                      <strong class="text-base font-black text-rose-700 leading-none">${semEficaciaCount}</strong>
                    </div>
                    <span class="text-[9.5px] font-semibold text-slate-600 mt-1">Sem eficácia</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- COLUNA 2: TRAMITANDO -->
          <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
            <button
              type="button"
              data-badge-id="tramitando"
              onclick="toggleFiltroBadgeGrid('tramitando', 'Tramitando')"
              class="btn-badge-grid w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs text-white"
              style="background-color: #064E3B;"
              title="Filtrar todas as MPs em tramitação legislativa"
            >
              <span class="whitespace-nowrap">TRAMITANDO:</span>
              <span style="font-size: 12px; font-weight: 900; color: #064E3B; background-color: #ffffff; padding: 2px 8px; border-radius: 4px; line-height: 1;">${tramitandoCount}</span>
            </button>

            <div class="pt-2 flex-1 flex flex-col gap-2">
              <div class="grid grid-cols-2 gap-1.5 max-h-[160px] overflow-y-auto pr-0.5">
                ${statusTramitandoComMpsList.map(st => `
                  <button 
                    type="button" 
                    data-badge-id="status_${escapeHtml(st.id)}"
                    onclick="toggleFiltroBadgeGrid('status_${escapeHtml(st.id)}', '${escapeHtml(st.rotuloCurto)}')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100/80 text-slate-700 text-center transition cursor-pointer select-none relative shadow-xs hover:shadow-sm"
                    title="${escapeHtml(st.situacao)} (${st.count} MPs)"
                  >
                    <div class="flex items-center gap-3 leading-none">
                      <span style="width: 10px; height: 10px; border-radius: 9999px; background-color: ${st.corHex}18; border: 1px solid ${st.corHex}40; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="${st.corHex}" stroke-width="${st.strokeWidth}" stroke-linecap="round" stroke-linejoin="round">
                          ${st.innerSvg}
                        </svg>
                      </span>
                      <strong class="text-base font-black leading-none" style="color: ${st.corHex};">${st.count}</strong>
                    </div>
                    <span class="text-[9.5px] font-semibold text-slate-700 leading-tight mt-1 truncate max-w-full px-1">${escapeHtml(st.rotuloCurto)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- COLUNA 3: % EMPENHADO & VENCIMENTO (Vencimento abaixo de Empenhado) -->
          <div class="flex flex-col gap-2.5 justify-between">
            <!-- BLOCO 4: % EMPENHADO -->
            <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <div class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs text-white select-none" style="background-color: #1E0836;">
                <span class="whitespace-nowrap">% EMPENHADO:</span>
                <span style="font-size: 12px; font-weight: 900; color: #1E0836; background-color: #ffffff; padding: 2px 8px; border-radius: 4px; line-height: 1;">${emp100Count + emp50a100Count + empMenor50Count}</span>
              </div>

              <div class="pt-2 flex-1 flex flex-col justify-center">
                <div class="grid grid-cols-3 gap-1">
                  <!-- 100% Empenhado -->
                  <button
                    type="button"
                    data-badge-id="emp_100"
                    onclick="toggleFiltroBadgeGrid('emp_100', '100% Emp.')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-emerald-700 bg-slate-50 hover:bg-emerald-50/50 text-emerald-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Crédito 100% empenhado"
                  >
                    <div class="flex items-center gap-1 leading-none">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#047857" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                      <strong class="text-base font-black text-emerald-800 leading-none">${emp100Count}</strong>
                    </div>
                    <span class="text-[9px] font-bold text-emerald-800 whitespace-nowrap mt-1">100% Emp.</span>
                  </button>

                  <!-- 50% a < 100% Empenhado -->
                  <button
                    type="button"
                    data-badge-id="emp_50a100"
                    onclick="toggleFiltroBadgeGrid('emp_50a100', '50% a < 100% Emp.')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-amber-700 bg-slate-50 hover:bg-amber-50/50 text-amber-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Empenho entre 50% e menos de 100% da dotação"
                  >
                    <div class="flex items-center gap-1 leading-none">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B45309" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6.5"/><polyline points="17 18 23 18 23 12"/></svg>
                      <strong class="text-base font-black text-amber-800 leading-none">${emp50a100Count}</strong>
                    </div>
                    <span class="text-[9px] font-bold text-amber-800 whitespace-nowrap mt-1">50% a &lt;100%</span>
                  </button>

                  <!-- < 50% Empenhado -->
                  <button
                    type="button"
                    data-badge-id="emp_menor_50"
                    onclick="toggleFiltroBadgeGrid('emp_menor_50', '< 50% Emp.')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-rose-700 bg-slate-50 hover:bg-rose-50/50 text-rose-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Empenho inferior a 50% da dotação"
                  >
                    <div class="flex items-center gap-1 leading-none">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#BE123C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                      <strong class="text-base font-black text-rose-800 leading-none">${empMenor50Count}</strong>
                    </div>
                    <span class="text-[9px] font-bold text-rose-800 whitespace-nowrap mt-1">&lt; 50% Emp.</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- BLOCO 5: VENCIMENTO (Abaixo de % Empenhado) -->
            <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <div class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs text-white select-none" style="background-color: #7F1D1D;">
                <span class="whitespace-nowrap">VENCIMENTO:</span>
                <span style="font-size: 12px; font-weight: 900; color: #7F1D1D; background-color: #ffffff; padding: 2px 8px; border-radius: 4px; line-height: 1;">${prazo15Count + prazo30Count + prazoMaior30Count}</span>
              </div>

              <div class="pt-2 flex-1 flex flex-col justify-center">
                <div class="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    data-badge-id="prazo_15"
                    onclick="toggleFiltroBadgeGrid('prazo_15', '≤ 15 dias')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-rose-700 bg-slate-50 hover:bg-rose-50/50 text-rose-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Prazo crítico de vigência: ≤ 15 dias"
                  >
                    <strong class="text-base font-black text-rose-800 leading-none">${prazo15Count}</strong>
                    <span class="text-[9px] text-rose-800 font-bold mt-1">≤ 15 dias</span>
                  </button>

                  <button
                    type="button"
                    data-badge-id="prazo_30"
                    onclick="toggleFiltroBadgeGrid('prazo_30', '16-30 dias')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-amber-700 bg-slate-50 hover:bg-amber-50/50 text-amber-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Prazo de vigência em alerta: 16 a 30 dias"
                  >
                    <strong class="text-base font-black text-amber-800 leading-none">${prazo30Count}</strong>
                    <span class="text-[9px] text-amber-800 font-bold mt-1">16-30 dias</span>
                  </button>

                  <button
                    type="button"
                    data-badge-id="prazo_maior30"
                    onclick="toggleFiltroBadgeGrid('prazo_maior30', '> 30 dias')"
                    class="btn-badge-grid flex flex-col items-center justify-center p-1.5 rounded-lg border border-emerald-700 bg-slate-50 hover:bg-emerald-50/50 text-emerald-800 font-semibold text-center transition cursor-pointer select-none"
                    title="Prazo de vigência regular: > 30 dias"
                  >
                    <strong class="text-base font-black text-emerald-800 leading-none">${prazoMaior30Count}</strong>
                    <span class="text-[9px] text-emerald-800 font-bold mt-1">&gt; 30 dias</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- COLUNA 4: TOTAIS -->
          <div class="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
            <div class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs text-white select-none" style="background-color: #0F2942;">
              <span class="whitespace-nowrap">TOTAIS (EM MILHÕES):</span>
              <span style="display: inline-flex; align-items: center; gap: 2px; padding: 2px 6px; border-radius: 4px; background-color: #ffffff; color: #0F2942; font-weight: 900;">
                <span style="font-weight: 900; font-size: 11px; line-height: 1;">R</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0F2942" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="2" x2="12" y2="22"></line>
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </span>
            </div>

            <div class="pt-2 flex-1 flex flex-col justify-between gap-1.5">
              <div class="grid grid-cols-[70px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                <span class="text-[11px] font-bold text-[#003366]">Dotação</span>
                <strong class="text-xs font-black text-[#003366] text-right pr-2 leading-none whitespace-nowrap">R$ ${formatMilhoes(dotacaoTotalGeral)}</strong>
                <span style="font-size: 10px; font-weight: 700; color: #ffffff; background-color: #003366; padding: 2px 6px; border-radius: 4px; text-align: center; min-width: 42px;">
                  100%
                </span>
              </div>
              <div class="grid grid-cols-[70px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                <span class="text-[11px] font-bold text-amber-900">Empenhado</span>
                <strong class="text-xs font-black text-amber-900 text-right pr-2 leading-none whitespace-nowrap">R$ ${formatMilhoes(empenhadoTotalGeral)}</strong>
                <span style="font-size: 10px; font-weight: 700; color: #ffffff; background-color: #92400e; padding: 2px 6px; border-radius: 4px; text-align: center; min-width: 42px;">
                  ${percEmpenhadoGeral.toFixed(1)}%
                </span>
              </div>
              <div class="grid grid-cols-[70px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                <span class="text-[11px] font-bold text-[#064E3B]">Pago</span>
                <strong class="text-xs font-black text-[#064E3B] text-right pr-2 leading-none whitespace-nowrap">R$ ${formatMilhoes(pagoTotalGeral)}</strong>
                <span style="font-size: 10px; font-weight: 700; color: #ffffff; background-color: #064E3B; padding: 2px 6px; border-radius: 4px; text-align: center; min-width: 42px;">
                  ${percPagoGeral.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Painel de Filtros Horizontal Compacto (NÃO EXPANSÍVEL) -->
      <section class="filtros-container bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-xs">
        <div class="flex flex-wrap items-end gap-2.5">
          
          <!-- Filtro TRAMITAÇÃO -->
          <div class="flex flex-col gap-0.5">
            <label class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Tramitação</label>
            <div class="inline-flex bg-slate-100 border border-slate-300 rounded-lg p-0.5 h-8">
              <button 
                type="button" 
                class="btn-tramitacao active text-[11px] font-bold px-2.5 rounded-md transition text-slate-600 cursor-pointer"
                data-val="TODAS"
                onclick="setFiltroTramitacao('TODAS', this)"
              >
                Todas
              </button>
              <button 
                type="button" 
                class="btn-tramitacao text-[11px] font-bold px-2.5 rounded-md transition text-slate-600 cursor-pointer"
                data-val="TRAMITANDO"
                onclick="setFiltroTramitacao('TRAMITANDO', this)"
              >
                Tramitando
              </button>
              <button 
                type="button" 
                class="btn-tramitacao text-[11px] font-bold px-2.5 rounded-md transition text-slate-600 cursor-pointer"
                data-val="FINALIZADA"
                onclick="setFiltroTramitacao('FINALIZADA', this)"
              >
                Finalizada
              </button>
            </div>
          </div>

          <!-- Filtro MP -->
          <div class="flex flex-col gap-0.5 min-w-[90px] max-w-[105px]">
            <label for="filtro-numero" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">MP</label>
            <select id="filtro-numero" onchange="filtrarTabela()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todas</option>
              ${listaNumeros.map(n => `<option value="${n}">MP ${n}</option>`).join("")}
            </select>
          </div>

          <!-- Filtro CRÉDITO -->
          <div class="flex flex-col gap-0.5 min-w-[110px] max-w-[130px]">
            <label for="filtro-credito" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Crédito</label>
            <select id="filtro-credito" onchange="filtrarTabela()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todos</option>
              ${listaCreditos.map(c => `<option value="${c}">${c}</option>`).join("")}
            </select>
          </div>

          <!-- Filtro ÓRGÃO -->
          <div class="flex flex-col gap-0.5 min-w-[110px] max-w-[140px]">
            <label for="filtro-orgao" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Órgão</label>
            <select id="filtro-orgao" onchange="filtrarTabela()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todos</option>
              ${listaOrgaos.map(o => `<option value="${o}">${o}</option>`).join("")}
            </select>
          </div>

          <!-- Filtro SITUAÇÃO -->
          <div class="flex flex-col gap-0.5 min-w-[125px] max-w-[160px]">
            <label for="filtro-status" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Situação</label>
            <select id="filtro-status" onchange="filtrarTabela()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todas</option>
              ${listaSituacoes.map(s => `<option value="${s}">${s}</option>`).join("")}
            </select>
          </div>

          <!-- Campo PALAVRA (Busca) -->
          <div class="flex flex-col gap-0.5 flex-1 min-w-[135px]">
            <label for="filtro-busca" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Palavra</label>
            <input 
              type="text" 
              id="filtro-busca" 
              placeholder="Buscar palavra..." 
              oninput="filtrarTabela()"
              class="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none"
            />
          </div>

          <!-- Botão Resetar -->
          <div class="flex items-center h-8">
            <button 
              type="button" 
              onclick="resetarFiltros()" 
              class="text-xs font-semibold text-[#003366] hover:underline whitespace-nowrap px-2 py-1 cursor-pointer"
              title="Limpar todos os filtros"
            >
              Resetar
            </button>
          </div>

        </div>
      </section>

      <!-- 4. Tabela Principal Consolidada (LAYOUT IDÊNTICO AO APP) -->
      <section class="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div id="container-tabela-scroll" class="w-full overflow-x-auto relative">
          <table class="w-full text-center text-xs border-collapse">
            <thead>
              <tr class="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244]">
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-8 min-w-[32px] max-w-[36px]" title="Atenção: Prazo de vencimento constitucional a menos de 2 semanas">⚠️</th>
                <th class="py-2.5 px-2 text-left whitespace-nowrap min-w-[105px] max-w-[140px]">MP de Crédito</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap min-w-[80px] max-w-[95px]">Datas</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-[175px] min-w-[170px] max-w-[185px]">Status</th>
                <th class="py-2.5 px-1.5 text-center whitespace-nowrap min-w-[90px] max-w-[105px]">Dotação</th>
                <th class="py-2.5 px-2 text-center whitespace-nowrap min-w-[155px] max-w-[180px]">Empenhado</th>
                <th class="py-2.5 px-1.5 text-left whitespace-nowrap min-w-[95px] max-w-[125px]">Finalidade</th>
                <th class="py-2.5 px-1.5 text-left whitespace-nowrap min-w-[135px] max-w-[155px]">Por órgão</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap min-w-[36px] w-9 no-print">Card</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-7 no-print">#</th>
              </tr>
            </thead>
            <tbody id="tabela-mps-body" class="divide-y divide-slate-200">
              ${linhasTabelaHtml}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Grid de Notas abaixo do grid da tabela em fonte pequena com as observações oficiais -->
      <div id="grid-notas-rodape-relatorio" class="mt-4 mb-6 p-2.5 sm:p-3 bg-slate-50 border border-slate-200 rounded-xl shadow-2xs select-none">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 text-[10px] sm:text-[11px] text-slate-700 leading-snug">
          <!-- Observação 1: APIs do Senado -->
          <div class="flex items-start gap-2 bg-white p-2 sm:p-2.5 rounded-lg border border-slate-200 shadow-3xs">
            <div class="min-w-0 flex-1">
              <p class="text-slate-700 leading-snug">
                Informações sobre dotação e tramitação no Congresso Nacional atualizadas em <strong class="font-bold text-slate-900">${notaSenado.data}</strong>, às <strong class="font-bold text-slate-900">${notaSenado.hora}</strong>.
              </p>
            </div>
          </div>

          <!-- Observação 2: Arquivo carregado na base -->
          <div class="flex items-start gap-2 bg-white p-2 sm:p-2.5 rounded-lg border border-slate-200 shadow-3xs">
            <div class="min-w-0 flex-1">
              <p class="text-slate-700 leading-snug">
                Informações sobre empenho, liquidação e pagamento atualizadas em <strong class="font-bold text-slate-900">${notaBase.data}</strong>, às <strong class="font-bold text-slate-900">${notaBase.hora}</strong>.
              </p>
            </div>
          </div>

          <!-- Observação 3: Relatório produzido pelo usuário -->
          <div class="flex items-start gap-2 bg-white p-2 sm:p-2.5 rounded-lg border border-slate-200 shadow-3xs">
            <div class="min-w-0 flex-1">
              <p class="text-slate-700 leading-snug">
                Relatório produzido por <strong class="font-bold text-slate-900">${escapeHtml(nomeUsuarioRelatorio)}</strong> em <strong class="font-bold text-slate-900">${notaRelatorio.data}</strong>, às <strong class="font-bold text-slate-900">${notaRelatorio.hora}</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>

    </main>
  </div>

  <!-- 5. Faixa Azul Inferior do App (Rodapé com a Estrela Correta Oficial) -->
  <footer class="bg-[#003366] border-t border-[#002244] text-white h-[36px] flex items-center justify-center mt-8">
    <div 
      class="flex items-center justify-center select-none"
      style="filter: drop-shadow(0 0 2px rgba(185, 28, 28, 0.95)) drop-shadow(0 0 6px rgba(153, 27, 27, 0.8));"
      title="Liderança do PT no Senado"
    >
      <svg version="1.0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 818 720" class="w-5 h-5 shrink-0 text-white" fill="#FFFFFF" stroke="none">
        <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
          <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
          <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
        </g>
      </svg>
    </div>
  </footer>

  <!-- 6. Modais dos Cards (FORA DA TABELA, NO FINAL DO DOCUMENTO, NUNCA INTERFERINDO NO GRID) -->
  <div id="container-modais-mps">
    ${modaisHtml}
  </div>

  <!-- 7. Script JavaScript Embutido -->
  <script>
    let filtroTramitacaoAtual = "TODAS";
    let filtroBadgeAtivo = null;

    function setFiltroTramitacao(val, btn) {
      filtroTramitacaoAtual = val;
      document.querySelectorAll(".btn-tramitacao").forEach(b => b.classList.remove("active"));
      if (btn) btn.classList.add("active");
      filtrarTabela();
    }

    function toggleFiltroBadgeGrid(id, label) {
      if (filtroBadgeAtivo === id) {
        filtroBadgeAtivo = null;
      } else {
        filtroBadgeAtivo = id;
      }
      atualizarUiBadgesGrid(label);
      filtrarTabela();
    }

    function limparFiltroBadgeGrid() {
      filtroBadgeAtivo = null;
      atualizarUiBadgesGrid();
      filtrarTabela();
    }

    function atualizarUiBadgesGrid(label) {
      document.querySelectorAll(".btn-badge-grid").forEach(btn => {
        if (btn.getAttribute("data-badge-id") === filtroBadgeAtivo) {
          btn.classList.add("active-badge-grid");
        } else {
          btn.classList.remove("active-badge-grid");
        }
      });
      const ind = document.getElementById("indicador-badge-filtro");
      const texto = document.getElementById("indicador-badge-texto");
      if (ind && texto) {
        if (filtroBadgeAtivo) {
          ind.style.display = "inline-flex";
          texto.innerText = label || filtroBadgeAtivo;
        } else {
          ind.style.display = "none";
        }
      }
    }

    function formatBRL(val) {
      return "R$ " + (val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatMilhoes(val) {
      const mi = (val || 0) / 1000000;
      return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatBilhoes(val) {
      const bi = (val || 0) / 1000000000;
      return bi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function filtrarTabela() {
      const numSel = document.getElementById("filtro-numero").value;
      const credSel = document.getElementById("filtro-credito").value;
      const orgSel = document.getElementById("filtro-orgao").value;
      const statSel = document.getElementById("filtro-status").value;
      const busca = (document.getElementById("filtro-busca").value || "").trim().toLowerCase();

      const rows = document.querySelectorAll("tr.mp-row");
      let countVisiveis = 0;
      let somaDotacao = 0;
      let somaEmpenhado = 0;

      rows.forEach(row => {
        const num = row.getAttribute("data-numero") || "";
        const cred = row.getAttribute("data-credito") || "";
        const orgaos = row.getAttribute("data-orgaos") || "";
        const stat = row.getAttribute("data-status") || "";
        const isTramitando = row.getAttribute("data-tramitando") === "true";
        const buscaData = row.getAttribute("data-busca") || "";

        const dot = parseFloat(row.getAttribute("data-dotacao")) || 0;
        const emp = parseFloat(row.getAttribute("data-empenhado")) || 0;

        let pass = true;

        // 1. Tramitação
        if (filtroTramitacaoAtual === "TRAMITANDO" && !isTramitando) pass = false;
        if (filtroTramitacaoAtual === "FINALIZADA" && isTramitando) pass = false;

        // 1.1 Filtro por Badge do Grid de Totais
        if (pass && filtroBadgeAtivo) {
          if (filtroBadgeAtivo.startsWith("status_")) {
            const targetStatusId = filtroBadgeAtivo.replace("status_", "");
            if (row.getAttribute("data-status-id") !== targetStatusId) pass = false;
          }
          else if (filtroBadgeAtivo === "finalizadas" && row.getAttribute("data-finalizada") !== "true") pass = false;
          else if (filtroBadgeAtivo === "promulgadas" && row.getAttribute("data-promulgada") !== "true") pass = false;
          else if (filtroBadgeAtivo === "sem_eficacia" && row.getAttribute("data-sem-eficacia") !== "true") pass = false;
          else if (filtroBadgeAtivo === "tramitando" && row.getAttribute("data-tramitando") !== "true") pass = false;
          else if (filtroBadgeAtivo === "emp_100" && row.getAttribute("data-emp-100") !== "true") pass = false;
          else if (filtroBadgeAtivo === "emp_50a100" && row.getAttribute("data-emp-50a100") !== "true") pass = false;
          else if (filtroBadgeAtivo === "emp_menor_50" && row.getAttribute("data-emp-menor50") !== "true") pass = false;
          else if (filtroBadgeAtivo === "emp_menor_100" && row.getAttribute("data-emp-menor-100") !== "true") pass = false;
          else if (filtroBadgeAtivo === "prazo_15" && row.getAttribute("data-prazo-15") !== "true") pass = false;
          else if (filtroBadgeAtivo === "sem_empenho" && row.getAttribute("data-sem-empenho") !== "true") pass = false;
          else if (filtroBadgeAtivo === "prorrogadas" && row.getAttribute("data-prorrogada") !== "true") pass = false;
        }

        // 2. Número da MP
        if (pass && numSel !== "TODOS" && num !== numSel) pass = false;

        // 3. Crédito
        if (pass && credSel !== "TODOS" && cred !== credSel) pass = false;

        // 4. Órgão
        if (pass && orgSel !== "TODOS" && !orgaos.includes(orgSel)) pass = false;

        // 5. Situação
        if (pass && statSel !== "TODOS" && stat !== statSel) pass = false;

        // 6. Busca por Palavra
        if (pass && busca && !buscaData.includes(busca)) pass = false;

        // Linha expansível correspondente
        const idx = row.id.replace("mp-row-", "");
        const subRow = document.getElementById("mp-sub-" + idx);

        if (pass) {
          row.style.display = "";
          countVisiveis++;
          somaDotacao += dot;
          somaEmpenhado += emp;
        } else {
          row.style.display = "none";
          if (subRow) subRow.style.display = "none";
        }
      });

      // Atualizar Métricas Resumo nos Totais (em Bilhões)
      const somaSaldo = Math.max(0, somaDotacao - somaEmpenhado);
      const percEmp = somaDotacao > 0 ? (somaEmpenhado / somaDotacao) * 100 : 0;

      const elDotBi = document.getElementById("stat-dotacao-bi");
      if (elDotBi) elDotBi.innerText = "R$ " + formatBilhoes(somaDotacao) + " bi";

      const elEmpBi = document.getElementById("stat-empenhado-bi");
      if (elEmpBi) elEmpBi.innerText = "R$ " + formatBilhoes(somaEmpenhado) + " bi";

      const elPerc = document.getElementById("stat-perc");
      if (elPerc) elPerc.innerText = percEmp.toFixed(1) + "%";

      const elProg = document.getElementById("stat-progress");
      if (elProg) elProg.style.width = Math.min(100, percEmp) + "%";

      const elSalBi = document.getElementById("stat-saldo-bi");
      if (elSalBi) elSalBi.innerText = "R$ " + formatBilhoes(somaSaldo) + " bi";

      // Atualizar Contador Integrado na barra de totais
      const elCont = document.getElementById("contador-resultados");
      if (elCont) {
        elCont.innerText = "Exibindo " + countVisiveis + " de " + rows.length + " Medidas Provisórias";
      }
    }

    function resetarFiltros() {
      filtroBadgeAtivo = null;
      atualizarUiBadgesGrid();
      filtroTramitacaoAtual = "TODAS";
      document.querySelectorAll(".btn-tramitacao").forEach(b => {
        if (b.getAttribute("data-val") === "TODAS") b.classList.add("active");
        else b.classList.remove("active");
      });
      document.getElementById("filtro-numero").value = "TODOS";
      document.getElementById("filtro-credito").value = "TODOS";
      document.getElementById("filtro-orgao").value = "TODOS";
      document.getElementById("filtro-status").value = "TODOS";
      document.getElementById("filtro-busca").value = "";
      filtrarTabela();
    }

    function toggleSubTabela(subId, btn) {
      const sub = document.getElementById(subId);
      if (!sub) return;
      const estaVisivel = sub.style.display !== "none";
      sub.style.display = estaVisivel ? "none" : "table-row";
      if (btn) {
        const seta = btn.querySelector(".icon-arrow");
        if (seta) seta.innerText = estaVisivel ? "▼" : "▲";
      }
    }

    function expandirTodos() {
      document.querySelectorAll("tr.mp-row").forEach(row => {
        if (row.style.display !== "none") {
          const idx = row.id.replace("mp-row-", "");
          const sub = document.getElementById("mp-sub-" + idx);
          if (sub) sub.style.display = "table-row";
          const btn = row.querySelector(".icon-arrow");
          if (btn) btn.innerText = "▲";
        }
      });
    }

    function recolherTodos() {
      document.querySelectorAll("tr.sub-table-row").forEach(sub => {
        sub.style.display = "none";
      });
      document.querySelectorAll(".icon-arrow").forEach(btn => {
        btn.innerText = "▼";
      });
    }

    function abrirModalCard(modalId) {
      const m = document.getElementById(modalId);
      if (m) m.style.display = "flex";
    }

    function fecharModalCard(modalId) {
      const m = document.getElementById(modalId);
      if (m) m.style.display = "none";
    }

    function fecharModalCardSeFundo(e, modalId) {
      if (e.target.classList.contains("modal-overlay")) {
        fecharModalCard(modalId);
      }
    }

    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach(m => m.style.display = "none");
      }
    });

    // Auto-scroll horizontal suave ao aproximar o mouse da borda esquerda ou direita da tabela
    (function initAutoScrollBordas() {
      const container = document.getElementById("container-tabela-scroll");
      if (!container) return;

      let animId = null;
      let velocidade = 0;
      const ZONA_BORDA = 80; // Distância da borda em pixels para acionar o deslocamento
      const VELOCIDADE_MAX = 16;

      function loopScroll() {
        if (velocidade !== 0) {
          container.scrollLeft += velocidade;
          animId = requestAnimationFrame(loopScroll);
        } else {
          animId = null;
        }
      }

      container.addEventListener("mousemove", function(e) {
        if (container.scrollWidth <= container.clientWidth) {
          velocidade = 0;
          return;
        }

        const rect = container.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;

        if (mouseX >= 0 && mouseX < ZONA_BORDA) {
          // Próximo da borda esquerda -> move para a esquerda
          const fator = (ZONA_BORDA - mouseX) / ZONA_BORDA;
          velocidade = -Math.max(2, Math.round(fator * VELOCIDADE_MAX));
          if (!animId) animId = requestAnimationFrame(loopScroll);
        } else if (mouseX > rect.width - ZONA_BORDA && mouseX <= rect.width) {
          // Próximo da borda direita -> move para a direita
          const fator = (mouseX - (rect.width - ZONA_BORDA)) / ZONA_BORDA;
          velocidade = Math.max(2, Math.round(fator * VELOCIDADE_MAX));
          if (!animId) animId = requestAnimationFrame(loopScroll);
        } else {
          velocidade = 0;
        }
      });

      container.addEventListener("mouseleave", function() {
        velocidade = 0;
        if (animId) {
          cancelAnimationFrame(animId);
          animId = null;
        }
      });
    })();

    // Iniciar com filtro Tramitando ativo por padrão
    document.addEventListener("DOMContentLoaded", function() {
      filtrarTabela();
    });
    setTimeout(filtrarTabela, 100);

    // Função para impressão do relatório
    function imprimirRelatorio() {
      window.print();
    }

    // Função para exportação dos dados da tabela em CSV (sem os detalhes do card)
    function exportarCsvTabela() {
      const rows = document.querySelectorAll("#tabela-mps-body tr.mp-row");
      const cabecalhos = [
        "MP",
        "Ano",
        "Tipo de Crédito",
        "Data Publicação",
        "Data Vencimento",
        "Prazo Emendas",
        "Status",
        "Dotação (R$)",
        "Empenhado (R$)",
        "Saldo a Empenhar (R$)",
        "% Empenhado",
        "Finalidade",
        "Órgãos Vinculados"
      ];

      function escaparCsv(texto) {
        if (texto === null || texto === undefined) return '""';
        const str = String(texto).trim().replace(/"/g, '""');
        return '"' + str + '"';
      }

      const linhasCsv = [];
      linhasCsv.push(cabecalhos.map(escaparCsv).join(";"));

      rows.forEach(function(row) {
        // Ignorar linhas ocultas pelo filtro atual
        if (row.style.display === "none") return;

        // MP e Ano
        const numMp = row.getAttribute("data-numero") || "";
        const anoMp = row.getAttribute("data-ano") || "";
        const mpTexto = "MP " + numMp + "/" + anoMp;
        const tipoCredito = row.getAttribute("data-credito") || "";

        // Datas
        const dataPub = row.getAttribute("data-publicacao") || "";
        const dataVenc = row.getAttribute("data-vencimento") || "";
        const dataEmendas = row.getAttribute("data-emendas") || "";

        // Status
        const status = row.getAttribute("data-status") || "";

        // Dotação, Empenhado, Saldo
        const dotacao = parseFloat(row.getAttribute("data-dotacao")) || 0;
        const empenhado = parseFloat(row.getAttribute("data-empenhado")) || 0;
        const saldo = parseFloat(row.getAttribute("data-saldo")) || 0;
        const percEmp = dotacao > 0 ? ((empenhado / dotacao) * 100).toFixed(2).replace(".", ",") + "%" : "0,00%";

        // Finalidade e Órgãos
        const finalidade = (row.getAttribute("data-finalidade") || "").replace(/\\s+/g, " ").trim();
        const orgaos = (row.getAttribute("data-orgaos-nomes") || "").replace(/\\s+/g, " ").trim();

        const valoresLinha = [
          mpTexto,
          anoMp,
          tipoCredito,
          dataPub,
          dataVenc,
          dataEmendas,
          status,
          Number(dotacao).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          Number(empenhado).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          Number(saldo).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          percEmp,
          finalidade,
          orgaos
        ];

        linhasCsv.push(valoresLinha.map(escaparCsv).join(";"));
      });

      const conteudoCsv = "\\uFEFF" + linhasCsv.join("\\r\\n");
      const blob = new Blob([conteudoCsv], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", "medidas_provisorias_credito_" + (new Date().getFullYear()) + "_" + new Date().toISOString().slice(0, 10) + ".csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() {
        URL.revokeObjectURL(url);
      }, 500);
    }

    // Expor explicitamente todas as funções no objeto global window para garantir funcionamento irrestrito
    window.filtrarTabela = filtrarTabela;
    window.setFiltroTramitacao = setFiltroTramitacao;
    window.toggleFiltroBadgeGrid = toggleFiltroBadgeGrid;
    window.limparFiltroBadgeGrid = limparFiltroBadgeGrid;
    window.resetarFiltros = resetarFiltros;
    window.toggleSubTabela = toggleSubTabela;
    window.expandirTodos = expandirTodos;
    window.recolherTodos = recolherTodos;
    window.abrirModalCard = abrirModalCard;
    window.fecharModalCard = fecharModalCard;
    window.fecharModalCardSeFundo = fecharModalCardSeFundo;
    window.imprimirRelatorio = imprimirRelatorio;
    window.exportarCsvTabela = exportarCsvTabela;

    // Função de inicialização robusta para qualquer estado do documento
    function inicializarPainel() {
      const elBtnImp = document.getElementById("btn-imprimir-relatorio");
      if (elBtnImp) elBtnImp.addEventListener("click", imprimirRelatorio);

      const elBtnCsv = document.getElementById("btn-exportar-csv");
      if (elBtnCsv) elBtnCsv.addEventListener("click", exportarCsvTabela);

      const elNum = document.getElementById("filtro-numero");
      if (elNum) elNum.addEventListener("change", filtrarTabela);

      const elCred = document.getElementById("filtro-credito");
      if (elCred) elCred.addEventListener("change", filtrarTabela);

      const elOrg = document.getElementById("filtro-orgao");
      if (elOrg) elOrg.addEventListener("change", filtrarTabela);

      const elStat = document.getElementById("filtro-status");
      if (elStat) elStat.addEventListener("change", filtrarTabela);

      const elBusca = document.getElementById("filtro-busca");
      if (elBusca) elBusca.addEventListener("input", filtrarTabela);

      filtrarTabela();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", inicializarPainel);
    } else {
      inicializarPainel();
    }
  </script>
</body>
</html>`;
}

/**
 * Função utilitária de exportação e download do relatório HTML
 */
export function exportarRelatorioHtmlMps(dados: RespostaConsultaSiop | MedidaProvisoria[] | any, anoExercicio?: number) {
  const htmlContent = gerarHtmlRelatorioMps(dados, anoExercicio);
  
  let ano = anoExercicio;
  if (!ano) {
    if (Array.isArray(dados) && dados.length > 0) {
      ano = dados[0].anoOriginal || dados[0].ano;
    } else if (dados && dados.medidas && dados.medidas.length > 0) {
      ano = dados.medidas[0].anoOriginal || dados.medidas[0].ano || dados.anoConsultado;
    }
  }
  if (!ano) ano = new Date().getFullYear();

  const dataHoje = new Date().toISOString().split("T")[0];
  const nomeArquivo = `relatorio_medidas_provisorias_${ano}_${dataHoje}.html`;

  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const exportToHtml = exportarRelatorioHtmlMps;

