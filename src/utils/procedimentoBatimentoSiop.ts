import { BatimentoOficialSiop, RegraBatimentoVerificada, MedidaProvisoria, RespostaConsultaSiop } from '../types';

export const PARAMETROS_OFICIAIS_SIOP_CLIENT: Record<number, {
  dotacaoOficial: number;
  empenhadoOficial: number;
  saldoOficial: number;
  percentualOficial: number;
  reabertoOficial: number;
}> = {
  2026: {
    dotacaoOficial: 107473005104.00,
    empenhadoOficial: 87931842808.52,
    saldoOficial: 19541162295.48,
    percentualOficial: 81.82,
    reabertoOficial: 130434192.00,
  }
};

/**
 * Utilitário de formatação de valores para batimento oficial
 */
export function formatarMoedaBatimento(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatarMilhoesBatimento(valor: number): string {
  const milhoes = valor / 1000000;
  return `R$ ${milhoes.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} mi`;
}
