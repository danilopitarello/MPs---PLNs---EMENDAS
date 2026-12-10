/**
 * Serviço oficial de consulta e cache de Relatórios Legislativos,
 * Notas Técnicas da Consultoria Legislativa e Relatorias de Medidas Provisórias
 * via API de Dados Abertos do Senado Federal.
 */

import fs from 'fs';
import path from 'path';
import { MpRelatorioLegislativoInfo } from '../src/types';
import { CACHE_MATERIAS } from '../src/utils/senadoUtils';
import { buscarProcessoMpvPorNumeroAno } from '../src/utils/senadoApiClient';
import { SenateLegislativeClient } from './pln/senateLegislativeClient';
import { CamaraLegislativeClient } from './pln/camaraLegislativeClient';

const SENADO_API_BASE = 'https://legis.senado.leg.br/dadosabertos';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 horas
const EMPTY_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutos para tentativas sem retorno (permite recuperação rápida)
const CACHE_FILE_PATH = path.join(process.cwd(), 'server', 'data', 'cacheRelatoriosMps.json');

interface CacheEntry {
  info: MpRelatorioLegislativoInfo;
  atualizadoEm: number;
}

const memoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<MpRelatorioLegislativoInfo>>();
let cacheCarregadoDisco = false;

function garantirCacheCarregado(): void {
  if (cacheCarregadoDisco) return;
  cacheCarregadoDisco = true;
  try {
    if (fs.existsSync(CACHE_FILE_PATH)) {
      const raw = fs.readFileSync(CACHE_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          const entry = val as CacheEntry;
          if (entry && entry.info && typeof entry.atualizadoEm === 'number') {
            memoryCache.set(key, entry);
          }
        }
      }
    }
  } catch (err) {
    console.warn('[SenadoMpRelatorios] Aviso ao ler cache em disco:', err);
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function agendarPersistenciaCache(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const dir = path.dirname(CACHE_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const obj: Record<string, CacheEntry> = {};
      for (const [k, v] of memoryCache.entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(CACHE_FILE_PATH, JSON.stringify(obj, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[SenadoMpRelatorios] Aviso ao salvar cache em disco:', err);
    }
  }, 500);
}

function normalizarNumeroMp(numero?: string | number): string {
  return String(numero ?? '').replace(/\D/g, '');
}

function formatarDataBr(dataStr?: string): string | undefined {
  if (!dataStr) return undefined;
  const limpa = String(dataStr).trim().split('T')[0].split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpa)) {
    const [ano, mes, dia] = limpa.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(limpa)) {
    return limpa;
  }
  return limpa || undefined;
}

function dataParaOrdenacao(dataStr?: string): number {
  if (!dataStr) return 0;
  const limpa = String(dataStr).trim().split('T')[0].split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpa)) {
    const t = Date.parse(limpa + 'T00:00:00Z');
    return isNaN(t) ? 0 : t;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(limpa)) {
    const [dia, mes, ano] = limpa.split('/');
    const t = Date.parse(`${ano}-${mes}-${dia}T00:00:00Z`);
    return isNaN(t) ? 0 : t;
  }
  return 0;
}

async function fetchJsonComTimeout(url: string, timeoutMs = 8000): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Monitor-Orcamentario-CMO/1.0'
      },
      signal: controller.signal
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function obterTextosMateria(codigoMateria: string): Promise<any[]> {
  const data = await fetchJsonComTimeout(
    `${SENADO_API_BASE}/materia/textos/${encodeURIComponent(codigoMateria)}.json`,
    8000
  );
  const textos = data?.TextoMateria?.Materia?.Textos?.Texto;
  if (!textos) return [];
  return Array.isArray(textos) ? textos : [textos];
}

interface RelatorExtraido {
  nome?: string;
  partidoUf?: string;
  colegiado?: string;
}

async function obterRelatorMateria(
  codigoMateria: string,
  textos: any[]
): Promise<RelatorExtraido> {
  // 1. Endpoint moderno /processo/relatoria?codigoMateria={codigo}
  const procData = await fetchJsonComTimeout(
    `${SENADO_API_BASE}/processo/relatoria?codigoMateria=${encodeURIComponent(codigoMateria)}`,
    7000
  );

  if (Array.isArray(procData) && procData.length > 0) {
    // Prioriza "Relator" titular sobre "Relator Revisor"
    const titulares = procData.filter(
      (r: any) => !/revisor/i.test(String(r.descricaoTipoRelator || ''))
    );
    const pool = titulares.length > 0 ? titulares : procData;

    // Preferir relator ativo (sem dataDestituicao) ou o designado mais recentemente
    const ativos = pool.filter((r: any) => !r.dataDestituicao);
    const candidatos = ativos.length > 0 ? ativos : pool;
    candidatos.sort((a: any, b: any) =>
      String(b.dataDesignacao || '').localeCompare(String(a.dataDesignacao || ''))
    );

    const escolhido = candidatos[0];
    if (escolhido?.nomeParlamentar) {
      const partido = String(escolhido.siglaPartidoParlamentar || escolhido.partido || '').trim();
      const uf = String(escolhido.ufParlamentar || escolhido.uf || '').trim();
      const partidoUf = partido && uf ? `${partido}-${uf}` : (partido || uf || undefined);
      return {
        nome: String(escolhido.nomeParlamentar).trim(),
        partidoUf,
        colegiado: escolhido.siglaColegiado ? String(escolhido.siglaColegiado).trim() : undefined
      };
    }
  }

  // 2. Fallback /materia/relatorias/{codigo}.json
  const matRel = await fetchJsonComTimeout(
    `${SENADO_API_BASE}/materia/relatorias/${encodeURIComponent(codigoMateria)}.json`,
    7000
  );
  const rels = matRel?.RelatoriaMateria?.Materia?.HistoricoRelatoria?.Relator;
  if (rels) {
    const arr = Array.isArray(rels) ? rels : [rels];
    const titulares = arr.filter(
      (r: any) => !/revisor/i.test(String(r.DescricaoTipoRelator || r.TipoRelator || ''))
    );
    const pool = titulares.length > 0 ? titulares : arr;
    const ativos = pool.filter((r: any) => !r.DataDestituicao);
    const escolhido = ativos.length > 0 ? ativos[ativos.length - 1] : pool[pool.length - 1];
    const idParl = escolhido?.IdentificacaoParlamentar;
    if (idParl?.NomeParlamentar) {
      const partido = String(idParl.SiglaPartidoParlamentar || '').trim();
      const uf = String(idParl.UfParlamentar || '').trim();
      const partidoUf = partido && uf ? `${partido}-${uf}` : (partido || uf || undefined);
      return {
        nome: String(idParl.NomeParlamentar).trim(),
        partidoUf
      };
    }
  }

  // 3. Fallback determinístico pela autoria dos relatórios/pareceres nos textos da matéria
  const textosOrdenados = [...textos].reverse();
  for (const t of textosOrdenados) {
    const desc = String(t.DescricaoTipoTexto || t.TipoTexto || '').toLowerCase();
    if (desc.includes('relatório') || desc.includes('relatorio') || desc.includes('parecer')) {
      const parsed = SenateLegislativeClient.parseAutoriaParlamentar(t.AutoriaTexto);
      if (parsed?.nomeParlamentar) {
        return {
          nome: parsed.nomeParlamentar,
          partidoUf: parsed.partidoUf
        };
      }
    }
  }

  return {};
}

async function buscarRelatoriosUnitario(
  chave: string,
  codigoMateriaInicial?: string,
  numero?: string,
  ano?: number
): Promise<MpRelatorioLegislativoInfo> {
  let codigoMateria = codigoMateriaInicial ? String(codigoMateriaInicial).replace(/\D/g, '') : '';

  if (!codigoMateria && numero && ano) {
    const numLimpo = normalizarNumeroMp(numero);
    const infoCache = CACHE_MATERIAS[`${numLimpo}/${ano}`];
    if (infoCache?.codigo) {
      codigoMateria = String(infoCache.codigo).replace(/\D/g, '');
    }
  }

  if (!codigoMateria && numero && ano) {
    try {
      const proc = await buscarProcessoMpvPorNumeroAno(normalizarNumeroMp(numero), ano);
      if (proc?.codigoMateria) {
        codigoMateria = String(proc.codigoMateria).replace(/\D/g, '');
      }
    } catch {
      // ignora erro de lookup
    }
  }

  if (!codigoMateria) {
    return {
      atualizadoEm: new Date().toISOString()
    };
  }

  const textos = await obterTextosMateria(codigoMateria);

  // Classificar relatórios legislativos e notas técnicas
  const candidatosRelatorio: Array<{
    url: string;
    descricao: string;
    dataBr?: string;
    ordemData: number;
    idx: number;
    prioridade: number;
  }> = [];

  const candidatosNotaTecnica: Array<{
    url: string;
    descricao: string;
    dataBr?: string;
    autoria?: string;
    ordemData: number;
    idx: number;
    prioridade: number;
  }> = [];

  textos.forEach((t, idx) => {
    const url = String(t.UrlTexto || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) return;

    const descOriginal = String(t.DescricaoTipoTexto || t.TipoTexto || '').trim();
    const descNorm = descOriginal
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const autoria = String(t.AutoriaTexto || '').trim();
    const autoriaNorm = autoria
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const ordemData = dataParaOrdenacao(t.DataTexto);
    const dataBr = formatarDataBr(t.DataTexto);

    // Nota Técnica / Consultoria Legislativa (CONLEG / CONORF / Nota Informativa)
    if (
      descNorm.includes('nota tecnica') ||
      descNorm.includes('nota informativa') ||
      descNorm.includes('consultoria') ||
      descNorm.includes('conleg') ||
      descNorm.includes('conorf') ||
      autoriaNorm.includes('consultoria')
    ) {
      const prioridade = descNorm.includes('nota tecnica') ? 3 : descNorm.includes('consultoria') ? 2 : 1;
      candidatosNotaTecnica.push({
        url,
        descricao: descOriginal || 'Nota Técnica',
        dataBr,
        autoria: autoria || undefined,
        ordemData,
        idx,
        prioridade
      });
      return;
    }

    // Relatório Legislativo / Parecer (último relatório legislativo)
    if (descNorm.includes('relatorio') || descNorm.includes('parecer')) {
      // Ambos são relatórios legislativos; ordenamos prioritariamente pelo mais recente (último relatório legislativo)
      const prioridade = descNorm.includes('relatorio') || descNorm.includes('parecer') ? 2 : 1;
      candidatosRelatorio.push({
        url,
        descricao: descOriginal || 'Relatório Legislativo',
        dataBr,
        ordemData,
        idx,
        prioridade
      });
    }
  });

  // Último relatório legislativo: mais recente por data, desempate pelo último no array (mais recente no Senado)
  candidatosRelatorio.sort((a, b) => {
    if (b.ordemData !== a.ordemData) return b.ordemData - a.ordemData;
    return b.idx - a.idx;
  });

  // Nota técnica: prioriza Nota Técnica explícita e mais recente
  candidatosNotaTecnica.sort((a, b) => {
    if (b.prioridade !== a.prioridade) return b.prioridade - a.prioridade;
    if (b.ordemData !== a.ordemData) return b.ordemData - a.ordemData;
    return b.idx - a.idx;
  });

  const ultimoRelatorio = candidatosRelatorio[0];
  const notaTecnica = candidatosNotaTecnica[0];
  const relatorExtraido = await obterRelatorMateria(codigoMateria, textos);

  let linkRelatorio = ultimoRelatorio?.url;
  let descricaoRelatorio = ultimoRelatorio?.descricao;
  let dataRelatorio = ultimoRelatorio?.dataBr;
  let linkNotaTecnica = notaTecnica?.url;
  let relatorNome = relatorExtraido.nome;
  let relatorPartidoUf = relatorExtraido.partidoUf;

  // Fallback para API da Câmara dos Deputados quando o Senado não retornar relatório ou relator
  if ((!linkRelatorio || !relatorNome) && numero && ano) {
    const camaraFallback = await CamaraLegislativeClient.buscarRelatorioMp(numero, ano);
    if (camaraFallback) {
      linkRelatorio = linkRelatorio || camaraFallback.linkRelatorio;
      descricaoRelatorio = descricaoRelatorio || camaraFallback.descricaoRelatorio;
      dataRelatorio = dataRelatorio || camaraFallback.dataRelatorio;
      linkNotaTecnica = linkNotaTecnica || camaraFallback.linkNotaTecnica;
      relatorNome = relatorNome || camaraFallback.relator;
      relatorPartidoUf = relatorPartidoUf || camaraFallback.relatorPartidoUf;
    }
  }

  const anterior = memoryCache.get(chave)?.info;
  const resultado: MpRelatorioLegislativoInfo = {
    codigoMateria: codigoMateria || anterior?.codigoMateria,
    linkRelatorio: linkRelatorio || anterior?.linkRelatorio,
    descricaoRelatorio: descricaoRelatorio || anterior?.descricaoRelatorio,
    dataRelatorio: dataRelatorio || anterior?.dataRelatorio,
    linkNotaTecnica: linkNotaTecnica || anterior?.linkNotaTecnica,
    descricaoNotaTecnica: notaTecnica?.descricao || anterior?.descricaoNotaTecnica,
    dataNotaTecnica: notaTecnica?.dataBr || anterior?.dataNotaTecnica,
    autoriaNotaTecnica: notaTecnica?.autoria || anterior?.autoriaNotaTecnica,
    relator: relatorNome || anterior?.relator,
    relatorPartidoUf: relatorPartidoUf || anterior?.relatorPartidoUf,
    atualizadoEm: new Date().toISOString()
  };

  const temDadosReais = Boolean(
    resultado.linkRelatorio || resultado.linkNotaTecnica || resultado.relator
  );
  memoryCache.set(chave, { info: resultado, atualizadoEm: Date.now() });
  if (temDadosReais) {
    agendarPersistenciaCache();
  }

  return resultado;
}

export interface ConsultaMateriaInput {
  chave?: string;
  numero?: string;
  ano?: number;
  codigoMateria?: string | number;
}

/**
 * Consulta síncrona apenas no cache em memória/disco (para enriquecimento rápido sem bloqueio)
 */
export function obterCacheRelatorioMpSync(
  numero?: string,
  ano?: number,
  codigoMateria?: string | number
): MpRelatorioLegislativoInfo | undefined {
  garantirCacheCarregado();
  const numLimpo = normalizarNumeroMp(numero);
  const chaveNumAno = numLimpo && ano ? `${numLimpo}/${ano}` : '';
  if (chaveNumAno && memoryCache.has(chaveNumAno)) {
    return memoryCache.get(chaveNumAno)?.info;
  }
  const codLimpo = codigoMateria ? String(codigoMateria).replace(/\D/g, '') : '';
  if (codLimpo && memoryCache.has(`cod:${codLimpo}`)) {
    return memoryCache.get(`cod:${codLimpo}`)?.info;
  }
  return undefined;
}

/**
 * Consulta em lote (com cache em memória/disco + controle de concorrência)
 * dos relatórios legislativos, notas técnicas e relatores de MPs no Senado Federal.
 */
export async function consultarRelatoriosLoteMps(
  materias: ConsultaMateriaInput[],
  forcarAtualizacao = false
): Promise<Record<string, MpRelatorioLegislativoInfo>> {
  garantirCacheCarregado();
  const agora = Date.now();
  const resultados: Record<string, MpRelatorioLegislativoInfo> = {};

  const pendentes: Array<{
    chaveRetorno: string;
    cacheKey: string;
    codigoMateria?: string;
    numero?: string;
    ano?: number;
  }> = [];

  for (const item of materias.slice(0, 100)) {
    const numLimpo = normalizarNumeroMp(item.numero);
    const anoNum = item.ano ? Number(item.ano) : undefined;
    const codLimpo = item.codigoMateria ? String(item.codigoMateria).replace(/\D/g, '') : undefined;

    const chaveRetorno = item.chave || (numLimpo && anoNum ? `${numLimpo}/${anoNum}` : codLimpo ? `cod:${codLimpo}` : '');
    if (!chaveRetorno) continue;

    const cacheKey = numLimpo && anoNum ? `${numLimpo}/${anoNum}` : `cod:${codLimpo}`;
    const cached = memoryCache.get(cacheKey);
    const cachedTemDados = Boolean(
      cached?.info?.linkRelatorio || cached?.info?.linkNotaTecnica || cached?.info?.relator
    );
    const ttlEfetivo = cachedTemDados ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS;
    if (!forcarAtualizacao && cached && agora - cached.atualizadoEm < ttlEfetivo) {
      resultados[chaveRetorno] = cached.info;
      continue;
    }

    pendentes.push({
      chaveRetorno,
      cacheKey,
      codigoMateria: codLimpo,
      numero: numLimpo || undefined,
      ano: anoNum
    });
  }

  if (pendentes.length === 0) {
    return resultados;
  }

  // Processar pendentes em lotes paralelos de até 6 requisições simultâneas
  const CONCORRENCIA = 6;
  for (let i = 0; i < pendentes.length; i += CONCORRENCIA) {
    const lote = pendentes.slice(i, i + CONCORRENCIA);
    await Promise.all(
      lote.map(async (item) => {
        try {
          let promise = inFlightRequests.get(item.cacheKey);
          if (!promise) {
            promise = buscarRelatoriosUnitario(
              item.cacheKey,
              item.codigoMateria,
              item.numero,
              item.ano
            ).finally(() => {
              inFlightRequests.delete(item.cacheKey);
            });
            inFlightRequests.set(item.cacheKey, promise);
          }
          const info = await promise;
          resultados[item.chaveRetorno] = info;
        } catch {
          resultados[item.chaveRetorno] = {
            atualizadoEm: new Date().toISOString()
          };
        }
      })
    );
  }

  return resultados;
}
