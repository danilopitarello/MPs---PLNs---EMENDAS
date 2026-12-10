/**
 * SERVIÇO PÚBLICO CENTRAL DE ORÇAMENTO E MEDIDAS PROVISÓRIAS (Sem SIOP)
 * 
 * Arquitetura Oficial:
 * - Congresso Nacional / Senado Federal (Dados Abertos - Lexor)
 * - Portal da Transparência (Orçamento e Despesas Públicas - SIAFI)
 * - Transferegov (Transferências Especiais e Convênios)
 * - Tesouro Transparente (CKAN STN)
 */

import { consolidarMedidasProvisoriasPublicas, RelatorioConsolidadoMpsPublicas } from './processors/mpRegistryProcessor';
import { consultarEmendasParlamentaresPublicas, RelatorioEmendasPublicas } from './processors/emendasExecutionEngine';
import { executarAuditoriaPublicaMultiFontes, RelatorioAuditoriaPublica } from './processors/publicReconciliation';

export async function obterDadosOrcamentariosPublicos(ano: number = 2026): Promise<RelatorioConsolidadoMpsPublicas> {
  return await consolidarMedidasProvisoriasPublicas(ano);
}

export async function obterEmendasParlamentaresPublicas(
  ano: number = 2026,
  filtros?: {
    parlamentar?: string;
    partido?: string;
    uf?: string;
    tipoEmenda?: string;
    codigoEmenda?: string;
  }
): Promise<RelatorioEmendasPublicas> {
  return await consultarEmendasParlamentaresPublicas(ano, filtros);
}

export async function executarAuditoriaMultiFontes(ano: number = 2026): Promise<{
  auditoria: RelatorioAuditoriaPublica;
  mps: RelatorioConsolidadoMpsPublicas;
  emendas: RelatorioEmendasPublicas;
}> {
  const mps = await consolidarMedidasProvisoriasPublicas(ano);
  const emendas = await consultarEmendasParlamentaresPublicas(ano);
  const auditoria = executarAuditoriaPublicaMultiFontes(mps, emendas);

  return {
    auditoria,
    mps,
    emendas
  };
}
