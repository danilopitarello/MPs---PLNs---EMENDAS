/**
 * Utilitários do Senado Federal para enriquecimento legislativo das Medidas Provisórias
 * Seguro para execução tanto no cliente (Browser/React) quanto no servidor (Node/Express).
 */

import dadosSenadoJson from '../data/senadoMpvData.json';

import { PrazoLegislativoSenado, EmendaProcessoSenado } from '../types';

export interface TipoSituacaoSenado {
  id: string;
  sigla: string;
  descricao: string;
  dataInicio?: string;
  dataFim?: string;
}

export interface InfoMateriaSenado {
  codigo: string; // CodigoMateria
  codigoProcesso?: string; // ID do Processo
  numero?: string;
  ano?: number;
  identificacao?: string;
  dataPublicacao: string; // Formato DD/MM/AAAA
  ementa?: string;
  apelido?: string;
  autor?: string;

  // Campos estruturados fornecidos pelo Senado Federal
  tramitando?: string | boolean; // 'Sim' | 'Não'
  status_codigo?: string; // Código ou sigla oficial da situação do Senado (ex: "AGRECEM", "87")
  status_descricao?: string; // Descrição oficial da situação do Senado (ex: "Aguardando recebimento de emendas")
  status_exibicao?: string; // Forma de exibição da aplicação (ex: "Emendas")
  situacaoAtual?: string; // Descrição original da situação (ex: "AGUARDANDO INSTALAÇÃO DA COMISSÃO", "TRANSFORMADA EM NORMA JURÍDICA")
  siglaSituacaoAtual?: string; // Sigla da situação (ex: "AGINCO", "TRFNJ", "SOBRES")
  dataSituacaoAtual?: string; // Data da situação
  data_status?: string; // Data associada ao status oficial
  orgaoLocalAtual?: string; // Local/ente atual da tramitação (ex: "CN", "PLEN", "CMMPV")
  relator?: string;
  revisor?: string;
  despachos?: any[];

  // Campos de Prazos Oficiais do Senado Federal (relacionados por CodigoMateria)
  tipo_prazo?: string;
  codigo_tipo_prazo?: string;
  codigoTipoPrazo?: string;
  descricaoTipoPrazo?: string;
  descricaoTipoFundamento?: string;
  fundamento_prazo?: string;
  data_inicio_prazo?: string;
  dataInicioPrazo?: string;
  data_fim_prazo?: string;
  dataFimPrazo?: string;
  descricao_prazo?: string;
  descricaoPrazo?: string;
  orgaoResponsavel?: string;
  orgao_prazo?: string;
  comissao_prazo?: string;
  prazos?: PrazoLegislativoSenado[];
  prazoEmendas?: {
    idTipoPrazo?: string | number;
    codigoTipoPrazo?: string;
    descricaoTipoPrazo?: string;
    descricaoTipoFundamento?: string;
    dataInicioPrazo?: string;
    dataFimPrazo?: string;
    comissao?: string;
    situacao?: string;
  };
  prazoDecretoLegislativo?: any;
  emendas?: EmendaProcessoSenado[];
  totalEmendas?: number;

  historicoTramitacoes?: any[];
  votacoes?: any[];
  normaGerada?: string; // Norma jurídica resultante

  prorrogado?: boolean;
  prazoProrrogado?: boolean;
  dataInicioPrazoConstitucional?: string;
  dataVencimento?: string; // Formato DD/MM/AAAA (60 dias sem prorrogação, ou 120 dias se prorrogado)
  fasePrazo?: string; // 'Vigente', 'Encerrado', etc.
  promulgada?: boolean;
  dataPromulgacao?: string; // Formato DD/MM/AAAA
  normaPromulgada?: string; // Ex: "Lei Numerada 14922/2024"
  decisao?: string;
  dataDecisao?: string;
}

const MESES_MAP: Record<string, string> = {
  janeiro: "01", jan: "01",
  fevereiro: "02", fev: "02",
  marco: "03", março: "03", mar: "03",
  abril: "04", abr: "04",
  maio: "05", mai: "05",
  junho: "06", jun: "06",
  julho: "07", jul: "07",
  agosto: "08", ago: "08",
  setembro: "09", set: "09",
  outubro: "10", out: "10",
  novembro: "11", nov: "11",
  dezembro: "12", dez: "12"
};

// Cache em memória inicializado com a base de dados JSON do Senado
export const CACHE_MATERIAS: Record<string, InfoMateriaSenado> = { ...(dadosSenadoJson as any) };

/**
 * Retorna o Último Estado da MP na tramitação oficial do Senado Federal
 * Obtido diretamente das APIs oficiais de Dados Abertos (/processo?sigla=MPV)
 * Sem qualquer dedução, viés, inferência ou heurística artificial.
 */
export function obterDescricaoSituacaoSenado(numero: string, ano: number): string {
  const info = obterInfoMateriaSenado(numero, ano);
  if (!info) {
    return 'SEM REGISTRO';
  }

  // 1. Campo estruturado oficial: situacaoAtual
  if (info.situacaoAtual && info.situacaoAtual.trim()) {
    return info.situacaoAtual.trim();
  }

  // 2. Campo estruturado oficial: status_descricao
  if (info.status_descricao && info.status_descricao.trim()) {
    return info.status_descricao.trim();
  }

  // 3. Identificação de norma gerada oficial (se aplicável)
  if (info.normaGerada || info.normaPromulgada) {
    return 'TRANSFORMADA EM NORMA JURÍDICA';
  }

  return 'SEM REGISTRO';
}

/**
 * Retorna o código, ementa e data de publicação oficial no Senado
 */
export function obterInfoMateriaSenado(numero: string, ano: number): InfoMateriaSenado | null {
  if (!numero) return null;
  const numLimpo = parseInt(String(numero).replace(/\D/g, ''), 10).toString();
  const chave = `${numLimpo}/${ano}`;

  if (CACHE_MATERIAS[chave]) {
    return CACHE_MATERIAS[chave];
  }

  // Tentar encontrar por número em qualquer ano se não especificado
  for (const [key, info] of Object.entries(CACHE_MATERIAS)) {
    if (key.startsWith(`${numLimpo}/`)) {
      return info;
    }
  }

  return null;
}

/**
 * Retorna a Ementa Oficial da Medida Provisória (extraída diretamente do Senado Federal)
 */
export function obterEmentaOficial(numero: string, ano: number): string | null {
  const info = obterInfoMateriaSenado(numero, ano);
  if (info && info.ementa && info.ementa.trim().length > 10) {
    return info.ementa.trim();
  }
  return null;
}

/**
 * Extrai e normaliza a data de publicação no formato DD/MM/AAAA
 */
export function obterDataPublicacao(numero: string, ano: number, posLista?: (string | undefined)[]): string {
  // 1. Tenta obter diretamente da base do Senado
  const info = obterInfoMateriaSenado(numero, ano);
  if (info && info.dataPublicacao) {
    return info.dataPublicacao;
  }

  // 2. Tenta extrair da descrição dos Planos Internos/Orçamentários
  if (posLista && posLista.length > 0) {
    for (const texto of posLista) {
      if (!texto) continue;
      // Ex: "16/07/2026"
      const matchDataBarra = texto.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (matchDataBarra) {
        const dia = matchDataBarra[1].padStart(2, "0");
        const mes = matchDataBarra[2].padStart(2, "0");
        const anoMatch = matchDataBarra[3];
        return `${dia}/${mes}/${anoMatch}`;
      }

      // Ex: "12 de Agosto de 2026"
      const matchDataExtenso = texto.match(/de\s+(\d{1,2})\s+de\s+([A-Za-zçÇãÃõÕáÁéÉíÍóÓúÚ]+)\s+de\s+(\d{4})/i);
      if (matchDataExtenso) {
        const dia = matchDataExtenso[1].padStart(2, "0");
        const mesNome = matchDataExtenso[2].toLowerCase();
        const mes = MESES_MAP[mesNome] || "01";
        const anoMatch = matchDataExtenso[3];
        return `${dia}/${mes}/${anoMatch}`;
      }
    }
  }

  // Fallback garantido no formato DD/MM/AAAA
  return `01/01/${ano}`;
}

/**
 * Calcula a data de expiração de 60 dias (ou 120 dias se prorrogado)
 */
export function calcularDataVencimento(dataPublicacao: string, prorrogado: boolean = false): string {
  if (!dataPublicacao || dataPublicacao === "N/D") return "N/D";
  const partes = dataPublicacao.split("/");
  if (partes.length === 3) {
    const dia = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const ano = parseInt(partes[2], 10);
    if (!isNaN(dia) && !isNaN(mes) && !isNaN(ano)) {
      const d = new Date(ano, mes, dia);
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + (prorrogado ? 120 : 60));
        const diaFmt = String(d.getDate()).padStart(2, "0");
        const mesFmt = String(d.getMonth() + 1).padStart(2, "0");
        return `${diaFmt}/${mesFmt}/${d.getFullYear()}`;
      }
    }
  }
  return "N/D";
}

/**
 * Retorna os dados completos de vencimento, prorrogação e promulgação da MP
 */
export function obterDadosPrazosEPromulgacao(numero: string, ano: number, dataPublicacao: string) {
  const info = obterInfoMateriaSenado(numero, ano);
  
  const prorrogado = info?.prorrogado ?? false;
  let dataVencimento = info?.dataVencimento;
  if (!dataVencimento || dataVencimento === "N/D") {
    dataVencimento = calcularDataVencimento(dataPublicacao, prorrogado);
  }

  const isPromulgada = Boolean(
    info?.promulgada ||
    info?.dataPromulgacao ||
    info?.normaPromulgada ||
    (info?.decisao && /aprovad|promulg|transform|convert/i.test(info.decisao))
  );

  const dataPromulgacao = info?.dataPromulgacao || (isPromulgada ? info?.dataDecisao : undefined);
  const normaPromulgada = info?.normaPromulgada;
  const fasePrazo = isPromulgada ? 'Encerrado' : (info?.fasePrazo || 'Vigente');

  return {
    dataVencimento,
    prorrogado,
    isPromulgada,
    dataPromulgacao,
    normaPromulgada,
    fasePrazo,
    prazoEmendas: info?.prazoEmendas,
    prazos: info?.prazos,
    prazoDecretoLegislativo: (info as any)?.prazoDecretoLegislativo
  };
}

/**
 * Retorna o link oficial da tramitação no Congresso Nacional com base no código da matéria
 */
export function gerarLinkCongressoNacional(numero: string, ano: number): string {
  const numLimpo = parseInt(String(numero).replace(/\D/g, ''), 10).toString();
  const info = obterInfoMateriaSenado(numLimpo, ano);
  if (info && info.codigo) {
    return `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${info.codigo}`;
  }
  if (numLimpo && !isNaN(Number(numLimpo)) && ano) {
    return `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${numLimpo}-${ano}`;
  }
  return `https://www.congressonacional.leg.br/materias/medidas-provisorias`;
}

/**
 * Garante que o link levado ao usuário seja rigorosamente a página da MP no portal do Congresso Nacional
 * e NUNCA um arquivo PDF ou documento bruto.
 */
export function obterLinkCongressoOficial(linkAtual: string | undefined, numero: string, ano: number): string {
  if (
    linkAtual &&
    !linkAtual.includes('sdleg-getter') &&
    !linkAtual.toLowerCase().endsWith('.pdf') &&
    linkAtual.includes('congressonacional.leg.br/materias/medidas-provisorias')
  ) {
    return linkAtual;
  }
  return gerarLinkCongressoNacional(numero, ano);
}

/**
 * Retorna o link oficial do Portal da Legislação (Planalto)
 */
export function gerarLinkPlanalto(numero: string, ano: number): string {
  const numLimpo = numero.replace(/\D/g, '');
  if (ano >= 2023) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/${ano}/mpv/mpv${numLimpo}.htm`;
  } else if (ano >= 2019) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2019-2022/${ano}/mpv/mpv${numLimpo}.htm`;
  } else if (ano >= 2015) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2015-2018/${ano}/mpv/mpv${numLimpo}.htm`;
  }
  return `https://www.planalto.gov.br/ccivil_03/mpv/mpv${numLimpo}.htm`;
}

/**
 * Retorna a URL oficial no Portal da Legislação (Planalto) para uma Lei Ordinária resultante da promulgação de MP
 */
export function gerarLinkLeiPromulgada(
  normaStrOrObj?: string | { normaResultante?: string | null; normaPromulgada?: string | null; normaGerada?: string | null; statusOficial?: string; situacaoAtual?: string; ementa?: string; dataPromulgacao?: string; dataApresentacao?: string; anoApresentacao?: number; ano?: number; numero?: number }, 
  dataPromulgacao?: string, 
  anoMp?: number,
  numeroMp?: string
): string | null {
  let str = '';
  let anoRef = anoMp;
  let dataRef = dataPromulgacao;

  if (normaStrOrObj && typeof normaStrOrObj === 'object') {
    const item = normaStrOrObj;
    str = (item.normaResultante || item.normaPromulgada || item.normaGerada || item.statusOficial || item.situacaoAtual || item.ementa || '').trim();
    anoRef = item.anoApresentacao || item.ano;
    dataRef = item.dataPromulgacao || item.dataApresentacao;
  } else if (typeof normaStrOrObj === 'string') {
    str = normaStrOrObj.trim();
  }

  if (!str && !dataRef && !anoRef) {
    return null;
  }

  let numLimpo = '';
  let anoLei = anoRef || new Date().getFullYear();

  // 1. Procura especificamente por "Lei" ou "LEI" seguido do número e ano (ex: "Lei nº 15.529/2026")
  const matchLeiComAno = str.match(/(?:lei|norma)\s*(?:n[º°.]*)?\s*([\d\.]+)\s*(?:[\/\-]|(?:\s+de\s+))\s*(\d{4})/i);
  if (matchLeiComAno) {
    numLimpo = matchLeiComAno[1].replace(/\D/g, '');
    anoLei = parseInt(matchLeiComAno[2], 10);
  } else {
    // 2. Procura por "Lei" seguido do número (ex: "Lei nº 15.529")
    const matchLeiSemAno = str.match(/(?:lei|norma)\s*(?:n[º°.]*)?\s*([\d\.]+)\b/i);
    if (matchLeiSemAno && matchLeiSemAno[1].replace(/\D/g, '').length >= 3) {
      numLimpo = matchLeiSemAno[1].replace(/\D/g, '');
    } else {
      // 3. Fallback seguro: busca o primeiro número com 4 a 6 dígitos na string (evitando "Art. 11" que tem 2 dígitos)
      const matchGeral = str.match(/\b([0-9]{4,6})\b/);
      if (matchGeral) {
        numLimpo = matchGeral[1];
      }
    }

    if (dataRef) {
      const matchAnoData = dataRef.match(/(\d{4})/);
      if (matchAnoData) anoLei = parseInt(matchAnoData[1], 10);
    }
  }

  if (numLimpo && numLimpo.length >= 3) {
    return formatarUrlLeiPlanalto(numLimpo, anoLei);
  }

  return null;
}

function formatarUrlLeiPlanalto(numeroLimpo: string, ano: number): string {
  if (ano >= 2023) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/${ano}/lei/l${numeroLimpo}.htm`;
  } else if (ano >= 2019) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2019-2022/${ano}/lei/l${numeroLimpo}.htm`;
  } else if (ano >= 2015) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2015-2018/${ano}/lei/l${numeroLimpo}.htm`;
  } else if (ano >= 2011) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2011-2014/${ano}/lei/l${numeroLimpo}.htm`;
  } else if (ano >= 2007) {
    return `https://www.planalto.gov.br/ccivil_03/_ato2007-2010/${ano}/lei/l${numeroLimpo}.htm`;
  }
  return `https://www.planalto.gov.br/ccivil_03/leis/l${numeroLimpo}.htm`;
}

/**
 * Retorna a URL oficial no Portal da Legislação (Planalto) para um Projeto de Lei do Congresso Nacional (PLN).
 * Padrão oficial do Planalto:
 * https://www.planalto.gov.br/ccivil_03/projetos/ato_2023_2026/2026/pln/pln-34-26.htm
 */
export function gerarLinkPlanaltoPln(pln: { 
  numero: number; 
  anoApresentacao: number; 
  convertidoLei?: boolean; 
  normaResultante?: string | null;
  dataApresentacao?: string;
  sourceUrls?: string[];
}): string {
  // 1. Se houver alguma URL explícita válida do planalto nos metadados do PLN
  if (pln.sourceUrls && Array.isArray(pln.sourceUrls)) {
    const planaltoUrl = pln.sourceUrls.find(u => u && u.includes("planalto.gov.br/ccivil_03/projetos/"));
    if (planaltoUrl) return planaltoUrl;
  }

  // 2. Padrão estático do Planalto para Projetos de Lei do Congresso Nacional (PLN)
  const ano = pln.anoApresentacao || 2026;
  const numLimpo = parseInt(String(pln.numero), 10);
  const anoCurto = String(ano).slice(-2);

  let quad = "ato_2023_2026";
  if (ano >= 2023) {
    quad = "ato_2023_2026";
  } else if (ano >= 2019) {
    quad = "ato_2019_2022";
  } else if (ano >= 2015) {
    quad = "ato_2015_2018";
  } else if (ano >= 2011) {
    quad = "ato_2011_2014";
  }

  return `https://www.planalto.gov.br/ccivil_03/projetos/${quad}/${ano}/pln/pln-${numLimpo}-${anoCurto}.htm`;
}

/**
 * Retorna o link oficial da matéria PLN no Portal do Congresso Nacional
 */
export function gerarLinkCongressoPln(codigoMateria?: string, numero?: number, ano?: number): string {
  const codStr = (codigoMateria || "").trim();
  if (codStr && !isNaN(Number(codStr)) && Number(codStr) > 1000) {
    return `https://www.congressonacional.leg.br/materias/pesquisa/-/materia/${codStr}`;
  }
  return `https://www.congressonacional.leg.br/web/orcamento/acompanhe/propostas`;
}

