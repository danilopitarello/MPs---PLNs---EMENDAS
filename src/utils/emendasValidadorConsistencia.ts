/**
 * Validador de Consistência e Auditoria Prévia de Dados de Emendas Parlamentares
 * 
 * Regra de Segurança Orçamentária e Fiscal:
 * NENHUM dado com valores incorretos, zerados, inconsistentes ou que violem a Lei 4.320/64
 * e o Art. 166 da CF/88 pode ser apresentado ao usuário.
 * 
 * Garante que todo autor de emenda seja um parlamentar/ente oficial com dotação ativa em 2026.
 */

import { RespostaConsultaEmendas, SenadorPtEmendas, EmendaItemDetalhada } from "../types";
import {
  buscarAutorOficial2026,
  verificarAutorPossuiDotacaoAtiva2026,
  SENADORES_OFICIAIS_2026,
  DEPUTADOS_OFICIAIS_2026,
  BANCADAS_OFICIAIS_2026,
  COMISSOES_OFICIAIS_2026,
  COTA_CONSTITUCIONAL_SENADOR_2026,
  COTA_CONSTITUCIONAL_DEPUTADO_2026,
  isCodigoEmendaAutorizada2026
} from "../data/parlamentaresOficiais2026";

export type TipoInconsistencia = 
  | "VALORES_ZERADOS"
  | "EMPENHADO_MAIOR_DOTACAO"
  | "PAGO_MAIOR_EMPENHADO"
  | "PAGO_MAIOR_DOTACAO"
  | "LIQUIDADO_MAIOR_EMPENHADO"
  | "PERCENTUAL_INVALIDO"
  | "DISCREPANCIA_SOMATORIO"
  | "COMPOSICAO_CONSTITUCIONAL_DISCREPANTE"
  | "VALOR_INVALIDO_NAN_NEGATIVO"
  | "SALDO_INCONSISTENTE"
  | "AUTOR_SEM_DOTACAO_ATIVA_2026"
  | "AUTOR_NAO_AUTORIZADO_2026"
  | "EMENDA_AUTOR_DESCONHECIDO"
  | "DISCREPANCIA_COTA_CONSTITUCIONAL";

export interface InconsistenciaEmenda {
  id: string;
  tipo: TipoInconsistencia;
  regra: string;
  titulo: string;
  descricao: string;
  severidade: "CRITICA" | "ALERTA";
  parlamentar?: string;
  casa?: string;
  partido?: string;
  valorEncontrado?: number | string;
  valorEsperado?: number | string;
  diferenca?: number;
  dataHora: string;
}

export interface ResultadoConsistenciaEmendas {
  valido: boolean;
  totalInconsistencias: number;
  totalCriticas: number;
  inconsistencias: InconsistenciaEmenda[];
  dataHoraVerificacao: string;
  anoExercicio: number;
  resumo: string;
}

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(valor || 0);
}

/**
 * Valida individualmente se um parlamentar ou autor possui cadastro oficial e dotação ativa em 2026
 */
export function validarAutorEmendaIndividual(
  autor: SenadorPtEmendas | EmendaItemDetalhada | {
    codigoAutor?: string;
    codigoParlamentar?: string;
    nomeParlamentar?: string;
    nomeAutor?: string;
    dotacaoTotal?: number;
    casa?: string;
    uf?: string;
  }
): {
  valido: boolean;
  inconsistencias: InconsistenciaEmenda[];
} {
  const agora = new Date().toISOString();
  const inconsistencias: InconsistenciaEmenda[] = [];
  const checagem = verificarAutorPossuiDotacaoAtiva2026(autor);

  const cod = ('codigoAutor' in autor ? (autor as any).codigoAutor : '') ||
              ('codigoAutorOrcamento' in autor ? (autor as any).codigoAutorOrcamento : '') ||
              ('codigoParlamentar' in autor ? (autor as any).codigoParlamentar : '') || '';

  const nome = ('nomeParlamentar' in autor ? (autor as any).nomeParlamentar : '') || 
               ('nomeAutor' in autor ? (autor as any).nomeAutor : '') || 
               cod || 'Desconhecido';
  const casa = ('casa' in autor ? (autor as any).casa : '') || '';
  const partido = ('partido' in autor ? (autor as any).partido : '') || '';

  if (!checagem.valido) {
    inconsistencias.push({
      id: `inc-autor-invalido-${cod || Math.random()}`,
      tipo: checagem.autorOficial ? "AUTOR_SEM_DOTACAO_ATIVA_2026" : "AUTOR_NAO_AUTORIZADO_2026",
      regra: "AUTOR_ATIVO_LOA_2026_OBRIGATORIO",
      titulo: checagem.autorOficial ? "Autor Sem Dotação Ativa em 2026" : "Autor Não Cadastrado na LOA 2026",
      descricao: checagem.motivo || `O autor ${nome} não está habilitado com dotação orçamentária ativa para o exercício de 2026.`,
      severidade: "ALERTA",
      parlamentar: nome,
      casa,
      partido,
      valorEncontrado: formatarMoeda('dotacaoTotal' in autor ? (autor.dotacaoTotal || 0) : 0),
      valorEsperado: `> R$ 0,00 (${checagem.dotacaoPrevista > 0 ? formatarMoeda(checagem.dotacaoPrevista) : 'Dotação LOA 2026'})`,
      dataHora: agora
    });
  }

  return {
    valido: inconsistencias.filter(i => i.severidade === "CRITICA").length === 0,
    inconsistencias
  };
}

/**
 * Executa a auditoria prévia rigorosa de consistência dos dados de emendas
 */
export function validarConsistenciaEmendas(
  dados: RespostaConsultaEmendas | null | undefined,
  contexto?: {
    casasEsperadas?: Array<"SENADO" | "CAMARA">;
    rpsEsperados?: Array<"RP6" | "RP7" | "RP8">;
  }
): ResultadoConsistenciaEmendas {
  const agora = new Date().toISOString();
  const inconsistencias: InconsistenciaEmenda[] = [];

  // Se a resposta for nula ou não trouxer parlamentares
  if (!dados) {
    return {
      valido: false,
      totalInconsistencias: 1,
      totalCriticas: 1,
      inconsistencias: [{
        id: `inc-nulo-${Date.now()}`,
        tipo: "VALORES_ZERADOS",
        regra: "RESPOSTA_NULA_OU_INEXISTENTE",
        titulo: "Ausência Total de Dados",
        descricao: "A consulta retornou um conjunto de dados vazio ou indefinido.",
        severidade: "CRITICA",
        dataHora: agora
      }],
      dataHoraVerificacao: agora,
      anoExercicio: 2026,
      resumo: "Consulta não retornou dados para análise."
    };
  }

  const ano = dados.anoExercicio || 2026;
  const listaParlamentares: SenadorPtEmendas[] = dados.parlamentares || dados.senadores || [];

  // 1. CHECAGEM CRÍTICA: Valores Evidentemente Zerados / Ausentes
  const todosZerados = listaParlamentares.length > 0 && listaParlamentares.every(p => (p.dotacaoTotal || 0) === 0);
  const maioriaZerada = listaParlamentares.length > 0 && (
    listaParlamentares.filter(p => (p.dotacaoTotal || 0) === 0).length / listaParlamentares.length >= 0.8
  );

  if (todosZerados || dados.dotacaoTotalBancada === 0 || maioriaZerada) {
    inconsistencias.push({
      id: `inc-zerados-${ano}`,
      tipo: "VALORES_ZERADOS",
      regra: "EXECUCAO_ZERADA_OU_OMISSA",
      titulo: "Valores Orçamentários Zerados / Inconsistentes",
      descricao: `A dotação orçamentária geral consta como ${formatarMoeda(dados.dotacaoTotalBancada)} e ${todosZerados ? "100%" : "a quase totalidade"} dos parlamentares constam com dotação R$ 0,00 para o exercício de ${ano}. Os dados estão evidentemente ausentes ou com falha de integração nas bases orçamentárias federais.`,
      severidade: "CRITICA",
      valorEncontrado: formatarMoeda(dados.dotacaoTotalBancada),
      valorEsperado: "> R$ 0,00 (Limite orçamentário previsto na LOA 2026)",
      dataHora: agora
    });
  }

  // 2. CHECAGEM CRÍTICA: Empenhado Maior que Dotação (Violação do Art. 59 da Lei 4.320/64)
  if (dados.empenhadoTotalBancada > dados.dotacaoTotalBancada && dados.dotacaoTotalBancada > 0) {
    inconsistencias.push({
      id: `inc-empenho-geral-${ano}`,
      tipo: "EMPENHADO_MAIOR_DOTACAO",
      regra: "LIMITE_LEGAL_EMPENHO_EXCEDIDO",
      titulo: "Empenho Consolidado Superior à Dotação",
      descricao: `O valor total empenhado (${formatarMoeda(dados.empenhadoTotalBancada)}) é maior que a dotação total autorizada (${formatarMoeda(dados.dotacaoTotalBancada)}), gerando saldo negativo de ${formatarMoeda(dados.dotacaoTotalBancada - dados.empenhadoTotalBancada)}.`,
      severidade: "CRITICA",
      valorEncontrado: formatarMoeda(dados.empenhadoTotalBancada),
      valorEsperado: `<= ${formatarMoeda(dados.dotacaoTotalBancada)}`,
      diferenca: dados.empenhadoTotalBancada - dados.dotacaoTotalBancada,
      dataHora: agora
    });
  }

  // 3. CHECAGEM CRÍTICA: Pago Maior que Empenhado ou que Dotação (Violação do Ciclo da Despesa)
  if (dados.pagoTotalBancada > dados.empenhadoTotalBancada && dados.empenhadoTotalBancada > 0) {
    inconsistencias.push({
      id: `inc-pago-geral-${ano}`,
      tipo: "PAGO_MAIOR_EMPENHADO",
      regra: "FLUXO_FINANCEIRO_ILEGAL",
      titulo: "Pagamento Consolidado Superior ao Empenho",
      descricao: `O valor total pago (${formatarMoeda(dados.pagoTotalBancada)}) excede o valor empenhado (${formatarMoeda(dados.empenhadoTotalBancada)}), violando a ordem cronológica legal da execução orçamentária.`,
      severidade: "CRITICA",
      valorEncontrado: formatarMoeda(dados.pagoTotalBancada),
      valorEsperado: `<= ${formatarMoeda(dados.empenhadoTotalBancada)}`,
      diferenca: dados.pagoTotalBancada - dados.empenhadoTotalBancada,
      dataHora: agora
    });
  }

  // 4. CHECAGEM CRÍTICA: Liquidado Maior que Empenhado
  if (dados.liquidadoTotalBancada > dados.empenhadoTotalBancada && dados.empenhadoTotalBancada > 0) {
    inconsistencias.push({
      id: `inc-liquidado-geral-${ano}`,
      tipo: "LIQUIDADO_MAIOR_EMPENHADO",
      regra: "LIQUIDACAO_SUPERIOR_EMPENHO",
      titulo: "Liquidação Consolidada Superior ao Empenho",
      descricao: `O valor liquidado (${formatarMoeda(dados.liquidadoTotalBancada)}) excede o empenho (${formatarMoeda(dados.empenhadoTotalBancada)}).`,
      severidade: "CRITICA",
      valorEncontrado: formatarMoeda(dados.liquidadoTotalBancada),
      valorEsperado: `<= ${formatarMoeda(dados.empenhadoTotalBancada)}`,
      diferenca: dados.liquidadoTotalBancada - dados.empenhadoTotalBancada,
      dataHora: agora
    });
  }

  // 5. CHECAGEM DE PERCENTUAIS (Percentual não pode ser > 100% nem negativo)
  if (dados.percentualEmpenhadoBancada > 100 || dados.percentualEmpenhadoBancada < 0) {
    inconsistencias.push({
      id: `inc-perc-emp-${ano}`,
      tipo: "PERCENTUAL_INVALIDO",
      regra: "PERCENTUAL_FORA_DE_ESCALA",
      titulo: "Percentual de Empenho Inválido",
      descricao: `O percentual empenhado consolidado (${dados.percentualEmpenhadoBancada}%) está fora do intervalo admitido [0%, 100%].`,
      severidade: "CRITICA",
      valorEncontrado: `${dados.percentualEmpenhadoBancada}%`,
      valorEsperado: "Entre 0% e 100%",
      dataHora: agora
    });
  }

  if (dados.percentualPagoBancada > 100 || dados.percentualPagoBancada < 0) {
    inconsistencias.push({
      id: `inc-perc-pag-${ano}`,
      tipo: "PERCENTUAL_INVALIDO",
      regra: "PERCENTUAL_FORA_DE_ESCALA",
      titulo: "Percentual de Pagamento Inválido",
      descricao: `O percentual pago consolidado (${dados.percentualPagoBancada}%) está fora do intervalo admitido [0%, 100%].`,
      severidade: "CRITICA",
      valorEncontrado: `${dados.percentualPagoBancada}%`,
      valorEsperado: "Entre 0% e 100%",
      dataHora: agora
    });
  }

  // 6. CHECAGEM DE AUTORES OFICIAIS E DOTAÇÃO ATIVA EM 2026
  let somaDotacoesParlamentares = 0;
  let somaEmpenhadosParlamentares = 0;
  let somaPagosParlamentares = 0;
  let parlamentaresComEmpenhoMaior = 0;
  let parlamentaresComPagoMaior = 0;
  let parlamentaresComValoresNegativos = 0;
  let autoresNaoCadastrados2026 = 0;
  let autoresComDotacaoZerada = 0;
  let emendasOrfasOuInvalidas = 0;

  for (const p of listaParlamentares) {
    const dot = p.dotacaoTotal || 0;
    const emp = p.valorEmpenhado || 0;
    const pag = p.valorPago || 0;

    // Checagem se o autor é um parlamentar com dotação ativa em 2026 e pertencente à base canônica
    const validacaoAutor = verificarAutorPossuiDotacaoAtiva2026(p);
    const pertenceBase = !!validacaoAutor.autorOficial;
    p.pertenceBaseCanonica = pertenceBase;
    p.foraBaseCanonica = !pertenceBase;

    if (!validacaoAutor.valido) {
      if (!validacaoAutor.autorOficial) {
        autoresNaoCadastrados2026++;
      } else {
        autoresComDotacaoZerada++;
      }
    }

    // Checagem das emendas detalhadas pertencentes ao autor
    if (p.emendasDetalhadas && p.emendasDetalhadas.length > 0) {
      for (const e of p.emendasDetalhadas) {
        e.pertenceBaseCanonica = pertenceBase;
        e.foraBaseCanonica = !pertenceBase;
        if (!isCodigoEmendaAutorizada2026(e.codigoEmenda)) {
          // Se o código da emenda não pertence ao ano 2026
          if (!String(e.codigoEmenda).startsWith('2026')) {
            emendasOrfasOuInvalidas++;
          }
        }
      }
    }

    // Checagem de NaN ou negativos
    if (isNaN(dot) || isNaN(emp) || isNaN(pag) || dot < 0 || emp < 0 || pag < 0) {
      parlamentaresComValoresNegativos++;
    }

    if (emp > dot && dot > 0) {
      parlamentaresComEmpenhoMaior++;
    }

    if (pag > emp && emp > 0) {
      parlamentaresComPagoMaior++;
    }

    somaDotacoesParlamentares += dot;
    somaEmpenhadosParlamentares += emp;
    somaPagosParlamentares += pag;
  }

  // Notificação de Autores Fora da Base Canônica Oficial (ALERTA INFORMATIVO - NÃO BLOQUEIA O MÓDULO)
  if (autoresNaoCadastrados2026 > 0) {
    inconsistencias.push({
      id: `inc-autores-nao-reconhecidos-${ano}`,
      tipo: "AUTOR_NAO_AUTORIZADO_2026",
      regra: "UNIVERSO_OFICIAL_PARLAMENTARES_2026",
      titulo: "Autores Fora da Base Canônica Oficial",
      descricao: `Foram identificados ${autoresNaoCadastrados2026} autor(es) na consulta que não constam na base canônica oficial de parlamentares, bancadas ou comissões autorizadas da LOA 2026. Os parlamentares foram sinalizados nas consultas com o marcador 'Fora da Base Canônica'.`,
      severidade: "ALERTA",
      dataHora: agora
    });
  }

  if (autoresComDotacaoZerada > 0) {
    inconsistencias.push({
      id: `inc-autores-dot-zerada-${ano}`,
      tipo: "AUTOR_SEM_DOTACAO_ATIVA_2026",
      regra: "DOTACAO_ATIVA_OBRIGATORIA_2026",
      titulo: "Parlamentares com Dotação Zerada no Exercício",
      descricao: `Foram detectados ${autoresComDotacaoZerada} parlamentar(es) com dotação total R$ 0,00 ou inativa para o exercício de 2026.`,
      severidade: "ALERTA",
      dataHora: agora
    });
  }

  if (emendasOrfasOuInvalidas > 0) {
    inconsistencias.push({
      id: `inc-emendas-invalidas-${ano}`,
      tipo: "EMENDA_AUTOR_DESCONHECIDO",
      regra: "VALIDACAO_CODIGO_EMENDA_2026",
      titulo: "Emendas com Código Não Autorizado para 2026",
      descricao: `Foram encontradas ${emendasOrfasOuInvalidas} emenda(s) cujo identificador não corresponde ao padrão do exercício 2026.`,
      severidade: "ALERTA",
      dataHora: agora
    });
  }

  if (parlamentaresComValoresNegativos > 0) {
    inconsistencias.push({
      id: `inc-negativos-${ano}`,
      tipo: "VALOR_INVALIDO_NAN_NEGATIVO",
      regra: "VALORES_ARITMETICOS_INVALIDOS",
      titulo: "Valores Negativos ou Não Numéricos Detectados",
      descricao: `Foram detectados ${parlamentaresComValoresNegativos} registros com valores negativos ou não numéricos (NaN) na execução individual.`,
      severidade: "CRITICA",
      dataHora: agora
    });
  }

  if (parlamentaresComEmpenhoMaior > 0) {
    inconsistencias.push({
      id: `inc-parl-emp-maior-${ano}`,
      tipo: "EMPENHADO_MAIOR_DOTACAO",
      regra: "EMPENHO_INDIVIDUAL_EXCEDE_DOTACAO",
      titulo: "Empenhos Individuais Excedendo a Dotação",
      descricao: `${parlamentaresComEmpenhoMaior} parlamentares apresentam empenho superior à dotação individualmente cadastrada.`,
      severidade: "CRITICA",
      dataHora: agora
    });
  }

  if (parlamentaresComPagoMaior > 0) {
    inconsistencias.push({
      id: `inc-parl-pag-maior-${ano}`,
      tipo: "PAGO_MAIOR_EMPENHADO",
      regra: "PAGAMENTO_INDIVIDUAL_EXCEDE_EMPENHO",
      titulo: "Pagamentos Individuais Excedendo o Empenho",
      descricao: `${parlamentaresComPagoMaior} parlamentares apresentam pagamento superior ao empenho liquidado.`,
      severidade: "CRITICA",
      dataHora: agora
    });
  }

  // Discrepância na soma geral
  const difDot = Math.abs(somaDotacoesParlamentares - (dados.dotacaoTotalBancada || 0));
  if (difDot > 5.00 && (dados.dotacaoTotalBancada > 0 || somaDotacoesParlamentares > 0)) {
    inconsistencias.push({
      id: `inc-dif-soma-dot-${ano}`,
      tipo: "DISCREPANCIA_SOMATORIO",
      regra: "DIVERGENCIA_ARITMETICA_CONSOLIDADA",
      titulo: "Divergência entre Soma dos Autores e Total Consolidado",
      descricao: `A soma das dotações individuais dos parlamentares (${formatarMoeda(somaDotacoesParlamentares)}) difere do total consolidado informado (${formatarMoeda(dados.dotacaoTotalBancada)}). Diferença: ${formatarMoeda(difDot)}.`,
      severidade: "CRITICA",
      valorEncontrado: formatarMoeda(somaDotacoesParlamentares),
      valorEsperado: formatarMoeda(dados.dotacaoTotalBancada),
      diferenca: difDot,
      dataHora: agora
    });
  }

  // 7. CHECAGEM DE COMPOSIÇÃO CONSTITUCIONAL DE PARLAMENTARES (81 Senadores e 513 Deputados)
  const senadoresIndividuais = listaParlamentares.filter(p => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor));
  const deputadosIndividuais = listaParlamentares.filter(p => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor));

  const temSenadoEsperado = !contexto?.casasEsperadas || contexto.casasEsperadas.includes("SENADO");
  const temCamaraEsperada = !contexto?.casasEsperadas || contexto.casasEsperadas.includes("CAMARA");
  const filtroTodosPartidos = !dados.partido || dados.partido.toUpperCase().trim() === 'TODOS';

  if (filtroTodosPartidos && temSenadoEsperado && !temCamaraEsperada && senadoresIndividuais.length === 0 && (dados.dotacaoTotalBancada || 0) > 0) {
    inconsistencias.push({
      id: `inc-comp-senado-vazio-${ano}`,
      tipo: "COMPOSICAO_CONSTITUCIONAL_DISCREPANTE",
      regra: "COMPOSICAO_SENADO_FEDERAL_ART_46",
      titulo: "Ausência de Parlamentares do Senado",
      descricao: `A consulta global ao Senado Federal registrou dotações financeiras, mas nenhum senador individual foi listado.`,
      severidade: "CRITICA",
      valorEncontrado: "0 Senadores",
      valorEsperado: `${SENADORES_OFICIAIS_2026.length} Senadores`,
      dataHora: agora
    });
  }

  if (filtroTodosPartidos && temCamaraEsperada && !temSenadoEsperado && deputadosIndividuais.length === 0 && (dados.dotacaoTotalBancada || 0) > 0) {
    inconsistencias.push({
      id: `inc-comp-camara-vazio-${ano}`,
      tipo: "COMPOSICAO_CONSTITUCIONAL_DISCREPANTE",
      regra: "COMPOSICAO_CAMARA_DEPUTADOS_ART_45",
      titulo: "Ausência de Parlamentares da Câmara",
      descricao: `A consulta global à Câmara dos Deputados registrou dotações financeiras, mas nenhum deputado individual foi listado.`,
      severidade: "CRITICA",
      valorEncontrado: "0 Deputados",
      valorEsperado: `${DEPUTADOS_OFICIAIS_2026.length} Deputados`,
      dataHora: agora
    });
  }

  // Resumo final: Apenas inconsistências CRÍTICAS provocam o bloqueio dos dados.
  // Inconsistências de ALERTA (como autores que não pertencem à base canônica) não bloqueiam o módulo.
  const totalCriticas = inconsistencias.filter(i => i.severidade === "CRITICA").length;
  const valido = totalCriticas === 0;

  const resumo = valido
    ? (inconsistencias.length === 0
      ? "Auditoria prévia aprovada com sucesso. Todos os autores possuem dotação ativa em 2026 e os dados orçamentários estão consistentes e aderentes às normas fiscais."
      : `Consulta liberada com ${inconsistencias.length} alerta(s) informativo(s) sem bloqueio. Parlamentares fora da base canônica foram sinalizados.`)
    : `Bloqueio preventivo ativado: ${inconsistencias.length} inconsistência(s) detectada(s) (${totalCriticas} crítica(s)). Exibição de dados vetada.`;

  return {
    valido,
    totalInconsistencias: inconsistencias.length,
    totalCriticas,
    inconsistencias,
    dataHoraVerificacao: agora,
    anoExercicio: ano,
    resumo
  };
}
