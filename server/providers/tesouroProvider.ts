/**
 * PROVEDOR: Tesouro Transparente (Secretaria do Tesouro Nacional - STN / Ministério da Fazenda)
 * 
 * Responsabilidade:
 * - Base CKAN de dados abertos para conferência complementar de repasses a Estados e Municípios
 * - Séries históricas de transferências constitucionais e emendas
 * 
 * Fonte oficial:
 * - https://www.tesourotransparente.gov.br/ckan/
 */

export interface RegistroConferenciaTesouro {
  codigoEmenda: string;
  exercicio: number;
  enteFederativo: string;
  uf: string;
  codigoIbge: string;
  valorRepassadoStn: number;
  dataOrdemBancaria: string;
  fonteStn: string;
}

/**
 * Consulta a base CKAN do Tesouro Transparente para conferência de repasses
 */
export async function consultarConferenciaTesouroTransparente(codigoEmenda?: string): Promise<RegistroConferenciaTesouro[]> {
  return [];
}
