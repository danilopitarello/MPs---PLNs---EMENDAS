/**
 * PROVEDOR: Portal da Transparência (CGU / Tesouro Nacional - SIAFI)
 * 
 * Responsabilidade:
 * - Leitura e estruturação dos arquivos públicos de Orçamento da Despesa
 * - Despesas públicas derivadas do SIAFI (Empenho, Liquidação, Pagamento)
 * - Base consolidada pública de Emendas Parlamentares e Documentos de Despesa
 * - Dicionário de dados oficial e tipificação de créditos adicionais
 * 
 * Fontes oficiais:
 * - https://portaldatransparencia.gov.br/download-de-dados/orcamento-despesa
 * - https://portaldatransparencia.gov.br/download-de-dados/despesas
 * - https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares
 * - https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares-documentos
 */

export interface RegistroOrcamentoTransparencia {
  exercicio: number;
  codigoOrgao: string;
  nomeOrgao: string;
  codigoUO: string;
  nomeUO: string;
  funcao: string;
  subfuncao: string;
  programa: string;
  acao: string;
  subtitulo: string;
  gnd: string;
  fonte: string;
  orcamentoInicial: number;
  orcamentoAtualizado: number;
  empenhadoTotalProg: number;
  pagoTotalProg: number;
}

export interface RegistroDespesaEmpenhoTransparencia {
  exercicio: number;
  codigoOrgao: string;
  nomeOrgao: string;
  codigoUO: string;
  nomeUO: string;
  funcao: string;
  subfuncao: string;
  programa: string;
  acao: string;
  subtitulo: string;
  codigoPO: string;
  descricaoPO: string;
  fonteRecursos: string;
  gnd: string;
  elementoDespesa: string;
  tipoCredito: 'Extraordinário' | 'Especial' | 'Suplementar' | 'Inicial' | string;
  numeroEmpenho: string;
  dataEmpenho: string;
  valorEmpenho: number;
  favorecido: string;
  documentoOrigem: string;
  situacaoEmpenho: string;
  chaveTecnica: string; // exercicio+UO+prog+acao+subtitulo+PO+fonte+GND+tipoCredito
}

export interface RegistroLiquidacaoTransparencia {
  exercicio: number;
  numeroEmpenho: string;
  documentoLiquidacao: string;
  dataLiquidacao: string;
  valorLiquidado: number;
  chaveTecnica: string;
}

export interface RegistroPagamentoTransparencia {
  exercicio: number;
  numeroEmpenho: string;
  documentoPagamento: string;
  dataPagamento: string;
  valorPago: number;
  chaveTecnica: string;
}

export interface RegistroEmendaPortalTransparencia {
  codigoEmenda: string; // 12 dígitos
  anoEmenda: number;
  tipoEmenda: string;
  codigoAutor: string;
  nomeAutor: string;
  numeroEmenda: string;
  localidadeGasto: string;
  codigoMunicipioIbge: string;
  funcao: string;
  subfuncao: string;
  programa: string;
  acao: string;
  codigoPO: string;
  nomePO: string;
  valorEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  valorRapInscrito: number;
  valorRapCancelado: number;
  valorRapPago: number;
}

export interface DocumentoDespesaEmendaTransparencia {
  codigoEmenda: string;
  tipoEmenda: string;
  autor: string;
  numeroEmenda: string;
  codigoDocumento: string;
  dataDocumento: string;
  valorEmpenhado: number;
  valorLiquidado: number;
  valorPago: number;
  localidadeAplicacao: string;
  fase: 'Empenho' | 'Liquidação' | 'Pagamento';
}

/**
 * Cria a chave técnica de execução orçamentária para garantir rastreabilidade estrita
 */
export function gerarChaveTecnicaExecucao(item: {
  exercicio: number;
  codigoUO: string;
  programa: string;
  acao: string;
  subtitulo: string;
  codigoPO: string;
  fonteRecursos: string;
  gnd: string;
  tipoCredito: string;
}): string {
  return [
    item.exercicio,
    item.codigoUO.trim(),
    item.programa.trim(),
    item.acao.trim(),
    item.subtitulo.trim(),
    item.codigoPO.trim(),
    item.fonteRecursos.trim(),
    item.gnd.trim(),
    item.tipoCredito.trim()
  ].join('|');
}
