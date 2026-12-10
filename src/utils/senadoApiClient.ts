/**
 * Cliente Oficial e Processador Exclusivo da API de Dados Abertos do Senado Federal (/processo/*)
 * Documentação: https://legis.senado.leg.br/dadosabertos/v3/api-docs
 * Swagger: https://legis.senado.leg.br/dadosabertos/api-docs/swagger-ui/index.html
 *
 * Diretrizes:
 * - Consultas exclusivamente via API JSON (Accept: application/json)
 * - Endpoints da família /processo/* como fonte primária
 * - Resiliência com controle de concorrência, retry, exponential backoff e jitter para HTTP 429/503
 * - Resolução de colegiados via /comissao/lista/colegiados e tipos de prazo via /processo/prazo/tipos
 * - Motor de validação de integridade legislativa com detecção de inconsistências estruturadas
 */

import { 
  PrazoLegislativoSenado, 
  RelatoriaProcessoSenado, 
  DocumentoProcessoSenado, 
  EmendaProcessoSenado, 
  ColegiadoSenado, 
  TipoPrazoSenado, 
  ErroValidacaoLegislativa, 
  RegistroAuditoriaSenado, 
  ClassificacaoCreditoMp,
  TipoCredito,
  MedidaProvisoria
} from '../types';
import situacoesSenadoBaseJson from '../data/situacoesSenadoBase.json';

const SENADO_API_BASE = 'https://legis.senado.leg.br/dadosabertos';

// Cache em memória para dados de referência
let CACHE_COLEGIADOS: Map<string, ColegiadoSenado> | null = null;
let CACHE_TIPOS_PRAZO: Map<string, TipoPrazoSenado> | null = null;
let CACHE_TIPOS_SITUACAO: Map<string, { codigo: string; sigla: string; descricao: string }> | null = null;
const CACHE_PROCESSOS: Map<string, any> = new Map();
const CACHE_PROCESSOS_DETALHES: Map<string, any> = new Map();
const CACHE_MATERIAS_API: Map<string, any> = new Map();
const AUDITORIA_LOGS: RegistroAuditoriaSenado[] = [];

// Fila e semáforo para controle de concorrência das requisições
let activeRequests = 0;
const MAX_CONCURRENT_REQUESTS = 4;
const requestQueue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
  if (activeRequests < MAX_CONCURRENT_REQUESTS) {
    activeRequests++;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    requestQueue.push(() => {
      activeRequests++;
      resolve();
    });
  });
}

function releaseSlot(): void {
  activeRequests--;
  if (requestQueue.length > 0) {
    const next = requestQueue.shift();
    if (next) next();
  }
}

/**
 * Cliente HTTP resiliente com retry, exponential backoff e jitter para HTTP 429/503
 */
async function fetchSenadoApi<T = any>(
  endpointPath: string, 
  params?: Record<string, string | number | boolean>,
  tentativasMax = 4
): Promise<{ data: T | null; status: number; raw?: any }> {
  const urlObj = new URL(`${SENADO_API_BASE}${endpointPath.startsWith('/') ? '' : '/'}${endpointPath}`);
  if (params) {
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        urlObj.searchParams.set(key, String(val));
      }
    });
  }

  const urlCompleta = urlObj.toString();
  await acquireSlot();

  let attempt = 0;
  let delay = 400; // ms inicial

  try {
    while (attempt < tentativasMax) {
      attempt++;
      try {
        const response = await fetch(urlCompleta, {
          method: 'GET',
          headers: {
            'Accept': 'application/json'
          },
          signal: AbortSignal.timeout(10000)
        });

        const status = response.status;

        // Tratar HTTP 429 (Too Many Requests) e 503 (Service Unavailable)
        if (status === 429 || status === 503) {
          if (attempt < tentativasMax) {
            const jitter = Math.floor(Math.random() * 250);
            const waitTime = delay + jitter;
            console.warn(`[SenadoApiClient] HTTP ${status} em ${endpointPath}. Tentativa ${attempt}/${tentativasMax}. Aguardando ${waitTime}ms...`);
            await new Promise(r => setTimeout(r, waitTime));
            delay *= 2;
            continue;
          }
        }

        if (!response.ok) {
          return { data: null, status };
        }

        const data = await response.json();
        return { data, status, raw: data };
      } catch (err: any) {
        if (attempt < tentativasMax) {
          const jitter = Math.floor(Math.random() * 200);
          await new Promise(r => setTimeout(r, delay + jitter));
          delay *= 1.8;
          continue;
        }
        return { data: null, status: 0 };
      }
    }

    return { data: null, status: 0 };
  } finally {
    releaseSlot();
  }
}

/**
 * 1. Cache e Resolução da Tabela Oficial de Colegiados
 * GET /comissao/lista/colegiados
 */
export async function obterColegiadosSenado(): Promise<Map<string, ColegiadoSenado>> {
  if (CACHE_COLEGIADOS && CACHE_COLEGIADOS.size > 0) {
    return CACHE_COLEGIADOS;
  }

  const map = new Map<string, ColegiadoSenado>();
  try {
    const res = await fetchSenadoApi('/comissao/lista/colegiados');
    if (res.data) {
      const listaRaw = res.data?.ListaColegiados?.Colegiados?.Colegiado || 
                       res.data?.colegiados || 
                       (Array.isArray(res.data) ? res.data : []);
      
      const lista = Array.isArray(listaRaw) ? listaRaw : [listaRaw];
      lista.forEach((c: any) => {
        if (c) {
          const codigo = String(c.CodigoColegiado || c.codigo || c.id || '').trim();
          const sigla = String(c.SiglaColegiado || c.sigla || '').trim().toUpperCase();
          const nome = String(c.NomeColegiado || c.nome || c.descricao || '').trim();
          const casa = String(c.SiglaCasa || c.casa || '').trim();

          const obj: ColegiadoSenado = { codigo, sigla, nome, casa };
          if (codigo) map.set(codigo, obj);
          if (sigla) map.set(sigla, obj);
        }
      });
    }
  } catch (e) {
    console.warn('[SenadoApiClient] Não foi possível carregar tabela de colegiados:', e);
  }

  CACHE_COLEGIADOS = map;
  return map;
}

/**
 * 2. Cache e Resolução da Tabela Oficial de Tipos de Prazo
 * GET /processo/prazo/tipos
 */
export async function obterTiposPrazoSenado(): Promise<Map<string, TipoPrazoSenado>> {
  if (CACHE_TIPOS_PRAZO && CACHE_TIPOS_PRAZO.size > 0) {
    return CACHE_TIPOS_PRAZO;
  }

  const map = new Map<string, TipoPrazoSenado>();
  try {
    const res = await fetchSenadoApi('/processo/prazo/tipos');
    if (res.data) {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.tipos || []);
      lista.forEach((t: any) => {
        if (t) {
          const id = String(t.id || t.idTipoPrazo || t.codigo || '').trim();
          const descricao = String(t.descricao || t.descricaoTipoPrazo || '').trim();
          const fundamentoLegal = String(t.fundamentoLegal || t.descricaoTipoFundamento || '').trim();

          const obj: TipoPrazoSenado = { id, descricao, fundamentoLegal };
          if (id) map.set(id, obj);
          if (descricao) map.set(descricao.toUpperCase(), obj);
        }
      });
    }
  } catch (e) {
    console.warn('[SenadoApiClient] Não foi possível carregar tipos de prazo:', e);
  }

  CACHE_TIPOS_PRAZO = map;
  return map;
}

/**
 * 2.1 Cache e Resolução da Tabela Oficial de Tipos de Situação do Senado Federal
 * Fonte: https://legis.senado.gov.br/dadosabertos/processo/tipos-situacao.csv
 * Dicionário oficial que relaciona: código da situação -> descrição oficial
 */
export async function obterTiposSituacaoSenado(): Promise<Map<string, { codigo: string; sigla: string; descricao: string }>> {
  if (CACHE_TIPOS_SITUACAO && CACHE_TIPOS_SITUACAO.size > 0) {
    return CACHE_TIPOS_SITUACAO;
  }

  const map = new Map<string, { codigo: string; sigla: string; descricao: string }>();

  // 1. Inicializar com base pré-carregada do dicionário oficial do Senado
  if (Array.isArray(situacoesSenadoBaseJson)) {
    situacoesSenadoBaseJson.forEach((item: any) => {
      if (item && item.descricao) {
        const cod = String(item.codigo || '').trim();
        const sigla = String(item.sigla || '').trim().toUpperCase();
        const desc = String(item.descricao || '').trim();
        const entry = { codigo: cod, sigla, descricao: desc };

        if (cod) map.set(`COD_${cod}`, entry);
        if (sigla) map.set(`SIG_${sigla}`, entry);
        map.set(`DESC_${desc.toUpperCase()}`, entry);
      }
    });
  }

  // 2. Tentar atualizar dinamicamente a partir de /processo/tipos-situacao.csv
  try {
    const res = await fetch(`${SENADO_API_BASE}/processo/tipos-situacao.csv`, {
      headers: { 'Accept': 'text/csv, application/json, text/plain' },
      signal: AbortSignal.timeout(6000)
    });
    if (res.ok) {
      const csvText = await res.text();
      const lines = csvText.split('\n');
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.includes(';') ? line.split(';') : line.split(',');
        if (parts.length >= 3) {
          const cod = parts[0].replace(/^"|"$/g, '').trim();
          const sigla = parts[1].replace(/^"|"$/g, '').trim().toUpperCase();
          const desc = parts[2].replace(/^"|"$/g, '').trim();
          if (desc) {
            const entry = { codigo: cod, sigla, descricao: desc };
            if (cod) map.set(`COD_${cod}`, entry);
            if (sigla) map.set(`SIG_${sigla}`, entry);
            map.set(`DESC_${desc.toUpperCase()}`, entry);
          }
        }
      }
    }
  } catch (e) {
    // Falha de rede no CSV: base json já cobre todas as situações oficiais do Senado
  }

  CACHE_TIPOS_SITUACAO = map;
  return map;
}

/**
 * Resolve a situação oficial a partir do código, sigla e/ou descrição retornados pela API oficial
 * Regra: MP -> CodigoMateria -> código da situação atual -> tabela tipos-situacao -> descrição oficial
 * Nunca substitui descrições oficiais por interpretações internas da aplicação.
 */
export async function resolverDescricaoSituacaoOficial(
  codigoOuSigla?: string | number,
  descricaoApi?: string
): Promise<{ status_codigo: string; status_descricao: string; status_exibicao: string }> {
  const dict = await obterTiposSituacaoSenado();
  const codStr = codigoOuSigla !== undefined && codigoOuSigla !== null ? String(codigoOuSigla).trim() : '';
  const descStr = (descricaoApi || '').trim();

  let resolvedCodigo = codStr;
  let resolvedDescricao = descStr;

  // 1. Consulta ao dicionário oficial por sigla
  if (codStr) {
    const bySig = dict.get(`SIG_${codStr.toUpperCase()}`);
    if (bySig) {
      resolvedCodigo = bySig.sigla || bySig.codigo || codStr;
      if (!resolvedDescricao || resolvedDescricao === 'Em tramitação') {
        resolvedDescricao = bySig.descricao;
      }
    } else {
      // Consulta ao dicionário oficial por código numérico
      const byCod = dict.get(`COD_${codStr}`);
      if (byCod) {
        resolvedCodigo = byCod.sigla || byCod.codigo || codStr;
        if (!resolvedDescricao || resolvedDescricao === 'Em tramitação') {
          resolvedDescricao = byCod.descricao;
        }
      }
    }
  }

  // 2. Se a API retornar uma descrição textual explícita (ex: "Aguardando designação do relator"), manter exatamente essa
  if (descStr && descStr !== 'Em tramitação') {
    resolvedDescricao = descStr;
    if (!resolvedCodigo) {
      const byDesc = dict.get(`DESC_${descStr.toUpperCase()}`);
      if (byDesc) {
        resolvedCodigo = byDesc.sigla || byDesc.codigo || '';
      }
    }
  }

  // Fallback padrão se não houver registro
  if (!resolvedDescricao) {
    resolvedDescricao = 'SEM REGISTRO';
  }

  return {
    status_codigo: resolvedCodigo,
    status_descricao: resolvedDescricao,
    status_exibicao: resolvedDescricao
  };
}

/**
 * Obtém o Último Estado da Medida Provisória na Tramitação Oficial do Senado Federal
 * Endpoint oficial: GET /processo?sigla=MPV&numero={numero}&ano={ano}
 * Captura diretamente o campo situacaoAtual / siglaSituacaoAtual sem viés ou cálculos.
 */
export async function obterUltimoEstadoMpv(
  numero: string | number,
  ano: number
): Promise<{
  ultimoEstado: string;
  dataUltimoEstado?: string;
  siglaUltimoEstado?: string;
  tramitando: boolean;
  orgaoLocalAtual?: string;
  normaGerada?: string;
  codigoMateria?: string;
  idProcesso?: string;
}> {
  const numLimpo = String(numero).replace(/\D/g, '');
  const item = await buscarProcessoMpvPorNumeroAno(numLimpo, ano);

  if (item) {
    const isTramitando = item.tramitando === 'S' || item.tramitando === 'Sim' || item.tramitando === true;
    let situacao = item.situacaoAtual ? item.situacaoAtual.trim() : '';

    if (!situacao && item.normaGerada?.identificacao) {
      situacao = 'TRANSFORMADA EM NORMA JURÍDICA';
    }

    if (!situacao) {
      situacao = isTramitando ? 'EM TRAMITAÇÃO' : 'SEM REGISTRO';
    }

    return {
      ultimoEstado: situacao,
      dataUltimoEstado: formatarDataApi(item.dataSituacaoAtual),
      siglaUltimoEstado: item.siglaSituacaoAtual || item.siglaTipoDeliberacao,
      tramitando: isTramitando,
      orgaoLocalAtual: isTramitando ? (item.siglaEnteIdentificador || item.enteIdentificador) : 'Tramitação encerrada',
      normaGerada: item.normaGerada?.identificacao,
      codigoMateria: item.codigoMateria ? String(item.codigoMateria) : undefined,
      idProcesso: item.id ? String(item.id) : undefined
    };
  }

  return {
    ultimoEstado: 'SEM REGISTRO',
    tramitando: false
  };
}

/**
 * Utilitário estruturado: extrai número e ano de qualquer objeto de processo retornado pela API do Senado
 * Funciona tanto quando a API retorna numero e ano quanto quando retorna em identificacao (ex: "MPV 1388/2026")
 */
export function extrairNumeroEAnoProcesso(p: any): { numero: string; ano: number } | null {
  if (!p) return null;
  if (p.numero && p.ano) {
    const numLimpo = String(p.numero).replace(/\D/g, '');
    const anoInt = parseInt(String(p.ano), 10);
    if (numLimpo && !isNaN(anoInt)) {
      return { numero: numLimpo, ano: anoInt };
    }
  }
  const idStr = String(p.identificacao || p.descricaoIdentificacao || p.siglaIdentificacao || p.nome || '');
  const match = idStr.match(/(?:MPV|MP)\s*(\d+)(?:-\d+)?\/(\d{4})/i);
  if (match) {
    return {
      numero: match[1],
      ano: parseInt(match[2], 10)
    };
  }
  return null;
}

/**
 * 3. Consultar Processo por Sigla, Número e Ano
 * GET /processo?sigla=MPV&numero={numero}&ano={ano}
 */
export async function buscarProcessoMpvPorNumeroAno(
  numero: string | number, 
  ano: number
): Promise<any | null> {
  const numLimpo = String(numero).replace(/\D/g, '');
  const chave = `${numLimpo}/${ano}`;

  if (CACHE_PROCESSOS.has(chave)) {
    return CACHE_PROCESSOS.get(chave);
  }

  const res = await fetchSenadoApi('/processo', {
    sigla: 'MPV',
    numero: numLimpo,
    ano: ano
  });

  if (res.data) {
    const lista = Array.isArray(res.data) ? res.data : [res.data];
    if (lista.length > 0) {
      const item = lista[0];
      const extraido = extrairNumeroEAnoProcesso(item);
      if (extraido) {
        item.numero = extraido.numero;
        item.ano = extraido.ano;
      } else {
        item.numero = numLimpo;
        item.ano = ano;
      }
      CACHE_PROCESSOS.set(chave, item);
      return item;
    }
  }

  return null;
}

/**
 * 4. Consultar todas as MPs em Tramitação
 * GET /processo?sigla=MPV&tramitando=S
 */
export async function buscarProcessosMpvTramitando(): Promise<any[]> {
  const res = await fetchSenadoApi('/processo', {
    sigla: 'MPV',
    tramitando: 'S'
  });

  if (res.data && Array.isArray(res.data)) {
    res.data.forEach((p: any) => {
      const extraido = extrairNumeroEAnoProcesso(p);
      if (extraido) {
        p.numero = extraido.numero;
        p.ano = extraido.ano;
        CACHE_PROCESSOS.set(`${extraido.numero}/${extraido.ano}`, p);
      }
    });
    return res.data;
  }
  return [];
}

/**
 * 5. Consultar todas as MPs de um determinado Ano
 * GET /processo?sigla=MPV&ano={ano}
 */
export async function buscarProcessosMpvPorAno(ano: number): Promise<any[]> {
  const res = await fetchSenadoApi('/processo', {
    sigla: 'MPV',
    ano: ano
  });

  if (res.data && Array.isArray(res.data)) {
    res.data.forEach((p: any) => {
      const extraido = extrairNumeroEAnoProcesso(p);
      if (extraido) {
        p.numero = extraido.numero;
        p.ano = extraido.ano;
        CACHE_PROCESSOS.set(`${extraido.numero}/${extraido.ano}`, p);
      }
    });
    return res.data;
  }
  return [];
}

/**
 * 6. Consultar Detalhes do Processo por idProcesso
 * GET /processo/{idProcesso}
 */
export async function buscarDetalhesProcesso(idProcesso: string | number): Promise<any | null> {
  const idStr = String(idProcesso);
  if (CACHE_PROCESSOS_DETALHES.has(idStr)) {
    return CACHE_PROCESSOS_DETALHES.get(idStr);
  }

  const res = await fetchSenadoApi(`/processo/${idStr}`);
  if (res.data) {
    CACHE_PROCESSOS_DETALHES.set(idStr, res.data);
    return res.data;
  }
  return null;
}

/**
 * 7. Consultar Prazos do Processo por idProcesso
 * GET /processo/prazo?idProcesso={idProcesso}
 */
export async function buscarPrazosProcesso(idProcesso: string | number): Promise<PrazoLegislativoSenado[]> {
  const res = await fetchSenadoApi('/processo/prazo', { idProcesso: String(idProcesso) });
  if (res.data) {
    const raw = Array.isArray(res.data) ? res.data : [res.data];
    return raw.map((p: any) => {
      const idTipo = p.idTipoPrazo || p.codigoTipoPrazo || p.tipoPrazoId;
      const descTipo = p.tipoPrazo || p.descricaoTipoPrazo || p.descricao;
      const descFase = p.descricaoTipoFase || p.tipoFase || p.fase;
      const prorrogado = p.prorrogado === true || 
        p.prorrogado === 'S' || 
        String(p.prorrogado).trim().toLowerCase() === 'sim' || 
        p.indicadorProrrogado === 'S' ||
        /prorroga/i.test(descTipo || '') ||
        /prorroga/i.test(p.fundamentoLegal || '');

      return {
        idProcesso: String(idProcesso),
        idTipoPrazo: idTipo ? String(idTipo) : undefined,
        tipoPrazo: descTipo,
        codigoTipoPrazo: idTipo ? String(idTipo) : undefined,
        descricaoTipoPrazo: descTipo,
        descricaoTipoFundamento: p.fundamentoLegal || p.descricaoTipoFundamento,
        fundamentoLegal: p.fundamentoLegal || p.descricaoTipoFundamento,
        dataInicioPrazo: formatarDataApi(p.inicioPrazo || p.dataInicioPrazo),
        dataFimPrazo: formatarDataApi(p.fimPrazo || p.dataFimPrazo),
        descricaoPrazo: p.descricaoPrazo || descTipo,
        tipoFase: descFase,
        descricaoTipoFase: descFase,
        indicadorProrrogado: prorrogado ? 'S' : 'N',
        prorrogado: prorrogado,
        siglaColegiado: p.siglaColegiado || p.colegiado,
        comissao: p.siglaColegiado || p.comissao
      };
    });
  }
  return [];
}

/**
 * 8. Consultar Relatorias do Processo por idProcesso
 * GET /processo/relatoria?idProcesso={idProcesso}
 */
export async function buscarRelatoriasProcesso(idProcesso: string | number): Promise<RelatoriaProcessoSenado[]> {
  const res = await fetchSenadoApi('/processo/relatoria', { idProcesso: String(idProcesso) });
  if (res.data) {
    const raw = Array.isArray(res.data) ? res.data : [res.data];
    const colegiadosMap = await obterColegiadosSenado();

    return raw.map((r: any) => {
      const codColegiado = r.codigoColegiado ? String(r.codigoColegiado) : undefined;
      const siglaColegiado = r.siglaColegiado || (codColegiado ? colegiadosMap.get(codColegiado)?.sigla : undefined);
      const nomeColegiado = r.nomeColegiado || (codColegiado ? colegiadosMap.get(codColegiado)?.nome : undefined);

      const dataDestituicao = formatarDataApi(r.dataDestituicao);
      const isVigente = !dataDestituicao && (!r.dataFimColegiado || r.dataFimColegiado > new Date().toISOString());

      return {
        idProcesso: String(idProcesso),
        descricaoTipoRelator: r.descricaoTipoRelator || r.tipoRelator || 'Relator',
        dataDesignacao: formatarDataApi(r.dataDesignacao),
        dataDestituicao: dataDestituicao,
        nomeParlamentar: r.nomeParlamentar || r.parlamentar?.nome || r.nome,
        codigoParlamentar: r.codigoParlamentar || r.parlamentar?.codigo,
        codigoColegiado: codColegiado,
        siglaColegiado: siglaColegiado,
        nomeColegiado: nomeColegiado,
        dataFimColegiado: formatarDataApi(r.dataFimColegiado),
        isVigente: isVigente,
        motivoFim: r.motivoFim || r.motivoDestituicao
      };
    });
  }
  return [];
}

/**
 * 9. Consultar Documentos do Processo por idProcesso
 * GET /processo/documento?idProcesso={idProcesso}
 */
export async function buscarDocumentosProcesso(idProcesso: string | number): Promise<DocumentoProcessoSenado[]> {
  const res = await fetchSenadoApi('/processo/documento', { idProcesso: String(idProcesso) });
  if (res.data) {
    const raw = Array.isArray(res.data) ? res.data : [res.data];
    return raw.map((d: any) => {
      const tipo = d.tipoDocumento || d.tipo || '';
      const desc = d.descricao || d.titulo || '';
      const isPublicacaoOriginal = /publica[cç][aã]o|dou|texto inicial|texto original|medida provis[oó]ria n/i.test(tipo + ' ' + desc);

      return {
        id: d.id || d.codigoDocumento,
        idProcesso: String(idProcesso),
        tipoDocumento: tipo,
        descricao: desc,
        dataDocumento: formatarDataApi(d.dataDocumento || d.data),
        url: d.url || d.link,
        isPublicacaoOriginal: isPublicacaoOriginal
      };
    });
  }
  return [];
}

/**
 * 10. Consultar Emendas do Processo por idProcesso ou codigoMateria
 * GET /processo/emenda?idProcesso={idProcesso} ou /materia/emendas/{codigoMateria}
 */
export async function buscarEmendasProcesso(idProcesso: string | number, codigoMateria?: string | number): Promise<EmendaProcessoSenado[]> {
  let raw: any[] = [];

  // 1. Tenta endpoint moderno oficial /processo/emenda?idProcesso={idProcesso}
  if (idProcesso) {
    const res = await fetchSenadoApi('/processo/emenda', { idProcesso: String(idProcesso) });
    if (res.data) {
      raw = Array.isArray(res.data) ? res.data : [res.data];
    }
  }

  // 2. Se vazio e possuir codigoMateria, tenta endpoint /materia/emendas/{codigoMateria}
  if (raw.length === 0 && codigoMateria) {
    const resMat = await fetchSenadoApi(`/materia/emendas/${codigoMateria}`);
    const emendasMat = resMat.data?.EmendaMateria?.Materia?.Emendas?.Emenda;
    if (emendasMat) {
      raw = Array.isArray(emendasMat) ? emendasMat : [emendasMat];
    }
  }

  if (raw.length > 0) {
    return raw.map((e: any) => {
      // Extrair autoria de forma flexível (suporta /processo/emenda e /materia/emendas)
      let autor = e.autoria || e.autor || e.nomeAutor || e.nomeParlamentar;
      if (!autor && e.AutoriaEmenda?.Autor) {
        const autoresArr = Array.isArray(e.AutoriaEmenda.Autor) ? e.AutoriaEmenda.Autor : [e.AutoriaEmenda.Autor];
        autor = autoresArr.map((a: any) => a.NomeAutor || a.nome || a.NomeParlamentar).filter(Boolean).join(', ');
      }

      // Extrair número da emenda
      const numEmenda = String(e.numero || e.NumeroEmenda || e.numeroEmenda || '');
      const identificacao = e.identificacao || (numEmenda ? `Emenda ${numEmenda}` : undefined);
      const tipoEmenda = e.tipo || e.tipoEmenda || e.DescricaoTipoEmenda || 'Emenda';
      const dataApresentacao = formatarDataApi(e.dataApresentacao || e.data || e.DataApresentacao);

      let descricao = e.descricaoDocumentoEmenda || e.descricao || e.ementa || '';
      if (!descricao && e.TextosEmenda?.TextoEmenda) {
        const txt = Array.isArray(e.TextosEmenda.TextoEmenda) ? e.TextosEmenda.TextoEmenda[0] : e.TextosEmenda.TextoEmenda;
        descricao = txt?.DescricaoTexto || txt?.TipoDocumento || '';
      }

      let urlDocumento = e.urlDocumentoEmenda || e.url || '';
      if (!urlDocumento && e.TextosEmenda?.TextoEmenda) {
        const txt = Array.isArray(e.TextosEmenda.TextoEmenda) ? e.TextosEmenda.TextoEmenda[0] : e.TextosEmenda.TextoEmenda;
        urlDocumento = txt?.UrlTexto || '';
      }

      return {
        id: e.id || e.codigoEmenda || e.CodigoEmenda,
        idProcesso: String(idProcesso || ''),
        numero: numEmenda || identificacao || '',
        identificacao,
        autor: autor || 'Autor não informado',
        tipoEmenda,
        dataApresentacao,
        descricao,
        urlDocumento,
        casa: e.casa || e.Casa || 'CN',
        siglaColegiado: e.siglaColegiado || e.ColegiadoApresentacao,
        nomeColegiado: e.nomeColegiado
      };
    });
  }

  return [];
}

/**
 * 11. Consultar Detalhes da Matéria por codigoMateria
 * GET /materia/{codigo}
 * Retorna os dados oficiais da matéria incluindo SituacaoAtual.DescricaoSituacao
 */
export async function buscarMateriaPorCodigo(codigoMateria: string | number): Promise<any | null> {
  const codStr = String(codigoMateria).trim();
  if (!codStr) return null;
  if (CACHE_MATERIAS_API.has(codStr)) {
    return CACHE_MATERIAS_API.get(codStr);
  }

  const res = await fetchSenadoApi(`/materia/${codStr}`);
  if (res.data) {
    const raw = res.data;
    const materia = raw?.DetalheMateria?.Materia || raw?.Materia || raw;
    CACHE_MATERIAS_API.set(codStr, materia);
    return materia;
  }
  return null;
}

/**
 * Utilitário de formatação de data da API (ISO / YYYY-MM-DD -> DD/MM/AAAA)
 */
function formatarDataApi(dataStr: any): string | undefined {
  if (!dataStr) return undefined;
  const s = String(dataStr).trim();
  if (!s || s === 'null' || s === 'undefined') return undefined;

  // Se já está no formato DD/MM/AAAA
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;

  // Se está no formato YYYY-MM-DD ou ISO
  const dOnly = s.split('T')[0];
  const parts = dOnly.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  return s;
}

/**
 * Classificador de Tipo de Crédito baseado na Ementa e Documentos Oficiais da MP
 * (Não baseado nas Linhas do SIOP)
 */
export function classificarTipoCreditoMp(
  ementa: string, 
  numero: string | number, 
  ano: number
): ClassificacaoCreditoMp {
  const txt = (ementa || '').toLowerCase();

  const isExtraordinario = /cr[eé]dito(?:s)?\s+extraordin[aá]rio/i.test(txt) ||
                           /abre\s+cr[eé]dito\s+extraordin[aá]rio/i.test(txt) ||
                           /abertura\s+de\s+cr[eé]dito\s+extraordin[aá]rio/i.test(txt);

  const isSuplementar = /cr[eé]dito(?:s)?\s+suplementar/i.test(txt) ||
                        /abre\s+cr[eé]dito\s+suplementar/i.test(txt);

  const isEspecial = /cr[eé]dito(?:s)?\s+especial/i.test(txt) ||
                     /abre\s+cr[eé]dito\s+especial/i.test(txt);

  const isReabertura = /reabertura|reabre|art\.?\s*167,\s*§\s*2[ºo]/i.test(txt);

  let tipo: TipoCredito = 'Extraordinário';
  let justificativa = 'Crédito extraordinário fundamentado no Art. 167, §3º da CF/88.';

  if (isReabertura) {
    tipo = 'Reabertura Extraordinário';
    justificativa = 'Reabertura de saldo de crédito extraordinário nos termos do Art. 167, §2º da CF/88.';
  } else if (isSuplementar) {
    tipo = 'Suplementar';
    justificativa = 'Crédito suplementar identificado formalmente no texto da Medida Provisória.';
  } else if (isEspecial) {
    tipo = 'Especial';
    justificativa = 'Crédito especial identificado formalmente no texto da Medida Provisória.';
  } else if (isExtraordinario) {
    tipo = 'Extraordinário';
    justificativa = 'Abertura de crédito extraordinário com atendimento aos requisitos de relevância, urgência e imprevisibilidade.';
  }

  const contemAbertura = isExtraordinario || isSuplementar || isEspecial || isReabertura;

  return {
    mp_relacionada: `MPV ${numero}/${ano}`,
    mp_abertura_credito: contemAbertura,
    tipo_credito: tipo,
    justificativaClassificacao: justificativa
  };
}

/**
 * Motor de Validação Interna de Integridade Legislativa (10 Regras Obrigatórias)
 */
export function executarValidacaoIntegridadeLegislativa(
  processo: any,
  prazos: PrazoLegislativoSenado[],
  relatorias: RelatoriaProcessoSenado[],
  colegiadoAtualStr: string | undefined,
  dataPublicacaoMp: string | undefined,
  dataPublicacaoLei: string | undefined
): ErroValidacaoLegislativa[] {
  const erros: ErroValidacaoLegislativa[] = [];
  const agora = new Date().toISOString();
  const idProcesso = processo?.id || processo?.idProcesso || 'N/D';

  const tramitandoStr = String(processo?.tramitando || '').toUpperCase();
  const isTramitando = tramitandoStr === 'S' || tramitandoStr === 'SIM' || tramitandoStr === 'TRUE';
  const situacaoAtual = String(processo?.situacaoAtual || '').trim();
  const siglaSituacao = String(processo?.siglaSituacaoAtual || '').trim().toUpperCase();
  const dataSituacaoAtual = processo?.dataSituacaoAtual;
  const dataUltimaAtualizacao = processo?.dataUltimaAtualizacao;
  const normaGerada = processo?.normaGerada || processo?.normaPromulgada;
  const decisao = processo?.siglaTipoDeliberacao || processo?.decisao || '';

  // Prazo constitucional e prazo de emendas
  const prazoConst = prazos.find(p => /delibera[cç][aã]o|constitucional|vig[eê]ncia/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));
  const prazoEmendas = prazos.find(p => /emenda/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));
  const fasePrazo = prazoConst?.descricaoTipoFase || (isTramitando ? 'Vigente' : 'Encerrado');
  const prazoProrrogado = prazos.some(p => p.prorrogado || p.indicadorProrrogado === 'S' || /prorroga/i.test(p.descricaoTipoFase || ''));
  const relatoriaAtiva = relatorias.find(r => r.isVigente && r.nomeParlamentar);

  // Regra 1: tramitando = N e fase = Vigente
  if (!isTramitando && /vigente/i.test(fasePrazo)) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_01_TRAMITACAO_VS_FASE',
      campo: 'fasePrazo',
      valores: { tramitando: processo?.tramitando, fasePrazo },
      endpoint: `/processo/${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Processo com tramitação encerrada (tramitando=N), porém fase do prazo marcada como Vigente.'
    });
  }

  // Regra 2: tramitando = N e decisão = Em Tramitação
  if (!isTramitando && /em tramita[cç][aã]o/i.test(decisao)) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_02_TRAMITACAO_VS_DECISAO',
      campo: 'decisao',
      valores: { tramitando: processo?.tramitando, decisao },
      endpoint: `/processo/${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Processo não está em tramitação mas a decisão consta como "Em Tramitação".'
    });
  }

  // Regra 3: situacaoAtual = Sem eficácia e prazo ativo
  if (/sem efic[aá]cia|rejeitad|prejudicad/i.test(situacaoAtual) && prazoConst?.dataFimPrazo && new Date(prazoConst.dataFimPrazo.split('/').reverse().join('-')) > new Date()) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_03_SEM_EFICACIA_PRAZO_ATIVO',
      campo: 'situacaoAtual',
      valores: { situacaoAtual, dataFimPrazo: prazoConst?.dataFimPrazo },
      endpoint: `/processo/prazo?idProcesso=${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Situação indica perda de eficácia, mas prazo constitucional consta como ativo no futuro.'
    });
  }

  // Regra 4: situacaoAtual = Transformada em norma jurídica sem verificar normaGerada
  if (/transformada em norma jur[ií]dica|convertida em lei/i.test(situacaoAtual) && !normaGerada) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_04_CONVERSAO_SEM_NORMA',
      campo: 'normaGerada',
      valores: { situacaoAtual, normaGerada },
      endpoint: `/processo/${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Situação indica transformação em norma jurídica, mas nenhuma norma gerada está associada.'
    });
  }

  // Regra 5: prazo prorrogado presente e Prorrogada = Não
  if (prazoProrrogado && processo?.prorrogado === false) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_05_PRAZO_PRORROGADO_FLAG',
      campo: 'prazoProrrogado',
      valores: { prazoProrrogadoPrazos: true, flagProcesso: false },
      endpoint: `/processo/prazo?idProcesso=${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Registro de prazo prorrogado existe na API de prazos, mas atributo prorrogado está marcado como Não.'
    });
  }

  // Regra 6: relatoria ativa e Aguardando designação
  if (relatoriaAtiva && /aguardando designa[cç][aã]o/i.test(processo?.relator || '')) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_06_RELATORIA_ATIVA_VS_AGUARDANDO',
      campo: 'relator',
      valores: { relatorAtivo: relatoriaAtiva.nomeParlamentar, relatorExibido: processo?.relator },
      endpoint: `/processo/relatoria?idProcesso=${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Relator ativo já designado na API de relatorias, mas exibido como "Aguardando designação".'
    });
  }

  // Regra 7: prazo de apresentação de emendas disponível e N/D
  if (prazoEmendas?.dataFimPrazo && (!processo?.prazoEmendas || processo?.prazoEmendas?.dataFimPrazo === 'N/D')) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_07_PRAZO_EMENDAS_ND',
      campo: 'prazoEmendas',
      valores: { prazoEmendasApi: prazoEmendas.dataFimPrazo },
      endpoint: `/processo/prazo?idProcesso=${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Prazo de emendas disponível na API oficial, mas preenchido como N/D.'
    });
  }

  // Regra 8: dataSituacaoAtual > dataUltimaAtualizacao
  if (dataSituacaoAtual && dataUltimaAtualizacao) {
    const dSit = new Date(dataSituacaoAtual.includes('/') ? dataSituacaoAtual.split('/').reverse().join('-') : dataSituacaoAtual);
    const dAtt = new Date(dataUltimaAtualizacao.includes('/') ? dataUltimaAtualizacao.split('/').reverse().join('-') : dataUltimaAtualizacao);
    if (!isNaN(dSit.getTime()) && !isNaN(dAtt.getTime()) && dSit.getTime() > dAtt.getTime()) {
      erros.push({
        tipo: 'validation_error',
        regra: 'REGRA_08_DATA_SITUACAO_VS_ATUALIZACAO',
        campo: 'dataSituacaoAtual',
        valores: { dataSituacaoAtual, dataUltimaAtualizacao },
        endpoint: `/processo/${idProcesso}`,
        dataHora: agora,
        descricao: 'Inconsistência detectada: Data da situação atual é cronologicamente posterior à data de última atualização do registro.'
      });
    }
  }

  // Regra 9: data publicação MP = data publicação lei de conversão sem documento comprobatório
  if (dataPublicacaoMp && dataPublicacaoLei && dataPublicacaoMp === dataPublicacaoLei && !normaGerada) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_09_DATA_PUB_MP_VS_LEI',
      campo: 'dataPublicacao',
      valores: { dataPublicacaoMp, dataPublicacaoLei },
      endpoint: `/processo/documento?idProcesso=${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Data de publicação da MP idêntica à da lei sem documento comprobatório.'
    });
  }

  // Regra 10: colegiado exibido como atual após tramitação encerrada
  if (!isTramitando && colegiadoAtualStr && !/encerrad|arquivo/i.test(colegiadoAtualStr)) {
    erros.push({
      tipo: 'validation_error',
      regra: 'REGRA_10_COLEGIADO_APOS_ENCERRAMENTO',
      campo: 'orgaoLocalAtual',
      valores: { isTramitando, colegiadoAtualStr },
      endpoint: `/processo/${idProcesso}`,
      dataHora: agora,
      descricao: 'Inconsistência detectada: Colegiado exibido como atual após encerramento da tramitação do processo.'
    });
  }

  return erros;
}

/**
 * Processador Completo: Carrega e Transforma um Processo de MP em MedidaProvisoria Estruturada
 */
export async function processarMedidaProvisoriaOficial(
  itemProcesso: any,
  numeroMp: string,
  anoMp: number
): Promise<Partial<MedidaProvisoria>> {
  const idProcesso = itemProcesso?.id || itemProcesso?.idProcesso || itemProcesso?.codigoProcesso;
  const codigoMateria = itemProcesso?.codigoMateria || itemProcesso?.codigo;

  const colegiadosMap = await obterColegiadosSenado();
  const tiposPrazoMap = await obterTiposPrazoSenado();

  let prazos: PrazoLegislativoSenado[] = [];
  let relatorias: RelatoriaProcessoSenado[] = [];
  let documentos: DocumentoProcessoSenado[] = [];
  let emendas: EmendaProcessoSenado[] = [];
  let dadosMateria: any = null;

  if (idProcesso || codigoMateria) {
    // Buscar em paralelo os recursos estruturados do processo e da matéria
    const [prazosRes, relatoriasRes, documentosRes, emendasRes, materiaRes] = await Promise.all([
      idProcesso ? buscarPrazosProcesso(idProcesso).catch(() => []) : Promise.resolve([]),
      idProcesso ? buscarRelatoriasProcesso(idProcesso).catch(() => []) : Promise.resolve([]),
      idProcesso ? buscarDocumentosProcesso(idProcesso).catch(() => []) : Promise.resolve([]),
      (idProcesso || codigoMateria) ? buscarEmendasProcesso(idProcesso, codigoMateria).catch(() => []) : Promise.resolve([]),
      codigoMateria ? buscarMateriaPorCodigo(codigoMateria).catch(() => null) : Promise.resolve(null)
    ]);

    prazos = prazosRes;
    relatorias = relatoriasRes;
    documentos = documentosRes;
    emendas = emendasRes;
    dadosMateria = materiaRes;
  }

  const tramitandoStr = String(itemProcesso?.tramitando || dadosMateria?.Tramitando || '').toUpperCase();
  const isTramitando = tramitandoStr === 'S' || tramitandoStr === 'SIM' || tramitandoStr === 'TRUE';

  // Situação e Data da Situação (Prioriza dados estruturados oficiais da API do Senado /processo)
  const codSituacaoBruto = itemProcesso?.siglaSituacaoAtual || 
                           itemProcesso?.codigoSituacao ||
                           itemProcesso?.siglaTipoDeliberacao ||
                           dadosMateria?.SituacaoAtual?.SiglaSituacao || 
                           dadosMateria?.SituacaoAtual?.CodigoSituacao;
  const descSituacaoBruto = itemProcesso?.situacaoAtual ||
                            dadosMateria?.SituacaoAtual?.DescricaoSituacao || 
                            dadosMateria?.DescricaoSituacao;

  const situacaoResolvida = await resolverDescricaoSituacaoOficial(codSituacaoBruto, descSituacaoBruto);
  const status_codigo = situacaoResolvida.status_codigo || (itemProcesso?.siglaSituacaoAtual ? String(itemProcesso.siglaSituacaoAtual) : undefined);
  const status_descricao = situacaoResolvida.status_descricao;
  const status_exibicao = situacaoResolvida.status_exibicao;
  const data_status = formatarDataApi(dadosMateria?.SituacaoAtual?.DataSituacao || itemProcesso?.dataSituacaoAtual);
  const situacaoAtual = status_descricao;
  const siglaSituacaoAtual = status_codigo;
  const dataSituacaoAtual = data_status;

  // Ementa
  const ementa = (itemProcesso?.ementa || '').trim();

  // Classificação do Crédito
  const classificacaoCredito = classificarTipoCreditoMp(ementa, numeroMp, anoMp);

  // Relatoria Atual e Histórica
  const relatoriaVigente = relatorias.find(r => r.isVigente && r.nomeParlamentar);
  let relatorStr: string | undefined = undefined;

  if (relatoriaVigente?.nomeParlamentar) {
    const rotuloTipo = relatoriaVigente.descricaoTipoRelator ? ` (${relatoriaVigente.descricaoTipoRelator})` : '';
    const colegiadoRotulo = relatoriaVigente.siglaColegiado ? ` - ${relatoriaVigente.siglaColegiado}` : '';
    relatorStr = `${relatoriaVigente.nomeParlamentar}${rotuloTipo}${colegiadoRotulo}`;
  } else if (isTramitando) {
    // Só exibe "Aguardando designação" se estiver em tramitação e sem relator
    relatorStr = "Aguardando designação";
  } else {
    // Em processo encerrado, exibir o último relator histórico se houver, ou "-"
    const ultimoRelator = relatorias[0];
    if (ultimoRelator?.nomeParlamentar) {
      relatorStr = `${ultimoRelator.nomeParlamentar} (Relator)`;
    } else {
      relatorStr = "-";
    }
  }

  // Prazos: Prazo Constitucional e Prazo de Emendas (capturados estritamente da API oficial)
  const prazoDeliberacao = prazos.find(p => /delibera[cç][aã]o|constitucional|60 dias/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));
  const prazoConstInicial = prazoDeliberacao || prazos.find(p => p.idTipoPrazo === '1');
  const prazoConstProrrogado = prazos.find(p => p.prorrogado || p.indicadorProrrogado === 'S' || /prorroga/i.test(p.descricaoTipoFase || p.descricaoTipoPrazo || ''));
  const prazoEmendasObj = prazos.find(p => /emenda/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));

  const prazoProrrogado = !!prazoConstProrrogado || prazos.some(p => p.prorrogado);
  const dataVencimento = (prazoDeliberacao?.dataFimPrazo) || 
    (prazoConstProrrogado?.dataFimPrazo) || 
    (prazoConstInicial?.dataFimPrazo || "N/D");

  const fasePrazo = isTramitando ? 'Vigente' : 'Encerrado';

  // Prazo principal associado ao status
  const prazoPrincipal = (/emenda/i.test(situacaoAtual) ? prazoEmendasObj : (prazoConstInicial || prazos[0])) || prazos[0];
  const tipo_prazo = prazoPrincipal?.descricaoTipoPrazo || prazoPrincipal?.tipoPrazo;
  const codigo_tipo_prazo = (prazoPrincipal?.codigoTipoPrazo || prazoPrincipal?.idTipoPrazo) 
    ? String(prazoPrincipal?.codigoTipoPrazo || prazoPrincipal?.idTipoPrazo) 
    : undefined;
  const data_inicio_prazo = prazoPrincipal?.dataInicioPrazo;
  const data_fim_prazo = prazoPrincipal?.dataFimPrazo;
  const descricao_prazo = prazoPrincipal?.descricaoPrazo;
  const fundamento_prazo = prazoPrincipal?.descricaoTipoFundamento || prazoPrincipal?.fundamentoLegal;
  const orgao_prazo = prazoPrincipal?.comissao || prazoPrincipal?.siglaColegiado || itemProcesso?.siglaEnteIdentificador;
  const comissao_prazo = orgao_prazo;

  // Prazo de Emendas Estruturado
  const prazoEmendasFormatado = prazoEmendasObj ? {
    idTipoPrazo: prazoEmendasObj.idTipoPrazo,
    codigoTipoPrazo: prazoEmendasObj.codigoTipoPrazo,
    descricaoTipoPrazo: prazoEmendasObj.descricaoTipoPrazo || 'Apresentação de Emendas',
    descricaoTipoFundamento: prazoEmendasObj.fundamentoLegal || 'Art. 4º da Resolução nº 1/2002-CN',
    dataInicioPrazo: prazoEmendasObj.dataInicioPrazo,
    dataFimPrazo: prazoEmendasObj.dataFimPrazo,
    situacao: prazoEmendasObj.descricaoTipoFase || (isTramitando ? 'Encerrado' : 'Encerrado'),
    comissao: prazoEmendasObj.comissao || prazoEmendasObj.siglaColegiado
  } : undefined;

  // Local / Colegiado Atual
  let orgaoLocalAtual = itemProcesso?.siglaEnteIdentificador || itemProcesso?.enteIdentificador || itemProcesso?.casaIdentificadora || undefined;
  let colegiadoAtual: ColegiadoSenado | undefined = undefined;

  if (orgaoLocalAtual && colegiadosMap.has(orgaoLocalAtual.toUpperCase())) {
    colegiadoAtual = colegiadosMap.get(orgaoLocalAtual.toUpperCase());
  }

  if (!isTramitando) {
    orgaoLocalAtual = "Tramitação encerrada";
  }

  // Data de Publicação no DOU
  let dataPublicacao: string | undefined = undefined;
  if (itemProcesso?.dataApresentacao) {
    dataPublicacao = formatarDataApi(itemProcesso.dataApresentacao);
  } else if (itemProcesso?.dataPublicacao) {
    dataPublicacao = formatarDataApi(itemProcesso.dataPublicacao);
  }

  // Se não foi encontrada, buscar no documento original de publicação
  if (!dataPublicacao && documentos.length > 0) {
    const docPub = documentos.find(d => d.isPublicacaoOriginal && d.dataDocumento);
    if (docPub?.dataDocumento) {
      dataPublicacao = docPub.dataDocumento;
    }
  }

  // Promulgação e Norma Gerada
  const isPromulgada = /transformada em norma jur|convertida em lei|aprovad/i.test(situacaoAtual) || !!itemProcesso?.normaGerada;
  const normaPromulgada = itemProcesso?.normaGerada?.identificacao || itemProcesso?.normaPromulgada || itemProcesso?.leiConversao;
  const dataPromulgacao = formatarDataApi(itemProcesso?.dataNorma || itemProcesso?.dataPromulgacao || itemProcesso?.dataDecisao);

  // Executar Validação de Integridade Legislativa (10 regras)
  const errosValidacao = executarValidacaoIntegridadeLegislativa(
    itemProcesso,
    prazos,
    relatorias,
    orgaoLocalAtual,
    dataPublicacao,
    dataPromulgacao
  );

  return {
    idProcesso: idProcesso ? String(idProcesso) : undefined,
    codigoProcesso: idProcesso ? String(idProcesso) : undefined,
    codigoMateria: codigoMateria ? String(codigoMateria) : undefined,
    ementa,
    status: status_descricao,
    status_codigo,
    status_descricao,
    status_exibicao,
    data_status,
    situacaoAtual,
    siglaSituacaoAtual,
    dataSituacaoAtual,
    tramitando: isTramitando ? 'Sim' : 'Não',
    orgaoLocalAtual,
    colegiadoAtual,
    relator: relatorStr,
    relatoriaAtual: relatoriaVigente,
    relatoriasHistoricas: relatorias,
    tipo_prazo,
    codigo_tipo_prazo,
    data_inicio_prazo,
    data_fim_prazo,
    descricao_prazo,
    fundamento_prazo,
    orgao_prazo,
    comissao_prazo,
    prazos,
    prazoConstitucionalInicial: prazoConstInicial,
    prazoConstitucionalProrrogado: prazoConstProrrogado,
    prazoEmendas: prazoEmendasFormatado,
    emendas,
    totalEmendas: emendas.length,
    dataPublicacao: dataPublicacao || "N/D",
    dataVencimento,
    prazoProrrogado,
    isPromulgada,
    normaPromulgada,
    normaGerada: normaPromulgada,
    dataPromulgacao,
    fasePrazo,
    classificacaoCredito,
    errosValidacaoLegislativa: errosValidacao
  };
}
