/**
 * PLNNormalizerValidator: Normalização, classificação temática e validação financeira determinística.
 * Realiza a conciliação estrita entre valores propostos e alocações por unidade orçamentária.
 * Zero dependência de modelos de IA.
 */

import { 
  PLNRegistro, 
  PLNDestinacao, 
  PLNStatusNormalizado, 
  PLNTipoProposicao, 
  PLNTipoCredito, 
  PLNValidationStatus 
} from "../../src/types/pln";
import { SenateBudgetClient } from "./senateBudgetClient";

export class PLNNormalizerValidator {
  /**
   * Normaliza o tipo de proposição e tipo de crédito adicional a partir da ementa e dados do Senado.
   */
  public static classificarProposicao(ementa: string, descricaoSubtipo?: string): {
    tipoProposicao: PLNTipoProposicao;
    tipoCredito: PLNTipoCredito;
  } {
    const texto = (ementa + " " + (descricaoSubtipo || "")).toLowerCase();

    // 1. LDO e LOA
    if (texto.includes("estima a receita e fixa a despesa") || texto.includes("orçamento fiscal e da seguridade") && texto.includes("exercício financeiro")) {
      return { tipoProposicao: "LOA", tipoCredito: "Não Aplicável" };
    }
    if (texto.includes("diretrizes orçamentárias") || texto.includes("diretrizes para a elaboração")) {
      if (texto.includes("altera a lei") || texto.includes("altera dispositivo")) {
        return { tipoProposicao: "Alteração da LDO", tipoCredito: "Não Aplicável" };
      }
      return { tipoProposicao: "LDO", tipoCredito: "Não Aplicável" };
    }

    // 2. Créditos Adicionais
    if (texto.includes("crédito suplementar") || texto.includes("credito suplementar")) {
      return { tipoProposicao: "Crédito Adicional", tipoCredito: "Suplementar" };
    }
    if (texto.includes("crédito especial") || texto.includes("credito especial")) {
      return { tipoProposicao: "Crédito Adicional", tipoCredito: "Especial" };
    }
    if (texto.includes("crédito extraordinário") || texto.includes("credito extraordinario")) {
      return { tipoProposicao: "Crédito Adicional", tipoCredito: "Extraordinário" };
    }

    if (texto.includes("abre crédito") || texto.includes("abre credito")) {
      return { tipoProposicao: "Crédito Adicional", tipoCredito: "Não Identificado" };
    }

    return { tipoProposicao: "Outros", tipoCredito: "Não Aplicável" };
  }

  /**
   * Deriva o status legislativo normalizado e os marcos formais independentes
   * (aprovadoCMO, aprovadoCongresso, convertidoLei).
   */
  public static classificarSituacao(statusBruto: string, tramitacoes: any[] = []): {
    statusNormalizado: PLNStatusNormalizado;
    aprovadoCMO: boolean;
    aprovadoCongresso: boolean;
    convertidoLei: boolean;
    normaResultante: string | null;
  } {
    const statusLimpo = (statusBruto || "").toUpperCase();
    const textoTramitacoes = tramitacoes
      .map(t => [t.DescricaoHistorico, t.descricao, t.descricaoTramitacao, t.descricaoSituacao, t.despacho].filter(Boolean).join(" "))
      .join(" ")
      .toUpperCase();
    const todoTexto = `${statusLimpo} ${textoTramitacoes}`;

    // Detecção de norma jurídica resultante (formatos Senado e Câmara)
    let normaResultante: string | null = null;
    const matchLei =
      todoTexto.match(/LEI\s+N[º°.]*\s*([0-9.]+(?:[\/-][0-9]+)?)/i) ||
      todoTexto.match(/LEI\s+ORDIN[ÁA]RIA\s+(?:N[º°.]*\s*)?([0-9.]+(?:[\/-][0-9]+)?)/i);
    if (matchLei) {
      const rawNum = matchLei[1];
      const [numParte, anoParte] = rawNum.split(/[\/-]/);
      const numDigitos = numParte.replace(/\D/g, "");
      const numFormatado =
        numDigitos.length >= 4
          ? `${numDigitos.slice(0, -3)}.${numDigitos.slice(-3)}`
          : numParte;
      normaResultante = anoParte ? `Lei nº ${numFormatado}/${anoParte}` : `Lei nº ${numFormatado}`;
    }

    // Marco 3: Convertido em Lei / Sancionado / Promulgado
    const convertidoLei =
      /TRANSFORMAD[OA]\s+EM\s+NORMA\s+JUR[ÍI]DICA/.test(todoTexto) ||
      /TRANSFORMAD[OA]\s+EM\s+LEI/.test(todoTexto) ||
      /TRANSFORMAD[OA]\s+NA\s+LEI/.test(todoTexto) ||
      /CONVERTID[OA]\s+EM\s+LEI/.test(todoTexto) ||
      /SANCIONAD[OA]/.test(todoTexto) ||
      /PROMULGAD[OA]/.test(todoTexto) ||
      normaResultante !== null;

    // Marco 2: Aprovado pelo Congresso Nacional
    const aprovadoCongresso = convertidoLei ||
      todoTexto.includes("APROVADA PELO CONGRESSO") ||
      todoTexto.includes("APROVADO PELO CONGRESSO") ||
      todoTexto.includes("APROVADO O PROJETO") ||
      (todoTexto.includes("SESSÃO CONJUNTA") && todoTexto.includes("APROVAD")) ||
      todoTexto.includes("ENVIADA À SANÇÃO") ||
      todoTexto.includes("ENVIADO À SANÇÃO") ||
      todoTexto.includes("REMETIDA À SANÇÃO") ||
      todoTexto.includes("REMETIDO À SANÇÃO");

    // Marco 1: Parecer Aprovado na CMO / Matéria pronta com relatório ou incluída na Ordem do Dia do Plenário
    const aprovadoCMO = aprovadoCongresso ||
      todoTexto.includes("APROVADO O RELATÓRIO NA CMO") ||
      todoTexto.includes("O RELATÓRIO FOI APROVADO") ||
      todoTexto.includes("O RELATORIO FOI APROVADO") ||
      (todoTexto.includes("CMO") && /APROVOU,?\s+O\s+RELAT[ÓO]RIO/.test(todoTexto)) ||
      todoTexto.includes("PARECER DA CMO APROVADO") ||
      todoTexto.includes("APROVADO O PARECER NA CMO") ||
      todoTexto.includes("APROVADO PARECER NA COMISSÃO") ||
      todoTexto.includes("APROVADO O PARECER") ||
      todoTexto.includes("APROVADO PARECER") ||
      todoTexto.includes("PARECER APROVADO") ||
      todoTexto.includes("APRVPAR") ||
      todoTexto.includes("APROVADO COM SUBSTITUTIVO NA CMO") ||
      todoTexto.includes("ENVIADA AO CONGRESSO NACIONAL") ||
      todoTexto.includes("PRONTA PARA A PAUTA DO CONGRESSO") ||
      todoTexto.includes("INCLUÍDA EM ORDEM DO DIA") ||
      todoTexto.includes("INCLUIDA EM ORDEM DO DIA") ||
      todoTexto.includes("INCLUÍDA NA ORDEM DO DIA") ||
      todoTexto.includes("INCLUIDA NA ORDEM DO DIA") ||
      todoTexto.includes("INCLUÍDO NA ORDEM DO DIA") ||
      todoTexto.includes("INCLUIDO NA ORDEM DO DIA") ||
      todoTexto.includes("ORDEM DO DIA") ||
      todoTexto.includes("INCLOD") ||
      todoTexto.includes("PRONTO PARA DELIBERAÇÃO DO PLENÁRIO") ||
      todoTexto.includes("PRONTO PARA DELIBERAÇÃO");

    // Rejeição ou Arquivamento
    if (todoTexto.includes("REJEITAD") || todoTexto.includes("PREJUDICAD")) {
      return {
        statusNormalizado: "REJEITADO",
        aprovadoCMO,
        aprovadoCongresso: false,
        convertidoLei: false,
        normaResultante: null
      };
    }

    if (todoTexto.includes("ARQUIVAD") || todoTexto.includes("DEVOLVID")) {
      return {
        statusNormalizado: "ARQUIVADO",
        aprovadoCMO,
        aprovadoCongresso,
        convertidoLei,
        normaResultante
      };
    }

    // Derivação da Situação Principal
    let statusNormalizado: PLNStatusNormalizado = "EM_TRAMITACAO_CMO";
    if (convertidoLei) {
      statusNormalizado = "CONVERTIDO_LEI";
    } else if (aprovadoCongresso) {
      statusNormalizado = "APROVADO_CONGRESSO";
    } else if (
      todoTexto.includes("ORDEM DO DIA") || 
      todoTexto.includes("INCLOD") || 
      todoTexto.includes("PRONTO PARA DELIBERAÇÃO")
    ) {
      statusNormalizado = "PRONTO_PLENARIO";
    } else if (aprovadoCMO) {
      statusNormalizado = "PARECER_APROVADO_CMO";
    } else if (todoTexto.includes("AGUARDANDO DESPACHO") || todoTexto.includes("APRESENTADA")) {
      statusNormalizado = "APRESENTADO";
    }

    return {
      statusNormalizado,
      aprovadoCMO,
      aprovadoCongresso,
      convertidoLei,
      normaResultante
    };
  }

  /**
   * Extrai o valor monetário total contido na ementa do PLN, caso não esteja explícito na proposta.
   */
  public static extrairValorTotalDaEmenta(ementa: string): string | null {
    if (!ementa) return null;
    
    // Procura por padrão monetário brasileiro: R$ 115.000.000,00 ou no valor de R$ ...
    const match = ementa.match(/R\$\s*([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]{2})?)/i);
    if (match && match[1]) {
      return SenateBudgetClient.converterValorParaCentavos(match[1]);
    }

    // Padrão de texto com escala: "R$ 115 milhões" ou "185 bilhões"
    const matchEscala = ementa.match(/R\$\s*([0-9,.]+)\s*(milh[oõ]es|bilh[oõ]es|mil)/i);
    if (matchEscala) {
      const numBase = parseFloat(matchEscala[1].replace(/\./g, "").replace(",", "."));
      const escala = matchEscala[2].toLowerCase();
      let fator = 1;
      if (escala.startsWith("milh")) fator = 1_000_000;
      else if (escala.startsWith("bilh")) fator = 1_000_000_000;
      else if (escala === "mil") fator = 1_000;
      return (BigInt(Math.round(numBase * fator)) * BigInt(100)).toString();
    }

    return null;
  }

  /**
   * Classifica deterministicamente os temas funcionais com base nos órgãos, UOs e ementa.
   */
  public static classificarTemas(ementa: string, orgaos: string[] = [], uos: string[] = []): string[] {
    const temas = new Set<string>();
    const texto = (ementa + " " + orgaos.join(" ") + " " + uos.join(" ")).toLowerCase();

    if (texto.includes("saúde") || texto.includes("saude") || texto.includes("sus") || texto.includes("hospital")) {
      temas.add("Saúde");
    }
    if (texto.includes("educação") || texto.includes("educacao") || texto.includes("fnde") || texto.includes("universidade") || texto.includes("instituto federal") || texto.includes("ensino")) {
      temas.add("Educação");
    }
    if (texto.includes("segurança pública") || texto.includes("seguranca publica") || texto.includes("penitenciário") || texto.includes("polícia") || texto.includes("justiça")) {
      temas.add("Segurança Pública");
    }
    if (texto.includes("previdência") || texto.includes("previdencia") || texto.includes("inss") || texto.includes("regime geral")) {
      temas.add("Previdência Social");
    }
    if (texto.includes("assistência social") || texto.includes("assistencia social") || texto.includes("combate à fome") || texto.includes("família") || texto.includes("bolsa família")) {
      temas.add("Assistência Social");
    }
    if (texto.includes("transporte") || texto.includes("rodovia") || texto.includes("ferrovia") || texto.includes("infraestrutura") || texto.includes("dnit")) {
      temas.add("Transportes & Infraestrutura");
    }
    if (texto.includes("agricultura") || texto.includes("pecuária") || texto.includes("abastecimento") || texto.includes("conab") || texto.includes("incra") || texto.includes("agrário")) {
      temas.add("Agricultura & Desenvolvimento Agrário");
    }
    if (texto.includes("ciência") || texto.includes("tecnologia") || texto.includes("inovação") || texto.includes("pesquisa") || texto.includes("cnpq")) {
      temas.add("Ciência & Tecnologia");
    }
    if (texto.includes("meio ambiente") || texto.includes("mudança do clima") || texto.includes("ibama") || texto.includes("icmbio") || texto.includes("florestal")) {
      temas.add("Meio Ambiente");
    }
    if (texto.includes("fazenda") || texto.includes("planejamento") || texto.includes("orçamento") || texto.includes("encargos financeiros") || texto.includes("operações oficiais de crédito")) {
      temas.add("Economia & Fazenda");
    }
    if (texto.includes("cidades") || texto.includes("desenvolvimento regional") || texto.includes("saneamento") || texto.includes("habitação")) {
      temas.add("Desenvolvimento Regional & Cidades");
    }

    if (temas.size === 0) {
      temas.add("Administração Pública & Outros");
    }

    return Array.from(temas);
  }

  /**
   * Executa a conciliação financeira matemática e valida a integridade do PLN.
   */
  public static conciliarEValidarPLN(
    valorTotalCentavos: string | null,
    destinacoes: PLNDestinacao[],
    tipoProposicao: PLNTipoProposicao
  ): {
    validationStatus: PLNValidationStatus;
    totalAplicacaoCentavos: string;
    totalCancelamentoCentavos: string;
  } {
    // LOA e LDO não possuem conciliação direta de créditos pontuais
    if (tipoProposicao === "LDO" || tipoProposicao === "LOA" || tipoProposicao === "Alteração da LDO" || tipoProposicao === "Alteração da LOA") {
      return {
        validationStatus: "VALIDADO",
        totalAplicacaoCentavos: "0",
        totalCancelamentoCentavos: "0"
      };
    }

    if (!destinacoes || destinacoes.length === 0) {
      return {
        validationStatus: "SEM_DISCRIMINACAO",
        totalAplicacaoCentavos: "0",
        totalCancelamentoCentavos: "0"
      };
    }

    let somaAplicacao = BigInt(0);
    let somaCancelamento = BigInt(0);

    for (const d of destinacoes) {
      const centavos = BigInt(d.valorCentavos || "0");
      if (d.tipoMovimento === "CANCELAMENTO") {
        somaCancelamento += centavos;
      } else {
        somaAplicacao += centavos;
      }
    }

    const totalAplicacaoStr = somaAplicacao.toString();
    const totalCancelamentoStr = somaCancelamento.toString();

    // Se o valor total proposto foi informado, deve bater exatamente com a soma de aplicação
    if (valorTotalCentavos && valorTotalCentavos !== "0") {
      const valorTotal = BigInt(valorTotalCentavos);
      if (somaAplicacao !== valorTotal) {
        return {
          validationStatus: "DIVERGENCIA_VALORES",
          totalAplicacaoCentavos: totalAplicacaoStr,
          totalCancelamentoCentavos: totalCancelamentoStr
        };
      }
    }

    return {
      validationStatus: "VALIDADO",
      totalAplicacaoCentavos: totalAplicacaoStr,
      totalCancelamentoCentavos: totalCancelamentoStr
    };
  }

  /**
   * Extração determinística baseada na especificação técnica (Art. 1º / texto da lei):
   * Busca no trecho do Art. 1º ou no texto geral o padrão monetário em Reais após "R$".
   */
  public static extrairValorDaLeiHtml(textoOuHtml: string): string | null {
    if (!textoOuHtml) return null;

    // 1. Tenta isolar especificamente a menção ao Art. 1º se presente
    const idxArt1 = textoOuHtml.search(/Art\.\s*1[º°o]/i);
    let trechoBusca = textoOuHtml;
    if (idxArt1 !== -1) {
      trechoBusca = textoOuHtml.slice(idxArt1);
    }

    // 2. Localiza o primeiro "R$" no trecho (ou no texto completo caso Art. 1º não tenha R$)
    let idxRs = trechoBusca.indexOf("R$");
    if (idxRs === -1) {
      idxRs = textoOuHtml.indexOf("R$");
      if (idxRs === -1) return null;
      trechoBusca = textoOuHtml.slice(idxRs + 2);
    } else {
      trechoBusca = trechoBusca.slice(idxRs + 2);
    }

    // 3. Copia todos os números posteriores ao "R$" até os dois números após a vírgula
    const match = trechoBusca.match(/^\s*([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]{2})?)/);
    if (match && match[1]) {
      return SenateBudgetClient.converterValorParaCentavos(match[1]);
    }

    const matchGeral = trechoBusca.match(/([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]{2})?)/);
    if (matchGeral && matchGeral[1]) {
      return SenateBudgetClient.converterValorParaCentavos(matchGeral[1]);
    }

    return null;
  }

  /**
   * Realiza o cálculo comparativo entre o valor original e o valor final (conforme Seção 3 da especificação técnica).
   */
  public static calcularComparativoValores(valorOriginalCentavos: string, valorFinalCentavos: string) {
    const orig = BigInt(valorOriginalCentavos.replace(/\D/g, "") || "0");
    const fin = BigInt(valorFinalCentavos.replace(/\D/g, "") || "0");
    const diff = fin >= orig ? fin - orig : orig - fin;
    const diferencaAbsolutaFloat = Number(diff) / 100;
    const origFloat = Number(orig) / 100;
    const variacaoPercentual = origFloat > 0 ? (Number(fin - orig) / Number(orig)) * 100 : 0;
    return {
      diferencaAbsolutaCentavos: diff.toString(),
      diferencaAbsolutaFloat,
      variacaoPercentual: Number(variacaoPercentual.toFixed(2))
    };
  }
}
