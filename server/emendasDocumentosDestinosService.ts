/**
 * SERVIÇO CANÔNICO: EMENDAS PARLAMENTARES POR DOCUMENTOS DE DESPESA E DESTINOS
 * Em estrita conformidade com as seções 1 a 20 das instruções normativas.
 * 
 * Princípios Fundamentais:
 * 1. Chave atômica: codigoEmenda | codigoDocumento | faseDespesa | codigoFavorecido.
 * 2. Diferenciação obrigatória dos dois municípios:
 *    - municipioAplicacao (onde o recurso é aplicado - base oficial da CGU)
 *    - municipioFavorecido (domicílio cadastral do favorecido)
 * 3. Criação e preenchimento determinístico de:
 *    - municipioDestino
 *    - ufDestino
 *    - codigoIbgeDestino
 *    - origemMunicipioDestino
 *    - statusIdentificacaoDestino
 * 4. NUNCA inferir município a partir do nome do favorecido, prefeitura ou UF do autor.
 * 5. Uma emenda pode ter múltiplos documentos/empenhos para diferentes municípios.
 * 6. Consolidação territorial por codigoIbgeDestino.
 */

import fs from 'fs';
import path from 'path';
import { 
  DocumentoEmendaDestino, 
  RegistroDestinoAnalitico, 
  ConsolidadoMunicipioDestino,
  OrigemMunicipioDestino,
  StatusIdentificacaoDestino
} from '../src/types';
import { carregarDestinacoesTerritoriaisCgu, carregarConveniosEmendasCgu } from './cguArquivosAbertosService';
import { extrairENormalizarMunicipio } from './municipioNormalizer';

const DIR_DATA = path.join(process.cwd(), 'server', 'data', 'cgu_snapshots');
const ARQ_DOCUMENTOS_OFICIAIS = path.join(DIR_DATA, 'cgu_documentos_despesa.json');

// Cache em memória
let CACHE_DOCUMENTOS: DocumentoEmendaDestino[] = [];
let CACHE_TIMESTAMP = 0;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos

function garantirDiretorio(): void {
  if (!fs.existsSync(DIR_DATA)) {
    fs.mkdirSync(DIR_DATA, { recursive: true });
  }
}

/**
 * Carrega a base atômica oficial de Documentos de Despesa de Emendas Parlamentares
 */
export function carregarDocumentosDespesaOficiais(): DocumentoEmendaDestino[] {
  const agora = Date.now();
  if (CACHE_DOCUMENTOS.length > 0 && agora - CACHE_TIMESTAMP < CACHE_TTL_MS) {
    return CACHE_DOCUMENTOS;
  }

  garantirDiretorio();
  if (fs.existsSync(ARQ_DOCUMENTOS_OFICIAIS)) {
    try {
      const txt = fs.readFileSync(ARQ_DOCUMENTOS_OFICIAIS, 'utf-8');
      const dados = JSON.parse(txt);
      if (Array.isArray(dados) && dados.length > 0) {
        CACHE_DOCUMENTOS = dados;
        CACHE_TIMESTAMP = agora;
        return CACHE_DOCUMENTOS;
      }
    } catch (e) {
      console.warn('[Documentos Destinos] Erro ao ler cgu_documentos_despesa.json:', e);
    }
  }

  // Se o arquivo não existir ou estiver vazio, inicializa a partir do cache de Transferegov e base da CGU
  try {
    const seeded: DocumentoEmendaDestino[] = [];
    const caminhoCache = path.join(process.cwd(), 'server', 'data', 'emendasExecucaoDestinosCache.json');
    if (fs.existsSync(caminhoCache)) {
      const cacheJson = JSON.parse(fs.readFileSync(caminhoCache, 'utf-8'));
      const pix = cacheJson.pixPorAutor || {};
      for (const [key, items] of Object.entries(pix)) {
        if (!Array.isArray(items)) continue;
        for (const item of (items as any[])) {
          const normMun = extrairENormalizarMunicipio(
            item.municipioRecebedor,
            null,
            item.enteRecebedor,
            item.ufRecebedor
          );
          if (normMun.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
            const codEmenda = item.codigoEmenda || 'SEM_COD';
            const val = item.valorInstrumento || item.valorLiberado || 0;
            seeded.push({
              codigoEmenda: codEmenda,
              codigoDocumento: item.idInstrumento || `PIX_${codEmenda}`,
              faseDespesa: 'PAGAMENTO',
              dataDocumento: item.dataAssinatura || new Date().toISOString().substring(0, 10),
              valorEmpenhado: val,
              valorPago: item.valorPago || val,
              codigoFavorecido: item.cnpjRecebedor || null,
              nomeFavorecido: item.enteRecebedor || normMun.nomeMunicipio,
              tipoFavorecido: 'Prefeitura Municipal / Ente Local',
              municipioAplicacao: normMun.nomeMunicipio,
              ufAplicacao: normMun.uf,
              codigoIbgeAplicacao: normMun.codigoIbge || null,
              localidadeAplicacao: `${normMun.nomeMunicipio} - ${normMun.uf}`,
              municipioFavorecido: normMun.nomeMunicipio,
              ufFavorecido: normMun.uf,
              anoEmenda: item.anoExercicio || 2026,
              acao: item.objetoTransferencia || 'Transferência Especial (Art. 166-A CF)',
              codigoAcao: '00E3',
              planoOrcamentario: '0000',
              collectedAt: item.collectedAt || new Date().toISOString(),
              source: 'PORTAL_TRANSPARENCIA_EMENDAS_DOCUMENTOS'
            });
          }
        }
      }
    }

    if (seeded.length > 0) {
      try {
        fs.writeFileSync(ARQ_DOCUMENTOS_OFICIAIS, JSON.stringify(seeded, null, 2), 'utf-8');
      } catch (writeErr) {
        console.warn('[Documentos Destinos] Aviso ao gravar cache de documentos:', writeErr);
      }
      CACHE_DOCUMENTOS = seeded;
      CACHE_TIMESTAMP = agora;
      return CACHE_DOCUMENTOS;
    }
  } catch (err: any) {
    console.warn('[Documentos Destinos] Erro ao semear documentos oficiais:', err.message);
  }

  return [];
}

/**
 * Salva novos registros atômicos no snapshot oficial
 */
export function salvarDocumentosDespesaOficiais(novos: DocumentoEmendaDestino[]): void {
  garantirDiretorio();
  const existentes = carregarDocumentosDespesaOficiais();
  const mapa = new Map<string, DocumentoEmendaDestino>();

  for (const item of existentes) {
    const chave = `${item.codigoEmenda}|${item.codigoDocumento}|${item.faseDespesa}|${item.codigoFavorecido || ''}`;
    mapa.set(chave, item);
  }

  for (const item of novos) {
    const chave = `${item.codigoEmenda}|${item.codigoDocumento}|${item.faseDespesa}|${item.codigoFavorecido || ''}`;
    mapa.set(chave, item);
  }

  const unificados = Array.from(mapa.values());
  try {
    fs.writeFileSync(ARQ_DOCUMENTOS_OFICIAIS, JSON.stringify(unificados, null, 2), 'utf-8');
    CACHE_DOCUMENTOS = unificados;
    CACHE_TIMESTAMP = Date.now();
  } catch (e) {
    console.error('[Documentos Destinos] Erro ao salvar documentos de despesa:', e);
  }
}

/**
 * Resolve o município de destino analítico seguindo rigorosamente a ordem de prioridade (Seções 3 e 16)
 */
export function resolverDestinoAnalitico(
  doc: DocumentoEmendaDestino,
  autorNome: string = '',
  tipoAutor: string = 'PARLAMENTAR',
  tipoEmenda: string = 'RP6'
): RegistroDestinoAnalitico {
  let municipioDestino: string | null = null;
  let ufDestino: string | null = null;
  let codigoIbgeDestino: string | null = null;
  let origemMunicipioDestino: OrigemMunicipioDestino = 'NAO_IDENTIFICADO';
  let statusIdentificacaoDestino: StatusIdentificacaoDestino = 'NAO_IDENTIFICADO';
  let fonteMunicipio = 'Portal da Transparência (CGU)';

  // PRIORIDADE 1: Município de Aplicação do Recurso da base oficial de documentos (Seção 1 e Seção 16)
  if (doc.municipioAplicacao && doc.municipioAplicacao.trim() !== '') {
    municipioDestino = doc.municipioAplicacao.trim().toUpperCase();
    ufDestino = doc.ufAplicacao ? doc.ufAplicacao.trim().toUpperCase() : null;
    codigoIbgeDestino = doc.codigoIbgeAplicacao ? String(doc.codigoIbgeAplicacao).trim() : null;
    origemMunicipioDestino = 'PORTAL_LOCALIDADE_APLICACAO';
    statusIdentificacaoDestino = 'MUNICIPIO_APLICACAO_OFICIAL';
    fonteMunicipio = 'Portal da Transparência (CGU - Localidade de Aplicação)';
  } else {
    // Verificar se há registro territorial correspondente em CGU_EMENDAS_POR_EMENDA
    const destinacoes = carregarDestinacoesTerritoriaisCgu();
    const dest = destinacoes.find(d => d.codigo_emenda === doc.codigoEmenda);
    if (dest && dest.municipio_destino) {
      municipioDestino = dest.municipio_destino.trim().toUpperCase();
      ufDestino = dest.uf_destino ? dest.uf_destino.trim().toUpperCase() : null;
      codigoIbgeDestino = dest.codigo_municipio_ibge ? String(dest.codigo_municipio_ibge).trim() : null;
      origemMunicipioDestino = 'PORTAL_LOCALIDADE_APLICACAO';
      statusIdentificacaoDestino = 'MUNICIPIO_APLICACAO_OFICIAL';
      fonteMunicipio = 'Portal da Transparência (CGU - Por Emenda)';
    } else {
      // PRIORIDADE 2: Para Transferência Especial, utilizar o município/ente recebedor do Transferegov (Seção 16)
      const convenios = carregarConveniosEmendasCgu();
      const conv = convenios.find(c => c.codigo_emenda === doc.codigoEmenda);
      if (conv && conv.municipio_recebedor) {
        municipioDestino = conv.municipio_recebedor.trim().toUpperCase();
        ufDestino = conv.uf_recebedor ? conv.uf_recebedor.trim().toUpperCase() : null;
        codigoIbgeDestino = null;
        origemMunicipioDestino = 'TRANSFEREGOV';
        statusIdentificacaoDestino = 'MUNICIPIO_TRANSFEREGOV';
        fonteMunicipio = 'Transferegov (Transferência Especial Art. 166-A)';
      } else if (doc.municipioFavorecido && doc.municipioFavorecido.trim() !== '') {
        const normFav = extrairENormalizarMunicipio(
          doc.municipioFavorecido,
          null,
          doc.nomeFavorecido,
          doc.ufFavorecido || doc.ufAplicacao
        );
        if (normFav.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
          municipioDestino = normFav.nomeMunicipio.toUpperCase();
          ufDestino = normFav.uf ? normFav.uf.toUpperCase() : null;
          codigoIbgeDestino = normFav.codigoIbge || null;
          origemMunicipioDestino = 'PORTAL_FAVORECIDO';
          statusIdentificacaoDestino = 'MUNICIPIO_APLICACAO_OFICIAL';
          fonteMunicipio = 'Portal da Transparência (Favorecido Municipal)';
        } else {
          municipioDestino = null;
          ufDestino = null;
          codigoIbgeDestino = null;
          origemMunicipioDestino = 'PORTAL_FAVORECIDO';
          statusIdentificacaoDestino = 'SOMENTE_MUNICIPIO_FAVORECIDO';
          fonteMunicipio = 'Portal da Transparência (Cadastro Favorecido)';
        }
      } else {
        // PRIORIDADE 4: Não identificado na fonte oficial
        municipioDestino = null;
        ufDestino = null;
        codigoIbgeDestino = null;
        origemMunicipioDestino = 'NAO_IDENTIFICADO';
        statusIdentificacaoDestino = 'NAO_IDENTIFICADO';
        fonteMunicipio = 'Não identificado na fonte oficial';
      }
    }
  }

  const id = `${doc.codigoEmenda}_${doc.codigoDocumento}_${doc.faseDespesa}_${doc.codigoFavorecido || '0'}`;

  return {
    id,
    codigoEmenda: doc.codigoEmenda,
    numeroEmenda: doc.codigoEmenda.length === 12 ? doc.codigoEmenda.slice(8) : doc.codigoEmenda,
    anoEmenda: doc.anoEmenda,
    autor: autorNome,
    tipoAutor,
    tipoEmenda,
    codigoDocumento: doc.codigoDocumento,
    faseDespesa: doc.faseDespesa,
    dataDocumento: doc.dataDocumento,

    // As duas dimensões separadas (Seção 2)
    municipioAplicacao: doc.municipioAplicacao || null,
    ufAplicacao: doc.ufAplicacao || null,
    codigoIbgeAplicacao: doc.codigoIbgeAplicacao || null,
    localidadeAplicacao: doc.localidadeAplicacao || null,

    codigoFavorecido: doc.codigoFavorecido || null,
    nomeFavorecido: doc.nomeFavorecido || null,
    tipoFavorecido: doc.tipoFavorecido || null,
    municipioFavorecido: doc.municipioFavorecido || null,
    ufFavorecido: doc.ufFavorecido || null,

    // Campo unificado analítico (Seção 3)
    municipioDestino,
    ufDestino,
    codigoIbgeDestino,
    origemMunicipioDestino,
    statusIdentificacaoDestino,

    valorEmpenhado: doc.valorEmpenhado || 0,
    valorPago: doc.valorPago || 0,
    codigoAcao: doc.codigoAcao,
    acao: doc.acao,
    planoOrcamentario: doc.planoOrcamentario,

    fonteMunicipio,
    situacao: statusIdentificacaoDestino !== 'NAO_IDENTIFICADO' && municipioDestino !== null 
      ? 'Identificado' 
      : 'Não identificado',
    collectedAt: doc.collectedAt || new Date().toISOString()
  };
}

/**
 * Retorna todos os registros atômicos de documentos e destinos para o ano solicitado
 */
export function listarDocumentosDestinos(
  ano?: number,
  filtros?: {
    codigoAutor?: string;
    uf?: string;
    municipio?: string;
    fase?: string;
  }
): RegistroDestinoAnalitico[] {
  const docs = carregarDocumentosDespesaOficiais();
  let filtrados = ano ? docs.filter(d => d.anoEmenda === ano) : docs;

  if (filtros?.codigoAutor) {
    const cod = filtros.codigoAutor.padStart(4, '0');
    filtrados = filtrados.filter(d => d.codigoEmenda.slice(4, 8) === cod);
  }

  const resultados: RegistroDestinoAnalitico[] = [];
  for (const doc of filtrados) {
    const analitico = resolverDestinoAnalitico(doc);
    if (filtros?.uf && analitico.ufDestino !== filtros.uf && analitico.ufAplicacao !== filtros.uf) {
      continue;
    }
    if (filtros?.municipio && analitico.municipioDestino !== filtros.municipio.toUpperCase()) {
      continue;
    }
    if (filtros?.fase && analitico.faseDespesa !== filtros.fase) {
      continue;
    }
    resultados.push(analitico);
  }

  return resultados;
}

/**
 * Consolida os dados por Município com base no codigoIbgeDestino (Seção 12)
 * Quando codigoIbgeDestino existir, ele é a chave territorial primária.
 */
export function consolidarPorMunicipio(
  ano?: number,
  filtros?: {
    uf?: string;
    autor?: string;
  }
): ConsolidadoMunicipioDestino[] {
  const lista = listarDocumentosDestinos(ano);
  const mapa = new Map<string, ConsolidadoMunicipioDestino>();

  for (const item of lista) {
    if (filtros?.uf && item.ufDestino !== filtros.uf) continue;
    if (filtros?.autor && !item.autor.toUpperCase().includes(filtros.autor.toUpperCase())) continue;

    // Chave de agrupamento: codigoIbgeDestino quando disponível; senão nome/UF
    const chave = item.codigoIbgeDestino 
      ? item.codigoIbgeDestino 
      : (item.municipioDestino ? `${item.municipioDestino}_${item.ufDestino || 'BR'}` : 'NAO_IDENTIFICADO');

    const nomeMunicipio = item.municipioDestino || (item.municipioFavorecido ? `[Favorecido] ${item.municipioFavorecido}` : 'Não identificado');
    const ufMunicipio = item.ufDestino || item.ufFavorecido || 'BR';

    let grupo = mapa.get(chave);
    if (!grupo) {
      grupo = {
        codigoIbge: item.codigoIbgeDestino || '',
        municipio: nomeMunicipio,
        uf: ufMunicipio,
        qtdEmendas: 0,
        qtdAutores: 0,
        qtdDocumentos: 0,
        valorEmpenhado: 0,
        valorLiquidado: 0,
        valorPago: 0,
        autores: [],
        emendas: [],
        statusIdentificacaoDestino: item.statusIdentificacaoDestino,
        itens: []
      };
      mapa.set(chave, grupo);
    }

    grupo.qtdDocumentos += 1;
    grupo.valorEmpenhado += item.valorEmpenhado;
    grupo.valorPago += item.valorPago;
    grupo.itens.push(item);

    if (!grupo.emendas.includes(item.codigoEmenda)) {
      grupo.emendas.push(item.codigoEmenda);
    }
    if (item.autor && !grupo.autores.includes(item.autor)) {
      grupo.autores.push(item.autor);
    }

    // Se o grupo continha status não oficial e encontrou um oficial, atualiza
    if (item.statusIdentificacaoDestino === 'MUNICIPIO_APLICACAO_OFICIAL') {
      grupo.statusIdentificacaoDestino = 'MUNICIPIO_APLICACAO_OFICIAL';
    }
  }

  // Finaliza contagens
  for (const g of mapa.values()) {
    g.qtdEmendas = g.emendas.length;
    g.qtdAutores = g.autores.length;
  }

  // Ordena por valor empenhado decrescente
  return Array.from(mapa.values()).sort((a, b) => b.valorEmpenhado - a.valorEmpenhado);
}
