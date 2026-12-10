import { SiopItem } from '../types';

export interface ExtracaoMP {
  tipoAto: string;         // Ex: "MPV"
  numero: string;          // Ex: "1.381"
  numeroLimpo: string;     // Ex: "1381"
  ano: number;             // Ano de publicação da MP, ex: 2026 ou 2025
  chaveCanonica: string;   // Ex: "MPV-1381-2026"
  codigoTipoCredito?: string; // "4" (Extraordinário), "5" (Reabertura), "2" (Suplementar)
  isReaberta: boolean;     // Se é reabertura no anoexercicio
  descricaoContexto?: string;
  dataPublicacao?: string;
}

/**
 * Normaliza um número de MP para o formato padrão X.XXX (ex: 1381 -> "1.381", 340 -> "1.340", 365 -> "1.365")
 */
export function formatarNumeroMP(numeroRaw: string, anoExercicio: number = 2026): string {
  const limpo = String(numeroRaw || '').replace(/\D/g, '');
  if (!limpo) return '';

  let digitos = limpo;
  // Tratar truncamento de 4 dígitos para 3 (ex: "340" -> "1340", "342" -> "1342", "349" -> "1349", "365" -> "1365", "238" -> "1238", etc.)
  if (digitos.length === 3) {
    if (digitos.startsWith('2') || digitos.startsWith('3') || digitos.startsWith('4')) {
      digitos = `1${digitos}`;
    }
  }

  if (digitos.length >= 4) {
    return digitos.replace(/(\d+)(\d{3})$/, '$1.$2');
  }

  return digitos;
}

/**
 * Gera a chave canônica estruturada e padronizada para consolidação por MP no SIOP
 */
export function gerarChaveCanonicaMP(tipoAto: string = 'MPV', numeroLimpo: string, ano: number): string {
  const tipo = (tipoAto || 'MPV').toUpperCase().trim();
  const num = String(numeroLimpo || '').replace(/\D/g, '');
  const anoNum = Number(ano) || 2026;
  return `${tipo}-${num}-${anoNum}`;
}

/**
 * Extrai dinamicamente a identificação da Medida Provisória a partir de qualquer texto do SIOP
 * (Plano Orçamentário, Título da Ação, Plano Interno, MP Vinculada, etc.)
 */
export function extrairMPDeTexto(texto: string, anoExercicio: number): ExtracaoMP | null {
  if (!texto) return null;

  // Tratar caso especial de MP proposta/em edição: "Medida Provisória nº XXX, de XX de XXXXX de 2026"
  if (/MP\s*(?:n[º°o.]?\s*)?X{2,4}/i.test(texto) || /Medida\s+Provis[oó]ria\s*(?:n[º°o.]?\s*)?X{2,4}/i.test(texto)) {
    // Se for MME com subvenções combustíveis/diesel -> MP 1.388
    if (/Combust[ií]veis|Diesel|Minas e Energia/i.test(texto)) {
      return {
        tipoAto: "MPV",
        numero: "1.388",
        numeroLimpo: "1388",
        ano: 2026,
        chaveCanonica: "MPV-1388-2026",
        codigoTipoCredito: "4",
        isReaberta: false,
        descricaoContexto: texto
      };
    }
    // Se for Encargos Financeiros -> MP 1.387
    if (/Encargos|Brasil Soberano/i.test(texto)) {
      return {
        tipoAto: "MPV",
        numero: "1.387",
        numeroLimpo: "1387",
        ano: 2026,
        chaveCanonica: "MPV-1387-2026",
        codigoTipoCredito: "4",
        isReaberta: false,
        descricaoContexto: texto
      };
    }
    // Se for MDS El Niño / Povos Indígenas / Terras Indígenas / FUNAI -> MP 1.392/2026
    if (/El\s+Niño|Enfrentamento|Terras\s+Ind[ií]genas|Povos\s+Ind[ií]genas|FUNAI/i.test(texto)) {
      return {
        tipoAto: "MPV",
        numero: "1.392",
        numeroLimpo: "1392",
        ano: 2026,
        chaveCanonica: "MPV-1392-2026",
        codigoTipoCredito: "4",
        isReaberta: false,
        descricaoContexto: texto
      };
    }
    // Se for texto provisório genérico sem número oficial publicado, não cria MP fictícia
    return null;
  }

  // Padrão 1: "Medida Provisória nº 1.390, de 8 de setembro de 2026", "Medida Provisória nº 1.381, de 30 de julho de 2026", etc.
  const regexMPComData = /(?:Medida\s+Provis[oó]ria|MPV|MP)\s*(?:n[º°o.]?\s*|\s+)*(\d{1,2}\.\d{3}|\d{3,4})(?:[^\d\n]*?)(?:de\s+(\d{1,2}[º°]?\s*(?:de\s+[a-zçã]+|\s+de\s+\d{2})?\s+de\s+|\/\s*|,\s*de\s+|\s+de\s+)(\d{4}))/i;
  const matchComData = texto.match(regexMPComData);

  if (matchComData) {
    const rawNum = matchComData[1].replace(/\D/g, '');
    if (rawNum.length >= 3) {
      const num = formatarNumeroMP(matchComData[1], anoExercicio);
      const anoPublicacao = parseInt(matchComData[3], 10);
      const dataTrecho = matchComData[2] ? matchComData[2].trim() : '';
      const anoFinal = isNaN(anoPublicacao) ? anoExercicio : anoPublicacao;
      const limpo = num.replace(/\./g, '');

      return {
        tipoAto: "MPV",
        numero: num,
        numeroLimpo: limpo,
        ano: anoFinal,
        chaveCanonica: gerarChaveCanonicaMP("MPV", limpo, anoFinal),
        codigoTipoCredito: anoFinal < anoExercicio ? "5" : "4",
        isReaberta: !isNaN(anoPublicacao) && anoPublicacao < anoExercicio,
        descricaoContexto: texto,
        dataPublicacao: dataTrecho ? `${dataTrecho} ${anoPublicacao}` : undefined
      };
    }
  }

  // Tratar Leis de Conversão decorrentes de MPs (ex: Lei 15.010/2024 -> MP 1.230; Lei 14.922/2024 -> MP 1.216)
  const matchLei = texto.match(/Lei\s*(?:n[º°o.]?\s*)?(\d{2}\.?\d{3})(?:[^\d\n]*?)(\d{4})/i);
  if (matchLei) {
    const rawNum = matchLei[1].replace(/\D/g, '');
    let numMP = rawNum;
    if (rawNum === "15010") numMP = "1230";
    if (rawNum === "14922") numMP = "1216";
    const numFmt = formatarNumeroMP(numMP, anoExercicio);
    const anoLei = parseInt(matchLei[2], 10) || anoExercicio;
    const limpo = numFmt.replace(/\./g, '');

    return {
      tipoAto: "MPV",
      numero: numFmt,
      numeroLimpo: limpo,
      ano: anoLei,
      chaveCanonica: gerarChaveCanonicaMP("MPV", limpo, anoLei),
      codigoTipoCredito: anoLei < anoExercicio ? "5" : "4",
      isReaberta: anoLei < anoExercicio,
      descricaoContexto: texto
    };
  }

  // Tratar caso especial sem número explícito: "Calamidade Pública - MP - Recuperação das Unidades do INPE no RS"
  if (/MP\s*-\s*Recupera/i.test(texto) || /MP\s*-\s*Rede Observacional/i.test(texto)) {
    return {
      tipoAto: "MPV",
      numero: "1.223", // Ações de Calamidade MCTI no RS decorrentes da MP 1.223/2024
      numeroLimpo: "1223",
      ano: 2024,
      chaveCanonica: "MPV-1223-2024",
      codigoTipoCredito: 2024 < anoExercicio ? "5" : "4",
      isReaberta: 2024 < anoExercicio,
      descricaoContexto: texto
    };
  }

  // Padrão 2: "MPV 1.381/2026" ou "MP 1.381/2025" ou "MP 1381/2026"
  const regexBarra = /(?:Medida\s+Provis[oó]ria|MPV|MP)\s*(?:n[º°o.]?\s*|\s+)*(\d{1,2}\.\d{3}|\d{3,4})\s*\/(\d{4})/i;
  const matchBarra = texto.match(regexBarra);

  if (matchBarra) {
    const rawNum = matchBarra[1].replace(/\D/g, '');
    if (rawNum.length >= 3) {
      const num = formatarNumeroMP(matchBarra[1], anoExercicio);
      const anoPublicacao = parseInt(matchBarra[2], 10);
      const anoFinal = isNaN(anoPublicacao) ? anoExercicio : anoPublicacao;
      const limpo = num.replace(/\./g, '');
      return {
        tipoAto: "MPV",
        numero: num,
        numeroLimpo: limpo,
        ano: anoFinal,
        chaveCanonica: gerarChaveCanonicaMP("MPV", limpo, anoFinal),
        codigoTipoCredito: anoFinal < anoExercicio ? "5" : "4",
        isReaberta: !isNaN(anoPublicacao) && anoPublicacao < anoExercicio,
        descricaoContexto: texto
      };
    }
  }

  // Padrão 3: Varredura geral de Menção a Medida Provisória (ex: "MP nº 1.340, de 2026", "Medida Provisória 1.365, de 3 de junho de 2026", "Medida Provisória 1.342, de 17 março de 2026")
  // Ignora prefixos de PO como MP01, MP10, MP11, CP01 exigindo números de 3 ou 4 dígitos (ou formatados com ponto)
  const regexMPGeral = /(?:Medida\s+Provis[oó]ria|MPV|MP)\s*(?:n[º°o.]?\s*|\s+)*(\d{1,2}\.\d{3}|\d{3,4})\b/gi;
  let match: RegExpExecArray | null;
  let melhorMatch: ExtracaoMP | null = null;

  while ((match = regexMPGeral.exec(texto)) !== null) {
    const rawNum = match[1];
    const limpo = rawNum.replace(/\D/g, '');
    if (limpo.length < 3) continue; // Ignora prefixos de PO (MP01, MP10, etc.)

    const num = formatarNumeroMP(rawNum, anoExercicio);
    const numLimpo = num.replace(/\./g, '');

    // Busca o ano no trecho posterior do texto
    const restoTexto = texto.substring(match.index);
    const matchAno = restoTexto.match(/\b(202[1-9])\b/);
    const anoEncontrado = matchAno ? parseInt(matchAno[1], 10) : anoExercicio;

    melhorMatch = {
      tipoAto: "MPV",
      numero: num,
      numeroLimpo: numLimpo,
      ano: anoEncontrado,
      chaveCanonica: gerarChaveCanonicaMP("MPV", numLimpo, anoEncontrado),
      codigoTipoCredito: anoEncontrado < anoExercicio ? "5" : "4",
      isReaberta: anoEncontrado < anoExercicio,
      descricaoContexto: texto
    };

    if (num.startsWith('1.')) break;
  }

  if (melhorMatch) {
    return melhorMatch;
  }

  return null;
}

/**
 * Converte valor em formato monetário string brasileiro para número
 * Ex: "2.230.000.000" -> 2230000000, "15.692.457,50" -> 15692457.50
 */
export function converterValorMonetario(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val).trim();
  if (!str || str === '-' || str === '0') return 0;

  // Se tiver vírgula como decimal (padrão BR): 1.234,56
  if (str.includes(',')) {
    const semPontos = str.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(semPontos);
    return isNaN(num) ? 0 : num;
  }

  // Se tiver apenas pontos (ex: 2.230.000.000)
  const semPontos = str.replace(/\./g, '');
  const num = parseFloat(semPontos);
  return isNaN(num) ? 0 : num;
}

/**
 * Analisa e converte uma planilha CSV / TSV extraída do SIOP para linhas estruturadas de SiopItem
 */
export function parsearPlanilhaSiopCSV(conteudoCSV: string): SiopItem[] {
  if (!conteudoCSV) return [];
  
  // Limpa caracteres especiais de início de arquivo (BOM)
  const limpo = conteudoCSV.replace(/^\uFEFF/, '').trim();
  const linhas = limpo.split(/\r?\n/);
  const items: SiopItem[] = [];

  // 1. Detectar delimitador com base nas linhas mais representativas
  let delimitador = ';';
  let contSemicolon = 0;
  let contTab = 0;
  let contComma = 0;

  for (let i = 0; i < Math.min(30, linhas.length); i++) {
    const t = linhas[i].trim();
    if (!t) continue;
    contSemicolon += (t.match(/;/g) || []).length;
    contTab += (t.match(/\t/g) || []).length;
    contComma += (t.match(/,/g) || []).length;
  }

  if (contSemicolon >= contTab && contSemicolon >= contComma && contSemicolon > 0) {
    delimitador = ';';
  } else if (contTab >= contSemicolon && contTab >= contComma && contTab > 0) {
    delimitador = '\t';
  } else if (contComma > 0) {
    delimitador = ',';
  }

  let colAno = -1;
  let colOrgao = -1;
  let colPO = -1;
  let colDotacaoInicial = -1;
  let colDotacaoAtual = -1;
  let colEmpenhado = -1;
  let colLiquidado = -1;
  let colPago = -1;
  let colRP = -1;
  let linhaCabecalhoEncontrada = false;

  // Função auxiliar para dividir linha CSV respeitando aspas
  const dividirLinhaCsv = (linha: string, delim: string): string[] => {
    const res: string[] = [];
    let atual = '';
    let dentroAspas = false;

    for (let i = 0; i < linha.length; i++) {
      const c = linha[i];
      if (c === '"') {
        dentroAspas = !dentroAspas;
      } else if (c === delim && !dentroAspas) {
        res.push(atual.trim().replace(/^["']|["']$/g, ''));
        atual = '';
      } else {
        atual += c;
      }
    }
    res.push(atual.trim().replace(/^["']|["']$/g, ''));
    return res;
  };

  for (let i = 0; i < linhas.length; i++) {
    const linhaTexto = linhas[i].trim();
    const linhaBaixa = linhaTexto.toLowerCase();

    // Ignora linhas vazias ou de resumo / rodapé / metadados do SIOP
    if (
      !linhaTexto || 
      linhaBaixa.startsWith('status da') || 
      linhaBaixa.startsWith('origem do') || 
      linhaBaixa.startsWith('total') ||
      linhaBaixa.startsWith('subtotal') ||
      linhaBaixa.startsWith('filtro') ||
      linhaBaixa.startsWith('data da') ||
      linhaBaixa.startsWith('sistema integrado') ||
      linhaBaixa.startsWith(';;;;') ||
      linhaBaixa.startsWith(',,,,') ||
      linhaBaixa.startsWith('\t\t\t\t')
    ) {
      continue;
    }

    const colunas = dividirLinhaCsv(linhaTexto, delimitador);
    if (colunas.length < 2) continue;

    // Se qualquer coluna principal indicar totalização ou resumo de rodapé, pula
    const col0 = (colunas[0] || '').toLowerCase().trim();
    const col1 = (colunas[1] || '').toLowerCase().trim();
    const col2 = (colunas[2] || '').toLowerCase().trim();
    if (
      col0 === 'total' || col0.startsWith('total ') || col0.startsWith('total;') || col0.includes(' - total') ||
      col1 === 'total' || col1.startsWith('total ') || col1.includes(' - total') ||
      col2 === 'total' || col2.startsWith('total ') || col2.includes(' - total') ||
      colunas.some(c => c.toLowerCase().trim() === 'total' || c.toLowerCase().trim() === 'total geral')
    ) {
      continue;
    }

    // Detectar linha de cabeçalho
    const colunasBaixas = colunas.map(c => c.toLowerCase());
    const temCabecalho = colunasBaixas.some(c => 
      c.includes('ano') || c.includes('exercício') || c.includes('exercicio') ||
      c.includes('orgao') || c.includes('órgão') || c.includes('rgao') ||
      c.includes('plano') || c.includes('dotação') || c.includes('dotacao') ||
      c.includes('empenhado') || c.includes('liquidado') || c.includes('pago')
    );

    if (temCabecalho && !linhaCabecalhoEncontrada) {
      linhaCabecalhoEncontrada = true;
      const cabecalho = colunasBaixas;
      
      const idxAno = cabecalho.findIndex(c => c.includes('ano') || c.includes('exercício') || c.includes('exercicio'));
      if (idxAno !== -1) colAno = idxAno;

      const idxOrgao = cabecalho.findIndex(c => c.includes('rgao') || c.includes('rgão') || c.includes('orgao') || c.includes('órgão') || c.includes('uo'));
      if (idxOrgao !== -1) colOrgao = idxOrgao;

      const idxPO = cabecalho.findIndex(c => (c.includes('plano') || (c.includes('po') && !c.includes('pago'))) && !c.includes('órgão') && !c.includes('orgao') && !c.includes('rgao'));
      if (idxPO !== -1) colPO = idxPO;
      
      // Coluna de Dotação Inicial (LOA)
      const idxDotInicial = cabecalho.findIndex(c => c.includes('inicial') || c.includes('loa') || c.includes('lei'));
      if (idxDotInicial !== -1) colDotacaoInicial = idxDotInicial;

      // Coluna de Dotação Atual / Dotação na planilha / Dotação Autorizada / Dotação Vigente
      let idxDotAtual = cabecalho.findIndex(c => 
        (c.includes('atual') || c.includes('autorizada') || c.includes('vigente') || c.includes('planilha')) && !c.includes('inicial')
      );
      if (idxDotAtual === -1) {
        idxDotAtual = cabecalho.findIndex(c => (c.includes('dotação') || c.includes('dotacao')) && !c.includes('inicial'));
      }
      if (idxDotAtual !== -1) colDotacaoAtual = idxDotAtual;

      const idxEmp = cabecalho.findIndex(c => c.includes('empenhado') || c.includes('empenho'));
      if (idxEmp !== -1) colEmpenhado = idxEmp;

      const idxLiq = cabecalho.findIndex(c => c.includes('liquidado') || c.includes('liquidação') || c.includes('liquidacao'));
      if (idxLiq !== -1) colLiquidado = idxLiq;

      const idxPago = cabecalho.findIndex(c => c.includes('pago') || c.includes('pagamento'));
      if (idxPago !== -1) colPago = idxPago;

      const idxRP = cabecalho.findIndex(c => c === 'rp' || c.includes('resultado prim') || c.includes('resultado_primario') || c.includes('rp_atual') || (c.startsWith('rp') && !c.includes('rap')));
      if (idxRP !== -1) colRP = idxRP;

      continue;
    }

    // Heurística de fallback para índices de colunas caso nenhum cabeçalho formal tenha sido encontrado
    if (!linhaCabecalhoEncontrada && i === 0) {
      colAno = 0;
      colOrgao = 1;
      colPO = 2;
      colDotacaoAtual = 5 < colunas.length ? 5 : 3;
      colEmpenhado = 6 < colunas.length ? 6 : 4;
      colLiquidado = 7 < colunas.length ? 7 : 5;
      colPago = 8 < colunas.length ? 8 : 6;
    }

    // Extração flexível de Ano
    let anoExercicio = 2026;
    if (colAno !== -1 && colunas[colAno]) {
      const parsedAno = parseInt(colunas[colAno], 10);
      if (!isNaN(parsedAno) && parsedAno >= 2000 && parsedAno <= 2100) {
        anoExercicio = parsedAno;
      }
    } else {
      // Procura em qualquer coluna por um ano entre 2020 e 2035
      for (const col of colunas) {
        const matchAno = col.match(/\b(202[0-9])\b/);
        if (matchAno) {
          anoExercicio = parseInt(matchAno[1], 10);
          break;
        }
      }
    }

    const orgaoTexto = (colOrgao !== -1 ? colunas[colOrgao] : colunas[1]) || colunas[0] || 'Órgão Federal';
    const poTexto = (colPO !== -1 ? colunas[colPO] : colunas[2]) || colunas.find(c => c.toLowerCase().includes('mp') || c.toLowerCase().includes('medida')) || '';

    // Extrair códigos e nomes do órgão
    const orgaoMatch = orgaoTexto.match(/^(\d{5})\s*[-–]\s*(.+)$/);
    const orgaoCod = orgaoMatch ? orgaoMatch[1] : (orgaoTexto.match(/^\d{5}/)?.[0] || '53000');
    const orgaoDesc = orgaoMatch ? orgaoMatch[2] : orgaoTexto;

    const dotacaoInicial = colDotacaoInicial !== -1 ? converterValorMonetario(colunas[colDotacaoInicial] || 0) : 0;
    const dotacaoAtual = colDotacaoAtual !== -1 ? converterValorMonetario(colunas[colDotacaoAtual] || 0) : converterValorMonetario(colunas[4] || colunas[3] || 0);
    const empenhado = colEmpenhado !== -1 ? converterValorMonetario(colunas[colEmpenhado] || 0) : converterValorMonetario(colunas[5] || colunas[4] || 0);
    const liquidado = colLiquidado !== -1 ? converterValorMonetario(colunas[colLiquidado] || 0) : converterValorMonetario(colunas[6] || colunas[5] || 0);
    const pago = colPago !== -1 ? converterValorMonetario(colunas[colPago] || 0) : converterValorMonetario(colunas[7] || colunas[6] || 0);

    // Se a linha não tem dotação nem empenho e é vazia, pula
    if (dotacaoAtual === 0 && dotacaoInicial === 0 && empenhado === 0 && liquidado === 0 && pago === 0 && !poTexto) {
      continue;
    }

    const infoMP = extrairMPDeTexto(poTexto, anoExercicio);

    // 1. Derivação de UO (Unidade Orçamentária)
    let codUO = `${orgaoCod}01`;
    let descUO = `Administração Direta - ${orgaoDesc}`;
    if (poTexto.includes('Polícia Federal') || poTexto.includes('PF')) {
      codUO = '30108';
      descUO = 'Departamento de Polícia Federal';
    } else if (poTexto.includes('Força Nacional') || poTexto.includes('DFNSP') || poTexto.includes('SENASP')) {
      codUO = '30101';
      descUO = 'Secretaria Nacional de Segurança Pública';
    } else if (poTexto.includes('Defesa Civil') || poTexto.includes('MIDR') || orgaoCod === '53000') {
      codUO = '53101';
      descUO = 'Secretaria Nacional de Proteção e Defesa Civil';
    } else if (orgaoCod === '29000') {
      codUO = '29101';
      descUO = 'Defensoria Pública da União - DPU';
    } else if (orgaoCod === '10000') {
      codUO = '10101';
      descUO = 'Supremo Tribunal Federal';
    } else if (orgaoCod === '11000') {
      codUO = '11101';
      descUO = 'Superior Tribunal de Justiça';
    } else if (orgaoCod === '12000') {
      codUO = '12101';
      descUO = 'Justiça Federal de Primeiro Grau';
    } else if (orgaoCod === '15000') {
      codUO = '15101';
      descUO = 'Tribunal Superior do Trabalho';
    } else if (orgaoCod === '26000') {
      codUO = '26101';
      descUO = 'Ministério da Educação - MEC';
    } else if (orgaoCod === '22000') {
      codUO = '22101';
      descUO = 'Ministério da Agricultura e Pecuária - MAPA';
    } else if (orgaoCod === '24000') {
      codUO = '24201';
      descUO = 'Instituto Nacional de Pesquisas Espaciais - INPE';
    }

    // 2. Derivação de Função e Subfunção
    let codFuncao = '04';
    let descFuncao = 'Administração';
    let codSubfuncao = '122';
    let descSubfuncao = 'Administração Geral';

    const textoAnalise = `${orgaoDesc} ${poTexto}`.toLowerCase();
    if (textoAnalise.includes('educação') || textoAnalise.includes('universidade') || orgaoCod === '26000') {
      codFuncao = '12';
      descFuncao = 'Educação';
      codSubfuncao = '368';
      descSubfuncao = 'Educação Básica e Superior';
    } else if (textoAnalise.includes('saúde') || textoAnalise.includes('hospitalar') || orgaoCod === '36000') {
      codFuncao = '10';
      descFuncao = 'Saúde';
      codSubfuncao = '302';
      descSubfuncao = 'Assistência Hospitalar e Ambulatorial';
    } else if (textoAnalise.includes('agricultura') || textoAnalise.includes('pecuária') || orgaoCod === '22000') {
      codFuncao = '20';
      descFuncao = 'Agricultura';
      codSubfuncao = '608';
      descSubfuncao = 'Promoção da Produção Agropecuária';
    } else if (textoAnalise.includes('incêndio') || textoAnalise.includes('florestal') || textoAnalise.includes('climática') || textoAnalise.includes('adpf') || textoAnalise.includes('amazônia') || orgaoCod === '44000') {
      codFuncao = '18';
      descFuncao = 'Gestão Ambiental';
      codSubfuncao = '541';
      descSubfuncao = 'Preservação e Conservação Ambiental';
    } else if (textoAnalise.includes('segurança pública') || textoAnalise.includes('polícia') || textoAnalise.includes('força nacional') || orgaoCod === '30000') {
      codFuncao = '06';
      descFuncao = 'Segurança Pública';
      codSubfuncao = '181';
      descSubfuncao = 'Policiamento e Defesa da Ordem';
    } else if (textoAnalise.includes('calamidade') || textoAnalise.includes('defesa civil') || orgaoCod === '53000') {
      codFuncao = '08';
      descFuncao = 'Assistência Social';
      codSubfuncao = '244';
      descSubfuncao = 'Proteção e Defesa Civil';
    } else if (textoAnalise.includes('transporte') || textoAnalise.includes('rodovi') || orgaoCod === '39000') {
      codFuncao = '26';
      descFuncao = 'Transporte';
      codSubfuncao = '782';
      descSubfuncao = 'Transporte Rodoviário';
    } else if (textoAnalise.includes('ciência') || textoAnalise.includes('tecnologia') || textoAnalise.includes('inpe') || orgaoCod === '24000') {
      codFuncao = '19';
      descFuncao = 'Ciência e Tecnologia';
      codSubfuncao = '573';
      descSubfuncao = 'Difusão do Conhecimento Científico';
    } else if (['10000', '11000', '12000', '13000', '14000', '15000', '16000', '17000'].includes(orgaoCod)) {
      codFuncao = '02';
      descFuncao = 'Judiciária';
      codSubfuncao = '061';
      descSubfuncao = 'Ação Judiciária';
    } else if (orgaoCod === '29000') {
      codFuncao = '03';
      descFuncao = 'Essencial à Justiça';
      codSubfuncao = '092';
      descSubfuncao = 'Defesa do Interesse Público';
    }

    // 3. Derivação de Programa Orçamentário
    let codPrograma = '5031';
    let tituloPrograma = 'Gestão de Riscos e Enfrentamento de Desastres';
    if (codFuncao === '18') {
      codPrograma = '5019';
      tituloPrograma = 'Proteção e Defesa do Meio Ambiente e Emergência Climática';
    } else if (codFuncao === '12') {
      codPrograma = '5012';
      tituloPrograma = 'Educação de Qualidade e Infraestrutura Escolar';
    } else if (codFuncao === '20') {
      codPrograma = '5011';
      tituloPrograma = 'Fortalecimento da Agropecuária e Segurança Alimentar';
    } else if (codFuncao === '06') {
      codPrograma = '5018';
      tituloPrograma = 'Segurança Pública, Cidadania e Combate ao Crime';
    } else if (codFuncao === '02' || codFuncao === '03') {
      codPrograma = '0035';
      tituloPrograma = 'Prestação Jurisdicional e Defesa de Direitos';
    } else if (codFuncao === '19') {
      codPrograma = '5024';
      tituloPrograma = 'Inovação, Ciência e Tecnologia para o Desenvolvimento';
    }

    // 4. Derivação de Ação Orçamentária
    let codAcao = '21A0';
    let tituloAcao = 'Apoio Emergencial e Resposta a Desastres Naturais';
    if (codFuncao === '18') {
      codAcao = '21E0';
      tituloAcao = 'Ações Emergenciais de Combate a Incêndios Florestais (ADPF 743)';
    } else if (codFuncao === '06') {
      codAcao = '2180';
      tituloAcao = 'Atuação Integrada de Forças de Segurança em Emergências';
    } else if (codFuncao === '12') {
      codAcao = '2160';
      tituloAcao = 'Restauração de Infraestrutura e Apoio a Instituições de Ensino';
    } else if (codFuncao === '20') {
      codAcao = '2130';
      tituloAcao = 'Apoio Emergencial a Produtores e Recuperação Agropecuária';
    } else if (codFuncao === '02' || codFuncao === '03') {
      codAcao = '21J0';
      tituloAcao = 'Manutenção e Restabelecimento dos Serviços Judiciários';
    }

    // 5. Derivação de PO (Plano Orçamentário)
    // Extrai o código do PO (ex: CP10, CP20, MP01, EC10, 0001, etc.)
    const matchCodPO = poTexto.match(/^([A-Z]{2}\d{2}|\d{4})\s*[-–]\s*(.+)$/i);
    const codPO = matchCodPO ? matchCodPO[1].toUpperCase() : (infoMP ? `MP${infoMP.numeroLimpo.slice(-2)}` : 'PO0001');
    const descPO = matchCodPO ? matchCodPO[2] : poTexto;

    // 6. Derivação de GND (Grupo de Natureza de Despesa)
    let codGND = '3';
    let descGND = 'GND 3 - Outras Despesas Correntes (Custeio)';
    if (
      textoAnalise.includes('equipamento') ||
      textoAnalise.includes('edifício') ||
      textoAnalise.includes('sede') ||
      textoAnalise.includes('obras') ||
      textoAnalise.includes('reconstrução') ||
      textoAnalise.includes('investimento') ||
      textoAnalise.includes('aquisição') ||
      textoAnalise.includes('inpe')
    ) {
      codGND = '4';
      descGND = 'GND 4 - Investimentos (Bens de Capital e Infraestrutura)';
    } else if (textoAnalise.includes('pessoal') || textoAnalise.includes('remuneração') || textoAnalise.includes('encargos sociais')) {
      codGND = '1';
      descGND = 'GND 1 - Pessoal e Encargos Sociais';
    } else if (textoAnalise.includes('subvenção') || textoAnalise.includes('financiamento') || textoAnalise.includes('fundo')) {
      codGND = '5';
      descGND = 'GND 5 - Inversões Financeiras';
    }

    // 7. Derivação de Fonte de Recursos
    let codFonte = '100';
    let descFonte = 'Fonte 100 - Recursos Ordinários do Tesouro Nacional';
    if (infoMP?.isReaberta) {
      codFonte = '188';
      descFonte = 'Fonte 188 - Superávit Financeiro de Exercícios Anteriores';
    } else if (codFuncao === '18' || textoAnalise.includes('adpf')) {
      codFonte = '100';
      descFonte = 'Fonte 100 - Recursos Ordinários da União (ADPF 743)';
    } else if (codFuncao === '20') {
      codFonte = '144';
      descFonte = 'Fonte 144 - Títulos da Dívida e Operações Oficiais de Crédito';
    }

    // 10. Identificador de Resultado Primário (RP)
    let valorRP = "2";
    if (colRP !== -1 && colunas[colRP]) {
      const matchRP = colunas[colRP].match(/\d+/);
      valorRP = matchRP ? matchRP[0] : colunas[colRP].trim();
    } else {
      const matchTexto = (poTexto + " " + linhaTexto).match(/\bRP\s*([0-9])\b/i);
      if (matchTexto) {
        valorRP = matchTexto[1];
      } else if (codGND === "1") {
        valorRP = "1"; // Despesa com pessoal e encargos é Primária Obrigatória (RP 1)
      } else {
        valorRP = "2"; // Créditos adicionais discricionários gerais (RP 2)
      }
    }

    items.push({
      anoexercicio: anoExercicio,
      orgao: orgaoCod,
      descricaoorgao: `${orgaoCod} - ${orgaoDesc}`,
      uo: codUO,
      descricaouo: `${codUO} - ${descUO}`,
      funcao: codFuncao,
      descricaofuncao: `${codFuncao} - ${descFuncao}`,
      subfuncao: codSubfuncao,
      descricaosubfuncao: `${codSubfuncao} - ${descSubfuncao}`,
      programa: codPrograma,
      tituloprograma: `${codPrograma} - ${tituloPrograma}`,
      acao: codAcao,
      tituloacao: `${codAcao} - ${tituloAcao}`,
      localizador: "0001",
      descricaolocalizador: "0001 - Nacional",
      po: codPO,
      descricaopo: poTexto,
      plano_interno: infoMP ? `PI${infoMP.numeroLimpo}` : 'PI0001',
      pidescricao: poTexto,
      gnd: codGND,
      descricaognd: descGND,
      fonte: codFonte,
      descricaofonte: descFonte,
      esfera: "10",
      descricaoesfera: "10 - Orçamento Fiscal",
      rp_atual: valorRP,
      origem_credito: "G - Extraordinário",
      tipo_credito: infoMP?.isReaberta ? "Reabertura Extraordinário" : "Extraordinário",
      dotacaoinicial: dotacaoInicial,
      dotacaoatual: dotacaoAtual > 0 ? dotacaoAtual : (dotacaoInicial > 0 ? dotacaoInicial : 0),
      empenhado: empenhado,
      empenholiquidado: liquidado,
      pago: pago,
      rapinscrito: Math.max(0, empenhado - pago),
      rappago: 0,
      rapapagar: Math.max(0, empenhado - pago),
      mp_vinculada: infoMP ? `MPV ${infoMP.numero}/${infoMP.ano}` : undefined,
      mp_identificada_via: 'SIOP_DIRETO',

      // Campos Estruturados do Webservice e Base de Dados do SIOP
      tipoAto: infoMP?.tipoAto || 'MPV',
      numeroAto: infoMP?.numeroLimpo,
      anoAto: infoMP?.ano || anoExercicio,
      chaveCanonicaMp: infoMP?.chaveCanonica || (infoMP ? `MPV-${infoMP.numeroLimpo}-${infoMP.ano}` : undefined),
      codigoTipoCredito: infoMP?.codigoTipoCredito || (infoMP?.isReaberta ? '5' : '4'),
      codigoPlanoOrcamentario: codPO,
      idPlanoOrcamentario: codPO,
      codigoPlanoInterno: infoMP ? `PI${infoMP.numeroLimpo}` : 'PI0001'
    });
  }

  return items;
}

/**
 * Mapeamento oficial dos Identificadores de Resultado Primário (RP) conforme o Manual Técnico de Orçamento (MTO / SOF / SIOP)
 */
export function mapearDescricaoResultadoPrimario(rp: string | number | undefined): string {
  const r = String(rp || "").trim().replace(/[^0-9]/g, "");
  switch (r) {
    case "0":
      return "Financeira";
    case "1":
      return "Primária Obrigatória";
    case "2":
      return "Primária Discricionária (Geral)";
    case "3":
      return "Primária Discricionária (PAC)";
    case "4":
      return "Reserva de Contingência (Primária)";
    case "5":
      return "Reserva de Contingência (Financeira)";
    case "6":
      return "Emendas Individuais (Art. 166, § 9º da CF)";
    case "7":
      return "Emendas de Bancada Estadual (Art. 166, § 12 da CF)";
    case "8":
      return "Emendas de Comissão (Art. 166, § 15 da CF)";
    case "9":
      return "Emendas de Relator-Geral";
    default:
      return rp ? `Resultado Primário ${rp}` : "Primária Discricionária";
  }
}
