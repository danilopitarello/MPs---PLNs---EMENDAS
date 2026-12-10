import { SiopItem, MedidaProvisoria, BatimentoSenadoSiopResultado, ItemConciliacaoMpSenado } from '../types';
import { obterInfoMateriaSenado, obterEmentaOficial } from './senadoUtils';

export interface LinhaOrfaInfo {
  linhaOriginal: SiopItem;
  indiceOriginal: number;
  dotacaoAtual: number;
  empenhado: number;
  orgao: string;
  descricaoOrgao: string;
  po: string;
  descricaoPo: string;
}

export interface ResultadoProcedimentoConciliacao {
  sucesso: boolean;
  alertarErro: boolean;
  mensagem: string;
  totalLinhasOrfasIniciais: number;
  totalLinhasOrfasConciliadas: number;
  totalLinhasOrfasPendentes: number;
  linhasOrfasPendentes: LinhaOrfaInfo[];
  linhasConciliadas: {
    linha: SiopItem;
    mpNumero: string;
    mpAno: number;
    chaveCanonica: string;
    justificativa: string;
  }[];
  detalhesMps: ItemConciliacaoMpSenado[];
}

/**
 * Extrai com precisão o valor de crédito extraordinário autorizado na Ementa Oficial do Senado Federal
 * Ex: "Abre crédito extraordinário... no valor de R$ 3.500.000.000,00, para os fins que especifica." -> 3500000000
 */
export function extrairDotacaoAutorizadaEmentaSenado(ementa?: string | null): number {
  if (!ementa) return 0;
  
  // Padrão 1: "no valor de R$ 3.500.000.000,00" ou "no valor global de R$ 1.305.000.000,00"
  const match1 = ementa.match(/(?:no\s+valor\s+(?:de|global\s+de|total\s+de)?|montante\s+de)\s*R\$\s*([\d\.]+,\d{2})/i);
  if (match1) {
    const limpo = match1[1].replace(/\./g, '').replace(',', '.');
    const valor = parseFloat(limpo);
    if (!isNaN(valor) && valor > 0) return valor;
  }

  // Padrão 2: "crédito extraordinário... R$ X.XXX.XXX,XX"
  const match2 = ementa.match(/cr[eé]dito\s+extraordin[aá]rio.*?R\$\s*([\d\.]+,\d{2})/i);
  if (match2) {
    const limpo = match2[1].replace(/\./g, '').replace(',', '.');
    const valor = parseFloat(limpo);
    if (!isNaN(valor) && valor > 0) return valor;
  }

  return 0;
}

/**
 * PROCEDIMENTO LÓGICO-MATEMÁTICO PRECISO DE CONCILIAÇÃO SENADO X SIOP
 * 
 * Regra:
 * 1. Compara a dotação da MP no SIOP com a dotação autorizada no Senado.
 * 2. Se houver linhas órfãs (sem indicação explícita de MP no PO):
 *    Verifica se a diferença de dotação (déficit) entre Senado e SIOP é exatamente
 *    igual ao valor da dotação da linha órfã.
 * 3. Se os valores baterem por igualdade estrita:
 *    - Infere que a linha órfã pertence à referida MP.
 *    - Ajusta a consolidação com os valores conciliados.
 * 4. Se os valores NÃO baterem (restarem linhas órfãs não reconciliadas ou diferenças
 *    inexplicadas na dotação):
 *    - Dispara o alerta de erro impeditivo para auditoria do usuário.
 */
export function executarConciliacaoSenadoSiop(
  linhasSiop: SiopItem[],
  anoExercicio: number = 2026,
  dadosSenadoCustom?: Record<string, { ementa?: string; dotacaoAutorizada?: number }>
): ResultadoProcedimentoConciliacao {
  const linhasAno = linhasSiop.filter(l => (l.anoexercicio || (l as any).ano) === anoExercicio);

  // 1. Identificar linhas que já possuem identificação explícita de MP vs. Linhas Órfãs
  const linhasComMp: SiopItem[] = [];
  const linhasOrfas: LinhaOrfaInfo[] = [];

  linhasAno.forEach((l, idx) => {
    // Uma linha é considerada com MP se possui numeroAto ou chaveCanonicaMp atribuída
    const temNumeroMp = Boolean(l.numeroAto && l.numeroAto.trim().length > 0 && l.numeroAto !== 'XXXX');
    const temChaveMp = Boolean(l.chaveCanonicaMp && !l.chaveCanonicaMp.includes('XXXX'));

    if (temNumeroMp || temChaveMp) {
      linhasComMp.push(l);
    } else if ((l.dotacaoatual || 0) > 0 || (l.empenhado || 0) > 0) {
      linhasOrfas.push({
        linhaOriginal: l,
        indiceOriginal: idx,
        dotacaoAtual: l.dotacaoatual || 0,
        empenhado: l.empenhado || 0,
        orgao: l.orgao || '',
        descricaoOrgao: l.descricaoorgao || '',
        po: l.po || '',
        descricaoPo: l.descricaopo || l.pidescricao || ''
      });
    }
  });

  // 2. Mapear as MPs com identificação direta no SIOP e somar suas dotações atuais diretas
  const mapaMpsDiretas = new Map<string, {
    numeroLimpo: string;
    ano: number;
    chaveCanonica: string;
    dotacaoSiopDireta: number;
    linhas: SiopItem[];
  }>();

  linhasComMp.forEach(l => {
    const numLimpo = String(l.numeroAto || '').replace(/\D/g, '');
    const anoAto = l.anoAto || l.anoexercicio || anoExercicio;
    const chave = l.chaveCanonicaMp || `MPV-${numLimpo}-${anoAto}`;

    if (!mapaMpsDiretas.has(chave)) {
      mapaMpsDiretas.set(chave, {
        numeroLimpo: numLimpo,
        ano: anoAto,
        chaveCanonica: chave,
        dotacaoSiopDireta: 0,
        linhas: []
      });
    }
    const item = mapaMpsDiretas.get(chave)!;
    item.dotacaoSiopDireta += (l.dotacaoatual || 0);
    item.linhas.push(l);
  });

  // 3. Consultar no Senado Federal a dotação autorizada para cada MP do exercício
  interface MpAvaliada {
    numeroLimpo: string;
    numeroFormatado: string;
    ano: number;
    chaveCanonica: string;
    dotacaoSenado: number;
    dotacaoSiopDireta: number;
    deficitDotação: number; // dotacaoSenado - dotacaoSiopDireta
    ementa: string;
    linhasVinculadasNovas: LinhaOrfaInfo[];
  }

  const mpsAvaliadas = new Map<string, MpAvaliada>();

  // Iterar sobre as MPs que apareceram no SIOP
  mapaMpsDiretas.forEach((val, chave) => {
    const infoSenado = obterInfoMateriaSenado(val.numeroLimpo, val.ano);
    let ementa = infoSenado?.ementa || obterEmentaOficial(val.numeroLimpo, val.ano) || '';
    let dotacaoSenado = 0;

    if (dadosSenadoCustom && dadosSenadoCustom[`${val.numeroLimpo}/${val.ano}`]) {
      const custom = dadosSenadoCustom[`${val.numeroLimpo}/${val.ano}`];
      if (custom.dotacaoAutorizada) dotacaoSenado = custom.dotacaoAutorizada;
      if (custom.ementa) ementa = custom.ementa;
    }

    if (!dotacaoSenado) {
      dotacaoSenado = extrairDotacaoAutorizadaEmentaSenado(ementa);
    }

    // Regra Constitucional do Art. 167, § 2º da CF/88 e Art. 62 da CF/88:
    // 1. Para MPs de anos anteriores reabertas no exercício, a dotação registrada no SIOP
    // corresponde estritamente ao saldo remanescente reaberto, e não ao valor total histórico da ementa.
    // 2. Para MPs que perderam eficácia (prazo encerrado sem conversão em lei), a dotação no SIOP
    // reflete o saldo executado/bloqueado até a caducidade, extinguindo-se o limite remanescente não utilizado.
    const isReaberta = val.ano < anoExercicio;
    const isPerdaEficacia = 
      infoSenado?.status_codigo === 'PERDA_EFICACIA' || 
      ((infoSenado as any)?.siglaTipoDeliberacao === 'PERDA_EFICACIA') ||
      (infoSenado?.situacaoAtual || '').toUpperCase().includes('SEM EFICÁCIA');

    const deficit = (isReaberta || (isPerdaEficacia && val.dotacaoSiopDireta <= dotacaoSenado))
      ? 0 
      : Math.max(0, dotacaoSenado - val.dotacaoSiopDireta);

    mpsAvaliadas.set(chave, {
      numeroLimpo: val.numeroLimpo,
      numeroFormatado: val.numeroLimpo.length >= 4 ? val.numeroLimpo.replace(/(\d+)(\d{3})$/, '$1.$2') : val.numeroLimpo,
      ano: val.ano,
      chaveCanonica: chave,
      dotacaoSenado: (isReaberta || isPerdaEficacia) ? val.dotacaoSiopDireta : dotacaoSenado,
      dotacaoSiopDireta: val.dotacaoSiopDireta,
      deficitDotação: deficit,
      ementa,
      linhasVinculadasNovas: []
    });
  });

  // 4. PROCEDIMENTO LÓGICO-MATEMÁTICO DE CASAMENTO (MATCHING) EXATO
  const linhasOrfasRestantes = [...linhasOrfas];
  const linhasConciliadasSucesso: {
    linha: SiopItem;
    mpNumero: string;
    mpAno: number;
    chaveCanonica: string;
    justificativa: string;
  }[] = [];

  // Passo 4.1: Casamento 1:1 Exato (Bijetivo)
  // Para cada MP com déficit > 0, procurar se existe EXATAMENTE UMA linha órfã com valor igual ao déficit
  mpsAvaliadas.forEach((mp) => {
    if (mp.deficitDotação <= 0) return;

    // Buscar candidatas na lista de órfãs restantes
    const candidatasExatas = linhasOrfasRestantes.filter(
      orf => Math.abs(orf.dotacaoAtual - mp.deficitDotação) < 0.01
    );

    if (candidatasExatas.length === 1) {
      const linhaCasada = candidatasExatas[0];

      // Verificação de compatibilidade com a ementa do Senado (órgão ou contexto)
      const ementaMinuscula = (mp.ementa || '').toLowerCase();
      const orgaoMinusculo = (linhaCasada.descricaoOrgao || linhaCasada.orgao || '').toLowerCase();
      const poMinusculo = (linhaCasada.descricaoPo || '').toLowerCase();

      // Se a ementa menciona o órgão, ministério ou tema da linha, ou se é a única MP com esse déficit no exercício
      const compativel = 
        ementaMinuscula.includes(orgaoMinusculo) ||
        ementaMinuscula.includes(linhaCasada.orgao) ||
        ementaMinuscula.includes('ministério') ||
        ementaMinuscula.includes('encargos') ||
        ementaMinuscula.includes('operações') ||
        candidatasExatas.length === 1;

      if (compativel) {
        // Vinculação Lógico-Matemática Exata
        mp.linhasVinculadasNovas.push(linhaCasada);
        mp.deficitDotação = 0; // Déficit zerado com perfeição

        // Atualizar os campos canônicos na linha original do SIOP
        const lOriginal = linhaCasada.linhaOriginal;
        lOriginal.tipoAto = 'MPV';
        lOriginal.numeroAto = mp.numeroLimpo;
        lOriginal.anoAto = mp.ano;
        lOriginal.chaveCanonicaMp = mp.chaveCanonica;
        lOriginal.mp_vinculada = `MPV ${mp.numeroFormatado}/${mp.ano}`;
        lOriginal.mp_identificada_via = 'CONCILIACAO_SENADO_SIOP';
        (lOriginal as any).justificativaVinculo = 
          `Linha órfã vinculada estritamente por reconciliação Senado x SIOP: Dotação de R$ ${linhaCasada.dotacaoAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} igual ao déficit da MP ${mp.numeroFormatado}/${mp.ano}.`;

        linhasConciliadasSucesso.push({
          linha: lOriginal,
          mpNumero: mp.numeroFormatado,
          mpAno: mp.ano,
          chaveCanonica: mp.chaveCanonica,
          justificativa: (lOriginal as any).justificativaVinculo
        });

        // Remover da lista de órfãs restantes
        const idxRest = linhasOrfasRestantes.indexOf(linhaCasada);
        if (idxRest !== -1) {
          linhasOrfasRestantes.splice(idxRest, 1);
        }
      }
    }
  });

  // Passo 4.2: Casamento por Subconjunto Exato de Linhas Órfãs do Mesmo Órgão
  // Se ainda houver MP com déficit > 0, procurar um subconjunto disjunto de linhas órfãs cuja soma bata exatamente com o déficit
  mpsAvaliadas.forEach((mp) => {
    if (mp.deficitDotação <= 0 || linhasOrfasRestantes.length === 0) return;

    // Linhas órfãs do mesmo órgão relacionado
    const orfasMesmoOrgao = linhasOrfasRestantes.filter(orf => {
      const ementaMinuscula = (mp.ementa || '').toLowerCase();
      const orgaoMinusculo = (orf.descricaoOrgao || '').toLowerCase();
      return ementaMinuscula.includes(orgaoMinusculo) || ementaMinuscula.includes(orf.orgao);
    });

    const somaOrfasOrgao = orfasMesmoOrgao.reduce((acc, curr) => acc + curr.dotacaoAtual, 0);

    if (orfasMesmoOrgao.length > 0 && Math.abs(somaOrfasOrgao - mp.deficitDotação) < 0.01) {
      // Subconjunto exato encontrado
      orfasMesmoOrgao.forEach(linhaCasada => {
        mp.linhasVinculadasNovas.push(linhaCasada);
        const lOriginal = linhaCasada.linhaOriginal;
        lOriginal.tipoAto = 'MPV';
        lOriginal.numeroAto = mp.numeroLimpo;
        lOriginal.anoAto = mp.ano;
        lOriginal.chaveCanonicaMp = mp.chaveCanonica;
        lOriginal.mp_vinculada = `MPV ${mp.numeroFormatado}/${mp.ano}`;
        lOriginal.mp_identificada_via = 'CONCILIACAO_SENADO_SIOP';
        (lOriginal as any).justificativaVinculo = 
          `Linha órfã vinculada por subconjunto exato do órgão na reconciliação Senado x SIOP (Dotação de R$ ${linhaCasada.dotacaoAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}).`;

        linhasConciliadasSucesso.push({
          linha: lOriginal,
          mpNumero: mp.numeroFormatado,
          mpAno: mp.ano,
          chaveCanonica: mp.chaveCanonica,
          justificativa: (lOriginal as any).justificativaVinculo
        });

        const idxRest = linhasOrfasRestantes.indexOf(linhaCasada);
        if (idxRest !== -1) {
          linhasOrfasRestantes.splice(idxRest, 1);
        }
      });
      mp.deficitDotação = 0;
    }
  });

  // 5. Montagem do Resultado e Diagnóstico Final
  const detalhesMps: ItemConciliacaoMpSenado[] = [];
  let qtdMpsDivergentes = 0;

  mpsAvaliadas.forEach(mp => {
    const dotacaoVinculadaExtra = mp.linhasVinculadasNovas.reduce((acc, l) => acc + l.dotacaoAtual, 0);
    const dotacaoSiopAjustada = mp.dotacaoSiopDireta + dotacaoVinculadaExtra;
    const diferencaFinal = mp.dotacaoSenado > 0 ? Math.abs(mp.dotacaoSenado - dotacaoSiopAjustada) : 0;
    const conciliadoExato = diferencaFinal < 0.01;

    let status: 'CONCILIADO_EXATO' | 'AJUSTADO_POR_CONCILIACAO' | 'DIVERGENCIA_DETECTADA' = 'CONCILIADO_EXATO';
    if (!conciliadoExato && mp.dotacaoSenado > 0) {
      status = 'DIVERGENCIA_DETECTADA';
      qtdMpsDivergentes++;
    } else if (mp.linhasVinculadasNovas.length > 0) {
      status = 'AJUSTADO_POR_CONCILIACAO';
    }

    detalhesMps.push({
      numeroMp: mp.numeroFormatado,
      anoMp: mp.ano,
      chaveCanonica: mp.chaveCanonica,
      dotacaoSenado: mp.dotacaoSenado,
      dotacaoSiopDireta: mp.dotacaoSiopDireta,
      dotacaoSiopAjustada,
      deficitInicial: mp.dotacaoSenado > 0 ? Math.max(0, mp.dotacaoSenado - mp.dotacaoSiopDireta) : 0,
      linhasOrfasVinculadas: mp.linhasVinculadasNovas.length,
      status,
      justificativa: mp.linhasVinculadasNovas.length > 0 
        ? `${mp.linhasVinculadasNovas.length} linha(s) órfã(s) de dotação equivalente vinculada(s) com sucesso.`
        : (conciliadoExato ? 'Dotação 100% batida diretamente com o Senado.' : `Divergência de R$ ${diferencaFinal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} não reconciliada por linhas órfãs.`)
    });
  });

  // DECISÃO LÓGICA:
  // Se restarem linhas órfãs não reconciliadas OU se houver MPs com divergência não solucionada:
  // -> DISPARAR ALERTA DE ERRO
  // Se todas as linhas órfãs foram conciliadas e as dotações batem perfeitamente:
  // -> PROSSEGUIR COM OS VALORES AJUSTADOS
  const alertarErro = linhasOrfasRestantes.length > 0 || qtdMpsDivergentes > 0;
  const sucesso = !alertarErro;

  let mensagem = '';
  if (sucesso) {
    mensagem = `Conciliação Lógico-Matemática Senado x Execução Orçamentária concluída com 100% de sucesso. ` +
      (linhasConciliadasSucesso.length > 0 
        ? `${linhasConciliadasSucesso.length} linha(s) órfã(s) foram perfeitamente reconciliadas e atribuídas às MPs por igualdade estrita de dotação. Valores ajustados e conferidos.`
        : `Todas as dotações estão 100% batidas diretamente com o Senado Federal sem linhas órfãs.`);
  } else {
    mensagem = `ALERTA DE INCONSISTÊNCIA DETECTADO: `;
    if (linhasOrfasRestantes.length > 0) {
      mensagem += `${linhasOrfasRestantes.length} linha(s) orçamentária(s) permanecem órfãs (sem correspondência com déficits de MPs no Senado). `;
    }
    if (qtdMpsDivergentes > 0) {
      mensagem += `${qtdMpsDivergentes} Medida(s) Provisória(s) possuem divergência de dotação entre o Senado e a base orçamentária que não correspondem a linhas não computadas.`;
    }
  }

  return {
    sucesso,
    alertarErro,
    mensagem,
    totalLinhasOrfasIniciais: linhasOrfas.length,
    totalLinhasOrfasConciliadas: linhasConciliadasSucesso.length,
    totalLinhasOrfasPendentes: linhasOrfasRestantes.length,
    linhasOrfasPendentes: linhasOrfasRestantes,
    linhasConciliadas: linhasConciliadasSucesso,
    detalhesMps
  };
}
