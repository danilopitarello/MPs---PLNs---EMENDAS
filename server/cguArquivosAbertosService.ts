/**
 * SERVIÇO DE INGESTÃO E ARMAZENAMENTO CANÔNICO: DADOS ABERTOS DA CGU
 * Em estrita conformidade com a Nota de Implementação Técnica (Seções 4, 5, 6 e 7).
 * 
 * Princípios Fundamentais:
 * 1. Separação explícita de 3 dimensões:
 *    - Destinação Territorial (Localidade de aplicação - LOA / Por Emenda)
 *    - Favorecido Financeiro (Quem recebeu a ordem bancária - Por Favorecido)
 *    - Instrumento / Convênio (Transferegov / Por Convênios)
 * 2. NUNCA inventar dados, códigos sequenciais prováveis ou preencher campos por inferência.
 * 3. Preservar o grão atômico dos dados com metadados de auditoria:
 *    - source, source_record_id, collected_at, snapshot_id, raw_hash.
 * 4. Chave canônica primária: codigo_emenda (12 dígitos oficiais: ano (4) + autor (4) + emenda (4)).
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { parseValorMonetarioSeguro } from './portalTransparenciaHttpClient';

export interface DestinacaoTerritorialCgu {
  codigo_emenda: string;           // 12 dígitos oficial PK
  ano_emenda: number;
  codigo_autor: string;
  numero_emenda: string;
  tipo_emenda: string;
  localidade_gasto: string;
  codigo_municipio_ibge: string | null;
  municipio_destino: string | null;
  codigo_uf_ibge: string | null;
  uf_destino: string | null;
  regiao_destino: string | null;
  funcao?: string;
  subfuncao?: string;
  programa?: string;
  acao?: string;
  po?: string;
  valor_empenhado: number;
  valor_liquidado: number;
  valor_pago: number;
  rap_inscrito?: number;
  rap_cancelado?: number;
  rap_pago?: number;
  source: 'CGU_EMENDAS_POR_EMENDA';
  source_record_id: string;
  collected_at: string;
  snapshot_id: string;
  raw_hash: string;
}

export interface FavorecidoFinanceiroCgu {
  codigo_emenda: string;           // 12 dígitos
  ano_mes: string;
  codigo_favorecido: string;       // Código oficial; não presumir CNPJ
  nome_favorecido: string;
  natureza_juridica: string | null;
  tipo_favorecido: string | null;
  uf_favorecido: string | null;
  municipio_favorecido: string | null;
  valor_recebido: number;
  source: 'CGU_EMENDAS_POR_FAVORECIDO';
  source_record_id: string;
  collected_at: string;
  snapshot_id: string;
  raw_hash: string;
}

export interface ConvenioEmendaCgu {
  codigo_emenda: string;
  instrumento_id: string;
  tipo_instrumento: string;
  recebedor_nome: string;
  recebedor_codigo: string;
  municipio_recebedor: string | null;
  uf_recebedor: string | null;
  valor_instrumento: number | null;
  valor_liberado: number | null;
  valor_pago: number | null;
  situacao: string;
  source: 'CGU_EMENDAS_CONVENIOS' | 'TRANSFEREGOV';
  source_record_id: string;
  collected_at: string;
  snapshot_id: string;
  raw_hash: string;
}

export interface DocumentoDespesaCgu {
  codigo_emenda: string;
  codigo_documento: string;
  fase: 'EMPENHO' | 'LIQUIDACAO' | 'PAGAMENTO' | 'OUTRA' | null;
  data_documento: string | null;
  valor_documento: number;
  codigo_favorecido: string | null;
  nome_favorecido?: string | null;
  source: 'CGU_API_DOCUMENTOS';
  source_record_id: string;
  collected_at: string;
  raw_hash: string;
}

const DIR_DATA = path.join(process.cwd(), 'server', 'data', 'cgu_snapshots');
const ARQ_DESTINACAO = path.join(DIR_DATA, 'cgu_destinacao_territorial.json');
const ARQ_FAVORECIDOS = path.join(DIR_DATA, 'cgu_favorecidos_financeiros.json');
const ARQ_CONVENIOS = path.join(DIR_DATA, 'cgu_convenios_instrumentos.json');
const ARQ_DOCUMENTOS = path.join(DIR_DATA, 'cgu_documentos_despesa.json');

function garantirDiretorio(): void {
  if (!fs.existsSync(DIR_DATA)) {
    fs.mkdirSync(DIR_DATA, { recursive: true });
  }
}

function calcularHash(conteudo: any): string {
  const str = typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo);
  return crypto.createHash('sha256').update(str).digest('hex').substring(0, 16);
}

// Cache em memória
let CACHE_DESTINACOES: Map<string, DestinacaoTerritorialCgu[]> = new Map();
let CACHE_FAVORECIDOS: Map<string, FavorecidoFinanceiroCgu[]> = new Map();
let CACHE_CONVENIOS: Map<string, ConvenioEmendaCgu[]> = new Map();
let CACHE_DOCUMENTOS: Map<string, DocumentoDespesaCgu[]> = new Map();

/**
 * Carrega a base canônica de destinações territoriais da CGU
 */
export function carregarDestinacoesTerritoriaisCgu(): DestinacaoTerritorialCgu[] {
  garantirDiretorio();
  if (fs.existsSync(ARQ_DESTINACAO)) {
    try {
      const txt = fs.readFileSync(ARQ_DESTINACAO, 'utf-8');
      const lista: DestinacaoTerritorialCgu[] = JSON.parse(txt);
      return Array.isArray(lista) ? lista : [];
    } catch (e) {
      console.warn('[CGU Arquivos] Falha ao ler cgu_destinacao_territorial.json:', e);
    }
  }
  return [];
}

/**
 * Carrega a base canônica de favorecidos financeiros da CGU
 */
export function carregarFavorecidosFinanceirosCgu(): FavorecidoFinanceiroCgu[] {
  garantirDiretorio();
  if (fs.existsSync(ARQ_FAVORECIDOS)) {
    try {
      const txt = fs.readFileSync(ARQ_FAVORECIDOS, 'utf-8');
      const lista: FavorecidoFinanceiroCgu[] = JSON.parse(txt);
      return Array.isArray(lista) ? lista : [];
    } catch (e) {
      console.warn('[CGU Arquivos] Falha ao ler cgu_favorecidos_financeiros.json:', e);
    }
  }
  return [];
}

/**
 * Carrega a base canônica de convênios/instrumentos da CGU
 */
export function carregarConveniosCgu(): ConvenioEmendaCgu[] {
  garantirDiretorio();
  if (fs.existsSync(ARQ_CONVENIOS)) {
    try {
      const txt = fs.readFileSync(ARQ_CONVENIOS, 'utf-8');
      const lista: ConvenioEmendaCgu[] = JSON.parse(txt);
      return Array.isArray(lista) ? lista : [];
    } catch (e) {
      console.warn('[CGU Arquivos] Falha ao ler cgu_convenios_instrumentos.json:', e);
    }
  }
  return [];
}

export const carregarConveniosEmendasCgu = carregarConveniosCgu;

/**
 * Salva a base canônica de destinações territoriais
 */
export function salvarDestinacoesTerritoriaisCgu(itens: DestinacaoTerritorialCgu[]): void {
  garantirDiretorio();
  fs.writeFileSync(ARQ_DESTINACAO, JSON.stringify(itens, null, 2), 'utf-8');
  CACHE_DESTINACOES.clear();
  for (const it of itens) {
    const lista = CACHE_DESTINACOES.get(it.codigo_emenda) || [];
    lista.push(it);
    CACHE_DESTINACOES.set(it.codigo_emenda, lista);
  }
}

/**
 * Salva a base canônica de favorecidos financeiros
 */
export function salvarFavorecidosFinanceirosCgu(itens: FavorecidoFinanceiroCgu[]): void {
  garantirDiretorio();
  fs.writeFileSync(ARQ_FAVORECIDOS, JSON.stringify(itens, null, 2), 'utf-8');
  CACHE_FAVORECIDOS.clear();
  for (const it of itens) {
    const lista = CACHE_FAVORECIDOS.get(it.codigo_emenda) || [];
    lista.push(it);
    CACHE_FAVORECIDOS.set(it.codigo_emenda, lista);
  }
}

/**
 * Salva a base canônica de convênios/instrumentos
 */
export function salvarConveniosCgu(itens: ConvenioEmendaCgu[]): void {
  garantirDiretorio();
  fs.writeFileSync(ARQ_CONVENIOS, JSON.stringify(itens, null, 2), 'utf-8');
  CACHE_CONVENIOS.clear();
  for (const it of itens) {
    const lista = CACHE_CONVENIOS.get(it.codigo_emenda) || [];
    lista.push(it);
    CACHE_CONVENIOS.set(it.codigo_emenda, lista);
  }
}

/**
 * Busca todas as informações oficiais da CGU para um código de emenda de 12 dígitos
 */
export function buscarDadosOficiaisEmendaCgu(codigoEmenda12: string): {
  destinacoes: DestinacaoTerritorialCgu[];
  favorecidos: FavorecidoFinanceiroCgu[];
  convenios: ConvenioEmendaCgu[];
} {
  if (CACHE_DESTINACOES.size === 0) {
    const dest = carregarDestinacoesTerritoriaisCgu();
    for (const d of dest) {
      const l = CACHE_DESTINACOES.get(d.codigo_emenda) || [];
      l.push(d);
      CACHE_DESTINACOES.set(d.codigo_emenda, l);
    }
  }

  if (CACHE_FAVORECIDOS.size === 0) {
    const favs = carregarFavorecidosFinanceirosCgu();
    for (const f of favs) {
      const l = CACHE_FAVORECIDOS.get(f.codigo_emenda) || [];
      l.push(f);
      CACHE_FAVORECIDOS.set(f.codigo_emenda, l);
    }
  }

  if (CACHE_CONVENIOS.size === 0) {
    const convs = carregarConveniosCgu();
    for (const c of convs) {
      const l = CACHE_CONVENIOS.get(c.codigo_emenda) || [];
      l.push(c);
      CACHE_CONVENIOS.set(c.codigo_emenda, l);
    }
  }

  const cod = String(codigoEmenda12).trim();
  return {
    destinacoes: CACHE_DESTINACOES.get(cod) || [],
    favorecidos: CACHE_FAVORECIDOS.get(cod) || [],
    convenios: CACHE_CONVENIOS.get(cod) || []
  };
}

/**
 * Busca os dados de destinação, favorecidos e convênios para um autor e ano
 */
export function buscarDadosOficiaisPorAutorEAno(
  codigoAutor: string,
  ano: number
): {
  destinacoes: DestinacaoTerritorialCgu[];
  favorecidos: FavorecidoFinanceiroCgu[];
  convenios: ConvenioEmendaCgu[];
} {
  const codAutor = String(codigoAutor).padStart(4, '0');
  const todasDest = carregarDestinacoesTerritoriaisCgu();
  const destinacoes = todasDest.filter(d => 
    d.ano_emenda === ano && String(d.codigo_autor).padStart(4, '0') === codAutor
  );

  const codigosEmendas = new Set(destinacoes.map(d => d.codigo_emenda));
  
  const todosFavs = carregarFavorecidosFinanceirosCgu();
  const favorecidos = todosFavs.filter(f => codigosEmendas.has(f.codigo_emenda));

  const todosConvs = carregarConveniosCgu();
  const convenios = todosConvs.filter(c => codigosEmendas.has(c.codigo_emenda));

  return { destinacoes, favorecidos, convenios };
}

/**
 * Valida o formato canônico de 12 dígitos do Código de Emenda do Portal da Transparência:
 * [AAAA (4)][CCCC (4)][NNNN (4)]
 */
export function validarCodigoEmendaCgu(codigo: string): {
  valido: boolean;
  ano?: number;
  codigoAutor?: string;
  numeroEmenda?: string;
} {
  if (!codigo || typeof codigo !== 'string') return { valido: false };
  const limpo = codigo.trim();
  if (!/^\d{12}$/.test(limpo)) return { valido: false };

  const ano = parseInt(limpo.substring(0, 4), 10);
  const codigoAutor = limpo.substring(4, 8);
  const numeroEmenda = limpo.substring(8, 12);

  if (ano < 2000 || ano > 2050) return { valido: false };

  return {
    valido: true,
    ano,
    codigoAutor,
    numeroEmenda
  };
}

/**
 * Ingestão de linhas oficiais do Portal da Transparência a partir de registros CSV ou DTOs
 */
export function ingerirLinhasPorEmenda(linhas: any[], snapshotId: string): number {
  const coletadoEm = new Date().toISOString();
  const existentes = carregarDestinacoesTerritoriaisCgu();
  const mapa = new Map<string, DestinacaoTerritorialCgu>(existentes.map(e => [e.codigo_emenda, e]));

  let inseridos = 0;
  for (const l of linhas) {
    const cod = String(l.codigo_emenda || l.codigoEmenda || l['Código da Emenda'] || '').trim();
    const validacao = validarCodigoEmendaCgu(cod);
    if (!validacao.valido || !validacao.ano) continue;

    const ano = validacao.ano;
    const codAutor = validacao.codigoAutor || '';
    const numEmenda = validacao.numeroEmenda || '';

    const item: DestinacaoTerritorialCgu = {
      codigo_emenda: cod,
      ano_emenda: ano,
      codigo_autor: codAutor,
      numero_emenda: numEmenda,
      tipo_emenda: l.tipo_emenda || l.tipoEmenda || l['Tipo de Emenda'] || 'INDIVIDUAL',
      localidade_gasto: l.localidade_gasto || l.localidadeGasto || l['Localidade do Gasto'] || 'Nacional / Não especificada',
      codigo_municipio_ibge: l.codigo_municipio_ibge || l.codigoIbge || l['Código Município IBGE'] || null,
      municipio_destino: l.municipio_destino || l.municipio || l['Município'] || null,
      codigo_uf_ibge: l.codigo_uf_ibge || l['Código UF IBGE'] || null,
      uf_destino: l.uf_destino || l.uf || l['UF'] || null,
      regiao_destino: l.regiao_destino || l['Região'] || null,
      funcao: l.funcao || l['Função'],
      subfuncao: l.subfuncao || l['Subfunção'],
      programa: l.programa || l['Programa'],
      acao: l.acao || l['Ação'],
      po: l.po || l['Plano Orçamentário'],
      valor_empenhado: parseValorMonetarioSeguro(l.valor_empenhado ?? l.empenhado ?? l['Valor Empenhado']) || 0,
      valor_liquidado: parseValorMonetarioSeguro(l.valor_liquidado ?? l.liquidado ?? l['Valor Liquidado']) || 0,
      valor_pago: parseValorMonetarioSeguro(l.valor_pago ?? l.pago ?? l['Valor Pago']) || 0,
      rap_inscrito: parseValorMonetarioSeguro(l.rap_inscrito ?? l['Valor Restos A Pagar Inscritos']) || 0,
      rap_cancelado: parseValorMonetarioSeguro(l.rap_cancelado ?? l['Valor Restos A Pagar Cancelados']) || 0,
      rap_pago: parseValorMonetarioSeguro(l.rap_pago ?? l['Valor Restos A Pagar Pagos']) || 0,
      source: 'CGU_EMENDAS_POR_EMENDA',
      source_record_id: `CGU_EMENDA_${cod}`,
      collected_at: coletadoEm,
      snapshot_id: snapshotId,
      raw_hash: calcularHash(l)
    };

    mapa.set(cod, item);
    inseridos++;
  }

  salvarDestinacoesTerritoriaisCgu(Array.from(mapa.values()));
  return inseridos;
}

/**
 * Ingestão de linhas oficiais do Portal da Transparência: Favorecidos em Emendas
 */
export function ingerirLinhasPorFavorecido(linhas: any[], snapshotId: string): number {
  const coletadoEm = new Date().toISOString();
  const existentes = carregarFavorecidosFinanceirosCgu();
  const mapa = new Map<string, FavorecidoFinanceiroCgu>();

  for (const e of existentes) {
    const k = `${e.codigo_emenda}_${e.ano_mes}_${e.codigo_favorecido}`;
    mapa.set(k, e);
  }

  let inseridos = 0;
  for (const l of linhas) {
    const cod = String(l.codigo_emenda || l.codigoEmenda || l['Código da Emenda'] || '').trim();
    if (!validarCodigoEmendaCgu(cod).valido) continue;

    const codFav = String(l.codigo_favorecido || l.codigoFavorecido || l['Código do Favorecido'] || '').trim();
    if (!codFav) continue;

    const anoMes = String(l.ano_mes || l.anoMes || l['Ano/Mês'] || 'HISTORICO').trim();
    const chave = `${cod}_${anoMes}_${codFav}`;

    const item: FavorecidoFinanceiroCgu = {
      codigo_emenda: cod,
      ano_mes: anoMes,
      codigo_favorecido: codFav,
      nome_favorecido: l.nome_favorecido || l.nomeFavorecido || l['Favorecido'] || 'Não informado pela fonte',
      natureza_juridica: l.natureza_juridica || l.naturezaJuridica || l['Natureza Jurídica'] || null,
      tipo_favorecido: l.tipo_favorecido || l.tipoFavorecido || l['Tipo Favorecido'] || null,
      uf_favorecido: l.uf_favorecido || l.uf || l['UF'] || null,
      municipio_favorecido: l.municipio_favorecido || l.municipio || l['Município'] || null,
      valor_recebido: parseValorMonetarioSeguro(l.valor_recebido ?? l.valor ?? l['Valor Recebido']) || 0,
      source: 'CGU_EMENDAS_POR_FAVORECIDO',
      source_record_id: `CGU_FAV_${chave}`,
      collected_at: coletadoEm,
      snapshot_id: snapshotId,
      raw_hash: calcularHash(l)
    };

    mapa.set(chave, item);
    inseridos++;
  }

  salvarFavorecidosFinanceirosCgu(Array.from(mapa.values()));
  return inseridos;
}
