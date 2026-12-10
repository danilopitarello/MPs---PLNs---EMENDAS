/**
 * Utilitário de Mapeamento De/Para de Termos & Expressões
 * Conecta a descrição oficial das APIs (Senado Federal e SIOP)
 * às formas encurtadas padronizadas (1 a 2 palavras) ou customizadas pelo usuário.
 */

import { useState, useEffect, useCallback } from 'react';
import { SituacaoSenadoOficial } from '../types';
import situacoesSenadoBaseJson from '../data/situacoesSenadoBase.json';

export interface ItemStatusDePara {
  id: string;
  codigo?: string;
  sigla?: string;
  termoApiOficial: string;
  variantesApi: string[];
  termoCurtoDefault: string;
  explicacaoLegenda: string;
  fase: string;
  corTipo: 'emerald' | 'blue' | 'purple' | 'fuchsia' | 'indigo' | 'cyan' | 'amber' | 'rose' | 'orange' | 'slate';
}

/**
 * Termos de processos estranhos que NÃO se aplicam ao rito de Medidas Provisórias (CF Art. 62)
 */
export const TERMOS_EXCLUIR_NAO_MPV = [
  'CPI', 'INDICAÇÃO', 'CONSELHO', 'HOMENAGEM', 'LICENÇA PRÉVIA', 'AVALIAÇÃO', 
  'DEPOIMENTO', 'COMPARECIMENTO', 'CÂMARA LEGISLATIVA DO DF', 'PROJETO DE LEI DO DF',
  'PROJETO DE LEI COMPLEMENTAR DO SENADO', 'PROCESSO DESCONSTITUÍDO',
  'DECISAO JUDICIAL', 'COMITÊ', 'PRONÚNCIA', 'AUDIÊNCIA', 'REQUERIMENTO',
  'DESARQUIVADA - RISF ART 332', 'AUTOS ENCAMINHADOS', 'AUTUAÇÃO FINALIZADA',
  'GABINETE CIVIL', 'TRIBUNAL DE CONTAS DA UNIÃO', 'MINISTÉRIOS',
  'TRANSFORMADA EM PROPOSTA DE EMENDA CONSTITUCIONAL',
  'TRANSFORMADA EM PROJETO DE LEI DO SENADO',
  'TRANSFORMADA EM PROJETO DE RESOLUÇÃO DO SENADO',
  'TRANSFORMADA EM PROJETO DECRETO LEGISLATIVO',
  'TRANSFORMADA EM PROJETO DE RESOLUÇÃO - CN',
  'TRANSFORMADA EM PROJ. DE DEC. LEGISLATIVO DO CONGRESSO',
  'REMETIDA À CAMARA LEGISLATIVA DO DF'
];

/**
 * Classifica a situação dentro do ciclo de tramitação de uma MP no Congresso Nacional
 */
export function classificarFaseMpv(descricao: string, sigla?: string): string {
  const d = (descricao || '').toUpperCase();
  const s = (sigla || '').toUpperCase();

  if (d.includes('CÂMARA DOS DEPUTADOS') || s.includes('CD') || d.includes('ARQUIVADO NA CÂMARA')) {
    return 'Câmara dos Deputados (Casa Iniciadora)';
  }
  if (d.includes('SENADO FEDERAL') || s.includes('SF') || s.includes('ESF')) {
    return 'Senado Federal (Casa Revisora)';
  }
  if (
    d.includes('COMISSÃO MISTA') || 
    d.includes('(CN)') || 
    d.includes('CONGRESSO NACIONAL') || 
    d.includes('PARECER') || 
    d.includes('EMENDAS') || 
    d.includes('ADMISSIBILIDADE') || 
    d.includes('CALENDÁRIO') || 
    d.includes('ADEQUAÇÃO ORÇAMENTÁRIA') || 
    d.includes('COMISSÃO')
  ) {
    return 'Comissão Mista / Exame Prévio (CN)';
  }
  if (
    d.includes('PROMULGAÇÃO') || 
    d.includes('SANÇÃO') || 
    d.includes('NORMA JURÍDICA') || 
    d.includes('VETO') || 
    d.includes('LEI DE CONVERSÃO')
  ) {
    return 'Sanção / Promulgação / Norma Jurídica';
  }
  if (
    d.includes('SEM EFICÁCIA') || 
    d.includes('REJEITADA') || 
    d.includes('REVOGADA') || 
    d.includes('ARQUIVADA') || 
    d.includes('PREJUDICADA') || 
    d.includes('ENCERRADA') || 
    d.includes('FINALIZADA')
  ) {
    return 'Encerramento / Perda de Eficácia / Rejeição';
  }
  return 'Plenário & Tramitação Geral';
}

/**
 * Determina o tipo de cor padrão para a situação legislativa
 */
export function classificarCorTipo(desc: string, sigla?: string, cod?: string): ItemStatusDePara['corTipo'] {
  const d = (desc || '').toUpperCase();
  if (d.includes('NORMA JURÍDICA') || d.includes('NORMA JURIDICA') || d.includes('APROVADA') || d.includes('CONVERTIDA') || d.includes('LEI ORDINARIA')) return 'emerald';
  if (d.includes('SEM EFICÁCIA') || d.includes('SEM EFICACIA') || d.includes('PERDA DE EFICÁCIA') || d.includes('PERDA DE EFICACIA') || d.includes('PERDA EFICÁCIA') || d.includes('PERDA EFICACIA') || cod === '63' || sigla === 'SEFICA') return 'slate';
  if (d.includes('REJEITADA') || d.includes('INADMITIDA') || d.includes('VETADA') || d.includes('PERDA')) return 'rose';
  if (d.includes('REVOGADA') || d.includes('VETO PARCIAL') || d.includes('PREJUDICADA') || d.includes('RETIRADA')) return 'orange';
  if (d.includes('SANÇÃO') || d.includes('SANCAO') || d.includes('PROMULGAÇÃO') || d.includes('PROMULGACAO')) return 'emerald';
  if (d.includes('CÂMARA') || d.includes('CAMARA') || d.includes('SENADO')) return 'blue';
  if (d.includes('RELATORIA') || d.includes('RELATOR')) return 'fuchsia';
  if (d.includes('COMISSÃO') || d.includes('COMISSAO') || d.includes('PARECER')) return 'indigo';
  if (d.includes('ORDEM DO DIA') || d.includes('DELIBERAÇÃO') || d.includes('DELIBERACAO') || d.includes('PAUTA')) return 'cyan';
  if (d.includes('SOBRESTADA') || d.includes('VISTA') || d.includes('PROVIDÊNCIA') || d.includes('PROVIDENCIA') || d.includes('AGUARDANDO')) return 'amber';
  return 'slate';
}

/**
 * Atribui uma forma curta concisa (1 a 2 palavras) objetiva sobre o que trata a situação.
 * Jamais utiliza a palavra genérica "Tramitação".
 */
export function obterFormaCurtaPadrao(desc: string, sigla?: string, cod?: string): string {
  const d = (desc || '').toUpperCase();
  const s = (sigla || '').toUpperCase();

  switch (String(cod || '')) {
    case '86': return 'Ordem do Dia';
    case '142': return 'Aguardando CD';
    case '16': return 'Decisão da Mesa';
    case '87': return 'Desig. Relator';
    case '10': return 'Membros Comissão';
    case '175': return 'Despacho';
    case '21': return 'Aguardando Despacho';
    case '82': return 'Doc. Complementar';
    case '5': return 'Nota Técnica';
    case '7': return 'Redação Vencido';
    case '6': return 'Redação Final';
    case '11': return 'Informações';
    case '100': return 'Info. Complementar';
    case '9': return 'Instalação Comissão';
    case '12': return 'Interposição Recurso';
    case '13': return 'Aguardando Leitura';
    case '14': return 'Leitura Parecer';
    case '106': return 'Parecer CN';
    case '167': return 'Prazo PDL';
    case '168': return 'PDL Parlamentar';
    case '180': return 'Providências';
    case '20': return 'Recebimento Emendas';
    case '7366366': return 'Emendas Preliminares';
    case '88': return 'Emendas na Mesa';
    case '121': return 'Turno Suplementar';
    case '146': return 'Decisão Terminativa';
    case '25': return 'Aprovada';
    case '145': return 'Ad Referendum';
    case '7370365': return 'Apresentação Plenário';
    case '96': return 'Aprovada Terminativa';
    case '124': return 'MP Aprovada';
    case '166': return 'Aprovada (Pref. MP)';
    case '132': return 'Emendas Aprovadas';
    case '159': return 'Aprovação Parcial';
    case '161': return 'Parecer PLV';
    case '163': return 'Apresentação PDL';
    case '158': return 'Parecer Aprovado';
    case '160': return 'Parecer Rejeitado';
    case '122': return 'PLV Aprovado';
    case '113': return 'Substitutivo Aprovado';
    case '173': return 'Admissibilidade Aprovada';
    case '89': return 'Parecer Aprovado';
    case '162': return 'Prejudicialidade Parecer';
    case '182': return 'Parecer Preliminar';
    case '164': return 'PLV Alterado';
    case '165': return 'PLV Preferência';
    case '137': return 'Arquivada';
    case '28': return 'Arquivada Legislatura';
    case '7371638': return 'Arquivada CD';
    case '156': return 'Adequação Orçamentária';
    case '154': return 'Pressupostos Atendidos';
    case '34': return 'Comissão Concluída';
    case '178': return 'Comissão Instalada';
    case '32': return 'Comissão Extinta';
    case '107': return 'Conhecida';
    case '109': return 'Deferida';
    case '7351483': return 'Desistência Apresentação';
    case '104': return 'Exame Técnico';
    case '7366362': return 'Anterior EC32';
    case '7366363': return 'Anterior RCN1';
    case '7371639': return 'Vigor EC32';
    case '169': return 'Fim Prazo PDL';
    case '170': return 'Fim PDL';
    case '153': return 'Fim Emendas';
    case '7380792': return 'Fim Emendas Mesa';
    case '151': return 'Calendário Fixado';
    case '7353445': return 'Impugnada';
    case '78': return 'Ordem do Dia';
    case '138': return 'Pauta Reunião';
    case '127': return 'Parecer na Pauta';
    case '108': return 'Indeferida';
    case '105': return 'Informações Negadas';
    case '79': return 'Informações Recebidas';
    case '91': return 'Com Relatoria';
    case '177': return 'Despachada';
    case '148': return 'Em Análise';
    case '147': return 'Lida Plenário';
    case '135': return 'Enviada CD';
    case '136': return 'Inadmitida';
    case '157': return 'Inadequação Orçamentária';
    case '155': return 'Pressupostos Rejeitados';
    case '90': return 'Vista Concedida';
    case '152': return 'Prazo Prorrogado';
    case '43': return 'Prejudicada';
    case '144': return 'Prejudicada Legislatura';
    case '134': return 'PLV Remetido CD';
    case '42': return 'Pronta Pauta';
    case '8': return 'Pronta Deliberação';
    case '7352325': return 'Providência Cancelada';
    case '7352324': return 'Providência Concluída';
    case '7372927': return 'Reautuado';
    case '49': return 'Rejeitada';
    case '97': return 'Rejeitada Terminativa';
    case '133': return 'Emendas Rejeitadas';
    case '52': return 'Remetida CD';
    case '55': return 'Remetida Promulgação';
    case '7369335': return 'Promulgação Pendente';
    case '57': return 'Remetida Sanção';
    case '60': return 'Retirada Autor';
    case '48': return 'Revogada';
    case '63': return 'Perda Eficácia';
    case '130': return 'Sessão Realizada';
    case '62': return 'Sobrestada';
    case '172': return 'Sobrestamento Pauta';
    case '183': return 'Finalizada';
    case '141': return 'Interrompida';
    case '64': return 'Convertida Lei';
    case '92': return 'Veto Parcial';
    case '171': return 'Transformada PLV';
    case '68': return 'Transformada PLV';
    case '99': return 'Transformada PLN';
    case '77': return 'Vetada';
    case '184': return 'Veto Deliberado';
    case '181': return 'Voto Encaminhado';
  }

  if (d.includes('LEI') || d.includes('NORMA JURÍDICA') || d.includes('NORMA JURIDICA')) return 'Convertida Lei';
  if (d.includes('SEM EFICÁCIA') || d.includes('SEM EFICACIA') || d.includes('PERDA')) return 'Perda Eficácia';
  if (d.includes('REJEITAD')) return 'Rejeitada';
  if (d.includes('REVOGAD')) return 'Revogada';
  if (d.includes('SANÇÃO') || d.includes('SANCAO')) return 'Remetida Sanção';
  if (d.includes('PROMULGAÇÃO') || d.includes('PROMULGACAO')) return 'Remetida Promulgação';
  if (d.includes('RELATOR')) return 'Com Relatoria';
  if (d.includes('PARECER')) return 'Parecer';
  if (d.includes('EMENDA')) return 'Emendas';
  if (d.includes('ORDEM DO DIA')) return 'Ordem do Dia';
  if (d.includes('PLENÁRIO') || d.includes('PLENARIO')) return 'Plenário';
  if (d.includes('CÂMARA') || d.includes('CAMARA')) return 'Câmara Deputados';
  if (d.includes('SENADO')) return 'Senado Federal';
  if (d.includes('COMISSÃO') || d.includes('COMISSAO')) return 'Comissão Mista';

  return 'Em Análise';
}

/**
 * Constrói a lista base com todas as 109 situações ATIVAS aplicáveis a Medidas Provisórias
 */
export const LISTA_STATUS_BASE_API: ItemStatusDePara[] = (situacoesSenadoBaseJson as any[]).map(s => {
  const desc = String(s.descricao || '').trim();
  const sigla = s.sigla ? String(s.sigla).trim() : '';
  const cod = String(s.codigo || '').trim();
  const termoCurto = s.termoCurtoDefault || obterFormaCurtaPadrao(desc, sigla, cod);

  const variantes: string[] = [desc];
  if (sigla) variantes.push(sigla);
  if (cod) variantes.push(`Cód. ${cod}`);

  return {
    id: s.id || `SIT_${cod}`,
    codigo: cod,
    sigla: sigla || undefined,
    termoApiOficial: desc,
    variantesApi: variantes,
    termoCurtoDefault: termoCurto,
    explicacaoLegenda: `Situação legislativa oficial do rito de Medida Provisória (${s.fase || 'Congresso Nacional'}).`,
    fase: s.fase || classificarFaseMpv(desc, sigla),
    corTipo: (s.corTipo as any) || classificarCorTipo(desc, sigla, cod)
  };
});

export const STORAGE_KEY = 'siop_status_custom_mapping_v2';
export const STORAGE_KEY_SITUACOES = 'senado_situacoes_ativas_mp_v2';
export const STORAGE_KEY_DATA_CONSULTA = 'senado_situacoes_data_consulta_v2';
export const INTERVALO_ATUALIZACAO_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias em milissegundos

/**
 * Busca a relação de situações ativas pertinentes a Medidas Provisórias na API Oficial do Senado Federal
 * Endpoint: GET https://legis.senado.leg.br/dadosabertos/materia/situacoes
 */
export async function buscarSituacoesOficiaisDaApi(): Promise<SituacaoSenadoOficial[]> {
  try {
    const res = await fetch('https://legis.senado.leg.br/dadosabertos/materia/situacoes', {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      },
      signal: AbortSignal.timeout(10000)
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawList = data?.ListaSituacoes?.Situacoes?.Situacao || [];
    const lista = Array.isArray(rawList) ? rawList : [rawList];

    const hoje = new Date();
    // FILTRA SOMENTE AS SITUAÇÕES QUE CONSTAM COMO ATIVAS E PERTINENTES A MEDIDAS PROVISÓRIAS
    const situacoes: SituacaoSenadoOficial[] = lista
      .filter((s: any) => {
        const desc = String(s.Descricao || '').toUpperCase();
        const sigla = String(s.Sigla || '').toUpperCase();
        
        // 1. Excluir termos que não pertencem ao rito de MP
        if (TERMOS_EXCLUIR_NAO_MPV.some(t => desc.includes(t) || sigla.includes(t))) {
          return false;
        }

        // 2. EXCLUIR EXTINTAS (ARMAZENAR SOMENTE ATIVAS)
        if (s.DataExtincao) {
          const dExt = new Date(s.DataExtincao);
          if (!isNaN(dExt.getTime()) && dExt <= hoje) {
            return false;
          }
        }

        return true;
      })
      .map((s: any) => {
        const desc = String(s.Descricao || '').trim();
        const sigla = s.Sigla ? String(s.Sigla).trim() : undefined;
        const cod = String(s.Codigo || '').trim();
        const fase = classificarFaseMpv(desc, sigla);
        const termoCurto = obterFormaCurtaPadrao(desc, sigla, cod);

        return {
          codigo: cod,
          sigla,
          descricao: desc,
          dataCriacao: s.DataCriacao ? String(s.DataCriacao).trim() : undefined,
          dataExtincao: undefined,
          ativa: true,
          origem: 'Senado Federal' as const,
          fase,
          termoCurtoMapeado: converterParaFormaCurtaCustomizada(desc)
        };
      });

    return situacoes;
  } catch (e) {
    console.warn('[StatusSync] Não foi possível consultar API do Senado diretamente:', e);
    throw e;
  }
}

/**
 * Obtém a lista de situações ATIVAS armazenadas localmente no navegador (ou base inicial)
 */
export function obterSituacoesArmazenadas(): {
  situacoes: SituacaoSenadoOficial[];
  dataUltimaConsulta: string | null;
  diasDesdeUltima: number | null;
} {
  const baseInicial: SituacaoSenadoOficial[] = (situacoesSenadoBaseJson as any[])
    .filter(s => s.ativa !== false)
    .map(s => ({
      codigo: String(s.codigo || ''),
      sigla: s.sigla,
      descricao: s.descricao,
      dataCriacao: s.dataCriacao,
      ativa: true,
      origem: 'Senado Federal' as const,
      fase: s.fase || classificarFaseMpv(s.descricao, s.sigla),
      termoCurtoMapeado: converterParaFormaCurtaCustomizada(s.descricao)
    }));

  if (typeof window === 'undefined') {
    return { situacoes: baseInicial, dataUltimaConsulta: null, diasDesdeUltima: null };
  }

  try {
    const dataSalva = localStorage.getItem(STORAGE_KEY_DATA_CONSULTA);
    const listaSalva = localStorage.getItem(STORAGE_KEY_SITUACOES);

    let diasDesde: number | null = null;
    if (dataSalva) {
      const ms = Date.now() - new Date(dataSalva).getTime();
      diasDesde = Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
    }

    if (listaSalva) {
      const parsed = JSON.parse(listaSalva);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Assegura que todas sejam ativas
        const mapeadas = parsed
          .filter((s: any) => s.ativa !== false)
          .map((s: any) => ({
            codigo: String(s.codigo || ''),
            sigla: s.sigla,
            descricao: s.descricao,
            dataCriacao: s.dataCriacao,
            ativa: true,
            origem: 'Senado Federal' as const,
            fase: s.fase || classificarFaseMpv(s.descricao, s.sigla),
            termoCurtoMapeado: converterParaFormaCurtaCustomizada(s.descricao)
          }));
        return { situacoes: mapeadas, dataUltimaConsulta: dataSalva, diasDesdeUltima: diasDesde };
      }
    }

    return { situacoes: baseInicial, dataUltimaConsulta: dataSalva, diasDesdeUltima: diasDesde };
  } catch (e) {
    return { situacoes: baseInicial, dataUltimaConsulta: null, diasDesdeUltima: null };
  }
}

/**
 * Salva a lista de situações ativas e atualiza a data da última consulta no localStorage
 */
export function salvarSituacoesArmazenadas(situacoes: SituacaoSenadoOficial[]): void {
  if (typeof window === 'undefined') return;
  try {
    const ativasApenas = situacoes.filter(s => s.ativa !== false);
    const agoraIso = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY_SITUACOES, JSON.stringify(ativasApenas));
    localStorage.setItem(STORAGE_KEY_DATA_CONSULTA, agoraIso);
    window.dispatchEvent(new CustomEvent('senado_situacoes_atualizadas', { 
      detail: { situacoes: ativasApenas, dataUltimaConsulta: agoraIso } 
    }));
  } catch (e) {
    console.warn('Erro ao salvar situações no localStorage:', e);
  }
}

/**
 * Verifica se a data da última consulta foi há mais de 7 dias e faz a atualização silenciosa automática.
 */
export async function verificarEAtualizarSituacoesSeNecessario(forcar = false): Promise<{
  atualizou: boolean;
  situacoes: SituacaoSenadoOficial[];
}> {
  if (typeof window === 'undefined') {
    return { situacoes: [], atualizou: false };
  }

  const { situacoes, dataUltimaConsulta } = obterSituacoesArmazenadas();
  const agora = Date.now();

  let precisaAtualizar = forcar;
  if (!precisaAtualizar) {
    if (!dataUltimaConsulta) {
      precisaAtualizar = true;
    } else {
      const dataMs = new Date(dataUltimaConsulta).getTime();
      if (isNaN(dataMs) || (agora - dataMs) > INTERVALO_ATUALIZACAO_MS) {
        precisaAtualizar = true;
      }
    }
  }

  if (!precisaAtualizar && situacoes.length > 0) {
    return { atualizou: false, situacoes };
  }

  try {
    const novasSituacoes = await buscarSituacoesOficiaisDaApi();
    if (novasSituacoes && novasSituacoes.length > 0) {
      salvarSituacoesArmazenadas(novasSituacoes);
      return { atualizou: true, situacoes: novasSituacoes };
    }
  } catch (e) {
    console.log('[StatusSync] Sincronização automática silenciosa em segundo plano concluída (mantendo base local).');
  }

  return { atualizou: false, situacoes };
}

/**
 * Hook do React para obter a lista completa de situações ativas e sincronizar dinamicamente
 */
export function useSituacoesOficiais(): {
  situacoes: SituacaoSenadoOficial[];
  carregando: boolean;
  dataUltimaConsulta: string | null;
  diasDesdeUltima: number | null;
  atualizarAgora: () => Promise<void>;
} {
  const [estado, setEstado] = useState(() => obterSituacoesArmazenadas());
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(() => {
    setEstado(obterSituacoesArmazenadas());
  }, []);

  useEffect(() => {
    const handler = () => carregar();
    window.addEventListener('senado_situacoes_atualizadas', handler);
    window.addEventListener('storage', handler);
    window.addEventListener('siop_status_mapping_changed', handler);

    return () => {
      window.removeEventListener('senado_situacoes_atualizadas', handler);
      window.removeEventListener('storage', handler);
      window.removeEventListener('siop_status_mapping_changed', handler);
    };
  }, [carregar]);

  const atualizarAgora = useCallback(async () => {
    setCarregando(true);
    try {
      await verificarEAtualizarSituacoesSeNecessario(true);
      carregar();
    } finally {
      setCarregando(false);
    }
  }, [carregar]);

  return {
    situacoes: estado.situacoes,
    carregando,
    dataUltimaConsulta: estado.dataUltimaConsulta,
    diasDesdeUltima: estado.diasDesdeUltima,
    atualizarAgora
  };
}

/**
 * Retorna o mapa de De/Para atual (id do status -> texto curto escolhido)
 */
export function obterMapaDeParaCustomizado(): Record<string, string> {
  const defaults: Record<string, string> = {};
  LISTA_STATUS_BASE_API.forEach(item => {
    defaults[item.id] = item.termoCurtoDefault;
    if (item.codigo) defaults[`COD_${item.codigo}`] = item.termoCurtoDefault;
    if (item.sigla) defaults[`SIGLA_${item.sigla.toUpperCase()}`] = item.termoCurtoDefault;
  });

  if (typeof window === 'undefined') {
    return defaults;
  }

  try {
    const salvo = localStorage.getItem(STORAGE_KEY);
    if (salvo) {
      const parsed = JSON.parse(salvo);
      if (typeof parsed === 'object' && parsed !== null) {
        return { ...defaults, ...parsed };
      }
    }
  } catch (e) {
    console.warn('Erro ao carregar mapa De/Para de status:', e);
  }

  return defaults;
}

/**
 * Salva o mapa de De/Para customizado e notifica a aplicação
 */
export function salvarMapaDeParaCustomizado(novoMapa: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(novoMapa));
    window.dispatchEvent(new CustomEvent('siop_status_mapping_changed', { detail: novoMapa }));
  } catch (e) {
    console.error('Erro ao salvar mapa De/Para no localStorage:', e);
  }
}

/**
 * Restaura o mapa de De/Para para os padrões originais
 */
export function restaurarPadroesDePara(): Record<string, string> {
  const defaults: Record<string, string> = {};
  LISTA_STATUS_BASE_API.forEach(item => {
    defaults[item.id] = item.termoCurtoDefault;
    if (item.codigo) defaults[`COD_${item.codigo}`] = item.termoCurtoDefault;
    if (item.sigla) defaults[`SIGLA_${item.sigla.toUpperCase()}`] = item.termoCurtoDefault;
  });
  salvarMapaDeParaCustomizado(defaults);
  return defaults;
}

/**
 * Hook do React para sincronização em tempo real das preferências De/Para de status
 */
export function useStatusMapping(): {
  mapa: Record<string, string>;
  obterCurto: (rawStatus: string) => string;
  atualizarMapa: (novoMapa: Record<string, string>) => void;
  restaurar: () => void;
} {
  const [mapa, setMapa] = useState<Record<string, string>>(() => obterMapaDeParaCustomizado());

  useEffect(() => {
    const handleMappingChange = () => {
      setMapa(obterMapaDeParaCustomizado());
    };

    window.addEventListener('siop_status_mapping_changed', handleMappingChange);
    window.addEventListener('storage', handleMappingChange);
    return () => {
      window.removeEventListener('siop_status_mapping_changed', handleMappingChange);
      window.removeEventListener('storage', handleMappingChange);
    };
  }, []);

  const obterCurto = useCallback((rawStatus: string) => {
    return converterParaFormaCurtaCustomizada(rawStatus, mapa);
  }, [mapa]);

  const atualizarMapa = useCallback((novoMapa: Record<string, string>) => {
    salvarMapaDeParaCustomizado(novoMapa);
    setMapa(novoMapa);
  }, []);

  const restaurar = useCallback(() => {
    const padroes = restaurarPadroesDePara();
    setMapa(padroes);
  }, []);

  return {
    mapa,
    obterCurto,
    atualizarMapa,
    restaurar
  };
}

/**
 * Converte qualquer texto de status vindo da API para a forma encurtada (1 a 2 palavras)
 * respeitando o De/Para configurado pelo usuário.
 */
export function converterParaFormaCurtaCustomizada(
  rawStatus: string = '',
  mapaCustomizado?: Record<string, string>
): string {
  const mapa = mapaCustomizado || obterMapaDeParaCustomizado();

  const texto = (rawStatus || '').trim();
  if (!texto) return mapa['SIT_148'] || 'Em Análise';

  // 1. Busca por correspondência exata na lista de itens
  const upper = texto.toUpperCase();
  const matchItem = LISTA_STATUS_BASE_API.find(item => {
    if (item.id === upper || item.id === `SIT_${upper}`) return true;
    if (item.codigo && (item.codigo === upper || `COD_${item.codigo}` === upper)) return true;
    if (item.sigla && (item.sigla.toUpperCase() === upper || `SIGLA_${item.sigla.toUpperCase()}` === upper)) return true;
    if (item.termoApiOficial.toUpperCase() === upper) return true;
    return false;
  });

  if (matchItem) {
    return mapa[matchItem.id] || matchItem.termoCurtoDefault;
  }

  // 2. Normalização para matching flexível
  const normalizado = upper
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Match por item oficial existente
  for (const item of LISTA_STATUS_BASE_API) {
    const itemNorm = item.termoApiOficial
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    
    if (normalizado === itemNorm) {
      return mapa[item.id] || item.termoCurtoDefault;
    }
  }

  // 3. Regras semânticas para casos com variações de texto
  if (
    normalizado.includes('TRANSFORMADA') ||
    normalizado.includes('CONVERTIDA') ||
    normalizado.includes('PROMULGADA') ||
    normalizado.includes('NORMA JURIDICA') ||
    normalizado.includes('LEI ORDINARIA') ||
    normalizado.includes('LEI NUMERADA')
  ) {
    return mapa['SIT_64'] || 'Convertida Lei';
  }

  if (normalizado.includes('PERDA') || normalizado.includes('EFICACIA') || normalizado.includes('SEM EFICACIA')) {
    return mapa['SIT_63'] || 'Perda Eficácia';
  }

  if (
    normalizado.includes('REJEITADA') ||
    normalizado.includes('REJEITADO') ||
    normalizado.includes('INADMITIDA') ||
    normalizado.includes('IMPUGNADA')
  ) {
    return mapa['SIT_49'] || 'Rejeitada';
  }

  if (normalizado.includes('REVOGAD')) {
    return mapa['SIT_48'] || 'Revogada';
  }

  // Situações de comissão mista e membros
  if (normalizado.includes('MEMBRO') || normalizado.includes('AGIND')) {
    return mapa['SIT_10'] || 'Membros Comissão';
  }

  if (
    normalizado.includes('AGUARDANDO INSTALACAO') ||
    normalizado.includes('AGINCO') ||
    (normalizado.includes('INSTALACAO') && !normalizado.includes('INSTALADA'))
  ) {
    return mapa['SIT_9'] || 'Instalação Comissão';
  }

  if (
    normalizado.includes('COMISSAO INSTALADA') ||
    normalizado.includes('COMINST') ||
    (normalizado.includes('COMISSAO') && normalizado.includes('INSTALADA'))
  ) {
    return mapa['SIT_178'] || 'Comissão Instalada';
  }

  // Leitura
  if (normalizado.includes('LEITURA') || normalizado.includes('AGLEIT')) {
    return mapa['SIT_13'] || 'Aguardando Leitura';
  }

  // Relatoria e Designação de Relator
  if (
    normalizado.includes('DESIGNACAO') || 
    normalizado.includes('AGDREL') ||
    normalizado.includes('AGUARDANDO DESIGNACAO')
  ) {
    return mapa['SIT_87'] || 'Desig. Relator';
  }

  if (
    normalizado.includes('RELATORIA') ||
    normalizado.includes('COM A RELATORIA') ||
    (normalizado.includes('RELATOR') && !normalizado.includes('DESIGNACAO'))
  ) {
    return mapa['SIT_91'] || 'Com Relatoria';
  }

  // Despacho e Mesa
  if (normalizado.includes('DECISAO DA MESA') || normalizado.includes('AGMESA')) {
    return mapa['SIT_16'] || 'Decisão da Mesa';
  }

  if (normalizado.includes('DESPACHO') || normalizado.includes('AGDESP')) {
    return mapa['SIT_175'] || 'Despacho';
  }

  // Parecer
  if (normalizado.includes('PARECER') && normalizado.includes('APROVADO')) {
    return mapa['SIT_89'] || 'Parecer Aprovado';
  }

  if (normalizado.includes('PARECER') && normalizado.includes('REJEITADO')) {
    return mapa['SIT_160'] || 'Parecer Rejeitado';
  }

  if (normalizado.includes('PARECER') || normalizado.includes('AGLPAR')) {
    return mapa['SIT_14'] || 'Leitura Parecer';
  }

  // Emendas
  if (normalizado.includes('EMENDA') || normalizado.includes('RECEBIMENTO')) {
    return mapa['SIT_20'] || 'Recebimento Emendas';
  }

  // Plenário e Pauta
  if (normalizado.includes('ORDEM DO DIA') || normalizado.includes('AGDDO')) {
    return mapa['SIT_86'] || 'Ordem do Dia';
  }

  if (normalizado.includes('SOBRESTAD') || normalizado.includes('SOBRES')) {
    return mapa['SIT_62'] || 'Sobrestada';
  }

  if (normalizado.includes('ENCERRAD') || normalizado.includes('FINALIZADA')) {
    return mapa['SIT_183'] || 'Finalizada';
  }

  if (normalizado.includes('ARQUIVAD')) {
    return mapa['SIT_137'] || 'Arquivada';
  }

  if (normalizado.includes('CAMARA') || normalizado.includes('RMCD')) {
    return mapa['SIT_52'] || 'Remetida CD';
  }

  if (normalizado.includes('SANCAO') || normalizado.includes('RMSAN')) {
    return mapa['SIT_57'] || 'Remetida Sanção';
  }

  if (normalizado.includes('PROMULGACAO') || normalizado.includes('RMPRO')) {
    return mapa['SIT_55'] || 'Remetida Promulgação';
  }

  // Fallback seguro em 2 palavras (sem usar "Tramitação")
  return mapa['SIT_148'] || 'Em Análise';
}

/**
 * Retorna as informações completas e unificadas de status para renderização de badges e tooltips
 */
export function obterInfoStatusCompleta(
  rawStatus: string = '',
  mapaCustomizado?: Record<string, string>
): {
  termoCurto: string;
  termoOficial: string;
  corTipo: ItemStatusDePara['corTipo'];
  bgClass: string;
  isTransformada: boolean;
} {
  const mapa = mapaCustomizado || obterMapaDeParaCustomizado();
  const texto = (rawStatus || '').trim();
  const termoCurto = converterParaFormaCurtaCustomizada(texto, mapa);
  
  // Localizar item de referência na base
  const upper = texto.toUpperCase();
  const matchItem = LISTA_STATUS_BASE_API.find(item => {
    if (item.id === upper || item.id === `SIT_${upper}`) return true;
    if (item.codigo && (item.codigo === upper || `COD_${item.codigo}` === upper)) return true;
    if (item.sigla && (item.sigla.toUpperCase() === upper || `SIGLA_${item.sigla.toUpperCase()}` === upper)) return true;
    if (item.termoApiOficial.toUpperCase() === upper) return true;
    return false;
  });

  const corTipo = matchItem ? matchItem.corTipo : classificarCorTipo(texto);
  const termoOficial = matchItem ? matchItem.termoApiOficial : (texto || 'AGUARDANDO INSTALAÇÃO DA COMISSÃO');
  
  const estilos: Record<ItemStatusDePara['corTipo'], string> = {
    emerald: 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100 hover:border-emerald-400',
    rose: 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100 hover:border-rose-400',
    orange: 'bg-orange-50 text-orange-950 border-orange-300 hover:bg-orange-100 hover:border-orange-400',
    blue: 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100 hover:border-blue-400',
    purple: 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100 hover:border-purple-400',
    fuchsia: 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-300 hover:bg-fuchsia-100 hover:border-fuchsia-400',
    indigo: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100 hover:border-indigo-400',
    cyan: 'bg-cyan-50 text-cyan-900 border-cyan-300 hover:bg-cyan-100 hover:border-cyan-400',
    amber: 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100 hover:border-amber-400',
    slate: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200 hover:border-slate-400'
  };

  const isTransformada = corTipo === 'emerald' || /transformada|convertida|promulgada|aprovada/i.test(texto);

  return {
    termoCurto,
    termoOficial,
    corTipo,
    bgClass: estilos[corTipo] || estilos.slate,
    isTransformada
  };
}
