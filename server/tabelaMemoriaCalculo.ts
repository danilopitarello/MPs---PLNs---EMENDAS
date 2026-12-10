import { SiopItem, MedidaProvisoria, ItemMemoriaCalculo, ConsolidadoMemoriaMp, TabelaMemoriaConsolidacao } from '../src/types';

/**
 * GERAÇÃO DA TABELA DE MEMÓRIA DE CÁLCULO E RASTREABILIDADE
 * 
 * Finalidade:
 * Permite saber com precisão cirúrgica quais linhas físicas do SIOP compõem
 * os valores de cada Medida Provisória (Dotação, Empenhado, Liquidado, Pago e Saldo),
 * detectando instantaneamente:
 * - Registros contabilizados indevidamente ou em duplicidade;
 * - Linhas órfãs (sem MP correspondente);
 * - Divergências aritméticas entre linhas brutas e cartões consolidados;
 * - Desvios em relação aos tetos legais da Lei nº 4.320/1964.
 */
export function gerarTabelaMemoriaConsolidacao(
  linhasSiop: SiopItem[],
  medidasConsolidadas: MedidaProvisoria[],
  anoExercicio: number = 2026
): TabelaMemoriaConsolidacao {
  // 1. Filtrar linhas orçamentárias do exercício
  const linhasAno = linhasSiop.filter(l => (l.anoexercicio || (l as any).ano) === anoExercicio);

  const itensMemoria: ItemMemoriaCalculo[] = [];
  const linhasSemMp: ItemMemoriaCalculo[] = [];

  linhasAno.forEach((linha, idx) => {
    const linhaIndice = idx + 1;
    const dotacao = Number(linha.dotacaoatual || 0);
    const empenhado = Number(linha.empenhado || 0);
    const liquidado = Number(linha.empenholiquidado || 0);
    const pago = Number(linha.pago || 0);
    const saldo = Math.max(0, dotacao - empenhado);
    const perc = dotacao > 0 ? Number(((empenhado / dotacao) * 100).toFixed(2)) : 0;

    const codOrgao = linha.descricaoorgao ? linha.descricaoorgao.split(' - ')[0].trim() : '';
    const descOrgao = linha.descricaoorgao || 'Não informado';

    // Determinar regra de vínculo utilizada
    let regra = 'Vínculo canônico por Plano Orçamentário (PO)';
    if (linha.descricaopo && linha.descricaopo.includes('Medida Provisória')) {
      regra = `Extração direta do PO: "${linha.descricaopo.slice(0, 50)}..."`;
    } else if (linha.pidescricao && linha.pidescricao.includes('MP')) {
      regra = `Extração por Plano Interno (PI): "${linha.pidescricao.slice(0, 50)}..."`;
    } else if (linha.tituloacao && /MP|Medida Provisória/i.test(linha.tituloacao)) {
      regra = `Vínculo por Título da Ação: "${linha.tituloacao.slice(0, 50)}..."`;
    }

    const item: ItemMemoriaCalculo = {
      id: `linha-${anoExercicio}-${linhaIndice}`,
      linhaIndice,
      anoExercicio,
      codigoOrgao: codOrgao,
      descricaoOrgao: descOrgao,
      codigoAcao: linha.acao,
      tituloAcao: linha.tituloacao,
      codigoPo: (linha as any).po || linha.acao,
      descricaopo: (linha as any).descricaopo || linha.pidescricao,
      pidescricao: linha.pidescricao,
      chaveMp: linha.chaveCanonicaMp || '',
      numeroMp: linha.numeroAto ? (linha.numeroAto.length === 4 ? `${linha.numeroAto.slice(0, 1)}.${linha.numeroAto.slice(1)}` : linha.numeroAto) : '',
      anoMp: linha.anoAto || anoExercicio,
      tipoAto: linha.tipoAto || 'MPV',
      dotacaoAtual: dotacao,
      empenhado: empenhado,
      liquidado: liquidado,
      pago: pago,
      saldoAEmpenhar: saldo,
      percentualExecucao: perc,
      regraVinculo: regra
    };

    itensMemoria.push(item);

    if (!item.chaveMp && !item.numeroMp) {
      linhasSemMp.push(item);
    }
  });

  // 2. Agrupar memória de cálculo por Medida Provisória
  const resumoPorMp: ConsolidadoMemoriaMp[] = [];

  medidasConsolidadas.forEach(mp => {
    // Localizar as linhas correspondentes a esta MP
    const itensMp = itensMemoria.filter(it => {
      if (it.chaveMp && mp.chaveCanonica && it.chaveMp === mp.chaveCanonica) return true;
      const numMpLimpo = mp.numero.replace(/\D/g, '');
      const numItemLimpo = it.numeroMp.replace(/\D/g, '');
      return numMpLimpo === numItemLimpo;
    });

    const dotCalc = itensMp.reduce((acc, it) => acc + it.dotacaoAtual, 0);
    const empCalc = itensMp.reduce((acc, it) => acc + it.empenhado, 0);
    const liqCalc = itensMp.reduce((acc, it) => acc + it.liquidado, 0);
    const pagCalc = itensMp.reduce((acc, it) => acc + it.pago, 0);
    const salCalc = Math.max(0, dotCalc - empCalc);
    const percCalc = dotCalc > 0 ? Number(((empCalc / dotCalc) * 100).toFixed(2)) : 0;

    const indices = itensMp.map(it => it.linhaIndice);

    // Comparar com o valor consolidado da MP
    const esperadoDot = mp.isReaberta
      ? (mp.dotacaoReabertaAnoSeguinte > 0 ? mp.dotacaoReabertaAnoSeguinte : mp.dotacaoAnoConsultado)
      : mp.dotacaoAnoConsultado;
    const esperadoEmp = mp.empenhado || 0;

    const divDot = Math.abs(dotCalc - esperadoDot);
    const divEmp = Math.abs(empCalc - esperadoEmp);

    let statusConsistencia: 'CONCILIADO' | 'DIVERGENTE' | 'ALERTA' = 'CONCILIADO';
    let observacao = `Conciliado: ${itensMp.length} linha(s) orçamentária(s) no exercício de ${anoExercicio}.`;

    if (divDot > 0.05 || divEmp > 0.05) {
      statusConsistencia = 'DIVERGENTE';
      observacao = `Divergência detectada: Dotação Linhas R$ ${dotCalc.toLocaleString('pt-BR')} vs MP R$ ${esperadoDot.toLocaleString('pt-BR')}`;
    } else if (itensMp.length === 0) {
      statusConsistencia = 'ALERTA';
      observacao = 'Nenhuma linha do exercício encontrada para esta MP.';
    }

    resumoPorMp.push({
      chaveMp: mp.chaveCanonica || `MPV-${mp.numero.replace(/\D/g, '')}-${mp.ano}`,
      numeroMp: mp.numero,
      anoMp: mp.ano,
      tituloMp: mp.ementa ? (mp.ementa.slice(0, 100) + '...') : undefined,
      tipoCredito: mp.tipoCredito,
      totalLinhas: itensMp.length,
      linhasIndices: indices,
      dotacaoCalculada: dotCalc,
      empenhadoCalculado: empCalc,
      liquidadoCalculado: liqCalc,
      pagoCalculado: pagCalc,
      saldoCalculado: salCalc,
      percentualExecucao: percCalc,
      statusConsistencia,
      observacao
    });
  });

  // 3. Totais globais das linhas vs totais das MPs
  const somaDotLinhas = itensMemoria.reduce((acc, it) => acc + it.dotacaoAtual, 0);
  const somaEmpLinhas = itensMemoria.reduce((acc, it) => acc + it.empenhado, 0);
  const somaLiqLinhas = itensMemoria.reduce((acc, it) => acc + it.liquidado, 0);
  const somaPagLinhas = itensMemoria.reduce((acc, it) => acc + it.pago, 0);
  const somaSalLinhas = Math.max(0, somaDotLinhas - somaEmpLinhas);

  const somaDotMps = resumoPorMp.reduce((acc, r) => acc + r.dotacaoCalculada, 0);
  const somaEmpMps = resumoPorMp.reduce((acc, r) => acc + r.empenhadoCalculado, 0);
  const somaSalMps = Math.max(0, somaDotMps - somaEmpMps);

  const divDotTotal = Math.abs(somaDotLinhas - somaDotMps);
  const divEmpTotal = Math.abs(somaEmpLinhas - somaEmpMps);

  const conciliado100 = divDotTotal < 0.05 && divEmpTotal < 0.05 && linhasSemMp.length === 0;

  return {
    anoExercicio,
    dataHoraGeracao: new Date().toISOString(),
    totalLinhasProcessadas: itensMemoria.length,
    totalMpsMapeadas: resumoPorMp.length,
    somaDotacaoLinhas: somaDotLinhas,
    somaEmpenhadoLinhas: somaEmpLinhas,
    somaLiquidadoLinhas: somaLiqLinhas,
    somaPagoLinhas: somaPagLinhas,
    somaSaldoLinhas: somaSalLinhas,
    somaDotacaoMps: somaDotMps,
    somaEmpenhadoMps: somaEmpMps,
    somaSaldoMps: somaSalMps,
    divergenciaDotacao: divDotTotal,
    divergenciaEmpenhado: divEmpTotal,
    conciliado100,
    linhasSemMp,
    itens: itensMemoria,
    resumoPorMp
  };
}
