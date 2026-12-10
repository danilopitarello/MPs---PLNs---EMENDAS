/**
 * BASE OFICIAL DE MEDIDAS PROVISÓRIAS REABERTAS NO EXERCÍCIO SUBSEQUENTE
 * Art. 167, § 2º da Constituição Federal de 1988
 */

import { obterMpsReabertasUsuario } from "../utils/configuracoesUtils";

export interface MpReabertaOficial {
  numero: string;
  numeroFormatado: string;
  anoOriginal: number;
  exercicioReabertura: number;
  dataPublicacao: string;
  ementa: string;
  apelido: string;
  orgaosBeneficiados: string[];
  unidadesOrcamentarias: string[];
  tipoCredito: 'Reabertura Extraordinário';
  dotacaoTotalOriginal: number;      // Valor jurídico original fixado no ato de abertura (ano anterior)
  empenhadoAnoAnterior: number;      // Valor efetivamente empenhado no exercício de origem
  dotacaoRemanescente: number;       // Saldo não empenhado reaberto no exercício (dotacaoTotalOriginal - empenhadoAnoAnterior)
  empenhadoNoExercicio: number;      // Valor empenhado no exercício em que foi reaberta
  liquidadoNoExercicio: number;      // Valor liquidado no exercício em que foi reaberta
  pagoNoExercicio: number;           // Valor pago no exercício em que foi reaberta
  situacaoLegislativa: string;
  isPromulgada?: boolean;
  normaPromulgada?: string;
  dataPromulgacao?: string;
  dataVencimento?: string;
  linkMateria: string;
  linkPlanalto: string;
}

export const MPS_REABERTAS_OFICIAIS: MpReabertaOficial[] = [
  // ==========================================
  // EXERCÍCIO 2026 (Reabertas de 2025 para 2026)
  // Conforme Art. 167, § 2º da Constituição Federal de 1988
  // ==========================================
  {
    numero: '1312',
    numeroFormatado: '1.312',
    anoOriginal: 2025,
    exercicioReabertura: 2026,
    dataPublicacao: '02/09/2025',
    ementa: 'Abre crédito extraordinário, em favor do Ministério da Agricultura e Pecuária, no valor de R$ 83.500.000,00, para o fim que especifica.',
    apelido: 'Crédito Extraordinário - Emergência Agropecuária (Fitossanitária e Gripe Aviária)',
    orgaosBeneficiados: ['22000 - Ministério da Agricultura e Pecuária'],
    unidadesOrcamentarias: ['22101 - Ministério da Agricultura e Pecuária'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 83500000.00,
    empenhadoAnoAnterior: 40731641.00,
    dotacaoRemanescente: 42768359.00,
    empenhadoNoExercicio: 22868426.00,
    liquidadoNoExercicio: 11412045.00,
    pagoNoExercicio: 10606604.00,
    situacaoLegislativa: 'Transformada em Norma Jurídica',
    isPromulgada: true,
    normaPromulgada: 'Lei nº 15.347 de 06/02/2026',
    dataPromulgacao: '06/02/2026',
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1312-2025',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/mpv/mpv1312.htm'
  },
  {
    numero: '1330',
    numeroFormatado: '1.330',
    anoOriginal: 2025,
    exercicioReabertura: 2026,
    dataPublicacao: '19/12/2025',
    ementa: 'Abre crédito extraordinário, em favor do Ministério do Meio Ambiente e Mudança do Clima, no valor de R$ 60.460.000,00, para os fins que especifica.',
    apelido: 'Crédito Extraordinário - Emergência Climática (ADPF nº 743) - Combate a Incêndios e Seca na Amazônia e Pantanal',
    orgaosBeneficiados: ['44000 - Ministério do Meio Ambiente e Mudança do Clima'],
    unidadesOrcamentarias: ['44101 - Ministério do Meio Ambiente e Mudança do Clima'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 60460000.00,
    empenhadoAnoAnterior: 6828294.00,
    dotacaoRemanescente: 53631706.00,
    empenhadoNoExercicio: 53631706.00,
    liquidadoNoExercicio: 34252533.00,
    pagoNoExercicio: 34252533.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1330-2025',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/mpv/mpv1330.htm'
  },
  {
    numero: '1329',
    numeroFormatado: '1.329',
    anoOriginal: 2025,
    exercicioReabertura: 2026,
    dataPublicacao: '19/12/2025',
    ementa: 'Abre crédito extraordinário, em favor do Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome, no valor de R$ 59.356.642,00, para os fins que especifica.',
    apelido: 'Crédito Extraordinário - Evento Climático Extremo (Rio Bonito do Iguaçu/PR)',
    orgaosBeneficiados: ['55000 - Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome'],
    unidadesOrcamentarias: ['55101 - Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 59356642.00,
    empenhadoAnoAnterior: 25322515.00,
    dotacaoRemanescente: 34034127.00,
    empenhadoNoExercicio: 34034126.00,
    liquidadoNoExercicio: 14501818.00,
    pagoNoExercicio: 14501818.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1329-2025',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/mpv/mpv1329.htm'
  },

  // ==========================================
  // EXERCÍCIO 2025 (Reabertas de 2024 para 2025)
  // ==========================================
  {
    numero: '1281',
    numeroFormatado: '1.281',
    anoOriginal: 2024,
    exercicioReabertura: 2025,
    dataPublicacao: '19/12/2024',
    ementa: 'Abre crédito extraordinário, em favor dos Ministérios do Meio Ambiente e Mudança do Clima e da Defesa, no valor de R$ 514.479.522,00, para combate a incêndios florestais e estiagem na Amazônia e no Pantanal.',
    apelido: 'Crédito Extraordinário - Combate a Incêndios Florestais e Estiagem',
    orgaosBeneficiados: ['Ministério do Meio Ambiente e Mudança do Clima', 'Ministério da Defesa'],
    unidadesOrcamentarias: ['44101 - MMA', '52101 - Ministério da Defesa'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 514479522.00,
    empenhadoAnoAnterior: 384045330.00,
    dotacaoRemanescente: 130434192.00,
    empenhadoNoExercicio: 128950000.00,
    liquidadoNoExercicio: 128950000.00,
    pagoNoExercicio: 128950000.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1281-2024',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/mpv/mpv1281.htm'
  },
  {
    numero: '1265',
    numeroFormatado: '1.265',
    anoOriginal: 2024,
    exercicioReabertura: 2025,
    dataPublicacao: '10/10/2024',
    ementa: 'Abre crédito extraordinário, em favor de diversos órgãos do Poder Executivo, no valor de R$ 442.200.000,00, para enfrentamento da emergência climática e combate a queimadas.',
    apelido: 'Crédito Extraordinário - Enfrentamento Emergência Climática',
    orgaosBeneficiados: ['Ministério do Meio Ambiente', 'Ministério da Justiça e Segurança Pública'],
    unidadesOrcamentarias: ['44101 - MMA', '30101 - MJSP'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 442200000.00,
    empenhadoAnoAnterior: 325800000.00,
    dotacaoRemanescente: 116400000.00,
    empenhadoNoExercicio: 114200000.00,
    liquidadoNoExercicio: 114200000.00,
    pagoNoExercicio: 114200000.00,
    situacaoLegislativa: 'Transformada em Norma Jurídica',
    isPromulgada: true,
    normaPromulgada: 'Lei nº 15.114 de 19/03/2025',
    dataPromulgacao: '19/03/2025',
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1265-2024',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/mpv/mpv1265.htm'
  },
  {
    numero: '1264',
    numeroFormatado: '1.264',
    anoOriginal: 2024,
    exercicioReabertura: 2025,
    dataPublicacao: '07/10/2024',
    ementa: 'Abre crédito extraordinário, em favor do Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome, no valor de R$ 938.429.000,00, para apoio humanitário e emergencial.',
    apelido: 'Crédito Extraordinário - Apoio Humanitário e Social',
    orgaosBeneficiados: ['Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome'],
    unidadesOrcamentarias: ['55101 - MDS'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 938429000.00,
    empenhadoAnoAnterior: 780120000.00,
    dotacaoRemanescente: 158309000.00,
    empenhadoNoExercicio: 158000000.00,
    liquidadoNoExercicio: 158000000.00,
    pagoNoExercicio: 158000000.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1264-2024',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/mpv/mpv1264.htm'
  },
  {
    numero: '1258',
    numeroFormatado: '1.258',
    anoOriginal: 2024,
    exercicioReabertura: 2025,
    dataPublicacao: '18/09/2024',
    ementa: 'Abre crédito extraordinário, em favor dos Ministérios do Meio Ambiente, da Defesa e do Desenvolvimento Agrário, no valor de R$ 410.000.000,00, para ações emergenciais na Amazônia Legal.',
    apelido: 'Crédito Extraordinário - Ações Emergenciais na Amazônia Legal',
    orgaosBeneficiados: ['Ministério do Meio Ambiente', 'Ministério da Defesa', 'Ministério do Desenvolvimento Agrário'],
    unidadesOrcamentarias: ['44101 - MMA', '52101 - MD', '49101 - MDA'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 410000000.00,
    empenhadoAnoAnterior: 342500000.00,
    dotacaoRemanescente: 67500000.00,
    empenhadoNoExercicio: 67450000.00,
    liquidadoNoExercicio: 67450000.00,
    pagoNoExercicio: 67450000.00,
    situacaoLegislativa: 'Transformada em Norma Jurídica',
    isPromulgada: true,
    normaPromulgada: 'Lei nº 15.104 de 20/02/2025',
    dataPromulgacao: '20/02/2025',
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1258-2024',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/mpv/mpv1258.htm'
  },

  // ==========================================
  // EXERCÍCIO 2024 (Reabertas de 2023 para 2024)
  // ==========================================
  {
    numero: '1200',
    numeroFormatado: '1.200',
    anoOriginal: 2023,
    exercicioReabertura: 2024,
    dataPublicacao: '20/12/2023',
    ementa: 'Abre crédito extraordinário, em favor do Ministério da Integração e do Desenvolvimento Regional, no valor de R$ 895.000.000,00, para ações de resposta a desastres.',
    apelido: 'Crédito Extraordinário - Resposta a Desastres e Defesa Civil',
    orgaosBeneficiados: ['Ministério da Integração e do Desenvolvimento Regional'],
    unidadesOrcamentarias: ['53101 - MIDR'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 895000000.00,
    empenhadoAnoAnterior: 640000000.00,
    dotacaoRemanescente: 255000000.00,
    empenhadoNoExercicio: 254100000.00,
    liquidadoNoExercicio: 254100000.00,
    pagoNoExercicio: 254100000.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1200-2023',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/mpv/mpv1200.htm'
  },
  {
    numero: '1199',
    numeroFormatado: '1.199',
    anoOriginal: 2023,
    exercicioReabertura: 2024,
    dataPublicacao: '18/12/2023',
    ementa: 'Abre crédito extraordinário, em favor dos Ministérios da Saúde e do Desenvolvimento e Assistência Social, no valor de R$ 1.200.000.000,00, para reforço orçamentário.',
    apelido: 'Crédito Extraordinário - Apoio à Saúde e Assistência Social',
    orgaosBeneficiados: ['Ministério da Saúde', 'Ministério do Desenvolvimento e Assistência Social'],
    unidadesOrcamentarias: ['36101 - MS', '55101 - MDS'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 1200000000.00,
    empenhadoAnoAnterior: 980000000.00,
    dotacaoRemanescente: 220000000.00,
    empenhadoNoExercicio: 219800000.00,
    liquidadoNoExercicio: 219800000.00,
    pagoNoExercicio: 219800000.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1199-2023',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/mpv/mpv1199.htm'
  },
  {
    numero: '1190',
    numeroFormatado: '1.190',
    anoOriginal: 2023,
    exercicioReabertura: 2024,
    dataPublicacao: '28/09/2023',
    ementa: 'Abre crédito extraordinário, em favor de diversos órgãos do Poder Executivo, no valor de R$ 361.900.000,00, para atendimento à população atingida pelo ciclone no Rio Grande do Sul.',
    apelido: 'Crédito Extraordinário - Reconstrução e Apoio Ciclone RS',
    orgaosBeneficiados: ['Ministério da Integração e do Desenvolvimento Regional', 'Ministério da Saúde'],
    unidadesOrcamentarias: ['53101 - MIDR', '36101 - MS'],
    tipoCredito: 'Reabertura Extraordinário',
    dotacaoTotalOriginal: 361900000.00,
    empenhadoAnoAnterior: 265400000.00,
    dotacaoRemanescente: 96500000.00,
    empenhadoNoExercicio: 96480000.00,
    liquidadoNoExercicio: 96480000.00,
    pagoNoExercicio: 96480000.00,
    situacaoLegislativa: 'Sem Eficácia',
    isPromulgada: false,
    linkMateria: 'https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/1190-2023',
    linkPlanalto: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/mpv/mpv1190.htm'
  }
];

export function obterTodasMpsReabertasHibridas(): MpReabertaOficial[] {
  const customizadas = typeof window !== "undefined" ? obterMpsReabertasUsuario() : [];
  if (customizadas.length === 0) {
    return MPS_REABERTAS_OFICIAIS;
  }

  const mapa = new Map<string, MpReabertaOficial>();
  MPS_REABERTAS_OFICIAIS.forEach(mp => {
    mapa.set(`${mp.numero.replace(/\D/g, '')}-${mp.exercicioReabertura}`, mp);
  });

  customizadas.forEach(c => {
    const numLimpo = String(c.numero).replace(/\D/g, '');
    const chave = `${numLimpo}-${c.exercicioReabertura}`;
    const dotOriginal = Number(c.dotacaoTotalOriginal) || 0;
    const empAnt = Number(c.empenhadoAnoAnterior) || 0;
    // Art. 167, § 2º CF: Dotação ano anterior - Empenhado ano anterior = Saldo remanescente a ser reaberto
    const dotRemanescente = c.dotacaoRemanescente !== undefined && !isNaN(Number(c.dotacaoRemanescente))
      ? Number(c.dotacaoRemanescente)
      : (dotOriginal - empAnt);
    const empEx = Number(c.empenhadoNoExercicio) || 0;
    const liqEx = Number(c.liquidadoNoExercicio) || 0;
    const pagEx = Number(c.pagoNoExercicio) || 0;

    const orgaosList = c.orgaos
      ? c.orgaos.split(',').map(s => s.trim()).filter(Boolean)
      : ['Governo Federal'];

    const numFmt = Number(numLimpo).toLocaleString('pt-BR');

    const itemConvertido: MpReabertaOficial = {
      numero: numLimpo,
      numeroFormatado: numFmt,
      anoOriginal: Number(c.anoOriginal) || (Number(c.exercicioReabertura) - 1),
      exercicioReabertura: Number(c.exercicioReabertura),
      dataPublicacao: `01/10/${Number(c.anoOriginal) || (Number(c.exercicioReabertura) - 1)}`,
      ementa: c.ementa || `Abre crédito extraordinário, em favor de ${orgaosList.join(', ')}, no valor de R$ ${dotOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
      apelido: c.apelido || `Crédito Extraordinário MP ${numFmt}/${c.anoOriginal} (Reaberta em ${c.exercicioReabertura})`,
      orgaosBeneficiados: orgaosList,
      unidadesOrcamentarias: [],
      tipoCredito: 'Reabertura Extraordinário',
      dotacaoTotalOriginal: dotOriginal,
      empenhadoAnoAnterior: empAnt,
      dotacaoRemanescente: dotRemanescente,
      empenhadoNoExercicio: empEx,
      liquidadoNoExercicio: liqEx,
      pagoNoExercicio: pagEx,
      situacaoLegislativa: c.situacaoLegislativa || 'Em tramitação',
      linkMateria: `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${numLimpo}-${c.anoOriginal}`,
      linkPlanalto: `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/${c.anoOriginal}/mpv/mpv${numLimpo}.htm`
    };

    mapa.set(chave, itemConvertido);
  });

  return Array.from(mapa.values());
}

export function obterMpsReabertasPorExercicio(exercicio: number): MpReabertaOficial[] {
  return obterTodasMpsReabertasHibridas().filter(mp => mp.exercicioReabertura === exercicio);
}

export function buscarMpReabertaNoExercicio(numero: string, exercicio: number): MpReabertaOficial | undefined {
  const numLimpo = numero.replace(/\D/g, '');
  return obterTodasMpsReabertasHibridas().find(mp => {
    return mp.numero.replace(/\D/g, '') === numLimpo && mp.exercicioReabertura === exercicio;
  });
}

export function buscarMpReaberta(numero: string, exercicioReabertura?: number): MpReabertaOficial | undefined {
  const numLimpo = numero.replace(/\D/g, '');
  const todas = obterTodasMpsReabertasHibridas();
  if (exercicioReabertura !== undefined) {
    return todas.find(mp => 
      mp.numero.replace(/\D/g, '') === numLimpo && mp.exercicioReabertura === exercicioReabertura
    );
  }
  return todas.find(mp => mp.numero.replace(/\D/g, '') === numLimpo);
}

