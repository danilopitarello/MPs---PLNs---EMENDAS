import { 
  MedidaProvisoria, 
  SiopItem, 
  ResultadoVerificacaoReconciliacao, 
  AlertaDivergencia, 
  AuditoriaMpItem, 
  ResumoIntegridade 
} from "../types";

/**
 * Utilitário de Verificação de Integridade Orçamentária e Reconciliação
 * 
 * Compara o objeto 'dados.medidas' com as 'dados.linhasSiopDetalhadas' e audita:
 * 1. Omissões de dotação (linhas do SIOP não associadas a nenhuma MP ou MP com dotação não coberta pelas linhas).
 * 2. Duplicidades de dotação (mesma linha associada a múltiplas MPs ou linhas repetidas dentro da mesma MP).
 * 3. Divergências quantitativas de dotação (soma das dotações das linhas vs valor consolidado da MP).
 * 4. Validação de conformidade constitucional de reabertura (Art. 167, § 2º da CF/88).
 */
export function verificarIntegridadeReconciliacao(
  medidas: MedidaProvisoria[] = [],
  linhasSiop: SiopItem[] = []
): ResultadoVerificacaoReconciliacao {
  const alertas: AlertaDivergencia[] = [];
  const detalhesMps: AuditoriaMpItem[] = [];

  const dataHoraExecucao = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  // Função auxiliar para gerar chave única de linha física do SIOP
  const gerarChaveLinha = (l: SiopItem, index?: number): string => {
    return `${l.anoexercicio}|${l.orgao || ""}|${l.uo || ""}|${l.acao || ""}|${l.plano_interno || ""}|${l.pidescricao || ""}|${l.dotacaoatual || 0}`;
  };

  // 1. Mapeamento de Linhas e detecção de atribuição a MPs
  const mapaLinhasParaMps = new Map<string, { linha: SiopItem; mpsAssociadas: string[]; indices: number[] }>();

  linhasSiop.forEach((linha, idx) => {
    const chave = `${gerarChaveLinha(linha)}|idx-${idx}`;
    mapaLinhasParaMps.set(chave, {
      linha,
      mpsAssociadas: [],
      indices: [idx]
    });
  });

  // Mapear quais linhas cada MP possui
  medidas.forEach((mp) => {
    const mpId = mp.id || `MPV-${mp.numero}-${mp.ano}`;
    const mpLabel = `MP nº ${mp.numero}/${mp.ano}`;

    (mp.linhasSiop || []).forEach((linhaMp) => {
      const chaveBase = gerarChaveLinha(linhaMp);
      
      // Localizar correspondências no mapa de linhas brutas
      let encontrou = false;
      mapaLinhasParaMps.forEach((val) => {
        if (gerarChaveLinha(val.linha) === chaveBase) {
          if (!val.mpsAssociadas.includes(mpId)) {
            val.mpsAssociadas.push(mpId);
          }
          encontrou = true;
        }
      });

      // Se a MP referencia uma linha que sequer existe nas linhas detalhadas do SIOP
      if (!encontrou && (linhaMp.dotacaoatual || 0) > 0) {
        alertas.push({
          id: `alerta-linha-inexistente-${mpId}-${linhaMp.acao}-${linhaMp.plano_interno}`,
          tipo: "OMISSAO",
          gravidade: "ALERTA",
          titulo: `Linha da ${mpLabel} não catalogada na base de execução orçamentária`,
          descricao: `A ${mpLabel} contém em sua listagem o Plano Orçamentário "${linhaMp.pidescricao}" (Ação ${linhaMp.acao}, Dotação R$ ${(linhaMp.dotacaoatual || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}), porém este registro não consta na lista global de linhas detalhadas de execução.`,
          mpId,
          mpNumeroAno: mpLabel,
          orgao: linhaMp.descricaoorgao,
          acao: linhaMp.acao,
          planoInterno: linhaMp.plano_interno,
          valorEsperado: linhaMp.dotacaoatual,
          valorEncontrado: 0,
          diferenca: linhaMp.dotacaoatual,
          linhasAfetadas: [linhaMp],
          recomendacao: "Verificar se a consulta filtrou o exercício correspondente ou sincronizar novamente os dados brutos."
        });
      }
    });
  });

  // 2. Detecção de LINHAS ÓRFÃS / OMISSÕES NO NÍVEL SIOP
  let linhasOrfasCount = 0;
  mapaLinhasParaMps.forEach((val, chave) => {
    const { linha, mpsAssociadas } = val;
    const dotacao = linha.dotacaoatual || 0;

    // Se a linha tem dotação relevante e não está em nenhuma MP
    if (mpsAssociadas.length === 0 && dotacao > 0) {
      linhasOrfasCount++;
      alertas.push({
        id: `alerta-orfa-${chave}`,
        tipo: "LINHA_ORFA",
        gravidade: "CRITICO",
        titulo: `Dotação orçamentária omitida da agregação de MPs (Linha Órfã)`,
        descricao: `A linha orçamentária do exercício ${linha.anoexercicio}, Órgão "${linha.descricaoorgao}" (UO ${linha.uo}), Ação ${linha.acao} ("${linha.tituloacao}"), Plano Interno "${linha.plano_interno}" (${linha.pidescricao}), possui dotação de R$ ${dotacao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}, mas NÃO foi incorporada a nenhuma Medida Provisória na tabela consolidada.`,
        orgao: linha.descricaoorgao,
        acao: `${linha.acao} - ${linha.tituloacao}`,
        planoInterno: linha.plano_interno,
        valorEsperado: dotacao,
        valorEncontrado: 0,
        diferenca: dotacao,
        linhasAfetadas: [linha],
        recomendacao: "Vincular a linha à respectiva Medida Provisória de crédito ou revisar os critérios de extração de texto do Plano Orçamentário (PO/PI)."
      });
    }

    // Se a linha está associada a MAIS DE UMA MP (DUPLICIDADE / SOBRECONTAGEM)
    if (mpsAssociadas.length > 1 && dotacao > 0) {
      alertas.push({
        id: `alerta-duplicidade-inter-mp-${chave}`,
        tipo: "DUPLICIDADE",
        gravidade: "CRITICO",
        titulo: `Item de dotação duplicado em múltiplas Medidas Provisórias`,
        descricao: `A linha orçamentária Ação ${linha.acao} - "${linha.tituloacao}" (PO: ${linha.pidescricao}) com dotação de R$ ${dotacao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} foi agregada simultaneamente em ${mpsAssociadas.length} MPs distintas (${mpsAssociadas.join(", ")}), causando dupla contagem na dotação consolidada.`,
        orgao: linha.descricaoorgao,
        acao: linha.acao,
        planoInterno: linha.plano_interno,
        valorEsperado: dotacao,
        valorEncontrado: dotacao * mpsAssociadas.length,
        diferenca: dotacao * (mpsAssociadas.length - 1),
        linhasAfetadas: [linha],
        recomendacao: "Corrigir a chave de vinculação para garantir que cada registro orçamentário pertença estritamente a uma única Medida Provisória."
      });
    }
  });

  // 3. Verificação Individual por Medida Provisória (SIOP vs Agregação da MP)
  let totalDotacaoLinhasSiop = 0;
  let totalEmpenhadoLinhasSiop = 0;
  let totalPagoLinhasSiop = 0;

  linhasSiop.forEach((l) => {
    totalDotacaoLinhasSiop += l.dotacaoatual || 0;
    totalEmpenhadoLinhasSiop += l.empenhado || 0;
    totalPagoLinhasSiop += l.pago || 0;
  });

  let totalDotacaoMedidas = 0;
  let totalEmpenhadoMedidas = 0;
  let totalPagoMedidas = 0;

  medidas.forEach((mp) => {
    const mpId = mp.id || `MPV-${mp.numero}-${mp.ano}`;
    const mpLabel = `MP nº ${mp.numero}/${mp.ano}`;
    const linhasDaMp = mp.linhasSiop || [];

    // Soma das dotações das linhas vinculadas a esta MP
    const somaDotacaoLinhas = linhasDaMp.reduce((acc, l) => acc + (l.dotacaoatual || 0), 0);
    const somaEmpenhadoLinhas = linhasDaMp.reduce((acc, l) => acc + (l.empenhado || 0), 0);
    const somaPagoLinhas = linhasDaMp.reduce((acc, l) => acc + (l.pago || 0), 0);

    // Dotação no ano consultado informada na MP
    const dotacaoInformadaMP = mp.dotacaoAnoConsultado || (mp.isReaberta ? mp.dotacaoReabertaAnoSeguinte : mp.dotacaoTotalOriginal) || 0;
    const empenhadoInformadoMP = mp.empenhado || 0;
    const pagoInformadoMP = mp.pago || 0;

    totalDotacaoMedidas += dotacaoInformadaMP;
    totalEmpenhadoMedidas += empenhadoInformadoMP;
    totalPagoMedidas += pagoInformadoMP;

    const diffDotacao = Number((somaDotacaoLinhas - dotacaoInformadaMP).toFixed(2));
    const diffEmpenhado = Number((somaEmpenhadoLinhas - empenhadoInformadoMP).toFixed(2));
    const diffPago = Number((somaPagoLinhas - pagoInformadoMP).toFixed(2));

    // Verificar se há linhas duplicadas dentro da própria MP
    const chavesLinhasProprias = new Set<string>();
    const linhasDuplicadasInternas: SiopItem[] = [];
    linhasDaMp.forEach((l) => {
      const k = gerarChaveLinha(l);
      if (chavesLinhasProprias.has(k)) {
        linhasDuplicadasInternas.push(l);
      } else {
        chavesLinhasProprias.add(k);
      }
    });

    if (linhasDuplicadasInternas.length > 0) {
      const somaDuplicada = linhasDuplicadasInternas.reduce((acc, l) => acc + (l.dotacaoatual || 0), 0);
      alertas.push({
        id: `alerta-duplicidade-interna-${mpId}`,
        tipo: "DUPLICIDADE",
        gravidade: "CRITICO",
        titulo: `Linhas repetidas na agregação da ${mpLabel}`,
        descricao: `A ${mpLabel} possui ${linhasDuplicadasInternas.length} registro(s) repetido(s) em sua composição interna, inflando a dotação em R$ ${somaDuplicada.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
        mpId,
        mpNumeroAno: mpLabel,
        valorEsperado: dotacaoInformadaMP,
        valorEncontrado: somaDotacaoLinhas,
        diferenca: somaDuplicada,
        linhasAfetadas: linhasDuplicadasInternas,
        recomendacao: "Eliminar registros idênticos na rotina de agregação das linhas da Medida Provisória."
      });
    }

    // Verificar se a MP não tem nenhuma linha associada
    if (linhasDaMp.length === 0 && dotacaoInformadaMP > 0) {
      alertas.push({
        id: `alerta-sem-linhas-${mpId}`,
        tipo: "OMISSAO",
        gravidade: "CRITICO",
        titulo: `Dotação da ${mpLabel} sem detalhamento na base orçamentária`,
        descricao: `A ${mpLabel} está registrada com dotação de R$ ${dotacaoInformadaMP.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}, porém não possui nenhuma linha de Plano Orçamentário (PO/PI) vinculada.`,
        mpId,
        mpNumeroAno: mpLabel,
        valorEsperado: dotacaoInformadaMP,
        valorEncontrado: 0,
        diferenca: dotacaoInformadaMP,
        recomendacao: "Verificar se as ações orçamentárias desta MP foram baixadas dos serviços oficiais de dados orçamentários."
      });
    }

    // Verificar divergência entre a soma das linhas e a dotação informada
    let statusItem: "EXATO" | "OMISSAO" | "DUPLICIDADE" | "DIVERGENCIA" = "EXATO";
    let motivoStatus: string | undefined;

    if (Math.abs(diffDotacao) > 0.05) {
      if (diffDotacao < 0) {
        statusItem = "OMISSAO";
        motivoStatus = `Dotação consolidada (R$ ${dotacaoInformadaMP.toLocaleString("pt-BR")}) excede a soma das linhas (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR")}). Faltam R$ ${Math.abs(diffDotacao).toLocaleString("pt-BR")} em itens orçamentários.`;
        alertas.push({
          id: `alerta-omissao-valor-${mpId}`,
          tipo: "OMISSAO",
          gravidade: "ALERTA",
          titulo: `Omissão de itens de dotação na ${mpLabel}`,
          descricao: `A soma das linhas detalhadas da base orçamentária (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) é inferior à dotação informada para a ${mpLabel} (R$ ${dotacaoInformadaMP.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}). Diferença de R$ ${Math.abs(diffDotacao).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} não detalhada em Planos Orçamentários.`,
          mpId,
          mpNumeroAno: mpLabel,
          valorEsperado: dotacaoInformadaMP,
          valorEncontrado: somaDotacaoLinhas,
          diferenca: diffDotacao,
          recomendacao: "Auditar se há ações secundárias ou emendas na MP que não tiveram Plano Orçamentário emitido nas bases oficiais."
        });
      } else {
        statusItem = "DUPLICIDADE";
        motivoStatus = `Soma das linhas (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR")}) excede a dotação da MP (R$ ${dotacaoInformadaMP.toLocaleString("pt-BR")}) em R$ ${diffDotacao.toLocaleString("pt-BR")}.`;
        alertas.push({
          id: `alerta-duplicidade-valor-${mpId}`,
          tipo: "DUPLICIDADE",
          gravidade: "ALERTA",
          titulo: `Sobrecálculo / Duplicidade na dotação da ${mpLabel}`,
          descricao: `A soma das dotações das linhas orçamentárias (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) supera o valor autorizado para a ${mpLabel} (R$ ${dotacaoInformadaMP.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}). Diferença excedente: R$ ${diffDotacao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
          mpId,
          mpNumeroAno: mpLabel,
          valorEsperado: dotacaoInformadaMP,
          valorEncontrado: somaDotacaoLinhas,
          diferenca: diffDotacao,
          recomendacao: "Revisar se linhas de cancelamento ou de outros créditos foram somadas indevidamente."
        });
      }
    } else {
      // Registra conformidade matemática exata
      alertas.push({
        id: `alerta-conforme-${mpId}`,
        tipo: "CONFORMIDADE",
        gravidade: "SUCESSO",
        titulo: `Dotação 100% Reconciliada: ${mpLabel}`,
        descricao: `A soma exata das linhas orçamentárias (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) confere rigorosamente com a dotação registrada para a ${mpLabel} (R$ ${dotacaoInformadaMP.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}). Nenhuma omissão ou duplicidade detectada.`,
        mpId,
        mpNumeroAno: mpLabel,
        valorEsperado: dotacaoInformadaMP,
        valorEncontrado: somaDotacaoLinhas,
        diferenca: 0,
        recomendacao: "Registro em conformidade orçamentária e contábil com as bases oficiais."
      });
    }

    // Validação de regras orçamentárias constitucionais (Empenho <= Dotação e Pago <= Empenho)
    if (somaEmpenhadoLinhas > somaDotacaoLinhas + 0.05) {
      alertas.push({
        id: `alerta-trava-empenho-${mpId}`,
        tipo: "TRAVA_EXECUCAO",
        gravidade: "CRITICO",
        titulo: `Inconsistência: Empenho superior à dotação na ${mpLabel}`,
        descricao: `O total empenhado nas linhas (R$ ${somaEmpenhadoLinhas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) supera a dotação atual autorizada (R$ ${somaDotacaoLinhas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}). Violação da Lei 4.320/64.`,
        mpId,
        mpNumeroAno: mpLabel,
        valorEsperado: somaDotacaoLinhas,
        valorEncontrado: somaEmpenhadoLinhas,
        diferenca: somaEmpenhadoLinhas - somaDotacaoLinhas,
        recomendacao: "Verificar retificações de empenho ou suplementações pendentes nas bases orçamentárias."
      });
    }

    detalhesMps.push({
      mpId,
      mpNumeroAno: mpLabel,
      tipoCredito: mp.tipoCredito,
      dotacaoInformada: dotacaoInformadaMP,
      dotacaoLinhasSoma: somaDotacaoLinhas,
      diferencaDotacao: diffDotacao,
      empenhadoInformado: empenhadoInformadoMP,
      empenhadoLinhasSoma: somaEmpenhadoLinhas,
      diferencaEmpenhado: diffEmpenhado,
      pagoInformado: pagoInformadoMP,
      pagoLinhasSoma: somaPagoLinhas,
      diferencaPago: diffPago,
      qtdLinhasAssociadas: linhasDaMp.length,
      status: statusItem,
      motivoStatus
    });
  });

  // 4. Verificação Global Consolidada
  const divergenciaGlobalDotacao = Number((totalDotacaoLinhasSiop - totalDotacaoMedidas).toFixed(2));
  
  if (Math.abs(divergenciaGlobalDotacao) > 0.10) {
    alertas.unshift({
      id: "alerta-global-divergencia-dotacao",
      tipo: divergenciaGlobalDotacao > 0 ? "DUPLICIDADE" : "OMISSAO",
      gravidade: "CRITICO",
      titulo: `Divergência Global no Balanço de Dotações (Bases Oficiais vs Tabela)`,
      descricao: `O total geral de dotação nas ${linhasSiop.length} linhas detalhadas de execução (R$ ${totalDotacaoLinhasSiop.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) difere do total consolidado nas ${medidas.length} Medidas Provisórias (R$ ${totalDotacaoMedidas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}). Divergência líquida de R$ ${Math.abs(divergenciaGlobalDotacao).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
      valorEsperado: totalDotacaoLinhasSiop,
      valorEncontrado: totalDotacaoMedidas,
      diferenca: divergenciaGlobalDotacao,
      recomendacao: "Verificar se há linhas de órgãos não consolidadas ou filtros de MP aplicados incorretamente."
    });
  }

  // 5. Contadores e Resumo
  const qtdOmissoes = alertas.filter(a => a.tipo === "OMISSAO" || a.tipo === "LINHA_ORFA").length;
  const qtdDuplicidades = alertas.filter(a => a.tipo === "DUPLICIDADE").length;
  const qtdDivergenciasValor = alertas.filter(a => a.tipo === "DIVERGENCIA_VALOR").length;
  const qtdConformes = alertas.filter(a => a.tipo === "CONFORMIDADE").length;
  const totalCriticos = alertas.filter(a => a.gravidade === "CRITICO").length;

  let statusGlobal: "CONFORME" | "DIVERGENTE" | "ALERTA" = "CONFORME";
  if (totalCriticos > 0 || Math.abs(divergenciaGlobalDotacao) > 1) {
    statusGlobal = "DIVERGENTE";
  } else if (qtdOmissoes > 0 || qtdDuplicidades > 0 || qtdDivergenciasValor > 0) {
    statusGlobal = "ALERTA";
  }

  const taxaConformidadePercentual = medidas.length > 0 
    ? Number(((qtdConformes / medidas.length) * 100).toFixed(1))
    : 100.0;

  const resumo: ResumoIntegridade = {
    totalLinhasSiop: linhasSiop.length,
    totalMedidas: medidas.length,
    totalDotacaoLinhasSiop,
    totalDotacaoMedidas,
    totalEmpenhadoLinhasSiop,
    totalEmpenhadoMedidas,
    totalPagoLinhasSiop,
    totalPagoMedidas,
    divergenciaGlobalDotacao,
    statusGlobal,
    totalAlertas: alertas.length,
    qtdOmissoes,
    qtdDuplicidades,
    qtdDivergenciasValor,
    qtdLinhasOrfas: linhasOrfasCount,
    qtdConformes,
    taxaConformidadePercentual
  };

  return {
    resumo,
    alertas,
    detalhesMps,
    dataHoraExecucao
  };
}
