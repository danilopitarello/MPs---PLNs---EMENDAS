import { DestinoEmendaItem } from "../types";

export type CategoriaEnteFederativo = "UNIAO" | "ESTADO" | "MUNICIPIO" | "PRIVADA_FUNDACAO" | "A_DEFINIR";

export interface ClassificacaoEnteInfo {
  categoria: CategoriaEnteFederativo;
  rotulo: string;
  rotuloCurto: string;
  descricao: string;
  corBadge: string;
  corBorda: string;
  corFundo: string;
  corTexto: string;
}

function removerAcentos(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

const LISTA_ESTADOS_NOMES = [
  "ACRE", "ALAGOAS", "AMAPA", "AMAZONAS", "BAHIA", "CEARA", "DISTRITO FEDERAL",
  "ESPIRITO SANTO", "GOIAS", "MARANHAO", "MATO GROSSO", "MATO GROSSO DO SUL",
  "MINAS GERAIS", "PARA", "PARAIBA", "PARANA", "PERNAMBUCO", "PIAUI",
  "RIO DE JANEIRO", "RIO GRANDE DO NORTE", "RIO GRANDE DO SUL", "RONDONIA",
  "RORAIMA", "SANTA CATARINA", "SAO PAULO", "SERGIPE", "TOCANTINS"
];

/**
 * Classifica um destino de emenda por ente da federação:
 * União, Estados, Municípios ou Entidades Privadas (como Fundações e Associações).
 * Segue uma ordem estrita de precedência:
 * 1. Privada / Fundação (Santas Casas, Associações, Terceiro Setor)
 * 2. União (Ministérios, Universidades Federais, Órgãos e Autarquias Federais)
 * 3. Estados / DF (Governos Estaduais, Secretarias e Fundos Estaduais, UFs)
 * 4. Municípios (Prefeituras, Secretarias e Fundos Municipais, Consórcios Locais)
 */
export function classificarEnteFederativo(d: DestinoEmendaItem): ClassificacaoEnteInfo {
  const nomeFavorecido = removerAcentos(d.nomeFavorecido || "");
  const tipoEnte = removerAcentos(d.tipoEnte || "");
  const orgaoUge = removerAcentos(d.nomeOrgaoUge || d.orgao || "");
  const municipio = removerAcentos(d.municipioFavorecido || "");
  const localizador = removerAcentos(d.localizador || "");
  const ufFavorecido = removerAcentos(d.ufFavorecido || d.uf || "");

  // =========================================================================
  // 0. Destinação a Definir / Saldo de Dotação na LOA Pendente de Empenho
  // =========================================================================
  if (
    d.ehSaldoPendente ||
    d.categoriaEnte === "A_DEFINIR" ||
    nomeFavorecido.includes("PENDENTE DE EMPENHO") ||
    nomeFavorecido.includes("SALDO A EMPENHAR") ||
    nomeFavorecido.includes("SALDO DE DOTACAO") ||
    nomeFavorecido.includes("DESTINACAO A DEFINIR") ||
    nomeFavorecido.includes("DESTINACAO COM BENEFICIARIO") ||
    tipoEnte.includes("PENDENTE DE EMPENHO") ||
    tipoEnte.includes("A DEFINIR") ||
    tipoEnte.includes("SALDO DE DOTACAO")
  ) {
    return {
      categoria: "A_DEFINIR",
      rotulo: "Destinação a Definir / Pendente de Empenho",
      rotuloCurto: "A Definir / Pendente",
      descricao: "Saldo de dotação autorizada na LOA com destinação e beneficiário específicos a definir na emissão de nota de empenho",
      corBadge: "bg-slate-100 text-slate-800 border-slate-300",
      corBorda: "border-slate-300",
      corFundo: "bg-slate-50/50",
      corTexto: "text-slate-800"
    };
  }

  // =========================================================================
  // 1. Entidades Privadas, Fundações, Santas Casas, Associações e Terceiro Setor
  // =========================================================================
  const termosPrivados = [
    "FUNDACAO", "ASSOCIACAO", "SANTA CASA", "BENEFICENCIA", "INSTITUTO DE DESENVOLVIMENTO",
    "HOSPITAL DE AMOR", "HOSPITAL DO CANCER", "HOSPITAL NOSSA SENHORA", "HOSPITAL DE CARIDADE",
    "HOSPITAL MATER", "APAE", "PESTALOZZI", "CRUZ VERMELHA", "OSC", "TERCEIRO SETOR",
    "ENTIDADE PRIVADA", "FILANTROP", "SOCIEDADE BENEFICENTE", "LAR DOS", "CENTRO SOCIAL",
    "CASA DE APOIO", "OBRA SOCIAL", "DIOCES", "PAROQUIA", "INSTITUTO AYRTON", "FUNDACAO PIO XII",
    "ZERBINI", "SOCIEDADE CIVIL", "ORGANIZACAO DA SOCIEDADE CIVIL", "ORGANIZACAO SOCIAL", "INSTITUTO"
  ];

  const ehPrivado = termosPrivados.some(t => nomeFavorecido.includes(t)) ||
    tipoEnte.includes("ENTIDADE PRIVADA") ||
    tipoEnte.includes("FUNDACAO") ||
    tipoEnte.includes("OSC") ||
    tipoEnte.includes("FILANTROPICA") ||
    tipoEnte.includes("ASSOCIACAO") ||
    (tipoEnte.includes("HOSPITAL") && (nomeFavorecido.includes("SANTA CASA") || nomeFavorecido.includes("ASSOCIACAO") || nomeFavorecido.includes("FUNDACAO")));

  if (ehPrivado) {
    return {
      categoria: "PRIVADA_FUNDACAO",
      rotulo: "Entidade Privada / Fundação",
      rotuloCurto: "Privadas / Fundações",
      descricao: "Fundações filantrópicas, Santas Casas, associações e entidades sem fins lucrativos",
      corBadge: "bg-purple-100 text-purple-900 border-purple-200",
      corBorda: "border-purple-300",
      corFundo: "bg-purple-50/50",
      corTexto: "text-purple-900"
    };
  }

  // =========================================================================
  // 2. União / Administração Pública Federal
  // =========================================================================
  const termosFederais = [
    "MINISTERIO", "UNIVERSIDADE FEDERAL", "INSTITUTO FEDERAL", "FUNDO NACIONAL",
    "HOSPITAL UNIVERSITARIO", "HOSPITAL DE CLINICAS", "EBSERH", "EMBRAPA", "FUNASA",
    "DNIT", "FIOCRUZ", "IBAMA", "ICMBIO", "CODEVASF", "SUDENE", "SUDAM", "SUFRAMA",
    "ANVISA", "ANS", "ANATEL", "ANEEL", "ANP", "INSS", "FNDE", "CAPES", "CNPQ", "IPEA",
    "IBGE", "CONAB", "INCRA", "FUNAI", "ADMINISTRACAO DIRETA FEDERAL", "COMANDO DO EXERCITO",
    "EXERCITO", "MARINHA DO BRASIL", "AERONAUTICA", "FORCAS ARMADAS", "PRESIDENCIA DA REPUBLICA",
    "ADVOCACIA-GERAL", "CONTROLADORIA-GERAL", "RECEITA FEDERAL", "TESOURO NACIONAL",
    "SUPREMO TRIBUNAL", "STF", "SUPERIOR TRIBUNAL", "STJ", "TSE", "TST", "STM", "TRF",
    "JUSTICA FEDERAL", "MINISTERIO PUBLICO DA UNIAO", "MPU", "DEFENSORIA PUBLICA DA UNIAO", "DPU",
    "SENADO FEDERAL", "CAMARA DOS DEPUTADOS", "CONGRESSO NACIONAL", "UNIAO FEDERAL"
  ];

  const ehFederal = termosFederais.some(t => nomeFavorecido.includes(t)) ||
    termosFederais.some(t => orgaoUge.includes(t) && !nomeFavorecido.includes("PREFEITURA") && !nomeFavorecido.includes("ESTADO") && !nomeFavorecido.includes("ESTADUAL")) ||
    tipoEnte.includes("DIRETA FEDERAL") ||
    tipoEnte.includes("FEDERAL") ||
    tipoEnte.includes("UNIAO") ||
    tipoEnte.includes("AUTARQUIA FEDERAL") ||
    ((localizador === "NACIONAL" || municipio === "NACIONAL" || localizador === "MULTIPLO") &&
     !nomeFavorecido.includes("PREFEITURA") && !nomeFavorecido.includes("ESTADO") && !nomeFavorecido.includes("MUNICIPIO"));

  if (ehFederal) {
    return {
      categoria: "UNIAO",
      rotulo: "União / Administração Federal",
      rotuloCurto: "União",
      descricao: "Ministérios federais, autarquias, universidades federais e órgãos executores da União",
      corBadge: "bg-amber-100 text-amber-900 border-amber-200",
      corBorda: "border-amber-300",
      corFundo: "bg-amber-50/50",
      corTexto: "text-amber-900"
    };
  }

  // =========================================================================
  // 3. Estados / Governos Estaduais e Distrito Federal
  // =========================================================================
  const termosEstaduais = [
    "GOVERNO DO ESTADO", "GOVERNO ESTADUAL", "ESTADO DE", "ESTADO DO", "ESTADO DA",
    "SECRETARIA DE ESTADO", "SECRETARIA ESTADUAL", "SEC. ESTADUAL", "SEC DE ESTADO",
    "FUNDO ESTADUAL", "FES ", "FES-", "FES/", "POLICIA MILITAR", "POLICIA CIVIL",
    "CORPO DE BOMBEIROS", "DEFENSORIA PUBLICA DO ESTADO", "TRIBUNAL DE JUSTICA",
    "DISTRITO FEDERAL", "GOVERNO DO DF", "GDF", "HOSPITAL ESTADUAL",
    "UNIVERSIDADE DO ESTADO", "UNIVERSIDADE ESTADUAL", "ASSEMBLEIA LEGISLATIVA",
    "ALESP", "ALERJ", "ALMG", "SEDUC", "SESDEC", "SEPLAG", "SESA", "SESAP", "SESPA"
  ];

  // Verifica se o favorecido ou município é diretamente o Estado ou Governo do Estado
  const ehNomeDeEstadoExato = LISTA_ESTADOS_NOMES.some(ufNome => {
    return nomeFavorecido === ufNome ||
           nomeFavorecido === `ESTADO DE ${ufNome}` ||
           nomeFavorecido === `ESTADO DO ${ufNome}` ||
           nomeFavorecido === `ESTADO DA ${ufNome}` ||
           nomeFavorecido === `GOVERNO DO ESTADO DE ${ufNome}` ||
           nomeFavorecido === `GOVERNO DO ESTADO DO ${ufNome}` ||
           nomeFavorecido === `GOVERNO DO ESTADO DA ${ufNome}` ||
           municipio === `ESTADO DE ${ufNome}` ||
           municipio === `ESTADO DO ${ufNome}` ||
           municipio === `ESTADO DA ${ufNome}`;
  });

  const ehEstadual = termosEstaduais.some(t => nomeFavorecido.includes(t)) ||
    ehNomeDeEstadoExato ||
    municipio === "GOVERNO DO ESTADO" ||
    municipio.startsWith("GOVERNO DO ESTADO") ||
    municipio.startsWith("ESTADO DE") ||
    municipio.startsWith("ESTADO DO") ||
    municipio.startsWith("ESTADO DA") ||
    tipoEnte.includes("ESTADUAL") ||
    tipoEnte.includes("GOVERNO ESTADUAL") ||
    tipoEnte.includes("ESTADO") ||
    tipoEnte.includes("DISTRITO FEDERAL");

  if (ehEstadual) {
    return {
      categoria: "ESTADO",
      rotulo: "Governo Estadual / DF",
      rotuloCurto: "Estados",
      descricao: "Governos estaduais, secretarias de estado e fundos estaduais",
      corBadge: "bg-blue-100 text-blue-900 border-blue-200",
      corBorda: "border-blue-300",
      corFundo: "bg-blue-50/50",
      corTexto: "text-blue-900"
    };
  }

  // =========================================================================
  // 4. Municípios / Prefeituras, Fundos e Órgãos Municipais
  // =========================================================================
  const termosMunicipais = [
    "PREFEITURA", "MUNICIPIO DE", "PREF.", "MUNICIPIO", "FUNDO MUNICIPAL",
    "FMS ", "FMS-", "FMS/", "SECRETARIA MUNICIPAL", "SEC. MUNICIPAL", "CAMARA MUNICIPAL",
    "CONSORCIO INTERMUNICIPAL", "CONSORCIO PUBLICO", "GOVERNO MUNICIPAL", "HOSPITAL MUNICIPAL",
    "SAAE", "SERVICO AUTONOMO DE AGUA"
  ];

  const ehMunicipal = termosMunicipais.some(t => nomeFavorecido.includes(t)) ||
    tipoEnte.includes("PREFEITURA") ||
    tipoEnte.includes("MUNICIPAL") ||
    tipoEnte.includes("MUNICIPIO") ||
    (Boolean(municipio) &&
     municipio !== "SEM INFORMACAO" &&
     municipio !== "NACIONAL" &&
     municipio !== "MULTIPLO" &&
     !LISTA_ESTADOS_NOMES.includes(municipio) &&
     !municipio.startsWith("GOVERNO"));

  if (ehMunicipal) {
    return {
      categoria: "MUNICIPIO",
      rotulo: "Município / Prefeitura",
      rotuloCurto: "Municípios",
      descricao: "Prefeituras municipais, fundos municipais de saúde e entes locais",
      corBadge: "bg-emerald-100 text-emerald-900 border-emerald-200",
      corBorda: "border-emerald-300",
      corFundo: "bg-emerald-50/50",
      corTexto: "text-emerald-900"
    };
  }

  // =========================================================================
  // 5. Critério de Desempate / Fallback
  // =========================================================================
  if (LISTA_ESTADOS_NOMES.includes(municipio) || municipio.includes("ESTADO")) {
    return {
      categoria: "ESTADO",
      rotulo: "Governo Estadual / DF",
      rotuloCurto: "Estados",
      descricao: "Destinação para administração estadual ou distrital",
      corBadge: "bg-blue-100 text-blue-900 border-blue-200",
      corBorda: "border-blue-300",
      corFundo: "bg-blue-50/50",
      corTexto: "text-blue-900"
    };
  }

  if (d.municipioFavorecido && d.municipioFavorecido !== "Sem informação" && d.municipioFavorecido !== "Nacional" && d.municipioFavorecido !== "MÚLTIPLO") {
    return {
      categoria: "MUNICIPIO",
      rotulo: "Município / Ente Local",
      rotuloCurto: "Municípios",
      descricao: "Destinação para entes municipais",
      corBadge: "bg-emerald-100 text-emerald-900 border-emerald-200",
      corBorda: "border-emerald-300",
      corFundo: "bg-emerald-50/50",
      corTexto: "text-emerald-900"
    };
  }

  return {
    categoria: "UNIAO",
    rotulo: "União / Administração Federal",
    rotuloCurto: "União",
    descricao: "Destinação direta ou via órgãos executores federais",
    corBadge: "bg-amber-100 text-amber-900 border-amber-200",
    corBorda: "border-amber-300",
    corFundo: "bg-amber-50/50",
    corTexto: "text-amber-900"
  };
}

export interface TotaisEnteItem {
  categoria: CategoriaEnteFederativo;
  rotulo: string;
  rotuloCurto: string;
  descricao: string;
  corBadge: string;
  corBorda: string;
  corFundo: string;
  corTexto: string;
  qtdDestinos: number;
  qtdEntesDistintos: number;
  dotacaoAtual: number;
  valorEmpenhado: number;
  percentualEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  percentualPago: number;
  saldoAPagar: number;
  percentualDoTotal: number;
}

export interface ResumoGeralEntes {
  totaisPorCategoria: Record<CategoriaEnteFederativo, TotaisEnteItem>;
  listaCategorias: TotaisEnteItem[];
  totalGeral: {
    qtdDestinos: number;
    qtdEntesDistintos: number;
    dotacaoAtual: number;
    valorEmpenhado: number;
    valorLiquidado: number;
    valorPago: number;
    saldoAPagar: number;
    percentualEmpenhado: number;
    percentualPago: number;
  };
}

/**
 * Calcula os totais de execução orçamentária e financeira agrupados por Ente da Federação.
 */
export function calcularResumoPorEntes(destinos: DestinoEmendaItem[]): ResumoGeralEntes {
  const categoriasBase: CategoriaEnteFederativo[] = ["MUNICIPIO", "ESTADO", "UNIAO", "PRIVADA_FUNDACAO", "A_DEFINIR"];

  const mapa: Record<CategoriaEnteFederativo, TotaisEnteItem> = {
    MUNICIPIO: {
      categoria: "MUNICIPIO",
      rotulo: "Municípios",
      rotuloCurto: "Municípios",
      descricao: "Prefeituras municipais e fundos municipais de saúde",
      corBadge: "bg-emerald-100 text-emerald-900 border-emerald-200",
      corBorda: "border-emerald-300",
      corFundo: "bg-emerald-50/40",
      corTexto: "text-emerald-900",
      qtdDestinos: 0,
      qtdEntesDistintos: 0,
      dotacaoAtual: 0,
      valorEmpenhado: 0,
      percentualEmpenhado: 0,
      valorLiquidado: 0,
      valorPago: 0,
      percentualPago: 0,
      saldoAPagar: 0,
      percentualDoTotal: 0
    },
    ESTADO: {
      categoria: "ESTADO",
      rotulo: "Governos Estaduais / DF",
      rotuloCurto: "Estados",
      descricao: "Governos de estado e secretarias estaduais",
      corBadge: "bg-blue-100 text-blue-900 border-blue-200",
      corBorda: "border-blue-300",
      corFundo: "bg-blue-50/40",
      corTexto: "text-blue-900",
      qtdDestinos: 0,
      qtdEntesDistintos: 0,
      dotacaoAtual: 0,
      valorEmpenhado: 0,
      percentualEmpenhado: 0,
      valorLiquidado: 0,
      valorPago: 0,
      percentualPago: 0,
      saldoAPagar: 0,
      percentualDoTotal: 0
    },
    UNIAO: {
      categoria: "UNIAO",
      rotulo: "União Federal",
      rotuloCurto: "União",
      descricao: "Ministérios, autarquias e universidades federais",
      corBadge: "bg-amber-100 text-amber-900 border-amber-200",
      corBorda: "border-amber-300",
      corFundo: "bg-amber-50/40",
      corTexto: "text-amber-900",
      qtdDestinos: 0,
      qtdEntesDistintos: 0,
      dotacaoAtual: 0,
      valorEmpenhado: 0,
      percentualEmpenhado: 0,
      valorLiquidado: 0,
      valorPago: 0,
      percentualPago: 0,
      saldoAPagar: 0,
      percentualDoTotal: 0
    },
    PRIVADA_FUNDACAO: {
      categoria: "PRIVADA_FUNDACAO",
      rotulo: "Fundações e Setor Privado",
      rotuloCurto: "Fundações & Privadas",
      descricao: "Fundações filantrópicas, Santas Casas e OSCs",
      corBadge: "bg-purple-100 text-purple-900 border-purple-200",
      corBorda: "border-purple-300",
      corFundo: "bg-purple-50/40",
      corTexto: "text-purple-900",
      qtdDestinos: 0,
      qtdEntesDistintos: 0,
      dotacaoAtual: 0,
      valorEmpenhado: 0,
      percentualEmpenhado: 0,
      valorLiquidado: 0,
      valorPago: 0,
      percentualPago: 0,
      saldoAPagar: 0,
      percentualDoTotal: 0
    },
    A_DEFINIR: {
      categoria: "A_DEFINIR",
      rotulo: "Destinação a Definir / Pendente de Empenho",
      rotuloCurto: "A Definir / Pendente",
      descricao: "Saldo de dotação autorizada na LOA com destinação e beneficiário específicos a definir na emissão de nota de empenho",
      corBadge: "bg-slate-100 text-slate-800 border-slate-300",
      corBorda: "border-slate-300",
      corFundo: "bg-slate-50/50",
      corTexto: "text-slate-800",
      qtdDestinos: 0,
      qtdEntesDistintos: 0,
      dotacaoAtual: 0,
      valorEmpenhado: 0,
      percentualEmpenhado: 0,
      valorLiquidado: 0,
      valorPago: 0,
      percentualPago: 0,
      saldoAPagar: 0,
      percentualDoTotal: 0
    }
  };

  const entesPorCat: Record<CategoriaEnteFederativo, Set<string>> = {
    MUNICIPIO: new Set(),
    ESTADO: new Set(),
    UNIAO: new Set(),
    PRIVADA_FUNDACAO: new Set(),
    A_DEFINIR: new Set()
  };

  const totalGeral = {
    qtdDestinos: destinos.length,
    qtdEntesDistintos: 0,
    dotacaoAtual: 0,
    valorEmpenhado: 0,
    valorLiquidado: 0,
    valorPago: 0,
    saldoAPagar: 0,
    percentualEmpenhado: 0,
    percentualPago: 0
  };

  const todosEntes = new Set<string>();

  for (const d of destinos) {
    const classif = classificarEnteFederativo(d);
    const cat = classif.categoria;
    const itemCat = mapa[cat];

    const dot = d.dotacaoAtual ?? d.dotacaoTotal ?? d.dotacaoInicial ?? 0;
    const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
    const liq = d.liquidado ?? d.valorLiquidado ?? 0;
    const pag = d.pago ?? d.valorPago ?? 0;
    const sal = Math.max(0, emp - pag);

    itemCat.qtdDestinos += 1;
    itemCat.dotacaoAtual += dot;
    itemCat.valorEmpenhado += emp;
    itemCat.valorLiquidado += liq;
    itemCat.valorPago += pag;
    itemCat.saldoAPagar += sal;

    const idEnte = (d.nomeFavorecido || d.cnpjFavorecido || "Indefinido").trim().toUpperCase();
    entesPorCat[cat].add(idEnte);
    todosEntes.add(idEnte);

    totalGeral.dotacaoAtual += dot;
    totalGeral.valorEmpenhado += emp;
    totalGeral.valorLiquidado += liq;
    totalGeral.valorPago += pag;
    totalGeral.saldoAPagar += sal;
  }

  totalGeral.qtdEntesDistintos = todosEntes.size;
  totalGeral.percentualEmpenhado = totalGeral.dotacaoAtual > 0 
    ? (totalGeral.valorEmpenhado / totalGeral.dotacaoAtual) * 100 
    : 0;
  totalGeral.percentualPago = totalGeral.dotacaoAtual > 0 
    ? (totalGeral.valorPago / totalGeral.dotacaoAtual) * 100 
    : 0;

  for (const cat of categoriasBase) {
    const item = mapa[cat];
    item.qtdEntesDistintos = entesPorCat[cat].size;
    item.percentualEmpenhado = item.dotacaoAtual > 0 
      ? (item.valorEmpenhado / item.dotacaoAtual) * 100 
      : 0;
    item.percentualPago = item.dotacaoAtual > 0 
      ? (item.valorPago / item.dotacaoAtual) * 100 
      : 0;
    item.percentualDoTotal = totalGeral.dotacaoAtual > 0 
      ? (item.dotacaoAtual / totalGeral.dotacaoAtual) * 100 
      : 0;
  }

  const listaCategorias = categoriasBase.map(c => mapa[c]);

  return {
    totaisPorCategoria: mapa,
    listaCategorias,
    totalGeral
  };
}

/**
 * Formata o município e UF de um destino de emenda com máxima precisão.
 * Atende à diretriz: quando não houver informação específica de município,
 * entrega a informação genérica disponível ou informa com clareza que
 * não há informação disponível ainda.
 */
export function formatarMunicipioEnte(d: DestinoEmendaItem): string {
  if (d.ehSaldoPendente || d.categoriaEnte === "A_DEFINIR") {
    return "Não informado pela fonte";
  }

  const mun = (d.municipioFavorecido || "").trim();
  const uf = (d.ufFavorecido || d.uf || "").trim();
  const loc = (d.localizador || "").trim();

  const munUpper = mun.toUpperCase();

  // Verifica se o município é genérico, indefinido ou ausente
  if (
    !mun ||
    munUpper === "SEM INFORMACAO" ||
    munUpper === "SEM INFORMAÇÃO" ||
    munUpper === "NAO INFORMADO" ||
    munUpper === "NÃO INFORMADO" ||
    munUpper === "INDEFINIDO" ||
    munUpper === "-"
  ) {
    if (loc && !loc.toUpperCase().includes("SEM INFORMACAO") && !loc.toUpperCase().includes("SEM INFORMAÇÃO")) {
      return loc;
    }
    return uf ? `Informação não disponível (${uf})` : "Informação não disponível";
  }

  if (munUpper === "MULTIPLO" || munUpper === "MÚLTIPLO") {
    return uf ? `Múltiplos Municípios (${uf})` : "Múltiplos Municípios";
  }

  if (munUpper === "NACIONAL") {
    return "Âmbito Nacional";
  }

  // Se o município já inclui a UF no formato "CIDADE - UF" ou "CIDADE (UF)"
  if (mun.includes("-") || mun.includes("(")) {
    return mun;
  }

  return uf ? `${mun} (${uf})` : mun;
}

/**
 * Formata o nome do favorecido / beneficiário de um destino de emenda.
 * Se for saldo pendente de empenho ou beneficiário ainda não discriminado,
 * fornece a indicação clara de que a definição ocorre na emissão da nota de empenho.
 */
export function formatarFavorecidoDestino(d: DestinoEmendaItem): { principal: string; detalhe?: string } {
  if (d.ehSaldoPendente || d.categoriaEnte === "A_DEFINIR") {
    return {
      principal: "Não informado pela fonte",
      detalhe: "Favorecido não individualizado na fonte oficial"
    };
  }

  const fav = (d.nomeFavorecido || "").trim();
  const favUpper = fav.toUpperCase();

  // Limpa qualquer remanescente sintético ou heurístico de ação ou "a definir"
  if (
    favUpper.startsWith("BENEFICIÁRIO A DEFINIR") ||
    favUpper.startsWith("BENEFICIARIO A DEFINIR") ||
    favUpper.includes("A DEFINIR NA AÇÃO") ||
    favUpper.includes("A DEFINIR NA ACAO") ||
    favUpper.startsWith("DESTINAÇÃO COM BENEFICIÁRIO") ||
    favUpper.startsWith("DESTINACAO COM BENEFICIARIO") ||
    favUpper.startsWith("DESTINAÇÃO A DEFINIR") ||
    favUpper.startsWith("DESTINACAO A DEFINIR")
  ) {
    return {
      principal: "Não informado pela fonte",
      detalhe: "Favorecido não individualizado na fonte oficial"
    };
  }

  // Se o valor de nomeFavorecido for idêntico ao nome/código da ação orçamentária, não exibir ação na coluna favorecido
  const acao = (d.acaoOrcamentaria || d.acao || d.nomeAcao || "").trim();
  if (acao && fav.toLowerCase() === acao.toLowerCase()) {
    return {
      principal: "Não informado pela fonte",
      detalhe: "Favorecido não individualizado na fonte oficial"
    };
  }

  if (
    !fav ||
    favUpper === "SEM INFORMACAO" ||
    favUpper === "SEM INFORMAÇÃO" ||
    favUpper === "NAO INFORMADO" ||
    favUpper === "NÃO INFORMADO" ||
    favUpper === "INDEFINIDO" ||
    favUpper === "-" ||
    favUpper === "A DEFINIR"
  ) {
    return {
      principal: "Não informado pela fonte",
      detalhe: "Favorecido não individualizado na fonte oficial"
    };
  }

  return {
    principal: fav,
    detalhe: d.cnpjFavorecido ? `CNPJ: ${d.cnpjFavorecido}` : undefined
  };
}

