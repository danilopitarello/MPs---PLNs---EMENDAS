/**
 * MOTOR DE EXTRAÇÃO E NORMALIZAÇÃO DE MUNICÍPIOS BRASILEIROS
 * 
 * Processa dados brutos do Portal da Transparência (CGU), SIOP e Transferegov.br
 * para extrair com precisão os nomes dos municípios brasileiros,
 * removendo prefixos de órgãos públicos, sufixos de UF, e aplicando formatação canônica.
 */

export interface ResultadoNormalizacaoMunicipio {
  nomeMunicipio: string;
  uf: string;
  codigoIbge?: string;
  tipoClassificacao: 'MUNICIPIO_ESPECIFICO' | 'MULTIPLO' | 'ESTADUAL' | 'NAO_INFORMADO';
  origem: string;
}

const NOMES_UFS_MAP: Record<string, string> = {
  "ACRE": "AC", "ALAGOAS": "AL", "AMAPA": "AP", "AMAPÁ": "AP", "AMAZONAS": "AM",
  "BAHIA": "BA", "CEARA": "CE", "CEARÁ": "CE", "DISTRITO FEDERAL": "DF",
  "ESPIRITO SANTO": "ES", "ESPÍRITO SANTO": "ES", "GOIAS": "GO", "GOIÁS": "GO",
  "MARANHAO": "MA", "MARANHÃO": "MA", "MATO GROSSO": "MT", "MATO GROSSO DO SUL": "MS",
  "MINAS GERAIS": "MG", "PARA": "PA", "PARÁ": "PA", "PARAIBA": "PB", "PARAÍBA": "PB",
  "PARANA": "PR", "PARANÁ": "PR", "PERNAMBUCO": "PE", "PIAUI": "PI", "PIAUÍ": "PI",
  "RIO DE JANEIRO": "RJ", "RIO GRANDE DO NORTE": "RN", "RIO GRANDE DO SUL": "RS",
  "RONDONIA": "RO", "RONDÔNIA": "RO", "RORAIMA": "RR", "SANTA CATARINA": "SC",
  "SAO PAULO": "SP", "SÃO PAULO": "SP", "SERGIPE": "SE", "TOCANTINS": "TO"
};

const UFS_VALIDAS = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO"
]);

/**
 * Converte string para Title Case em Português preservando preposições
 */
export function formatarNomeMunicipioTitulo(nome: string): string {
  if (!nome) return '';
  let limpo = String(nome).trim();
  
  // Remove aspas
  limpo = limpo.replace(/^["'\s]+|["'\s]+$/g, '');

  const minusculas = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'nos', 'nas']);
  const palavras = limpo.toLowerCase().split(/\s+/);

  return palavras.map((p, idx) => {
    if (!p) return '';
    // Se for preposição no meio do nome, mantém em minúsculo
    if (idx > 0 && minusculas.has(p)) {
      return p;
    }
    // Trata palavras com apóstrofo (ex: D'oeste)
    if (p.includes("'")) {
      return p.split("'").map(sub => sub.charAt(0).toUpperCase() + sub.slice(1)).join("'");
    }
    return p.charAt(0).toUpperCase() + p.slice(1);
  }).join(' ').trim();
}

/**
 * Normaliza sigla da UF
 */
export function normalizarSiglaUf(rawUf?: string, fallbackUf?: string): string {
  if (!rawUf) return (fallbackUf || 'BR').toUpperCase().trim();
  const limpo = String(rawUf).trim().toUpperCase();
  if (UFS_VALIDAS.has(limpo)) return limpo;
  if (NOMES_UFS_MAP[limpo]) return NOMES_UFS_MAP[limpo];
  return (fallbackUf || 'BR').toUpperCase().trim();
}

/**
 * Extrai e normaliza o município a partir de múltiplos campos brutos
 * (Portal da Transparência, SIOP, Transferegov)
 */
export function extrairENormalizarMunicipio(
  nomeMunicipioRaw?: string | null,
  localidadeRaw?: string | null,
  enteRecebedorRaw?: string | null,
  ufRaw?: string | null,
  ibgeRaw?: string | null,
  fallbackUf?: string | null
): ResultadoNormalizacaoMunicipio {
  let uf = normalizarSiglaUf(ufRaw || undefined, fallbackUf || undefined);
  let codigoIbge = ibgeRaw && ibgeRaw !== '-1' && ibgeRaw !== 'Sem informação' && !ibgeRaw.includes(' ')
    ? String(ibgeRaw).trim()
    : undefined;

  // 1. Tenta extrair a partir de enteRecebedor (Transferegov / CGU Favorecidos)
  let textoParaProcessar = '';
  let origem = 'SEM_FONTE';

  if (enteRecebedorRaw && enteRecebedorRaw.trim() && enteRecebedorRaw !== 'Não informado pela fonte') {
    const enteUpper = enteRecebedorRaw.trim().toUpperCase();
    if (
      enteUpper.startsWith('MUNICIPIO DE ') ||
      enteUpper.startsWith('MUNICÍPIO DE ') ||
      enteUpper.startsWith('PREFEITURA MUNICIPAL DE ') ||
      enteUpper.startsWith('PREFEITURA MUNICIPAL ') ||
      enteUpper.startsWith('PREFEITURA DE ') ||
      enteUpper.startsWith('FUNDO MUNICIPAL DE SAUDE DE ') ||
      enteUpper.startsWith('FUNDO MUNICIPAL DE SAÚDE DE ') ||
      enteUpper.startsWith('FUNDO MUNICIPAL DE ASSISTENCIA SOCIAL DE ')
    ) {
      textoParaProcessar = enteRecebedorRaw;
      origem = 'TRANSFEREGOV_ENTE';
    }
  }

  // 2. Se não achou em enteRecebedor, usa nomeMunicipioRaw
  if (!textoParaProcessar && nomeMunicipioRaw && nomeMunicipioRaw.trim()) {
    const munUpper = nomeMunicipioRaw.trim().toUpperCase();
    if (
      munUpper !== 'SEM INFORMAÇÃO' &&
      munUpper !== 'NÃO INFORMADO PELA FONTE' &&
      munUpper !== 'INFORMAÇÃO NÃO DISPONÍVEL' &&
      munUpper !== 'MÚLTIPLO' &&
      munUpper !== 'MULTIPLO' &&
      !munUpper.startsWith('MÚLTIPLOS MUNICÍPIOS') &&
      !munUpper.startsWith('MULTIPLOS MUNICIPIOS') &&
      munUpper !== 'N/D'
    ) {
      textoParaProcessar = nomeMunicipioRaw;
      origem = 'PORTAL_MUNICIPIO';
    }
  }

  // 3. Se não achou, usa localidadeRaw
  if (!textoParaProcessar && localidadeRaw && localidadeRaw.trim()) {
    const locUpper = localidadeRaw.trim().toUpperCase();
    if (
      locUpper !== 'NACIONAL' &&
      locUpper !== 'SEM INFORMAÇÃO' &&
      locUpper !== 'MÚLTIPLO' &&
      locUpper !== 'MULTIPLO' &&
      !locUpper.startsWith('MÚLTIPLOS MUNICÍPIOS') &&
      locUpper !== 'CENTRO-OESTE' &&
      locUpper !== 'NORTE' &&
      locUpper !== 'NORDESTE' &&
      locUpper !== 'SUDESTE' &&
      locUpper !== 'SUL'
    ) {
      textoParaProcessar = localidadeRaw;
      origem = 'PORTAL_LOCALIDADE';
    }
  }

  // Se não encontrou nenhum campo com município válido, classifica os casos especiais
  if (!textoParaProcessar) {
    const rawCompleto = `${nomeMunicipioRaw || ''} ${localidadeRaw || ''} ${enteRecebedorRaw || ''}`.toUpperCase();

    if (rawCompleto.includes('MÚLTIPLO') || rawCompleto.includes('MULTIPLO')) {
      return {
        nomeMunicipio: `Múltiplos Municípios (${uf})`,
        uf,
        tipoClassificacao: 'MULTIPLO',
        origem: 'MULTIPLO'
      };
    }

    if (rawCompleto.includes('(UF)') || rawCompleto.includes('GOVERNO DO ESTADO') || rawCompleto.includes('ESTADUAL')) {
      return {
        nomeMunicipio: `Aplicação Estadual (${uf})`,
        uf,
        tipoClassificacao: 'ESTADUAL',
        origem: 'ESTADUAL'
      };
    }

    return {
      nomeMunicipio: `Recursos a Definir (${uf})`,
      uf,
      tipoClassificacao: 'NAO_INFORMADO',
      origem: 'NAO_INFORMADO'
    };
  }

  // Limpeza de prefixos comuns do Portal da Transparência e Transferegov
  let limpo = textoParaProcessar.trim();
  limpo = limpo.replace(/^(MUNICIPIO|MUNICÍPIO)\s+D[EOA]S?\s+/i, '');
  limpo = limpo.replace(/^(PREFEITURA MUNICIPAL|PREFEITURA)\s+D[EOA]S?\s+/i, '');
  limpo = limpo.replace(/^(PREFEITURA MUNICIPAL|PREFEITURA)\s+/i, '');
  limpo = limpo.replace(/^(FUNDO MUNICIPAL DE SA[UÚ]DE)\s+D[EOA]S?\s+/i, '');
  limpo = limpo.replace(/^(FUNDO MUNICIPAL DE ASSIST[EÊ]NCIA SOCIAL)\s+D[EOA]S?\s+/i, '');
  limpo = limpo.replace(/^(CAMARA MUNICIPAL|CÂMARA MUNICIPAL)\s+D[EOA]S?\s+/i, '');

  // Extrai UF caso venha no padrão "NOME DO MUNICIPIO - UF"
  if (limpo.includes(' - ')) {
    const partes = limpo.split(' - ');
    if (partes.length === 2 && partes[1].trim().length === 2) {
      limpo = partes[0].trim();
      const ufExtraida = partes[1].trim().toUpperCase();
      if (UFS_VALIDAS.has(ufExtraida)) {
        uf = ufExtraida;
      }
    }
  }

  // Remove sufixo "(UF)" ou "(SIGLA)"
  limpo = limpo.replace(/\s*\([A-Z]{2}\)$/i, '');
  limpo = limpo.replace(/\s*\(UF\)$/i, '');

  // Formata em Title Case correto
  const nomeFinal = formatarNomeMunicipioTitulo(limpo);

  // Validação final de casos genéricos
  const nomeFinalUpper = nomeFinal.toUpperCase();
  if (
    nomeFinalUpper.startsWith('MÚLTIPLO') ||
    nomeFinalUpper.startsWith('MULTIPLO')
  ) {
    return {
      nomeMunicipio: `Múltiplos Municípios (${uf})`,
      uf,
      tipoClassificacao: 'MULTIPLO',
      origem: 'MULTIPLO'
    };
  }

  if (
    nomeFinalUpper.includes('GOVERNO DO ESTADO') ||
    nomeFinalUpper.includes('ADMINISTRAÇÃO DIRETA')
  ) {
    return {
      nomeMunicipio: `Aplicação Estadual (${uf})`,
      uf,
      tipoClassificacao: 'ESTADUAL',
      origem: 'ESTADUAL'
    };
  }

  return {
    nomeMunicipio: nomeFinal,
    uf,
    codigoIbge,
    tipoClassificacao: 'MUNICIPIO_ESPECIFICO',
    origem
  };
}
