import { MedidaProvisoria, FiltrosMpState } from "../types";

/**
 * Utilitários de filtragem dinâmica multidimensional para a base de Medidas Provisórias.
 * Garante filtros dinâmicos e dependentes (faceted search):
 * Quando o usuário seleciona um ano (ex: 2026), todas as listas suspensas (números, órgãos,
 * situações, relatores, tipos de crédito) são atualizadas dinamicamente para mostrar
 * estritamente os valores possíveis para 2026.
 */

export function coincideNumeroMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const numLimpo = String(m.numero).replace(/\D/g, "");
  const filtroLimpo = valor.replace(/\D/g, "");
  return numLimpo === filtroLimpo || m.numero.includes(valor);
}

export function inferirExercicioReaberturaMp(m: MedidaProvisoria): number | undefined {
  if (m.exercicioReabertura && Number(m.exercicioReabertura) > 2000) {
    return Number(m.exercicioReabertura);
  }
  const anoEdicao = Number(m.anoOriginal || m.ano);
  if (!anoEdicao || isNaN(anoEdicao)) return undefined;
  const anosLinhas = (m.linhasSiop || [])
    .map(l => Number(l.anoexercicio))
    .filter(a => !isNaN(a) && a > anoEdicao);
  if (anosLinhas.length > 0) {
    return Math.max(...anosLinhas);
  }
  return undefined;
}

export function coincideAnoMp(m: MedidaProvisoria, valor: string, _anoPadrao?: number): boolean {
  if (!valor || valor === "TODOS") return true;
  const anoStr = String(valor).trim();
  const anoNum = parseInt(anoStr, 10);
  if (isNaN(anoNum)) return true;

  const exercicioReab = inferirExercicioReaberturaMp(m);

  // Ao filtrar por ano:
  // Se for MP reaberta, coincide se o ano for o ano da MP (ex: 2025),
  // o exercício financeiro de reabertura (ex: 2026) ou o exercício presente nas linhas SIOP
  if (m.isReaberta || exercicioReab) {
    if (exercicioReab && exercicioReab === anoNum) {
      return true;
    }
    if ((m.linhasSiop || []).some(l => Number(l.anoexercicio) === anoNum)) {
      return true;
    }
    const anoEdicao = Number(m.anoOriginal || m.ano);
    return anoEdicao === anoNum;
  }

  // MP direta: ano de edição
  const anoEdicao = Number(m.ano);
  return anoEdicao === anoNum;
}

export function coincideTipoCreditoMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const tipoAlvo = valor.toLowerCase().trim();
  return Boolean(
    (m.tipoCredito && m.tipoCredito.toLowerCase().includes(tipoAlvo)) ||
    (m.origemCredito && m.origemCredito.toLowerCase().includes(tipoAlvo)) ||
    (tipoAlvo.includes("reabertura") && m.isReaberta)
  );
}

export function coincideStatusMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const st = (m.situacaoAtual || m.status || m.statusLegislativo || "").trim();
  const valorTrim = valor.trim();

  if (valorTrim.toLowerCase() === "sem eficácia" || valorTrim.toLowerCase() === "sem eficacia") {
    return st.toLowerCase().includes("eficácia") || st.toLowerCase().includes("eficacia") || (m.statusLegislativo === "Sem Eficácia");
  }
  if (valorTrim.toLowerCase().includes("transformada") || valorTrim.toLowerCase().includes("promulgada") || valorTrim.toLowerCase().includes("convertida")) {
    return Boolean(m.isPromulgada || st.toLowerCase().includes("transformada") || st.toLowerCase().includes("promulgada") || st.toLowerCase().includes("convertida") || m.statusLegislativo === "Convertida em Lei");
  }
  return st.toLowerCase() === valorTrim.toLowerCase();
}

export function coincideOrgaoMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const orgFiltro = valor.toLowerCase().trim();
  const orgaos = (m.orgaosBeneficiados || []).map(o => (o || "").toLowerCase().trim());
  const linhasOrgaos = (m.linhasSiop || []).map(l => ((l.descricaoorgao || l.orgao) || "").toLowerCase().trim());
  const todos = [...orgaos, ...linhasOrgaos];
  return todos.some(o => o.includes(orgFiltro) || orgFiltro.includes(o));
}

export interface UnidadeOrcamentariaInfo {
  valor: string;
  codigo: string;
  descricao: string;
  rotuloCurto: string;
}

export function normalizarUnidadeOrcamentaria(uo?: string, descricaouo?: string): UnidadeOrcamentariaInfo | null {
  const codRaw = (uo || "").trim();
  const descRaw = (descricaouo || "").trim();
  if (!codRaw && !descRaw) return null;

  let codigo = codRaw;
  let descricao = descRaw;

  const matchDesc = descRaw.match(/^(\d{4,6})\s*[-–]\s*(.+)$/);
  if (matchDesc) {
    if (!codigo) codigo = matchDesc[1].trim();
    descricao = matchDesc[2].trim();
  } else if (codigo && descRaw.startsWith(codigo)) {
    descricao = descRaw.slice(codigo.length).replace(/^\s*[-–]\s*/, "").trim();
  }

  if (!codigo && /^\d{4,6}$/.test(descRaw)) {
    codigo = descRaw;
    descricao = "";
  }

  const valor = codigo && descricao
    ? `${codigo} - ${descricao}`
    : (descricao || codigo);

  const rotuloCurto = codigo || (descricao.length > 10 ? `${descricao.slice(0, 9)}…` : descricao);

  return {
    valor,
    codigo,
    descricao: descricao || valor,
    rotuloCurto
  };
}

export function extrairUosDaMp(m: MedidaProvisoria, filtroOrgao?: string): UnidadeOrcamentariaInfo[] {
  const mapa = new Map<string, UnidadeOrcamentariaInfo>();
  const linhas = m.linhasSiop || [];
  const orgFiltro = filtroOrgao && filtroOrgao !== "TODOS" ? filtroOrgao.toLowerCase().trim() : "";

  const linhasFiltradas = orgFiltro
    ? linhas.filter(l => {
        const orgLinha = ((l.descricaoorgao || l.orgao) || "").toLowerCase().trim();
        return orgLinha.includes(orgFiltro) || orgFiltro.includes(orgLinha);
      })
    : linhas;

  const linhasAlvo = linhasFiltradas.length > 0 ? linhasFiltradas : linhas;

  linhasAlvo.forEach(l => {
    const info = normalizarUnidadeOrcamentaria(l.uo, l.descricaouo);
    if (!info) return;
    const chave = info.codigo || info.valor.toLowerCase();
    const existente = mapa.get(chave);
    if (!existente || info.valor.length > existente.valor.length) {
      mapa.set(chave, info);
    }
  });

  return Array.from(mapa.values());
}

export function coincideUnidadeOrcamentariaMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const alvoNorm = valor.toLowerCase().trim();
  const alvoCodMatch = alvoNorm.match(/^(\d{4,6})\b/);
  const alvoCod = alvoCodMatch ? alvoCodMatch[1] : "";

  const uos = extrairUosDaMp(m);
  return uos.some(u => {
    if (u.valor.toLowerCase() === alvoNorm) return true;
    if (alvoCod && u.codigo && u.codigo === alvoCod) return true;
    if (u.descricao.toLowerCase().includes(alvoNorm) || alvoNorm.includes(u.descricao.toLowerCase())) return true;
    return false;
  });
}

export function isMpReaberta(m: MedidaProvisoria, anoReferencia?: number): boolean {
  if (anoReferencia) {
    const exercicioReab = inferirExercicioReaberturaMp(m);
    if (m.isReaberta || exercicioReab) {
      if (exercicioReab) {
        return exercicioReab === anoReferencia;
      }
      const anoOrig = Number(m.anoOriginal);
      const anoLinha = Number(m.ano);
      return (anoLinha === anoReferencia && (!anoOrig || anoOrig < anoReferencia)) || (anoOrig < anoReferencia);
    }
    const anoAto = Number(m.anoOriginal || m.ano);
    return Boolean(anoAto && anoAto < anoReferencia);
  }
  return Boolean(m.isReaberta) || (m.dotacaoReabertaAnoSeguinte || 0) > 0;
}

export function coincideReaberturaMp(m: MedidaProvisoria, valor: string, anoReferencia?: number): boolean {
  if (!valor || valor === "TODOS") return true;
  const reaberta = isMpReaberta(m, anoReferencia);
  if (valor === "REABERTAS") return reaberta;
  if (valor === "DIRETAS") return !reaberta;
  return true;
}

export function coincidePrazoMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  if (valor === "PRORROGADO") return Boolean(m.prazoProrrogado);
  if (valor === "INICIAL") return Boolean(!m.prazoProrrogado);
  return true;
}

export function obterNomeRelatorMp(m: MedidaProvisoria): string {
  const rel = (m.relator || m.relatoriaAtual?.nomeParlamentar || "").trim();
  if (!rel || rel === "A designar" || rel === "N/D") return "";
  return rel;
}

export function coincideRelatorMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const rel = obterNomeRelatorMp(m);
  if (valor === "SEM_RELATOR") return !rel;
  return rel.toLowerCase() === valor.trim().toLowerCase();
}

/**
 * Identifica se a MP está em tramitação ou finalizada,
 * priorizando estritamente o marcador oficial 'tramitando' ('Sim'/'Não' ou boolean) da base.
 * Conforme instrução: "perdeu eficácia, foi promulgada, revogada ou virou lei etc, deve ser classificada como finalizada;
 * diferente disso, a MP está tramitando. Veja se já não há um marcador na base para isso. Se tiver, não insira ou invente mais nenhuma outra regra e siga o marcador."
 */
export function isMpTramitando(m: MedidaProvisoria): boolean {
  if (typeof m.tramitando === "boolean") {
    return m.tramitando;
  }
  if (typeof m.tramitando === "string") {
    const val = m.tramitando.trim().toLowerCase();
    if (val === "sim" || val === "s" || val === "true") return true;
    if (val === "não" || val === "nao" || val === "n" || val === "false") return false;
  }
  // Fallback seguro caso o marcador não esteja preenchido:
  if (m.isPromulgada || m.normaPromulgada || m.normaGerada || m.leiConversao) {
    return false;
  }
  const st = (m.situacaoAtual || m.status || m.statusLegislativo || "").toUpperCase();
  if (
    st.includes("TRANSFORMADA") ||
    st.includes("PROMULGADA") ||
    st.includes("CONVERTIDA") ||
    st.includes("LEI") ||
    st.includes("EFICÁCIA") ||
    st.includes("EFICACIA") ||
    st.includes("REVOGADA") ||
    st.includes("REJEITADA") ||
    st.includes("PREJUDICADA") ||
    st.includes("ENCERRADA") ||
    st.includes("ARQUIVADA") ||
    st.includes("VENCIDO O PRAZO")
  ) {
    return false;
  }
  return true;
}

export function coincideTramitacaoMp(m: MedidaProvisoria, valor: string): boolean {
  if (!valor || valor === "TODOS") return true;
  const emTramitacao = isMpTramitando(m);
  const valUpper = valor.toUpperCase().trim();
  if (valUpper === "TRAMITANDO" || valUpper === "SIM") return emTramitacao;
  if (valUpper === "FINALIZADA" || valUpper === "NÃO" || valUpper === "NAO") return !emTramitacao;
  return true;
}

/**
 * Verifica se a MP perdeu a eficácia, foi rejeitada, revogada ou se venceu.
 */
export function mpPerdeuEficaciaOuVenceu(m: MedidaProvisoria): boolean {
  if (m.isPromulgada || m.normaPromulgada || m.normaGerada || m.leiConversao) {
    return false;
  }
  if (m.semEficaciaSemEmpenho) return true;

  const statusLeg = (m.statusLegislativo || "").toUpperCase();
  if (
    statusLeg.includes("SEM EFICÁCIA") ||
    statusLeg.includes("SEM EFICACIA") ||
    statusLeg.includes("PERDA DE EFICÁCIA") ||
    statusLeg.includes("PERDA DE EFICACIA") ||
    statusLeg.includes("VENCID") ||
    statusLeg.includes("REJEITAD") ||
    statusLeg.includes("ARQUIVAD") ||
    statusLeg.includes("ENCERRAD") ||
    statusLeg.includes("REVOGAD")
  ) {
    return true;
  }

  const situacao = (m.situacaoAtual || m.status || m.status_descricao || (m as any).situacaoLegislativa || "").toUpperCase();
  if (
    situacao.includes("SEM EFICÁCIA") ||
    situacao.includes("SEM EFICACIA") ||
    situacao.includes("PERDA DE EFICÁCIA") ||
    situacao.includes("PERDA DE EFICACIA") ||
    situacao.includes("PERDA_EFICACIA") ||
    situacao.includes("REVOGADA") ||
    situacao.includes("REVOGADO") ||
    situacao.includes("REJEITADA") ||
    situacao.includes("REJEITADO") ||
    situacao.includes("PREJUDICADA") ||
    situacao.includes("PREJUDICADO") ||
    situacao.includes("ENCERRADA") ||
    situacao.includes("ENCERRADO") ||
    situacao.includes("ARQUIVADA") ||
    situacao.includes("ARQUIVADO") ||
    situacao.includes("VENCID") ||
    situacao.includes("VENCIDO O PRAZO") ||
    situacao.includes("PRAZO ENCERRADO")
  ) {
    return true;
  }

  if (m.fasePrazo && (m.fasePrazo.toUpperCase().includes("VENCID") || m.fasePrazo.toUpperCase().includes("ENCERRAD"))) {
    return true;
  }

  if ((m as any).prazoVencido === true) {
    return true;
  }

  return false;
}

/**
 * Retorna a dotação efetiva da MP considerada na consulta/exibição
 */
export function obterDotacaoMp(m: MedidaProvisoria, valorTotal = false): number {
  if (valorTotal) {
    return (m.dotacaoTotalOriginal && m.dotacaoTotalOriginal > 0)
      ? m.dotacaoTotalOriginal
      : (m.dotacaoAnoConsultado || 0);
  }
  if (m.isReaberta) {
    if (m.dotacaoReabertaAnoSeguinte && m.dotacaoReabertaAnoSeguinte > 0) {
      return m.dotacaoReabertaAnoSeguinte;
    }
    return m.dotacaoAnoConsultado || 0;
  }
  if (m.dotacaoAnoConsultado !== undefined && m.dotacaoAnoConsultado !== null) {
    return m.dotacaoAnoConsultado;
  }
  return m.dotacaoTotalOriginal || 0;
}

/**
 * Filtra e não mostra na tabela de resultados da consulta de MPs:
 * - As MPs que têm DOTAÇÃO zero ou próxima de zero (< R$ 5,00, erro de leitura do arquivo carregado).
 * - As MPs que já venceram/perderam eficácia e não têm nenhum valor empenhado (crédito não utilizado).
 */
export function deveOcultarMp(m: MedidaProvisoria, dotacaoEspecifica?: number): boolean {
  // 1. Dotação igual a zero ou próxima de zero (menores do que R$ 5,00)
  const dotacao = dotacaoEspecifica !== undefined
    ? dotacaoEspecifica
    : obterDotacaoMp(m);

  if (!dotacao || dotacao < 5) {
    return true;
  }

  // 2. Que já venceram/perderam eficácia e, mesmo após carregamento dos valores de empenho, não têm nenhum valor empenhado
  const empenhoEfetivo = Math.max(m.empenhado || 0, m.empenhadoAcumuladoTotal || 0);
  const venceuOuPerdeu = mpPerdeuEficaciaOuVenceu(m) || m.fasePrazo === "Encerrado" || m.statusLegislativo === "Encerrada / Rejeitada" || m.statusLegislativo === "Sem Eficácia";
  if (venceuOuPerdeu && empenhoEfetivo <= 0) {
    return true;
  }

  return false;
}

/**
 * Avalia se uma MP atende a um filtro específico
 */
export function medidaAtendeFiltro(
  m: MedidaProvisoria,
  campo: keyof FiltrosMpState,
  valor: string,
  anoPadrao: number
): boolean {
  switch (campo) {
    case "numero":
      return coincideNumeroMp(m, valor);
    case "ano":
      return coincideAnoMp(m, valor, anoPadrao);
    case "tipoCredito":
      return coincideTipoCreditoMp(m, valor);
    case "status":
      return coincideStatusMp(m, valor);
    case "tramitacao":
      return coincideTramitacaoMp(m, valor);
    case "orgao":
      return coincideOrgaoMp(m, valor);
    case "unidadeOrcamentaria":
      return coincideUnidadeOrcamentariaMp(m, valor);
    case "reabertura":
      return coincideReaberturaMp(m, valor, anoPadrao);
    case "prazo":
      return coincidePrazoMp(m, valor);
    case "relator":
      return coincideRelatorMp(m, valor);
    default:
      return true;
  }
}

/**
 * Avalia se uma MP atende a todos os filtros ativos, com opção de ignorar um campo
 * (essencial para calcular as opções disponíveis para o próprio campo).
 */
export function medidaAtendeTodosFiltros(
  m: MedidaProvisoria,
  filtros: FiltrosMpState,
  anoPadrao: number,
  ignorarCampo?: keyof FiltrosMpState
): boolean {
  // Filtra e não mostra MPs com dotação zero ou que venceram/perderam eficácia com empenho zero
  if (deveOcultarMp(m)) {
    return false;
  }

  const campos: Array<keyof FiltrosMpState> = [
    "numero",
    "ano",
    "tipoCredito",
    "status",
    "tramitacao",
    "orgao",
    "unidadeOrcamentaria",
    "prazo",
    "relator"
  ];

  for (const campo of campos) {
    if (campo === ignorarCampo) continue;
    const valor = filtros[campo];
    if (!valor || valor === "TODOS") continue;
    if (!medidaAtendeFiltro(m, campo, valor, anoPadrao)) {
      return false;
    }
  }

  return true;
}

export interface OpcoesFiltrosDinamicos {
  numeros: Array<{ valor: string; rotulo: string }>;
  anos: string[];
  tiposCredito: string[];
  situacoes: string[];
  orgaos: string[];
  relatores: string[];
  reaberturaCounts?: {
    total: number;
    reabertas: number;
    diretas: number;
  };
}

/**
 * Calcula as opções possíveis de cada lista suspensa dinamicamente com base nos filtros ativos.
 * Ex: Se o usuário seleciona 2026, as listas suspensas (números, tipos de crédito, situações,
 * órgãos, relatores) mostrarão apenas os valores das MPs existentes em 2026.
 */
export function calcularOpcoesFiltrosDinamicos(
  medidas: MedidaProvisoria[],
  filtros: FiltrosMpState,
  anoPadrao: number
): OpcoesFiltrosDinamicos {
  // Filtra e não mostra na consulta MPs com dotação menor que R$ 5 ou vencidas sem empenho
  const medidasValidas = (medidas || []).filter(m => {
    const dot = obterDotacaoMp(m);
    return !deveOcultarMp(m, dot) && dot >= 5;
  });

  // 1. Números formatados (filtrados por todos os campos EXCETO 'numero')
  const candidatosNumero = medidasValidas.filter(m => 
    medidaAtendeTodosFiltros(m, filtros, anoPadrao, "numero")
  );
  const numerosMap = new Map<string, string>();
  candidatosNumero.forEach(m => {
    const numStr = m.numero.includes("MP") ? m.numero : `MPV ${m.numero}/${m.ano}`;
    const rotulo = `${numStr} (${m.tipoCredito || 'Crédito Extraordinário'})`;
    numerosMap.set(m.numero, rotulo);
  });
  const numeros = Array.from(numerosMap.entries())
    .map(([valor, rotulo]) => ({ valor, rotulo }))
    .sort((a, b) => {
      const numA = parseInt(a.valor.replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(b.valor.replace(/\D/g, ""), 10) || 0;
      return numB - numA;
    });

  // 2. Anos disponíveis na base para consulta (sempre disponibiliza todos os anos presentes na base)
  const anosSet = new Set<string>();
  medidasValidas.forEach(m => {
    const a = String(m.anoOriginal || m.ano || "").trim();
    if (a && a !== "undefined" && a !== "null") {
      anosSet.add(a);
    }
    const exReab = inferirExercicioReaberturaMp(m);
    if (exReab) {
      anosSet.add(String(exReab));
    }
  });
  if (anoPadrao) {
    anosSet.add(String(anoPadrao));
  }
  const anos = Array.from(anosSet).sort((a, b) => Number(b) - Number(a));

  // 3. Tipos de Crédito (filtrados por todos os campos EXCETO 'tipoCredito')
  const candidatosTipoCredito = medidasValidas.filter(m => 
    medidaAtendeTodosFiltros(m, filtros, anoPadrao, "tipoCredito")
  );
  const tiposSet = new Set<string>();
  candidatosTipoCredito.forEach(m => {
    if (m.tipoCredito) tiposSet.add(m.tipoCredito);
    if (m.isReaberta) tiposSet.add("Reabertura Extraordinário");
  });
  const tiposCredito = Array.from(tiposSet).sort();

  // 4. Situações / Status (filtrados por todos os campos EXCETO 'status')
  // Reabertura não é status legislativo; o status deve refletir a tramitação real (ex: 'Sem Eficácia', 'Transformada em Norma Jurídica')
  const candidatosStatus = medidasValidas.filter(m => 
    medidaAtendeTodosFiltros(m, filtros, anoPadrao, "status")
  );
  const situacoesSet = new Set<string>();
  candidatosStatus.forEach(m => {
    const st = (m.situacaoAtual || m.status || m.statusLegislativo || "").trim();
    if (st && !st.toLowerCase().includes("reabert") && !st.includes("167")) {
      situacoesSet.add(st);
    }
  });
  const situacoes = Array.from(situacoesSet).sort();

  // 5. Órgãos Beneficiados (filtrados por todos os campos EXCETO 'orgao')
  const candidatosOrgao = medidasValidas.filter(m => 
    medidaAtendeTodosFiltros(m, filtros, anoPadrao, "orgao")
  );
  const orgaosSet = new Set<string>();
  candidatosOrgao.forEach(m => {
    (m.orgaosBeneficiados || []).forEach(o => {
      if (o && o.trim()) orgaosSet.add(o.trim());
    });
    (m.linhasSiop || []).forEach(l => {
      const org = l.descricaoorgao || l.orgao;
      if (org && org.trim()) orgaosSet.add(org.trim());
    });
  });
  const orgaos = Array.from(orgaosSet).sort();

  // 6. Relatores (filtrados por todos os campos EXCETO 'relator')
  const candidatosRelator = medidasValidas.filter(m => 
    medidaAtendeTodosFiltros(m, filtros, anoPadrao, "relator")
  );
  const relatoresSet = new Set<string>();
  candidatosRelator.forEach(m => {
    const rel = (m.relator || m.relatoriaAtual?.nomeParlamentar || "").trim();
    if (rel && rel !== "A designar" && rel !== "N/D") relatoresSet.add(rel);
  });
  const relatores = Array.from(relatoresSet).sort();

  return {
    numeros,
    anos,
    tiposCredito,
    situacoes,
    orgaos,
    relatores
  };
}

/**
 * Ao alterar um campo de filtro (como 'ano' para 2026), sanitiza todos os outros filtros ativos.
 * Se algum filtro previamente selecionado não existir no novo escopo, ele é redefinido para "TODOS",
 * impedindo travamento de resultados vazios ou opções órfãs no select.
 */
export function sanitizarFiltrosAoMudar(
  filtrosAtuais: FiltrosMpState,
  campoAlterado: keyof FiltrosMpState,
  novoValor: string,
  medidas: MedidaProvisoria[],
  anoPadrao: number
): FiltrosMpState {
  const novosFiltros: FiltrosMpState = {
    ...filtrosAtuais,
    [campoAlterado]: novoValor
  };

  const campos: Array<keyof FiltrosMpState> = [
    "numero",
    "ano",
    "tipoCredito",
    "status",
    "tramitacao",
    "orgao",
    "unidadeOrcamentaria",
    "prazo",
    "relator"
  ];

  // Se o novo valor for "TODOS", não precisa resetar os outros
  if (novoValor === "TODOS") {
    return novosFiltros;
  }

  // Para os outros campos que estejam ativos (!== "TODOS"), verificar se ainda há pelo menos
  // uma medida que atenda a ambos
  for (const campo of campos) {
    if (campo === campoAlterado) continue;
    const valorExistente = novosFiltros[campo];
    if (!valorExistente || valorExistente === "TODOS") continue;

    const temCorrespondencia = medidas.some(m => {
      const okCampoAlterado = medidaAtendeFiltro(m, campoAlterado, novoValor, anoPadrao);
      const okCampoExistente = medidaAtendeFiltro(m, campo, valorExistente, anoPadrao);
      return okCampoAlterado && okCampoExistente;
    });

    if (!temCorrespondencia) {
      novosFiltros[campo] = "TODOS";
    }
  }

  return novosFiltros;
}
