/**
 * PROCESSADOR: Parser e Normalizador de Planos Orçamentários (PO Parser)
 * 
 * Responsabilidade:
 * - Normalizar texto e número de Medidas Provisórias
 * - Identificar menção à MP na descrição do Plano Orçamentário e empenhos do SIAFI
 * - Extrair número limpo, número formatado e ano
 * 
 * Regras Obrigatórias (Seção 7):
 * 1. Remover pontos usados como separadores de milhar (1.385 -> 1385)
 * 2. Remover espaços duplicados
 * 3. Ignorar caixa alta/baixa
 * 4. Reconhecer abreviações (MP, MPV, Medida Provisória)
 * 5. Extrair número e ano
 */

export interface ResultadoExtracaoPo {
  sucesso: boolean;
  numeroLimpo: string;      // Ex: "1365"
  numeroFormatado: string;  // Ex: "1.365"
  ano?: number;
  padraoIdentificado: string;
  descricaoOriginal: string;
}

/**
 * Normaliza o número de uma Medida Provisória removendo pontos e zeros à esquerda
 */
export function normalizarNumeroMp(texto: string): string {
  if (!texto) return '';
  const semPontos = texto.replace(/\./g, '').trim();
  const numInt = parseInt(semPontos, 10);
  return isNaN(numInt) ? semPontos : String(numInt);
}

/**
 * Analisa a descrição do Plano Orçamentário ou histórico de empenho
 * para extrair com precisão a identificação da Medida Provisória
 */
export function extrairIdentificadorMp(texto: string, anoPadrao: number = 2026): ResultadoExtracaoPo {
  if (!texto) {
    return {
      sucesso: false,
      numeroLimpo: '',
      numeroFormatado: '',
      padraoIdentificado: 'TEXTO_VAZIO',
      descricaoOriginal: ''
    };
  }

  // Normalização prévia de espaços e acentos comuns
  const textoLimpo = texto.replace(/\s+/g, ' ').trim();

  // Expressões regulares para cobrir os padrões oficiais:
  // - "Medida Provisória nº 1.385"
  // - "Medida Provisória 1385"
  // - "MP nº 1385"
  // - "MP 1385"
  // - "MPV 1365"
  // - "MP11 - Medida Provisória nº 1.365, de 08 de junho de 2026"
  const regexes = [
    /(?:Medida\s+Provis[oó]ria|MPV|MP)\s*(?:n[oº°\.]*)?\s*(\d{1,2}(?:\.\d{3})+|\d{3,5})(?:[,\s]+de\s+[^,\d]+(?:de\s+(\d{4}))?)?/i,
    /\bMP\s*(\d{3,5})\b/i,
    /\bMPV\s*(\d{3,5})\b/i
  ];

  for (const rx of regexes) {
    const match = textoLimpo.match(rx);
    if (match && match[1]) {
      const rawNum = match[1];
      const limpo = normalizarNumeroMp(rawNum);
      const anoEncontrado = match[2] ? parseInt(match[2], 10) : anoPadrao;

      // Validação de sanidade: número plausível de MP (ex: 1300 a 1450 para 2025/2026)
      const numInt = parseInt(limpo, 10);
      if (!isNaN(numInt) && numInt >= 1000 && numInt <= 9999) {
        return {
          sucesso: true,
          numeroLimpo: limpo,
          numeroFormatado: numInt.toLocaleString('pt-BR'),
          ano: anoEncontrado,
          padraoIdentificado: match[0],
          descricaoOriginal: textoLimpo
        };
      }
    }
  }

  return {
    sucesso: false,
    numeroLimpo: '',
    numeroFormatado: '',
    padraoIdentificado: 'NAO_ENCONTRADO',
    descricaoOriginal: textoLimpo
  };
}
