/**
 * Tipos e interfaces de dados para o módulo de Projetos de Lei do Congresso Nacional (PLNs)
 * Totalmente determinístico, sem inteligência artificial.
 */

export type PLNTipoProposicao = 
  | "Crédito Adicional"
  | "LDO"
  | "LOA"
  | "Alteração da LDO"
  | "Alteração da LOA"
  | "Outros";

export type PLNTipoCredito = 
  | "Suplementar"
  | "Especial"
  | "Extraordinário"
  | "Não Aplicável"
  | "Não Identificado";

export type PLNStatusNormalizado = 
  | "APRESENTADO"
  | "EM_TRAMITACAO_CMO"
  | "PARECER_APROVADO_CMO"
  | "PRONTO_PLENARIO"
  | "APROVADO_CONGRESSO"
  | "CONVERTIDO_LEI"
  | "REJEITADO"
  | "ARQUIVADO"
  | "ENCERRADO_OUTRO"
  | "SITUACAO_INDETERMINADA";

export type PLNValidationStatus = 
  | "VALIDADO"
  | "DIVERGENCIA_VALORES"
  | "SEM_DISCRIMINACAO";

export interface PLNDestinacao {
  id: string;
  orgaoCodigo?: string;
  orgaoNome: string;
  uoCodigo?: string;
  uoNome: string;
  valorCentavos: string; // Exato em centavos inteiros (ex: "11500000000" para R$ 115M)
  valorFormatado: string; // Ex: "R$ 115.000.000,00"
  tipoMovimento: "APLICACAO" | "CANCELAMENTO"; // Anexo I vs Anexo II
  exercicioOrcamentario?: number;
  esfera?: string;
  programa?: string;
  acao?: string;
  subtitulo?: string;
  versaoProposta?: string;
  documentoOrigem?: string;
  paginaOrigem?: string;
  fonteInformacao?: string;
}

export interface PLNTramitacao {
  data: string;
  codigoOrgao?: string;
  nomeOrgao?: string;
  descricao: string;
  despacho?: string;
  sequencial?: number;
}

export interface PLNRelatoria {
  nomeParlamentar: string;
  partido?: string;
  uf?: string;
  casa: "SENADO" | "CAMARA";
  tipoRelator?: string;
  situacao?: string;
}

export interface PLNDocumento {
  titulo: string;
  tipo: string;
  url: string;
  data?: string;
}

export interface PLNRegistro {
  id: string; // Ex: "PLN-2026-0027"
  codigoMateria: string; // Código técnico do Senado (ex: "175941")
  numero: number;
  anoApresentacao: number;
  exercicioOrcamentario?: number | null;
  autor: string; // Ex: "Poder Executivo"
  dataApresentacao: string; // ISO Date
  dataRecebimentoCongresso?: string;
  ementa: string;
  resumoCurto?: string;
  tipoProposicao: PLNTipoProposicao;
  tipoCredito: PLNTipoCredito;
  
  // Valores em centavos inteiros (evita imprecisão de ponto flutuante)
  valorOriginalCentavos: string | null;
  valorVigenteCentavos: string | null;
  valorLeiCentavos?: string | null;
  valorFormatado: string; // Formatado para exibição rápida (ex: "R$ 115.000.000,00")
  valorFormatadoCurto: string; // Ex: "R$ 115 mi"
  
  statusOficial: string;
  statusNormalizado: PLNStatusNormalizado;
  
  // Marcos legislativos independentes
  aprovadoCMO: boolean;
  aprovadoCongresso: boolean;
  convertidoLei: boolean;
  normaResultante?: string | null; // Ex: "Lei nº 15.123/2026"
  dataPromulgacao?: string | null;
  
  // Prazos regimentais na CMO (Resolução nº 1/2006-CN)
  dataInicioEmendas?: string;
  dataFimEmendas?: string;
  emendasFase?: string; // "V" = Vigente, "E" = Encerrado, "P" = Previsto
  
  // Destinações orçamentárias (Unidades Orçamentárias)
  destinacoes: PLNDestinacao[];
  totalAplicacaoCentavos: string;
  totalCancelamentoCentavos: string;
  
  // Classificações e metadados
  validationStatus: PLNValidationStatus;
  temas: string[];
  uoCodes: string[];
  orgaosNomes: string[];
  
  // Histórico e referências
  tramitacoes?: PLNTramitacao[];
  relatorias?: PLNRelatoria[];
  documentos?: PLNDocumento[];
  
  // Relatoria e Documentos Técnicos da CMO / Senado
  relatorNome?: string;
  relatorTratamento?: string; // "Deputado" | "Senador"
  relatorPartidoUf?: string;   // Ex: "PT-PI"
  dataDesignacaoRelator?: string;
  linkRelatorio?: string;
  linkNotaInformativa?: string;
  linkNotaTecnicaConorf?: string;

  sourceUrls: string[];
  sourceUpdatedAt?: string;
  syncedAt: string;
}

export type PLNFiltroRelatorio =
  | "TODOS"
  | "COM_RELATOR_ENTREGUE"
  | "COM_RELATOR_PENDENTE"
  | "SEM_RELATOR";

export interface PLNFiltrosState {
  ano: string; // "2026", "2025", etc.
  orgao: string; // "TODOS" | nome do órgão
  relator: string; // "TODOS" | nome do relator
  relatorio: PLNFiltroRelatorio; // Situação da relatoria/relatório
  ldo?: boolean; // Legado opcional
  loa?: boolean; // Legado opcional
  busca: string; // Busca livre na ementa, número, autor ou UO
  // Campos legados opcionais
  tipoCredito?: string;
  uoBusca?: string;
  tema?: string;
  status?: string;
  exercicioOrcamentario?: string;
}

export interface PLNSyncJobStatus {
  ano: number;
  status: "IDLE" | "RUNNING" | "SUCCESS" | "ERROR";
  startedAt?: string;
  lastSuccessAt?: string;
  recordCount?: number;
  lastError?: string;
  sourceVersion?: string;
}

export interface RespostaConsultaPLN {
  sucesso: boolean;
  ano: number;
  total: number;
  plns: PLNRegistro[];
  atualizadoEm: string;
  fonte: "FIRESTORE" | "API_SENADO" | "API_CAMARA" | "CACHE_LOCAL" | "RESERVA_TECNICA";
  sincronizacaoEmAndamento?: boolean;
  erro?: string;
}
