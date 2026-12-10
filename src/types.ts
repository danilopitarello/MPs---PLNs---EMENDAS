export type TipoCredito = 'Extraordinário' | 'Suplementar' | 'Especial' | 'Reabertura Extraordinário';

export type DimensaoVisualizacao = 
  | 'ORGAO'
  | 'UO'
  | 'FUNCAO_SUBFUNCAO'
  | 'PROGRAMA'
  | 'ACAO'
  | 'PO'
  | 'PI'
  | 'GND'
  | 'FONTE'
  | 'RP';

export interface SiopItem {
  anoexercicio: number;
  orgao: string;
  descricaoorgao: string;
  uo: string;
  descricaouo: string;
  funcao: string;
  descricaofuncao: string;
  subfuncao: string;
  descricaosubfuncao: string;
  programa: string;
  tituloprograma: string;
  acao: string;
  tituloacao: string;
  localizador: string;
  descricaolocalizador: string;
  po?: string;
  descricaopo?: string;
  plano_interno: string;
  pidescricao: string; // Plano Orçamentário / Plano Interno
  gnd?: string;
  descricaognd?: string;
  fonte?: string;
  descricaofonte?: string;
  esfera: string;
  descricaoesfera: string;
  rp_atual: string;
  origem_credito: string; // 'G - Extraordinário', 'S - Suplementar', 'E - Especial'
  tipo_credito?: TipoCredito;
  dotacaoinicial: number;
  dotacaoatual: number;
  empenhado: number;
  empenholiquidado: number;
  pago: number;
  rapinscrito: number;
  rappago: number;
  rapapagar: number;
  mp_vinculada?: string; // e.g. "MPV 1.333/2026"
  mp_identificada_via?: 'SIOP_DIRETO' | 'CRUZAMENTO_VALORES' | 'IA_CONGRESSO_PLANALTO' | 'CONCILIACAO_SENADO_SIOP';
  justificativaVinculo?: string;

  // Campos Estruturados Nativos das APIs e Webservices do SIOP
  tipoAto?: string; // e.g. "MPV"
  numeroAto?: string; // e.g. "1381", "1238"
  anoAto?: number; // e.g. 2026, 2024
  idAlteracaoOrcamentaria?: string; // Identificador único numérico do pedido no SIOP
  codigoTipoCredito?: string; // "4" (Extraordinário), "2" (Suplementar), "5" (Reabertura)
  codigoPlanoOrcamentario?: string; // Código de 4 caracteres do PO (ex: "000E", "CP10")
  idPlanoOrcamentario?: string; // Identificador numérico único do PO no SIOP
  codigoPlanoInterno?: string; // Código alfanumérico do PI no SIAFI/SIOP
  chaveCanonicaMp?: string; // Chave formal composta única (ex: "MPV-1381-2026")
}

export interface ValidacaoConstitucional {
  valido: boolean;
  formulaTexto: string;
  empenhadoAnterior: number;
  dotacaoAtual: number;
  dotacaoReaberta: number;
  somaReconciliacao: number;
  dotacaoOriginalTotal: number;
  divergencia: number;
  statusTexto: string;
  parecerJuridico: string;
}

export interface PrazoLegislativoSenado {
  codigoMateria?: string | number;
  idProcesso?: string | number;
  idTipoPrazo?: string | number;
  tipoPrazo?: string;
  codigoTipoPrazo?: string;
  descricaoTipoPrazo?: string;
  descricaoTipoFundamento?: string;
  fundamentoLegal?: string;
  dataInicioPrazo?: string; // Formato YYYY-MM-DD ou DD/MM/AAAA retornado pela API oficial
  dataFimPrazo?: string; // Formato YYYY-MM-DD ou DD/MM/AAAA retornado pela API oficial
  descricaoPrazo?: string;
  tipoFase?: string;
  descricaoTipoFase?: string;
  indicadorProrrogado?: string | boolean;
  prorrogado?: boolean;
  comissao?: string;
  siglaColegiado?: string;
  identificacaoComissao?: {
    codigoComissao?: string | number;
    siglaComissao?: string;
    nomeComissao?: string;
    casa?: string;
  };
}

export interface RelatoriaProcessoSenado {
  idProcesso?: string | number;
  descricaoTipoRelator?: string; // "Relator", "Relator Revisor", "Relator ad hoc"
  dataDesignacao?: string;
  dataDestituicao?: string;
  nomeParlamentar?: string;
  codigoParlamentar?: string | number;
  codigoColegiado?: string | number;
  siglaColegiado?: string;
  nomeColegiado?: string;
  dataFimColegiado?: string;
  isVigente?: boolean;
  motivoFim?: string;
}

export interface DocumentoProcessoSenado {
  id?: string | number;
  idProcesso?: string | number;
  tipoDocumento?: string;
  descricao?: string;
  dataDocumento?: string;
  url?: string;
  isPublicacaoOriginal?: boolean;
}

export interface EmendaProcessoSenado {
  id?: string | number;
  idProcesso?: string | number;
  numero?: string;
  identificacao?: string;
  autor?: string;
  tipoEmenda?: string;
  dataApresentacao?: string;
  descricao?: string;
  urlDocumento?: string;
  casa?: string;
  siglaColegiado?: string;
  nomeColegiado?: string;
}

export interface ColegiadoSenado {
  codigo: string | number;
  sigla: string;
  nome: string;
  casa?: string;
  tipo?: string;
}

export interface TipoPrazoSenado {
  id: string | number;
  descricao: string;
  fundamentoLegal?: string;
}

export interface ErroValidacaoLegislativa {
  tipo: 'validation_error';
  regra: string;
  campo: string;
  valores: any;
  endpoint: string;
  dataHora: string;
  descricao: string;
}

export interface RegistroAuditoriaSenado {
  idProcesso?: string | number;
  codigoMateria?: string | number;
  endpoint: string;
  statusHttp?: number;
  timestamp: string;
  regraProcessamento: string;
  dadosBrutos?: any;
  valoresProcessados?: any;
  errosValidacao?: ErroValidacaoLegislativa[];
}

export interface ClassificacaoCreditoMp {
  mp_relacionada?: string;
  mp_abertura_credito: boolean;
  tipo_credito: TipoCredito;
  justificativaClassificacao: string;
}

export interface MpRelatorioLegislativoInfo {
  codigoMateria?: string;
  linkRelatorio?: string;
  descricaoRelatorio?: string;
  dataRelatorio?: string;
  linkNotaTecnica?: string;
  descricaoNotaTecnica?: string;
  dataNotaTecnica?: string;
  autoriaNotaTecnica?: string;
  relator?: string;
  relatorPartidoUf?: string;
  atualizadoEm?: string;
}

export interface MedidaProvisoria {
  id: string; // e.g. "MPV-1333-2026"
  numero: string; // e.g. "1.333"
  ano: number; // e.g. 2026
  tipoCredito: TipoCredito; // 'Extraordinário' | 'Suplementar' | 'Especial' | 'Reabertura Extraordinário'
  ementa: string;
  apelido?: string;
  autoria?: string;

  // Identificação e Chaves Estruturadas Oficiais do SIOP
  tipoAto?: string; // e.g. "MPV"
  numeroAto?: string; // e.g. "1381"
  anoAto?: number; // e.g. 2026
  chaveCanonica?: string; // e.g. "MPV-1381-2026"
  idAlteracaoOrcamentaria?: string;
  codigoTipoCredito?: string;

  // Status e Dados Legislativos Estruturados Oficiais (Senado Federal)
  status: string; // Descrição original de status retornada pela API do Senado Federal
  status_codigo?: string; // Código ou sigla oficial da situação do Senado (ex: "AGRECEM", "87")
  status_descricao?: string; // Descrição textual oficial do Senado (ex: "Aguardando recebimento de emendas")
  status_exibicao?: string; // Forma de exibição da aplicação (ex: "Emendas")
  data_status?: string; // Data associada ao status atual da MP
  situacaoAtual: string; // Situação atual estruturada (ex: "TRANSFORMADA EM NORMA JURÍDICA", "AGUARDANDO INSTALAÇÃO DA COMISSÃO")
  siglaSituacaoAtual?: string; // Sigla da situação (ex: "AGINCO", "SOBRES", "TRFNJ")
  dataSituacaoAtual?: string; // Data da situação atual (DD/MM/AAAA ou YYYY-MM-DD)
  tramitando: string | boolean; // Indicador oficial de tramitação ('Sim' / 'Não' ou 'S' / 'N')
  codigoMateria?: number | string; // Código identificador da matéria no Senado (CodigoMateria)
  idProcesso?: number | string; // Identificador único do processo legislativo (idProcesso)
  codigoProcesso?: number | string; // Alias para idProcesso
  orgaoLocalAtual?: string; // Órgão/Local atual de tramitação (ex: "CN", "PLEN", "CMMPV 1350/2026")
  colegiadoAtual?: ColegiadoSenado; // Colegiado resolvido a partir de /comissao/lista/colegiados
  relator?: string; // Relator designado
  relatorPartidoUf?: string; // Partido/UF do relator (ex: "PSB-PE")
  revisor?: string; // Revisor designado
  relatoriaAtual?: RelatoriaProcessoSenado; // Dados estruturados da relatoria vigente
  relatoriasHistoricas?: RelatoriaProcessoSenado[]; // Histórico completo de relatorias
  linkRelatorio?: string; // Link oficial do último relatório legislativo ou parecer
  descricaoRelatorio?: string; // Tipo/descrição do último relatório legislativo
  dataRelatorio?: string; // Data do último relatório legislativo (DD/MM/AAAA)
  linkNotaTecnica?: string; // Link oficial da Nota Técnica da Consultoria Legislativa
  descricaoNotaTecnica?: string; // Tipo/descrição da Nota Técnica
  dataNotaTecnica?: string; // Data da Nota Técnica (DD/MM/AAAA)
  autoriaNotaTecnica?: string; // Órgão/autoria da Nota Técnica
  despachos?: any[]; // Despachos da MP

  // Campos de Prazos Legislativos Oficiais do Senado Federal (relacionados por idProcesso/CodigoMateria)
  tipo_prazo?: string; // DescricaoTipoPrazo (ex: "Deliberação da Medida Provisória", "Apresentação de Emendas")
  codigo_tipo_prazo?: string; // CodigoTipoPrazo
  data_inicio_prazo?: string; // DataInicioPrazo retornado pela API oficial (sem estimativa)
  data_fim_prazo?: string; // DataFimPrazo retornado pela API oficial (sem estimativa)
  descricao_prazo?: string; // DescricaoPrazo
  fundamento_prazo?: string; // DescricaoTipoFundamento (ex: Art. 10 da Res. 1/2002-CN)
  orgao_prazo?: string; // Comissão ou órgão responsável pelo cumprimento do prazo
  comissao_prazo?: string; // Comissão responsável pelo cumprimento do prazo
  prazos?: PrazoLegislativoSenado[]; // Lista completa de prazos oficiais da matéria
  prazoConstitucionalInicial?: PrazoLegislativoSenado;
  prazoConstitucionalProrrogado?: PrazoLegislativoSenado;
  prazoEmendas?: {
    idTipoPrazo?: string | number;
    codigoTipoPrazo?: string;
    descricaoTipoPrazo?: string;
    descricaoTipoFundamento?: string;
    dataInicioPrazo?: string;
    dataFimPrazo?: string;
    situacao?: string;
    comissao?: string;
  };

  // Emendas Apresentadas à MP no Congresso Nacional (/processo/emenda e /materia/emendas)
  emendas?: EmendaProcessoSenado[];
  totalEmendas?: number;

  // Metadados de Decisão do Congresso e Encerramento
  siglaTipoDeliberacao?: string;
  dataDeliberacao?: string;
  decisaoCongresso?: string;
  motivoEncerramento?: string;

  // Validação Interna e Auditoria Legislativa
  errosValidacaoLegislativa?: ErroValidacaoLegislativa[];
  auditoriaSenado?: RegistroAuditoriaSenado[];
  classificacaoCredito?: ClassificacaoCreditoMp;

  historicoTramitacoes?: any[]; // Histórico de autuações e eventos
  votacoes?: any[]; // Votações e deliberações
  normaGerada?: string; // Norma jurídica resultante (ex: Lei 14.922/2024)

  dataPublicacao: string;
  dataVencimento?: string;
  prazoProrrogado?: boolean; // Se o prazo inicial de 60 dias foi prorrogado por mais 60 dias
  isPromulgada?: boolean; // Se foi aprovada e promulgada (convertida em lei)
  dataPromulgacao?: string; // Data de promulgação da lei
  normaPromulgada?: string; // Identificação da Lei gerada (ex: Lei 14.922/2024)
  fasePrazo?: string; // 'Vigente' | 'Encerrado'
  statusLegislativo: string; // Status padronizado / original
  leiConversao?: string;
  linkCongresso: string;
  linkPlanalto: string;
  origemCredito: string; // 'G - Extraordinário', 'S - Suplementar', 'E - Especial'
  orgaosBeneficiados: string[];
  
  // Valores Consolidados
  dotacaoTotalOriginal: number; // Dotação total aprovada na edição da MP
  dotacaoAnoConsultado: number; // Dotação no ano do exercício consultado
  dotacaoReabertaAnoSeguinte: number; // Saldo não empenhado reaberto no ano seguinte
  empenhadoAnoAnterior: number; // Empenho realizado no ano original (se for consulta de ano seguinte)
  
  // Avisos de Reconciliação Híbrida e Eficácia Legislativa (Opção B)
  semEficaciaSemEmpenho?: boolean; // MP perdeu eficácia e possui empenho zero (dotação não computada no total da tabela)
  avisoTooltipSemEficacia?: string; // Tooltip explicativo
  cguRetornouZeroOuMenor?: boolean; // Portal da Transparência retornou zero/menor e prevaleceu a execução consolidada do SIOP
  avisoTooltipCgu?: string; // Tooltip explicativo
  
  // Variação e Comparação de Empenho (Base vs Consulta Atual)
  empenhadoAnteriorConsulta?: number; // Empenho na versão anterior da base
  diferencaEmpenhadoConsulta?: number; // Diferença entre o valor empenhado atual e o anterior
  statusVariacaoEmpenho?: 'MAIOR' | 'MENOR_MAIOR_ZERO' | 'MENOR_ZERO' | 'IGUAL'; // Classificação da variação
  avisoTooltipVariacao?: string; // Texto explicativo com a diferença formatada
  
  empenhado: number; // Empenhado no ano consultado
  empenholiquidado: number;
  pago: number; // Pago no ano consultado
  
  // Totais acumulados plurianuais (garantidos rigorosamente <= dotacaoTotalOriginal)
  empenhadoAcumuladoTotal: number;
  pagoAcumuladoTotal: number;
  
  percentualEmpenhado: number; // em relação à dotação da MP (0% a 100.00%)
  percentualPago: number; // em relação à dotação da MP (0% a 100.00%)
  saldoAEmpenhar: number;
  saldoAPagar: number;
  
  isReaberta: boolean;
  anoOriginal: number;
  exercicioReabertura?: number; // Exercício orçamentário no qual a MP foi reaberta (Art. 167, § 2º da CF)
  
  validacaoConstitucional: ValidacaoConstitucional;
  linhasSiop: SiopItem[];
  cruzamentoIA: {
    confianca: 'ALTA' | 'MÉDIA' | 'ESTIMADA';
    metodoIdentificacao: string;
    resumoLegislativo: string;
    observacaoOrcamentaria: string;
  };

  // Metadados de Ingestão e Cruzamento de Dados
  origemDado?: string;
  alertaDefasagemSiop?: string;
  dotacaoAtual?: number;
  dotacaoInicial?: number;
  liquidado?: number;
  restosAPagar?: number;
  situacaoTramitacao?: string;
  acoesEnvolvidas?: string[];
  orgaosBeneficiarios?: string[];
}

export interface ConsultaFiltros {
  anos?: number[];
  ano?: number;
  incluirAnoAnterior?: boolean;
  termoBusca: string;
  filtroOrgao: string;
  filtroStatus: string;
  filtroTipoCredito?: string;
}

export interface RespostaConsultaSiop {
  sucesso: boolean;
  mensagem?: string;
  nomeArquivoOriginal?: string;
  anoConsultado: number;
  anosConsultados: number[];
  anoAnteriorConsultado?: number;
  totalMedidas: number;
  totaisGerais: {
    dotacaoTotal: number;
    empenhadoTotal: number;
    liquidadoTotal: number;
    pagoTotal: number;
    saldoAEmpenharTotal: number;
    saldoAPagarTotal: number;
    percentualEmpenhadoMedio: number;
    percentualPagoMedio: number;
    mpsComReabertura: number;
    reconciliacoesValidas: number;
  };
  totaisGeraisValorTotal?: {
    dotacaoTotal: number;
    empenhadoTotal: number;
    liquidadoTotal: number;
    pagoTotal: number;
    saldoAEmpenharTotal: number;
    saldoAPagarTotal: number;
    percentualEmpenhadoMedio: number;
    percentualPagoMedio: number;
  };
  totaisPorTipoCredito?: {
    extraordinario: { qtd: number; dotacao: number; empenhado: number; percEmpenhado: number };
    suplementar: { qtd: number; dotacao: number; empenhado: number; percEmpenhado: number };
    especial: { qtd: number; dotacao: number; empenhado: number; percEmpenhado: number };
    reabertura: { qtd: number; dotacao: number; empenhado: number; percEmpenhado: number };
  };
  medidas: MedidaProvisoria[];
  linhasSiopDetalhadas: SiopItem[];
  auditoriaIA: {
    resumoGeral: string;
    alertasConstitucionais: string[];
    fontesConsultadas: string[];
    dataConsulta: string;
  };
  dataHoraConsulta?: string;
  tempoRespostaMs?: number;
  fontesConsultadas?: string[];
  apisConsultadas?: string[];
  statusApis?: {
    senado: 'ONLINE' | 'OFFLINE' | 'SINCRONIZADO';
    siop: 'ONLINE' | 'OFFLINE' | 'SINCRONIZADO';
    tesouro: 'ONLINE' | 'OFFLINE' | 'SINCRONIZADO';
  };
  metadadosAuditoriaOficial?: MetadadosAuditoriaOficial;
  batimentoOficial?: BatimentoOficialSiop;
  tabelaMemoria?: TabelaMemoriaConsolidacao;
  statusBaseLegal?: {
    existe: boolean;
    ultimaAtualizacao: string | null;
    dataAtualizacaoFormatada: string;
    dataAtualizacaoDia: string;
    foiAtualizadoHoje: boolean;
    origem: string;
    totalMps?: number;
    emDownload: boolean;
    mensagem: string;
  };
}

export interface FiltrosMpState {
  numero: string;       // "TODOS" ou ex: "MPV 1.333/2026"
  ano: string;          // "TODOS" ou ex: "2026"
  tipoCredito: string;  // "TODOS", "Extraordinário", "Suplementar", "Especial", "Reabertura Extraordinário"
  status: string;       // "TODOS" ou situação legislativa
  tramitacao?: string;  // "TODOS", "TRAMITANDO", "FINALIZADA"
  orgao: string;        // "TODOS" ou nome do órgão
  unidadeOrcamentaria?: string; // "TODOS" ou código/descrição da Unidade Orçamentária (UO)
  reabertura: string;   // "TODOS", "REABERTAS", "DIRETAS"
  prazo: string;        // "TODOS", "PRORROGADO", "INICIAL"
  relator: string;      // "TODOS" ou nome do relator
}

export interface ItemMemoriaCalculo {
  id: string;
  linhaIndice: number; // Índice sequencial da linha física (1 a N)
  anoExercicio: number;
  codigoOrgao: string;
  descricaoOrgao: string;
  codigoAcao?: string;
  tituloAcao?: string;
  codigoPo?: string;
  descricaopo?: string;
  pidescricao?: string;
  chaveMp: string; // ex: "MPV-1385-2026"
  numeroMp: string; // ex: "1.385"
  anoMp: number; // ex: 2026
  tipoAto: string; // "MPV"
  dotacaoAtual: number;
  empenhado: number;
  liquidado: number;
  pago: number;
  saldoAEmpenhar: number;
  percentualExecucao: number;
  regraVinculo: string; // Regra exata que vinculou esta linha à MP
}

export interface ConsolidadoMemoriaMp {
  chaveMp: string;
  numeroMp: string;
  anoMp: number;
  tituloMp?: string;
  tipoCredito?: string;
  totalLinhas: number;
  linhasIndices: number[];
  dotacaoCalculada: number;
  empenhadoCalculado: number;
  liquidadoCalculado: number;
  pagoCalculado: number;
  saldoCalculado: number;
  percentualExecucao: number;
  statusConsistencia: 'CONCILIADO' | 'DIVERGENTE' | 'ALERTA';
  observacao?: string;
}

export interface TabelaMemoriaConsolidacao {
  anoExercicio: number;
  dataHoraGeracao: string;
  totalLinhasProcessadas: number;
  totalMpsMapeadas: number;
  somaDotacaoLinhas: number;
  somaEmpenhadoLinhas: number;
  somaLiquidadoLinhas: number;
  somaPagoLinhas: number;
  somaSaldoLinhas: number;
  somaDotacaoMps: number;
  somaEmpenhadoMps: number;
  somaSaldoMps: number;
  divergenciaDotacao: number;
  divergenciaEmpenhado: number;
  conciliado100: boolean;
  linhasSemMp: ItemMemoriaCalculo[];
  itens: ItemMemoriaCalculo[];
  resumoPorMp: ConsolidadoMemoriaMp[];
}

export interface RegraBatimentoVerificada {
  regra: string;
  descricao: string;
  valorEsperado: string;
  valorCalculado: string;
  status: 'APROVADO' | 'REPROVADO';
  detalhes: string;
}

export interface ItemConciliacaoMpSenado {
  numeroMp: string;
  anoMp: number;
  chaveCanonica: string;
  dotacaoSenado: number;
  dotacaoSiopDireta: number;
  dotacaoSiopAjustada: number;
  deficitInicial: number;
  linhasOrfasVinculadas: number;
  status: 'CONCILIADO_EXATO' | 'AJUSTADO_POR_CONCILIACAO' | 'DIVERGENCIA_DETECTADA';
  justificativa?: string;
}

export interface BatimentoSenadoSiopResultado {
  totalMpsAvaliadas: number;
  mpsConciliadas: number;
  mpsDivergentes: number;
  linhasOrfasDetectadas: number;
  linhasOrfasConciliadas: number;
  linhasOrfasPendentes: number;
  sucesso: boolean;
  alertarErro: boolean;
  mensagem: string;
  detalhesMps: ItemConciliacaoMpSenado[];
}

export interface BatimentoOficialSiop {
  statusBatimento: 'CONFERIDO_100_PERCENT' | 'DIVERGENCIA_IDENTIFICADA';
  conferidoComFonteOficial: boolean;
  anoExercicio: number;
  dotacaoOficial: number;
  empenhadoOficial: number;
  saldoOficial: number;
  percentualOficial: number;
  divergenciaDotacao: number;
  divergenciaEmpenhado: number;
  divergenciaSaldo: number;
  dataHoraBatimento: string;
  totalLinhasConferidas: number;
  totalMpsConferidas: number;
  regrasVerificadas: RegraBatimentoVerificada[];
  conclusaoAuditoria: string;
  batimentoSenadoSiop?: BatimentoSenadoSiopResultado;
}

export interface MetadadosAuditoriaOficial {
  hashSha256: string;
  dataHoraExtracaoIso: string;
  protocolo: string;
  statusIntegridade: 'AUTENTICO_E_VERIFICADO';
  orgaosOficiais: string[];
  endpointsConsultados: string[];
  validacaoAritmetica: {
    valido: boolean;
    mensagens: string[];
    divergenciasDetectadas: number;
  };
  totalBytesRecebidos?: number;
}

export interface PreferenciasUsuario {
  anoCorrente?: number;
  incluirReabertas?: boolean;
  valorTotal?: boolean;
  abaAtiva?: "CONSOLIDADO" | "PLANOS_ORCAMENTARIOS" | "RECONCILIACAO_CF" | "CRUZAMENTO_IA" | "VERIFICAR_DADOS";
  busca?: string;
  filtroTipoCredito?: string;
  filtroStatus?: string;
  filtroReabertura?: string;
}

export interface ItemHistoricoConsulta {
  id: string;
  dataHora: string;
  timestamp: number;
  anoPrincipal?: number;
  anosConsultados: number[];
  incluirReabertas: boolean;
  valorTotal?: boolean;
  totalMedidas: number;
  totalLinhasSiop: number;
  dotacaoTotal: number;
  empenhadoTotal: number;
  pagoTotal: number;
  saldoAEmpenharTotal: number;
  percentualEmpenhadoMedio: number;
  apisConsultadas: string[];
  tipoOrigem?: 'API' | 'UPLOAD_CSV';
  nomeArquivoOriginal?: string;
  preferenciasUsuario?: PreferenciasUsuario;
  dados?: RespostaConsultaSiop;
  dadosCompletos?: RespostaConsultaSiop;
}

export type TipoAlertaDivergencia = 
  | 'OMISSAO' 
  | 'DUPLICIDADE' 
  | 'DIVERGENCIA_VALOR' 
  | 'LINHA_ORFA' 
  | 'CONFORMIDADE' 
  | 'TRAVA_EXECUCAO';

export type GravidadeAlerta = 'CRITICO' | 'ALERTA' | 'INFO' | 'SUCESSO';

export interface AlertaDivergencia {
  id: string;
  tipo: TipoAlertaDivergencia;
  gravidade: GravidadeAlerta;
  titulo: string;
  descricao: string;
  mpId?: string;
  mpNumeroAno?: string;
  orgao?: string;
  acao?: string;
  planoInterno?: string;
  valorEsperado?: number;
  valorEncontrado?: number;
  diferenca?: number;
  linhasAfetadas?: SiopItem[];
  recomendacao: string;
  dataVerificacao?: string;
}

export interface SituacaoSenadoOficial {
  codigo: string;
  sigla?: string;
  descricao: string;
  dataCriacao?: string;
  dataExtincao?: string;
  ativa: boolean;
  origem: 'Senado Federal' | 'Câmara dos Deputados';
  fase?: string;
  termoCurtoMapeado?: string;
}

export interface ResumoIntegridade {
  totalLinhasSiop: number;
  totalMedidas: number;
  totalDotacaoLinhasSiop: number;
  totalDotacaoMedidas: number;
  totalEmpenhadoLinhasSiop: number;
  totalEmpenhadoMedidas: number;
  totalPagoLinhasSiop: number;
  totalPagoMedidas: number;
  divergenciaGlobalDotacao: number;
  statusGlobal: 'CONFORME' | 'DIVERGENTE' | 'ALERTA';
  totalAlertas: number;
  qtdOmissoes: number;
  qtdDuplicidades: number;
  qtdDivergenciasValor: number;
  qtdLinhasOrfas: number;
  qtdConformes: number;
  taxaConformidadePercentual: number;
}

export interface AuditoriaMpItem {
  mpId: string;
  mpNumeroAno: string;
  tipoCredito: string;
  dotacaoInformada: number;
  dotacaoLinhasSoma: number;
  diferencaDotacao: number;
  empenhadoInformado: number;
  empenhadoLinhasSoma: number;
  diferencaEmpenhado: number;
  pagoInformado: number;
  pagoLinhasSoma: number;
  diferencaPago: number;
  qtdLinhasAssociadas: number;
  status: 'EXATO' | 'OMISSAO' | 'DUPLICIDADE' | 'DIVERGENCIA';
  motivoStatus?: string;
}

export interface ResultadoVerificacaoReconciliacao {
  resumo: ResumoIntegridade;
  alertas: AlertaDivergencia[];
  detalhesMps: AuditoriaMpItem[];
  dataHoraExecucao: string;
}

// ==========================================
// Tipos para o Módulo de Emendas Parlamentares
// ==========================================

export type TipoResultadoPrimarioEmenda = 'RP6' | 'RP7' | 'RP8';
export type TipoAutorEmenda = 'INDIVIDUAL' | 'BANCADA' | 'COMISSAO';

export interface DestinoEmendaItem {
  id?: number | string;
  // Campos Oficiais SIOP - Cláusula Pétrea
  ano?: string | number;
  anoEmenda?: string | number;
  anoExercicio?: string | number;
  rp?: 'RP6' | 'RP7' | 'RP8' | string;
  tipoEmenda?: 'RP6' | 'RP7' | 'RP8' | string; // 'RP6' (Individual), 'RP7' (Bancada), 'RP8' (Comissão)
  marcadorResultadoPrimario?: 6 | 7 | 8 | number;
  autor?: string;
  tipoAutor?: TipoAutorEmenda;
  partido?: string;
  nroEmenda?: string;
  numeroEmenda?: string;
  orgao?: string;
  siglaOrgao?: string;
  codigoOrgao?: string;
  nomeOrgao?: string;
  nomeOrgaoUge: string;
  codigoFuncao?: string;
  nomeFuncao?: string;
  codigoSubfuncao?: string;
  nomeSubfuncao?: string;
  codigoAcao?: string;
  nomeAcao?: string;
  acao?: string;
  acaoOrcamentaria: string;
  dotacaoInicial?: number;
  dotacaoAtual?: number;
  dotacaoTotal?: number;
  empenhado?: number;
  valorEmpenhado?: number;
  percentualEmpenhado?: number;
  liquidado?: number;
  valorLiquidado?: number;
  pago?: number;
  valorPago?: number;
  percentualPago?: number;
  saldoAEmpenhar?: number;
  saldoAPagar?: number;
  cnpjFavorecido: string;
  nomeFavorecido: string;
  ufFavorecido?: string;
  uf?: string;
  municipioFavorecido?: string;
  localizador?: string;
  tipoEnte?: string; // 'Prefeitura Municipal', 'Governo Estadual', 'Fundo de Saúde', 'Hospital / Entidade'
  codOrgaoUge?: number;
  codUnidadeOrcamentaria?: number;
  nomeUnidadeOrcamentaria?: string;
  notaEmpenho: string;
  ehSaldoPendente?: boolean;
  categoriaEnte?: string;
  origemDestino?: 'SIAFI_PORTAL' | 'TRANSFEREGOV_PIX' | 'SIOP_OFICIAL' | 'CGU_EMENDAS_POR_EMENDA' | 'CGU_EMENDAS_POR_FAVORECIDO' | string;
  documentoSiafi?: string;
  faseDespesa?: string;
  dataEmissaoDocumento?: string;
  fichaTecnica?: FichaTecnicaRastreabilidade;
  codigoEmenda?: string;
  codigoIbge?: string | null;
  localidadeGasto?: string;
  naturezaJuridica?: string | null;
  tipoFavorecido?: string | null;
  valorRecebido?: number;
  statusQualidade?: StatusQualidadeDestino;
  destinoPrincipal?: DestinoPrincipal;
  sourceRecordId?: string;
  collectedAt?: string;
  rawHash?: string;
  // Campos Oficiais de Aplicação e Destino Territorial (CGU / SIOP)
  municipioDestino?: string | null;
  ufDestino?: string | null;
  codigoIbgeDestino?: string | null;
  origemMunicipioDestino?: string | null;
  statusIdentificacaoDestino?: string | null;
  municipioAplicacao?: string | null;
  ufAplicacao?: string | null;
  codigoIbgeAplicacao?: string | null;
  localidadeAplicacao?: string | null;
  codigoFavorecido?: string | null;
  codigoDocumento?: string | null;
}

export type StatusQualidadeDestino = 
  | 'CONFIRMADO' 
  | 'PARCIAL' 
  | 'DIVERGENTE' 
  | 'INDISPONIVEL' 
  | 'NAO_IDENTIFICADO';

export interface DestinoPrincipal {
  tipo: 'LOCALIDADE_APLICACAO' | 'RECEBEDOR_TRANSFERENCIA' | 'MUNICIPIO_DO_FAVORECIDO' | 'NAO_IDENTIFICADO';
  valor: string | null;
  confianca: 'ALTA' | 'MEDIA' | 'N/A';
  aviso?: string;
}

export interface LocalidadeAplicacaoItem {
  codigoEmenda: string;
  ano: number;
  municipioDestino: string | null;
  ufDestino: string | null;
  codigoIbge: string | null;
  localidadeGasto: string;
  funcao?: string;
  subfuncao?: string;
  programa?: string;
  acao?: string;
  po?: string;
  valorEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  source: 'CGU_EMENDAS_POR_EMENDA';
  sourceRecordId?: string;
  collectedAt?: string;
}

export interface FavorecidoFinanceiroItem {
  codigoEmenda: string;
  codigoFavorecido: string;
  nomeFavorecido: string;
  naturezaJuridica: string | null;
  tipoFavorecido: string | null;
  municipioFavorecido: string | null;
  ufFavorecido: string | null;
  valorRecebido: number;
  source: 'CGU_EMENDAS_POR_FAVORECIDO';
  sourceRecordId?: string;
  collectedAt?: string;
}

export interface TransferenciaInstrumentoItem {
  codigoEmenda?: string;
  instrumentoId: string;
  tipoInstrumento?: string;
  recebedorNome: string;
  recebedorCodigo?: string | null;
  municipioRecebedor: string | null;
  ufRecebedor: string | null;
  valorInstrumento: number | null;
  valorLiberado: number | null;
  valorPago: number | null;
  situacao: string;
  source: 'TRANSFEREGOV' | 'CGU_EMENDAS_CONVENIOS';
  sourceRecordId?: string;
  collectedAt?: string;
}

export interface DocumentoEmendaDestino {
  codigoEmenda: string;
  anoEmenda: number;
  codigoDocumento: string;
  faseDespesa: string;
  dataDocumento?: string;
  municipioAplicacao?: string;
  ufAplicacao?: string;
  codigoIbgeAplicacao?: string;
  localidadeAplicacao?: string;
  codigoFavorecido?: string;
  nomeFavorecido?: string;
  tipoFavorecido?: string;
  municipioFavorecido?: string;
  ufFavorecido?: string;
  codigoModalidadeAplicacao?: string;
  modalidadeAplicacao?: string;
  valorEmpenhado: number;
  valorPago: number;
  codigoAcao?: string;
  acao?: string;
  codigoPO?: string;
  planoOrcamentario?: string;
  collectedAt: string;
  source: 'PORTAL_TRANSPARENCIA_EMENDAS_DOCUMENTOS';
}

export type OrigemMunicipioDestino =
  | 'PORTAL_LOCALIDADE_APLICACAO'
  | 'PORTAL_FAVORECIDO'
  | 'TRANSFEREGOV'
  | 'NAO_IDENTIFICADO';

export type StatusIdentificacaoDestino =
  | 'MUNICIPIO_APLICACAO_OFICIAL'
  | 'MUNICIPIO_TRANSFEREGOV'
  | 'SOMENTE_MUNICIPIO_FAVORECIDO'
  | 'NAO_IDENTIFICADO';

export interface RegistroDestinoAnalitico {
  id: string;
  codigoEmenda: string;
  numeroEmenda: string;
  anoEmenda: number;
  autor: string;
  codigoAutor?: string;
  tipoAutor: string;
  tipoEmenda: string; // RP6, RP7, RP8
  codigoDocumento: string;
  faseDespesa: string;
  dataDocumento?: string;

  // Duas dimensões territoriais separadas (Seção 2)
  municipioAplicacao?: string | null;
  ufAplicacao?: string | null;
  codigoIbgeAplicacao?: string | null;
  localidadeAplicacao?: string | null;

  codigoFavorecido?: string | null;
  nomeFavorecido?: string | null;
  tipoFavorecido?: string | null;
  municipioFavorecido?: string | null;
  ufFavorecido?: string | null;

  // Campo analítico unificado para a coluna principal (Seção 3)
  municipioDestino: string | null;
  ufDestino: string | null;
  codigoIbgeDestino: string | null;
  origemMunicipioDestino: OrigemMunicipioDestino;

  // Indicador de qualidade (Seção 18)
  statusIdentificacaoDestino: StatusIdentificacaoDestino;

  valorEmpenhado: number;
  valorLiquidado?: number;
  valorPago: number;
  dotacaoAtual?: number;

  codigoAcao?: string;
  acao?: string;
  planoOrcamentario?: string;

  fonteMunicipio: string;
  situacao: 'Identificado' | 'Não identificado';
  collectedAt: string;
}

export interface ConsolidadoMunicipioDestino {
  codigoIbge: string;
  municipio: string;
  uf: string;
  qtdEmendas: number;
  qtdAutores: number;
  qtdDocumentos: number;
  valorEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  autores: string[];
  emendas: string[];
  statusIdentificacaoDestino: StatusIdentificacaoDestino;
  itens: RegistroDestinoAnalitico[];
}

export interface DocumentoDespesaItem {
  codigoEmenda: string;
  codigoDocumento: string;
  fase: 'EMPENHO' | 'LIQUIDACAO' | 'PAGAMENTO' | 'OUTRA' | null;
  dataDocumento: string | null;
  valorDocumento: number;
  codigoFavorecido: string | null;
  nomeFavorecido?: string | null;
  municipio?: string | null;
  uf?: string | null;
  municipioAplicacao?: string | null;
  ufAplicacao?: string | null;
  codigoIbgeAplicacao?: string | null;
  localidadeAplicacao?: string | null;
  municipioFavorecido?: string | null;
  ufFavorecido?: string | null;
  source: 'CGU_API_DOCUMENTOS';
  sourceRecordId?: string;
  collectedAt?: string;
}

export interface ResumoFinanceiroEmenda {
  dotacaoAtual: number;
  empenhado: number;
  liquidado: number;
  pago: number;
  rapPago: number;
  saldoNaoEmpenhado: number;
}

export interface LoteLoaItem {
  anoExecucao: string;
  qtdEmendas: string;
  numeroMateria: string;
  anoMateria: string;
  tipoMateria?: string;
}

export interface SenadorPtEmendas {
  codigoParlamentar: string;
  codigoAutorOrcamento: string;
  nomeParlamentar: string;
  nomeCompleto: string;
  uf: string;
  partido: string;
  casa?: 'SENADO' | 'CAMARA' | 'CONGRESSO' | 'MISTA';
  tipoEmenda?: 'RP6' | 'RP7' | 'RP8' | string;
  marcadorResultadoPrimario?: 6 | 7 | 8;
  tipoAutor?: TipoAutorEmenda;
  foto: string;
  email: string;
  cargoLideranca?: string;
  quantidadeEmendas: number;
  dotacaoTotal: number;
  valorEmpenhado: number;
  percentualEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  percentualPago: number;
  saldoAEmpenhar: number;
  saldoAPagar: number;
  destinos: DestinoEmendaItem[];
  resumoFinanceiro?: ResumoFinanceiroEmenda;
  localidadesAplicacao?: LocalidadeAplicacaoItem[];
  favorecidosFinanceiros?: FavorecidoFinanceiroItem[];
  transferenciasInstrumentos?: TransferenciaInstrumentoItem[];
  documentosDespesa?: DocumentoDespesaItem[];
  statusQualidadeGeral?: StatusQualidadeDestino;
  lotesLoa: LoteLoaItem[];
  fichaTecnica?: FichaTecnicaRastreabilidade;
  statusCobertura?: StatusCoberturaDado;
  emendasDetalhadas?: EmendaItemDetalhada[];
  pertenceBaseCanonica?: boolean;
  foraBaseCanonica?: boolean;
}

export type StatusCoberturaDado = 
  | 'INFORMACAO_CAPTURADA' 
  | 'CAMPO_OFICIALMENTE_VAZIO' 
  | 'FONTE_INDISPONIVEL' 
  | 'RECONCILIACAO_PENDENTE';

export interface EmendaItemDetalhada {
  codigoEmenda: string;
  numeroEmenda: string;
  ano: number;
  codigoAutor: string;
  nomeAutor: string;
  tipoAutor: TipoAutorEmenda;
  casa?: 'SENADO' | 'CAMARA' | 'CONGRESSO';
  partido?: string;
  uf?: string;
  pertenceBaseCanonica?: boolean;
  foraBaseCanonica?: boolean;
  tipoEmenda: 'RP6' | 'RP7' | 'RP8' | string;
  dotacaoInicial: number;
  dotacaoAtual: number;
  valorEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  saldoAEmpenhar: number;
  saldoAPagar: number;
  percentualEmpenhado: number;
  percentualPago: number;
  orgao?: string;
  codigoOrgao?: string;
  funcao?: string;
  subfuncao?: string;
  programa?: string;
  acao?: string;
  localizador?: string;
  destinos?: DestinoEmendaItem[];
  statusCobertura: StatusCoberturaDado;
  observacaoIntegridade?: string;
}

export interface RelatorioQualidadeCarga {
  totalEmendasEsperadasLoa: number;
  totalEmendasCarregadas: number;
  totalEmendasComDotacao: number;
  totalEmendasComExecucao: number;
  totalEmendasComExecucaoZero: number;
  totalDocumentosDespesaProcessados: number;
  totalMunicipiosComRecursosIdentificados: number;
  totalFavorecidosIdentificados: number;
  dotacaoTotalApurada: number;
  empenhadoTotalApurado: number;
  liquidadoTotalApurado: number;
  pagoTotalApurado: number;
  saldoTotalAEmpenhar: number;
  fontesConsultadas: string[];
  dataHoraExtracao: string;
  alertasIntegridade: string[];
  statusReconciliacao: 'CONCILIADO' | 'PENDENTE';
}

export interface StatusBaseOficial {
  existe: boolean;
  ultimaAtualizacao: string;
  dataAtualizacaoFormatada: string;
  dataAtualizacaoDia: string;
  foiAtualizadoHoje: boolean;
  tamanhoBytes: number;
  tamanhoFormatado: string;
  totalRegistros: number;
  origem: string;
  urlFonte?: string;
  mensagem?: string;
  emDownload?: boolean;
  timestampCargaProvedor?: number;
}

export type ParlamentarEmendas = SenadorPtEmendas;

export interface RespostaConsultaEmendas {
  sucesso: boolean;
  anoExercicio: number;
  partido: string;
  dataHoraConsulta: string;
  totalParlamentares?: number;
  totalSenadores: number;
  totalDeputados?: number;
  casasConsultadas?: Array<'SENADO' | 'CAMARA'>;
  rpsConsultados?: Array<'RP6' | 'RP7' | 'RP8'>;
  dotacaoTotalBancada: number;
  empenhadoTotalBancada: number;
  percentualEmpenhadoBancada: number;
  liquidadoTotalBancada: number;
  pagoTotalBancada: number;
  percentualPagoBancada: number;
  saldoAEmpenharBancada: number;
  saldoAPagarBancada: number;
  senadores: SenadorPtEmendas[];
  parlamentares?: ParlamentarEmendas[];
  fontesConsultadas: string[];
  metadadosAuditoriaOficial?: MetadadosAuditoriaOficial;
  statusBaseOficial?: StatusBaseOficial;
  relatorioQualidadeCarga?: RelatorioQualidadeCarga;
  emendasUniverso?: EmendaItemDetalhada[];
}

export type VisaoOrigemTipo = 'PARTIDO' | 'PARLAMENTAR' | 'BANCADA_UF' | 'CASA' | 'TIPO_EMENDA';
export type VisaoDestinoTipo = 'PARLAMENTAR' | 'PARTIDO' | 'ACAO' | 'MUNICIPIO' | 'ORGAO' | 'TIPO_ENTE' | 'ESTADO' | 'CASA' | 'TIPO_EMENDA' | 'TIPO_AUTOR';

export interface ItemConsolidadoDestino {
  id: string;
  chave: string;
  titulo: string;
  subtitulo?: string;
  tipo: VisaoDestinoTipo;
  codigoOrgao?: string;
  nomeOrgao?: string;
  orgaoUge?: string;
  uf?: string;
  cnpjFavorecido?: string;
  tipoEnte?: string;
  notaEmpenho?: string;
  qtdIndicacoes: number;
  autores: Array<{ nome: string; uf: string; foto?: string; codigoAutorOrcamento?: string; partido?: string; casa?: string }>;
  dotacaoTotal: number;
  valorEmpenhado: number;
  percentualEmpenhado: number;
  valorPago: number;
  percentualPago: number;
  saldoAPagar: number;
  destinosItens: Array<DestinoEmendaItem & { nomeSenador?: string; ufSenador?: string; fotoSenador?: string }>;
  casa?: 'SENADO' | 'CAMARA' | 'AMBAS' | string;
  partido?: string;
  partidoCompleto?: string;
  pertenceBaseCanonica?: boolean;
  foraBaseCanonica?: boolean;
  tipoClassificacao?: 'MUNICIPIO_ESPECIFICO' | 'MULTIPLO' | 'ESTADUAL' | 'NAO_INFORMADO';
}

export interface LogSincronizacaoItem {
  id: string;
  timestamp: string;
  tipo: 'AUTOMATICA' | 'MANUAL';
  status: 'SUCESSO' | 'ERRO' | 'EXECUTANDO';
  duracaoMs: number;
  mensagem: string;
  anoExercicio: number;
  totalAutores: number;
  totalEmendas: number;
}

export interface StatusSincronizacaoAdmin {
  agendadorAtivo: boolean;
  statusExecucao: 'OCIOSO' | 'EXECUTANDO' | 'SUCESSO' | 'ERRO';
  intervaloHoras: number;
  ultimaSincronizacao: string | null;
  proximaSincronizacao: string | null;
  totalLinhasArquivoBase: number;
  tamanhoArquivoBaseBytes: number;
  tamanhoArquivoBaseFormatado: string;
  dataModificacaoArquivoBase: string | null;
  totalRegistrosCache: number;
  taxaCoberturaCanonico: {
    totalParlamentaresVerificados: number;
    comCodigoOficialCmo: number;
    percentualCobertura: number;
  };
  historicoLogs: LogSincronizacaoItem[];
}

// ==========================================================
// MODELOS DO GUIA TÉCNICO OFICIAL DE EMENDAS PARLAMENTARES
// ==========================================================

export type StatusReconciliacaoEmenda = 'CONFIRMADO' | 'PARCIAL' | 'DIVERGENTE' | 'UNRESOLVED';

export interface FichaTecnicaRastreabilidade {
  exercicio: number;
  tipo: string;
  rp: 'RP6' | 'RP7' | 'RP8';
  modalidadeTransferencia?: 'Transferência Especial' | 'Transferência com Finalidade Definida' | 'Execução Direta / Coletiva';
  autor: string;
  casa: 'Senado Federal' | 'Câmara dos Deputados' | 'Congresso Nacional';
  partidoNaData: string;
  numeroSiop: string;
  codigoPortal: string;
  acao: string;
  localizador: string;
  po: string;
  gnd?: string;
  dotacaoAtual: number;
  empenhado: number;
  liquidado: number;
  pago: number;
  saldoParaEmpenhar: number;
  saldoAPagar: number;
  percentualEmpenhado: number;
  percentualPago: number;
  percentualDoEmpenhadoPago: number;
  rapInscrito?: number;
  rapPago?: number;
  fontePrimaria: string;
  cargaSiafi: string;
  validacao: string;
  beneficiarioIndicado: string;
  favorecidoEfetivo: string;
  instrumentoTransferegov: string;
  statusReconciliacao: StatusReconciliacaoEmenda;
  detalheReconciliacao?: string;
}

export interface FactEmendaProgramacao {
  exercicio: number;
  numeroEmenda: string;
  codigoAutorSiop: string;
  rp: 'RP6' | 'RP7' | 'RP8';
  identificadorUnicoLocalizador: string;
  esfera: string;
  uo: string;
  funcao: string;
  subfuncao: string;
  programa: string;
  acao: string;
  localizador: string;
  po: string;
  naturezaDespesa: string;
  fonte: string;
  idUso: string;
  valorAtual: number;
  snapshotDate: string;
  sourceUpdatedAt: string;
}

export interface CrosswalkEmenda {
  emendaId: string;
  exercicio: number;
  numeroEmendaSiop: string;
  codigoEmendaPortal: string;
  codigoAutorSiop: string;
  statusVinculo: StatusReconciliacaoEmenda;
  metodoVinculo: string;
}

export interface JanelaStatusState {
  aberta: boolean;
  etapa: "girando" | "desacelerando" | "parada" | "concluido";
  titulo: string;
  mensagem: string;
  detalhe?: string;
  numeroEtapa?: number;
  totalEtapas?: number;
  rotuloEtapa?: string;
  progresso?: number;
  marcador?: string;
}

export type CasaLegislativaOpcao = "SENADO" | "CAMARA";
export type TipoAutorOpcao = "DEPUTADO" | "SENADOR" | "BANCADA" | "COMISSAO";
export type TipoEmendaOpcao = "RP6" | "RP7" | "RP8";

