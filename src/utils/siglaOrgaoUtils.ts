/**
 * Mapeamento e encurtamento de Órgãos para Siglas Oficiais (De/Para)
 * Usado na coluna 'Crédito / Para' e demais listagens do app
 */

const SIGLAS_ORGAOS_CONHECIDOS: Record<string, string> = {
  // Ministérios
  'MINISTÉRIO DA AGRICULTURA E PECUÁRIA': 'MAPA',
  'MINISTÉRIO DA AGRICULTURA, PECUÁRIA E ABASTECIMENTO': 'MAPA',
  'MINISTÉRIO DAS CIDADES': 'MCID',
  'MINISTÉRIO DA CIÊNCIA, TECNOLOGIA E INOVAÇÃO': 'MCTI',
  'MINISTÉRIO DAS COMUNICAÇÕES': 'MCOM',
  'MINISTÉRIO DA CULTURA': 'MinC',
  'MINISTÉRIO DA DEFESA': 'MD',
  'MINISTÉRIO DO DESENVOLVIMENTO AGRÁRIO E AGRICULTURA FAMILIAR': 'MDA',
  'MINISTÉRIO DO DESENVOLVIMENTO AGRÁRIO': 'MDA',
  'MINISTÉRIO DO DESENVOLVIMENTO, INDÚSTRIA, COMÉRCIO E SERVIÇOS': 'MDIC',
  'MINISTÉRIO DO DESENVOLVIMENTO E ASSISTÊNCIA SOCIAL, FAMÍLIA E COMBATE À FOME': 'MDS',
  'MINISTÉRIO DO DESENVOLVIMENTO E ASSISTÊNCIA SOCIAL': 'MDS',
  'MINISTÉRIO DOS DIREITOS HUMANOS E DA CIDADANIA': 'MDHC',
  'MINISTÉRIO DA EDUCAÇÃO': 'MEC',
  'MINISTÉRIO DO ESPORTE': 'MEsp',
  'MINISTÉRIO DA FAZENDA': 'MF',
  'MINISTÉRIO DA GESTÃO E DA INOVAÇÃO EM SERVIÇOS PÚBLICOS': 'MGI',
  'MINISTÉRIO DA IGUALDADE RACIAL': 'MIR',
  'MINISTÉRIO DA INTEGRAÇÃO E DO DESENVOLVIMENTO REGIONAL': 'MDIR',
  'MINISTÉRIO DA JUSTIÇA E SEGURANÇA PÚBLICA': 'MJSP',
  'MINISTÉRIO DO MEIO AMBIENTE E MUDANÇA DO CLIMA': 'MMA',
  'MINISTÉRIO DO MEIO AMBIENTE': 'MMA',
  'MINISTÉRIO DE MINAS E ENERGIA': 'MME',
  'MINISTÉRIO DAS MULHERES': 'MMulheres',
  'MINISTÉRIO DA PESCA E AQUICULTURA': 'MPA',
  'MINISTÉRIO DO PLANEJAMENTO E ORÇAMENTO': 'MPO',
  'MINISTÉRIO DOS PORTOS E AEROPORTOS': 'MPor',
  'MINISTÉRIO DOS POVOS INDÍGENAS': 'MPI',
  'MINISTÉRIO DA PREVIDÊNCIA SOCIAL': 'MPS',
  'MINISTÉRIO DAS RELAÇÕES EXTERIORES': 'MRE',
  'MINISTÉRIO DA SAÚDE': 'MS',
  'MINISTÉRIO DO TRABALHO E EMPREGO': 'MTE',
  'MINISTÉRIO DOS TRANSPORTES': 'MT',
  'MINISTÉRIO DO TURISMO': 'MTUR',
  'MINISTÉRIO DA ECONOMIA': 'ME',
  'MINISTÉRIO DA INFRAESTRUTURA': 'MInfra',
  'MINISTÉRIO DA CIDADANIA': 'MCidadania',
  'MINISTÉRIO DO DESENVOLVIMENTO REGIONAL': 'MDR',
  'MINISTÉRIO DA MULHER, DA FAMÍLIA E DOS DIREITOS HUMANOS': 'MMFDH',

  // Outros órgãos federais e poderes
  'PRESIDÊNCIA DA REPÚBLICA': 'PR',
  'VICE-PRESIDÊNCIA DA REPÚBLICA': 'VPR',
  'ADVOCACIA-GERAL DA UNIÃO': 'AGU',
  'CONTROLADORIA-GERAL DA UNIÃO': 'CGU',
  'GABINETE DE SEGURANÇA INSTITUCIONAL': 'GSI',
  'SECRETARIA DE COMUNICAÇÃO SOCIAL': 'SECOM',
  'SECRETARIA-GERAL DA PRESIDÊNCIA DA REPÚBLICA': 'SGPR',
  'SECRETARIA DE RELAÇÕES INSTITUCIONAIS': 'SRI',
  'SUPREMO TRIBUNAL FEDERAL': 'STF',
  'SUPERIOR TRIBUNAL DE JUSTIÇA': 'STJ',
  'TRIBUNAL SUPERIOR ELEITORAL': 'TSE',
  'TRIBUNAL SUPERIOR DO TRABALHO': 'TST',
  'SUPERIOR TRIBUNAL MILITAR': 'STM',
  'TRIBUNAL DE CONTAS DA UNIÃO': 'TCU',
  'JUSTIÇA FEDERAL': 'JF',
  'JUSTIÇA DO TRABALHO': 'JT',
  'JUSTIÇA ELEITORAL': 'JE',
  'JUSTIÇA MILITAR DA UNIÃO': 'JMU',
  'MINISTÉRIO PÚBLICO DA UNIÃO': 'MPU',
  'DEFENSORIA PÚBLICA DA UNIÃO': 'DPU',
  'CONGRESSO NACIONAL': 'CN',
  'CÂMARA DOS DEPUTADOS': 'CD',
  'SENADO FEDERAL': 'SF',
  'OPERAÇÕES ESPECIAIS': 'OE',
  'RESERVA DE CONTINGÊNCIA': 'RC',
  'ENCARGOS FINANCEIROS DA UNIÃO': 'EFU',
  'TRANSFERÊNCIAS A ESTADOS, DISTRITO FEDERAL E MUNICÍPIOS': 'TRANSF'
};

/**
 * Normaliza e obtém a sigla oficial de um órgão a partir de seu nome ou código.
 * Exemplo: "Ministério da Integração e do Desenvolvimento Regional" -> "MDIR"
 * Exemplo: "Ministério do Turismo" -> "MTUR"
 * Exemplo: "55000 - Ministério do Desenvolvimento e Assistência Social..." -> "MDS"
 */
export function obterSiglaOrgao(nomeOrgao: string): string {
  if (!nomeOrgao) return 'ORG';

  // Remove códigos orçamentários prefixados como "53000 - " ou "53101 - "
  let limpo = nomeOrgao.replace(/^\d+\s*[-–—:]*\s*/, '').trim();

  // Se já for uma sigla curta (até 6 caracteres toda maiúscula)
  if (/^[A-Z]{2,6}$/.test(limpo)) {
    return limpo;
  }

  // Se contiver sigla entre parênteses como "Ministério da Fazenda (MF)" ou "- MF"
  const matchParenteses = limpo.match(/\((?:[A-Z0-9\/\-]{2,8})\)/);
  if (matchParenteses) {
    return matchParenteses[0].replace(/[\(\)]/g, '').trim();
  }
  const matchHifen = limpo.match(/[-–—]\s*([A-Z]{2,8})$/);
  if (matchHifen) {
    return matchHifen[1].trim();
  }

  const upper = limpo.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  for (const [chave, sigla] of Object.entries(SIGLAS_ORGAOS_CONHECIDOS)) {
    const chaveNorm = chave.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (upper === chaveNorm || upper.includes(chaveNorm) || chaveNorm.includes(upper)) {
      return sigla;
    }
  }

  // Heurística de fallback: extrai iniciais de palavras relevantes (letras maiúsculas)
  const palavrasIgnoradas = new Set(['DE', 'DO', 'DA', 'DOS', 'DAS', 'E', 'EM', 'PARA', 'COM', 'A', 'O']);
  const palavras = limpo.split(/\s+/).filter(p => !palavrasIgnoradas.has(p.toUpperCase()));
  if (palavras.length >= 2) {
    const siglaGerada = palavras.map(p => p[0].toUpperCase()).join('');
    if (siglaGerada.length >= 2 && siglaGerada.length <= 6) {
      return siglaGerada;
    }
  }

  return limpo.length > 8 ? limpo.substring(0, 8).toUpperCase() : limpo.toUpperCase();
}

/**
 * Normaliza o tipo de crédito para 1 palavra minúscula/padronizada para exibição na badge.
 * Retorna: "extraordinário" | "suplementar" | "especial" | "extraordinário" (default)
 */
export function normalizarTipoCreditoPalavra(tipo?: string, origem?: string): string {
  const texto = `${tipo || ''} ${origem || ''}`.toLowerCase();
  if (texto.includes('suplementar')) {
    return 'suplementar';
  }
  if (texto.includes('especial')) {
    return 'especial';
  }
  // Default de Medidas Provisórias (CF Art. 62, § 1º, I, d e Art. 167, § 3º)
  return 'extraordinário';
}
