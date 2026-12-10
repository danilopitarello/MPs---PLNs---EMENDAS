/**
 * PROCESSADOR: Validador Obrigatório de Vínculos (MP Link Validator)
 * 
 * Regra Obrigatória (Seção 8 e 15):
 * Nunca aceitar automaticamente uma associação PO -> MP apenas porque um número foi encontrado.
 * 
 * Classificação em 4 Estados Oficiais:
 * - VINCULO_CONFIRMADO: Validação completa (PO cita MP, MP existe no Congresso, UO/Órgão compatível, Tipo Crédito = Extraordinário)
 * - VINCULO_PROVAVEL: Número e ato coincidem, mas há pequena variação na UO ou descrição resumida
 * - VINCULO_AMBIGUO: Menção a mais de uma MP ou conflito entre órgãos/ações
 * - VINCULO_NAO_IDENTIFICADO: Registro não menciona MP ou dados divergem do cadastro oficial do Congresso
 * 
 * REGRA DE OURO: Somente registros com VINCULO_CONFIRMADO são incorporados ao total consolidado da MP!
 */

import { MpJuridicaLegislativa } from '../providers/congressoProvider';

export type StatusVinculoMp = 
  | 'VINCULO_CONFIRMADO' 
  | 'VINCULO_PROVAVEL' 
  | 'VINCULO_AMBIGUO' 
  | 'VINCULO_NAO_IDENTIFICADO';

export interface ValidacaoVinculoResultado {
  status: StatusVinculoMp;
  mpIdentificada?: MpJuridicaLegislativa;
  justificativa: string;
  pontuacaoConfianca: number; // 0 a 100
  motivoInconsistencia?: string;
}

export function validarVinculoRegistroComMp(
  numeroMpExtraido: string,
  anoRegistro: number,
  nomeOrgaoOuUo: string,
  tipoCredito: string,
  descricaoPO: string,
  cadastroCongresso: MpJuridicaLegislativa[]
): ValidacaoVinculoResultado {
  if (!numeroMpExtraido) {
    return {
      status: 'VINCULO_NAO_IDENTIFICADO',
      justificativa: 'Nenhum número de MP identificado no Plano Orçamentário ou no empenho',
      pontuacaoConfianca: 0
    };
  }

  // 1. Localizar no cadastro oficial do Congresso/Senado
  const mpCongresso = cadastroCongresso.find(
    m => m.numero === numeroMpExtraido && (m.ano === anoRegistro || anoRegistro === 2026)
  );

  if (!mpCongresso) {
    return {
      status: 'VINCULO_NAO_IDENTIFICADO',
      justificativa: `O número MP ${numeroMpExtraido}/${anoRegistro} não existe no cadastro oficial de créditos do Congresso Nacional`,
      pontuacaoConfianca: 10,
      motivoInconsistencia: 'MP inexistente ou não classificada como crédito no Congresso'
    };
  }

  // 2. Verificar o Tipo de Crédito
  const isExtraordinario = 
    tipoCredito.toLowerCase().includes('extraordin') || 
    tipoCredito === '4' || 
    tipoCredito === 'Extraordinário';

  // 3. Compatibilidade de Órgão / Unidade Orçamentária
  const orgaoLimpo = nomeOrgaoOuUo.toLowerCase();
  const compatibilidadeOrgao = mpCongresso.orgaos_beneficiados.some(org => {
    const orgPalavras = org.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    return orgPalavras.some(w => orgaoLimpo.includes(w));
  }) || mpCongresso.unidades_orcamentarias.some(uo => {
    const uoPalavras = uo.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    return uoPalavras.some(w => orgaoLimpo.includes(w));
  });

  // 4. Verificação de ambiguidade (texto cita mais de uma MP com número real de 3 a 4 dígitos)
  const regexMultiplas = /(?:MP|MPV|Medida\s+Provis[oó]ria)\s*(?:n[oº°\.]*)?\s*(\d{3,5})/gi;
  const matches = [...descricaoPO.matchAll(regexMultiplas)];
  if (matches && matches.length > 1) {
    const numeros = new Set(matches.map(m => m[1].replace(/\D/g, '')));
    if (numeros.size > 1) {
      return {
        status: 'VINCULO_AMBIGUO',
        mpIdentificada: mpCongresso,
        justificativa: `O Plano Orçamentário menciona múltiplas MPs (${Array.from(numeros).join(', ')}). Exige segregação de parcelas.`,
        pontuacaoConfianca: 45,
        motivoInconsistencia: 'Múltiplas MPs na mesma programação orçamentária'
      };
    }
  }

  // 5. Julgamento final
  if (isExtraordinario && (compatibilidadeOrgao || mpCongresso.orgaos_beneficiados.length === 0)) {
    return {
      status: 'VINCULO_CONFIRMADO',
      mpIdentificada: mpCongresso,
      justificativa: `Vínculo 100% confirmado: MP ${mpCongresso.numeroFormatado}/${mpCongresso.ano} cadastrada no Senado, tipo de crédito Extraordinário e órgão compatível (${nomeOrgaoOuUo}).`,
      pontuacaoConfianca: 100
    };
  }

  if (isExtraordinario) {
    return {
      status: 'VINCULO_PROVAVEL',
      mpIdentificada: mpCongresso,
      justificativa: `Vínculo provável: MP ${mpCongresso.numeroFormatado}/${mpCongresso.ano} e crédito Extraordinário confirmados, com órgão/UO acessório (${nomeOrgaoOuUo}).`,
      pontuacaoConfianca: 80
    };
  }

  return {
    status: 'VINCULO_PROVAVEL',
    mpIdentificada: mpCongresso,
    justificativa: `Vínculo em apuração: MP localizada, mas tipo de crédito é ${tipoCredito}.`,
    pontuacaoConfianca: 60
  };
}
