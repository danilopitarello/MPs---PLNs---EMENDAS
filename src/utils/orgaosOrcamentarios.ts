/**
 * Tabela e Normalizador Oficial de Órgãos Orçamentários da União (SIOP / LOA)
 * 
 * Permite resolver e padronizar Código e Nome Oficial dos Órgãos Orçamentários,
 * garantindo que a exibição na tabela contenha apenas o nome oficial limpo,
 * enquanto o código permanece armazenado para cruzamento com outras bases.
 */

export interface OrgaoOrcamentarioInfo {
  codigo: string;
  nome: string;
  sigla?: string;
}

// Tabela de Órgãos Orçamentários Oficiais da União
export const TABELA_ORGAOS_ORCAMENTARIOS_OFICIAIS: Record<string, string> = {
  "01000": "Câmara dos Deputados",
  "02000": "Senado Federal",
  "03000": "Tribunal de Contas da União",
  "10000": "Supremo Tribunal Federal",
  "11000": "Superior Tribunal de Justiça",
  "12000": "Justiça Federal",
  "13000": "Justiça Militar da União",
  "14000": "Justiça Eleitoral",
  "15000": "Justiça do Trabalho",
  "16000": "Justiça do Distrito Federal e dos Territórios",
  "20000": "Presidência da República",
  "22000": "Ministério da Agricultura e Pecuária",
  "24000": "Ministério da Ciência, Tecnologia e Inovação",
  "25000": "Ministério da Fazenda",
  "26000": "Ministério da Educação",
  "28000": "Ministério do Trabalho e Emprego",
  "30000": "Ministério da Justiça e Segurança Pública",
  "32000": "Ministério de Minas e Energia",
  "34000": "Ministério Público da União",
  "35000": "Defensoria Pública da União",
  "36000": "Ministério da Saúde",
  "37000": "Ministério do Planejamento e Orçamento",
  "39000": "Ministério dos Transportes",
  "40000": "Ministério da Previdência Social",
  "42000": "Ministério da Cultura",
  "44000": "Ministério do Meio Ambiente e Mudança do Clima",
  "49000": "Ministério do Desenvolvimento, Indústria, Comércio e Serviços",
  "51000": "Ministério das Relações Exteriores",
  "52000": "Ministério da Defesa",
  "53000": "Ministério da Integração e do Desenvolvimento Regional",
  "54000": "Ministério do Turismo",
  "55000": "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome",
  "56000": "Ministério das Cidades",
  "57000": "Ministério das Comunicações",
  "58000": "Ministério do Esporte",
  "60000": "Ministério de Portos e Aeroportos",
  "63000": "Ministério da Gestão e da Inovação em Serviços Públicos",
  "71000": "Encargos Financeiros da União",
  "81000": "Ministério dos Direitos Humanos e da Cidadania",
  "82000": "Ministério dos Povos Indígenas",
  "83000": "Ministério da Igualdade Racial",
  "84000": "Ministério das Mulheres",
};

// Mapeamento de Funções Orçamentárias para o Órgão Setorial Executor Oficial
export const FUNCOES_PARA_ORGAOS: Record<string, { codigo: string; nome: string }> = {
  // 06 - Segurança Pública -> Ministério da Justiça e Segurança Pública
  "06": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },
  "seguranca publica": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },
  "segurança pública": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },

  // 12 - Educação -> Ministério da Educação
  "12": { codigo: "26000", nome: "Ministério da Educação" },
  "educacao": { codigo: "26000", nome: "Ministério da Educação" },
  "educação": { codigo: "26000", nome: "Ministério da Educação" },

  // 10 - Saúde -> Ministério da Saúde
  "10": { codigo: "36000", nome: "Ministério da Saúde" },
  "saude": { codigo: "36000", nome: "Ministério da Saúde" },
  "saúde": { codigo: "36000", nome: "Ministério da Saúde" },

  // 08 - Assistência Social -> Ministério do Desenvolvimento e Assistência Social
  "08": { codigo: "55000", nome: "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome" },
  "assistencia social": { codigo: "55000", nome: "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome" },
  "assistência social": { codigo: "55000", nome: "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome" },

  // 15 / 16 - Urbanismo / Habitação -> Ministério das Cidades
  "15": { codigo: "56000", nome: "Ministério das Cidades" },
  "urbanismo": { codigo: "56000", nome: "Ministério das Cidades" },
  "16": { codigo: "56000", nome: "Ministério das Cidades" },
  "habitacao": { codigo: "56000", nome: "Ministério das Cidades" },
  "habitação": { codigo: "56000", nome: "Ministério das Cidades" },

  // 26 - Transporte -> Ministério dos Transportes
  "26": { codigo: "39000", nome: "Ministério dos Transportes" },
  "transporte": { codigo: "39000", nome: "Ministério dos Transportes" },
  "transportes": { codigo: "39000", nome: "Ministério dos Transportes" },

  // 20 - Agricultura -> Ministério da Agricultura e Pecuária
  "20": { codigo: "22000", nome: "Ministério da Agricultura e Pecuária" },
  "agricultura": { codigo: "22000", nome: "Ministério da Agricultura e Pecuária" },

  // 27 - Desporto e Lazer -> Ministério do Esporte
  "27": { codigo: "58000", nome: "Ministério do Esporte" },
  "desporto e lazer": { codigo: "58000", nome: "Ministério do Esporte" },
  "esporte": { codigo: "58000", nome: "Ministério do Esporte" },

  // 13 - Cultura -> Ministério da Cultura
  "13": { codigo: "42000", nome: "Ministério da Cultura" },
  "cultura": { codigo: "42000", nome: "Ministério da Cultura" },

  // 18 - Gestão Ambiental -> Ministério do Meio Ambiente e Mudança do Clima
  "18": { codigo: "44000", nome: "Ministério do Meio Ambiente e Mudança do Clima" },
  "gestao ambiental": { codigo: "44000", nome: "Ministério do Meio Ambiente e Mudança do Clima" },
  "gestão ambiental": { codigo: "44000", nome: "Ministério do Meio Ambiente e Mudança do Clima" },

  // 19 - Ciência e Tecnologia -> Ministério da Ciência, Tecnologia e Inovação
  "19": { codigo: "24000", nome: "Ministério da Ciência, Tecnologia e Inovação" },
  "ciencia e tecnologia": { codigo: "24000", nome: "Ministério da Ciência, Tecnologia e Inovação" },
  "ciência e tecnologia": { codigo: "24000", nome: "Ministério da Ciência, Tecnologia e Inovação" },

  // 23 - Comércio e Serviços -> Ministério do Turismo ou MDIC
  "23": { codigo: "54000", nome: "Ministério do Turismo" },
  "comercio e servicos": { codigo: "54000", nome: "Ministério do Turismo" },
  "comércio e serviços": { codigo: "54000", nome: "Ministério do Turismo" },
  "turismo": { codigo: "54000", nome: "Ministério do Turismo" },

  // 05 - Defesa Nacional -> Ministério da Defesa
  "05": { codigo: "52000", nome: "Ministério da Defesa" },
  "defesa nacional": { codigo: "52000", nome: "Ministério da Defesa" },

  // 14 - Direitos da Cidadania -> Ministério dos Direitos Humanos
  "14": { codigo: "81000", nome: "Ministério dos Direitos Humanos e da Cidadania" },
  "direitos da cidadania": { codigo: "81000", nome: "Ministério dos Direitos Humanos e da Cidadania" },

  // 17 - Saneamento / Integração -> MIDR
  "17": { codigo: "53000", nome: "Ministério da Integração e do Desenvolvimento Regional" },
  "saneamento": { codigo: "53000", nome: "Ministério da Integração e do Desenvolvimento Regional" },
  "integracao": { codigo: "53000", nome: "Ministério da Integração e do Desenvolvimento Regional" },
  "integração": { codigo: "53000", nome: "Ministério da Integração e do Desenvolvimento Regional" },

  // 04 - Administração -> MGI
  "04": { codigo: "63000", nome: "Ministério da Gestão e da Inovação em Serviços Públicos" },
  "administracao": { codigo: "63000", nome: "Ministério da Gestão e da Inovação em Serviços Públicos" },
  "administração": { codigo: "63000", nome: "Ministério da Gestão e da Inovação em Serviços Públicos" },

  // 09 - Previdência Social -> MPS
  "09": { codigo: "40000", nome: "Ministério da Previdência Social" },
  "previdencia social": { codigo: "40000", nome: "Ministério da Previdência Social" },
  "previdência social": { codigo: "40000", nome: "Ministério da Previdência Social" },

  // 11 - Trabalho -> MTE
  "11": { codigo: "28000", nome: "Ministério do Trabalho e Emprego" },
  "trabalho": { codigo: "28000", nome: "Ministério do Trabalho e Emprego" },

  // 24 - Comunicações -> MCOM
  "24": { codigo: "57000", nome: "Ministério das Comunicações" },
  "comunicacoes": { codigo: "57000", nome: "Ministério das Comunicações" },
  "comunicações": { codigo: "57000", nome: "Ministério das Comunicações" },

  // 25 - Energia -> MME
  "25": { codigo: "32000", nome: "Ministério de Minas e Energia" },
  "energia": { codigo: "32000", nome: "Ministério de Minas e Energia" },

  // 07 - Relações Exteriores -> MRE
  "07": { codigo: "51000", nome: "Ministério das Relações Exteriores" },
  "relacoes exteriores": { codigo: "51000", nome: "Ministério das Relações Exteriores" },
  "relações exteriores": { codigo: "51000", nome: "Ministério das Relações Exteriores" },

  // 03 - Essencial à Justiça -> MJSP
  "03": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },
  "essencial a justica": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },
  "essencial à justiça": { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" },

  // 21 - Organização Agrária -> MDA
  "21": { codigo: "49000", nome: "Ministério do Desenvolvimento Agrário e Agricultura Familiar" },
  "organizacao agraria": { codigo: "49000", nome: "Ministério do Desenvolvimento Agrário e Agricultura Familiar" },
  "organização agrária": { codigo: "49000", nome: "Ministério do Desenvolvimento Agrário e Agricultura Familiar" },

  // 22 - Indústria -> MDIC
  "22": { codigo: "49000", nome: "Ministério do Desenvolvimento, Indústria, Comércio e Serviços" },
  "industria": { codigo: "49000", nome: "Ministério do Desenvolvimento, Indústria, Comércio e Serviços" },
  "indústria": { codigo: "49000", nome: "Ministério do Desenvolvimento, Indústria, Comércio e Serviços" },

  // 28 - Encargos Especiais -> MEF
  "28": { codigo: "71000", nome: "Encargos Financeiros da União" },
  "encargos especiais": { codigo: "71000", nome: "Encargos Financeiros da União" }
};

function normalizarTexto(texto: string): string {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve e padroniza as informações de Órgão Orçamentário da União.
 * Retorna o código e o nome oficial limpo.
 */
export function resolverOrgaoOrcamentario(
  orgaoRaw?: string,
  codigoFuncaoRaw?: string,
  nomeFuncaoRaw?: string,
  nomeSubfuncaoRaw?: string,
  nomeAcaoRaw?: string,
  codigoAcaoRaw?: string,
  nomeProgramaRaw?: string
): OrgaoOrcamentarioInfo {
  const raw = (orgaoRaw || "").trim();

  // Se o órgão passado for "Supremo Tribunal Federal", "STF" ou "10000", mas a função NÃO for Judiciária ("02"),
  // sabemos com certeza que foi uma atribuição errônea prévia da base, então descartamos para resolver pelo contexto real!
  const codFuncaoLimpo = (codigoFuncaoRaw || "").trim().padStart(2, "0");
  const ehErroSTF = (raw.includes("10000") || normalizarTexto(raw).includes("supremo tribunal federal") || raw.toUpperCase() === "STF") &&
    codFuncaoLimpo !== "02";

  if (!ehErroSTF && raw) {
    // 1. Caso venha no padrão "53000 - Ministério da Integração..." ou "[53000] Ministério..."
    const matchCodigoPrefix = raw.match(/^\[?(\d{4,5})\]?\s*[-–:]\s*(.+)$/);
    if (matchCodigoPrefix) {
      const cod = matchCodigoPrefix[1].padStart(5, "0");
      const nomeOficial = TABELA_ORGAOS_ORCAMENTARIOS_OFICIAIS[cod] || matchCodigoPrefix[2].trim();
      return {
        codigo: cod,
        nome: nomeOficial
      };
    }

    // 2. Caso seja apenas o código numérico (ex: "26000")
    if (/^\d{4,5}$/.test(raw)) {
      const cod = raw.padStart(5, "0");
      if (TABELA_ORGAOS_ORCAMENTARIOS_OFICIAIS[cod]) {
        return {
          codigo: cod,
          nome: TABELA_ORGAOS_ORCAMENTARIOS_OFICIAIS[cod]
        };
      }
    }

    // 3. Caso contenha "Ministério / Área de ..." ou similar
    let textoParaAnalise = raw;
    if (raw.toLowerCase().includes("ministério / área de") || raw.toLowerCase().includes("ministerio / area de")) {
      textoParaAnalise = raw.replace(/minist[eé]rio\s*\/\s*[aá]rea\s*de\s*/i, "").trim();
    }

    // 4. Busca direta pelo nome exato ou similar na tabela de órgãos oficiais (MUITO IMPORTANTE: rawNorm DEVE ter pelo menos 4 caracteres!)
    const rawNorm = normalizarTexto(textoParaAnalise);
    if (rawNorm && rawNorm.length >= 4) {
      for (const [cod, nome] of Object.entries(TABELA_ORGAOS_ORCAMENTARIOS_OFICIAIS)) {
        const nomeNorm = normalizarTexto(nome);
        if (rawNorm === nomeNorm || (rawNorm.length >= 6 && (rawNorm.includes(nomeNorm) || nomeNorm.includes(rawNorm)))) {
          return { codigo: cod, nome };
        }
      }
    }

    // 5. Se o próprio raw bater com alguma função conhecida
    if (rawNorm && FUNCOES_PARA_ORGAOS[rawNorm]) {
      return FUNCOES_PARA_ORGAOS[rawNorm];
    }
  }

  // 6. Resolução por Código de Função Orçamentária
  if (codigoFuncaoRaw) {
    const codF = codigoFuncaoRaw.trim().padStart(2, "0");
    if (codF === "28") {
      return { codigo: "71000", nome: "Encargos Financeiros da União" };
    }
    if (codF === "23" && nomeSubfuncaoRaw && normalizarTexto(nomeSubfuncaoRaw).includes("turismo")) {
      return { codigo: "54000", nome: "Ministério do Turismo" };
    }
    if (codF === "10") {
      return { codigo: "36000", nome: "Ministério da Saúde" };
    }
    if (FUNCOES_PARA_ORGAOS[codF]) {
      return FUNCOES_PARA_ORGAOS[codF];
    }
  }

  // 7. Resolução por Nome de Função Orçamentária
  if (nomeFuncaoRaw) {
    const nomeFuncaoNorm = normalizarTexto(nomeFuncaoRaw);
    if (FUNCOES_PARA_ORGAOS[nomeFuncaoNorm]) {
      return FUNCOES_PARA_ORGAOS[nomeFuncaoNorm];
    }
    for (const [chave, info] of Object.entries(FUNCOES_PARA_ORGAOS)) {
      if (chave.length > 2 && (nomeFuncaoNorm.includes(chave) || chave.includes(nomeFuncaoNorm))) {
        return info;
      }
    }
  }

  // 8. Resolução por Ação Orçamentária / Código de Ação
  const acaoNorm = normalizarTexto(`${codigoAcaoRaw || ""} ${nomeAcaoRaw || ""}`);
  if (acaoNorm) {
    if (acaoNorm.includes("0ec2") || acaoNorm.includes("transferencias especiais")) {
      return { codigo: "71000", nome: "Encargos Financeiros da União" };
    }
    if (acaoNorm.includes("codevasf") || acaoNorm.includes("integracao regional") || acaoNorm.includes("desenvolvimento regional") || acaoNorm.includes("defesa civil") || acaoNorm.includes("midr")) {
      return { codigo: "53000", nome: "Ministério da Integração e do Desenvolvimento Regional" };
    }
    if (acaoNorm.includes("2e89") || acaoNorm.includes("2e90") || acaoNorm.includes("atencao primaria") || acaoNorm.includes("saude") || acaoNorm.includes("sus") || acaoNorm.includes("hospitalar")) {
      return { codigo: "36000", nome: "Ministério da Saúde" };
    }
    if (acaoNorm.includes("20jp") || acaoNorm.includes("esporte") || acaoNorm.includes("desporto")) {
      return { codigo: "58000", nome: "Ministério do Esporte" };
    }
    if (acaoNorm.includes("2726") || acaoNorm.includes("2723") || acaoNorm.includes("policiamento") || acaoNorm.includes("trafico") || acaoNorm.includes("seguranca publica")) {
      return { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" };
    }
    if (acaoNorm.includes("2798") || acaoNorm.includes("219g") || acaoNorm.includes("21fr") || acaoNorm.includes("suas") || acaoNorm.includes("assistencia social") || acaoNorm.includes("seguranca alimentar")) {
      return { codigo: "55000", nome: "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome" };
    }
    if (acaoNorm.includes("20zf") || acaoNorm.includes("cultura")) {
      return { codigo: "42000", nome: "Ministério da Cultura" };
    }
    if (acaoNorm.includes("20y6") || acaoNorm.includes("agropecuaria") || acaoNorm.includes("agricultura")) {
      return { codigo: "22000", nome: "Ministério da Agricultura e Pecuária" };
    }
    if (acaoNorm.includes("21c9") || acaoNorm.includes("saneamento")) {
      return { codigo: "56000", nome: "Ministério das Cidades" };
    }
    if (acaoNorm.includes("educacao") || acaoNorm.includes("escola") || acaoNorm.includes("universidade") || acaoNorm.includes("if")) {
      return { codigo: "26000", nome: "Ministério da Educação" };
    }
    if (acaoNorm.includes("turismo")) {
      return { codigo: "54000", nome: "Ministério do Turismo" };
    }
    if (acaoNorm.includes("rodovia") || acaoNorm.includes("dnit") || acaoNorm.includes("transporte")) {
      return { codigo: "39000", nome: "Ministério dos Transportes" };
    }
  }

  // 9. Resolução por Programa Orçamentário
  if (nomeProgramaRaw) {
    const progNorm = normalizarTexto(nomeProgramaRaw);
    if (progNorm.includes("saude") || progNorm.includes("sus")) {
      return { codigo: "36000", nome: "Ministério da Saúde" };
    }
    if (progNorm.includes("educacao")) {
      return { codigo: "26000", nome: "Ministério da Educação" };
    }
    if (progNorm.includes("seguranca publica")) {
      return { codigo: "30000", nome: "Ministério da Justiça e Segurança Pública" };
    }
    if (progNorm.includes("assistencia social") || progNorm.includes("combate a fome")) {
      return { codigo: "55000", nome: "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome" };
    }
    if (progNorm.includes("esporte")) {
      return { codigo: "58000", nome: "Ministério do Esporte" };
    }
  }

  // Caso padrão se nenhum for detectado: mantém o nome limpo sem o prefixo "Ministério / Área de"
  const nomeLimpo = raw.replace(/^Minist[eé]rio\s*\/\s*[AÁ]rea\s*de\s*/i, "").trim();
  const nomeLimpoNorm = normalizarTexto(nomeLimpo);
  if (nomeLimpo && nomeLimpoNorm !== "supremo tribunal federal" && nomeLimpoNorm !== "stf" && !nomeLimpo.includes("10000")) {
    return {
      codigo: "00000",
      nome: nomeLimpo
    };
  }

  return {
    codigo: "36000",
    nome: "Ministério da Saúde"
  };
}
