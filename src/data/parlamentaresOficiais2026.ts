/**
 * Base Estrutural Canônica e Registros de Autores Oficiais LOA 2026
 * 
 * Contém o universo oficial e imutável de autores orçamentários para 2026:
 * - 81 Senadores da República (Art. 46 CF/88)
 * - 513 Deputados Federais (Art. 45 CF/88)
 * - 27 Bancadas Estaduais
 * - 11 Comissões Oficiais Permanentes e Mistas do Congresso Nacional
 * - Base Completa de Códigos SIOP / SOF com 706 registros de autor orçamentário
 */

import baseEstruturalRaw from './baseEstrutural2026.json';
import siopAutoresCadastroRaw from './siopAutoresCadastro.json';

export interface EmendaEstruturalItem {
  codigoEmenda: string;
  numeroEmenda: string;
  tipoEmenda: string;
  uf: string;
  municipio: string;
  dotacaoProposta: number;
}

export interface SenadorEstrutural {
  codigoAutor: string;
  codigoParlamentar: string;
  nomeParlamentar: string;
  nomeCompleto: string;
  partido: string;
  casa: 'SENADO';
  uf: string;
  dotacaoTotal: number;
  foto: string;
  email: string;
  emendas: EmendaEstruturalItem[];
}

export interface DeputadoEstrutural {
  codigoAutor: string;
  codigoParlamentar: string;
  nomeParlamentar: string;
  nomeCompleto: string;
  partido: string;
  casa: 'CAMARA';
  uf: string;
  dotacaoTotal: number;
  foto: string;
  email: string;
  emendas: EmendaEstruturalItem[];
}

export interface BancadaEstrutural {
  codigoAutor: string;
  nome: string;
  tipo: 'BANCADA';
  uf: string;
  dotacaoTotal: number;
  emendas: EmendaEstruturalItem[];
}

export interface ComissaoEstrutural {
  codigoAutor: string;
  nome: string;
  tipo: 'COMISSAO';
  casa: 'CONGRESSO' | 'CAMARA' | 'SENADO' | 'MISTA';
  dotacaoTotal: number;
  emendas: EmendaEstruturalItem[];
}

export interface BaseEstrutural2026 {
  ano: number;
  dotacaoPadraoSenador: number;
  dotacaoPadraoDeputado: number;
  totalSenadores: number;
  totalDeputados: number;
  totalBancadas: number;
  totalComissoes: number;
  senadores: SenadorEstrutural[];
  deputados: DeputadoEstrutural[];
  bancadas: BancadaEstrutural[];
  comissoes: ComissaoEstrutural[];
}

export interface SiopAutorRegistro {
  codigo: string;
  nome: string;
  nomeCompleto?: string;
  partido?: string;
  casa?: 'SENADO' | 'CAMARA' | 'CONGRESSO';
  uf?: string;
  codigoParlamentar?: string;
  foto?: string;
  email?: string;
  cargo?: string;
}

export const BASE_ESTRUTURAL_2026: BaseEstrutural2026 = baseEstruturalRaw as BaseEstrutural2026;
export const SIOP_AUTORES_CADASTRO: Record<string, SiopAutorRegistro> = siopAutoresCadastroRaw as Record<string, SiopAutorRegistro>;

export const SENADORES_OFICIAIS_2026 = BASE_ESTRUTURAL_2026.senadores;
export const DEPUTADOS_OFICIAIS_2026 = BASE_ESTRUTURAL_2026.deputados;
export const BANCADAS_OFICIAIS_2026 = BASE_ESTRUTURAL_2026.bancadas;
export const COMISSOES_OFICIAIS_2026 = BASE_ESTRUTURAL_2026.comissoes;

export const COTA_CONSTITUCIONAL_SENADOR_2026 = BASE_ESTRUTURAL_2026.dotacaoPadraoSenador || 74011755.00;
export const COTA_CONSTITUCIONAL_DEPUTADO_2026 = BASE_ESTRUTURAL_2026.dotacaoPadraoDeputado || 40252007.00;
export const COTA_CONSTITUCIONAL_BANCADA_2026 = 315925925.93;

export function normalizarChaveAutor(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .trim();
}

type AutorOficialGenerico = 
  | SenadorEstrutural 
  | DeputadoEstrutural 
  | BancadaEstrutural 
  | ComissaoEstrutural 
  | SiopAutorRegistro;

// Índices rápidos para busca em tempo O(1)
const MAPA_AUTORES_POR_CODIGO = new Map<string, AutorOficialGenerico>();
const MAPA_AUTORES_POR_NOME = new Map<string, AutorOficialGenerico>();
const SET_CODIGOS_EMENDAS_AUTORIZADAS = new Set<string>();

// 1. Indexar Cadastro do SIOP / SOF
for (const [chave, reg] of Object.entries(SIOP_AUTORES_CADASTRO)) {
  const cod = String(reg.codigo || chave).trim();
  MAPA_AUTORES_POR_CODIGO.set(cod, reg);
  if (reg.codigoParlamentar) {
    MAPA_AUTORES_POR_CODIGO.set(String(reg.codigoParlamentar).trim(), reg);
  }
  if (reg.nome) {
    MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(reg.nome), reg);
  }
  if (reg.nomeCompleto) {
    MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(reg.nomeCompleto), reg);
  }
}

// 2. Indexar Senadores da Base Estrutural
for (const s of SENADORES_OFICIAIS_2026) {
  if (s.codigoAutor) MAPA_AUTORES_POR_CODIGO.set(String(s.codigoAutor).trim(), s);
  if (s.codigoParlamentar) MAPA_AUTORES_POR_CODIGO.set(String(s.codigoParlamentar).trim(), s);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(s.nomeParlamentar), s);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(s.nomeCompleto), s);
  for (const e of s.emendas || []) {
    if (e.codigoEmenda) SET_CODIGOS_EMENDAS_AUTORIZADAS.add(String(e.codigoEmenda).trim());
  }
}

// 3. Indexar Deputados Federais da Base Estrutural
for (const d of DEPUTADOS_OFICIAIS_2026) {
  if (d.codigoAutor) MAPA_AUTORES_POR_CODIGO.set(String(d.codigoAutor).trim(), d);
  if (d.codigoParlamentar) MAPA_AUTORES_POR_CODIGO.set(String(d.codigoParlamentar).trim(), d);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(d.nomeParlamentar), d);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(d.nomeCompleto), d);
  for (const e of d.emendas || []) {
    if (e.codigoEmenda) SET_CODIGOS_EMENDAS_AUTORIZADAS.add(String(e.codigoEmenda).trim());
  }
}

// 4. Indexar Bancadas Estaduais
for (const b of BANCADAS_OFICIAIS_2026) {
  if (b.codigoAutor) MAPA_AUTORES_POR_CODIGO.set(String(b.codigoAutor).trim(), b);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(b.nome), b);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(`BANCADA ${b.uf}`), b);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(`BANCADA DO ${b.uf}`), b);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(`BANCADA DE ${b.uf}`), b);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(`BANCADA DA ${b.uf}`), b);
  for (const e of b.emendas || []) {
    if (e.codigoEmenda) SET_CODIGOS_EMENDAS_AUTORIZADAS.add(String(e.codigoEmenda).trim());
  }
}

// 5. Indexar Comissões
for (const c of COMISSOES_OFICIAIS_2026) {
  if (c.codigoAutor) MAPA_AUTORES_POR_CODIGO.set(String(c.codigoAutor).trim(), c);
  MAPA_AUTORES_POR_NOME.set(normalizarChaveAutor(c.nome), c);
  for (const e of c.emendas || []) {
    if (e.codigoEmenda) SET_CODIGOS_EMENDAS_AUTORIZADAS.add(String(e.codigoEmenda).trim());
  }
}

/**
 * Busca autor oficial registrado na LOA 2026 por código ou nome
 */
export function buscarAutorOficial2026(
  identificador: string
): AutorOficialGenerico | null {
  if (!identificador) return null;
  const limpo = String(identificador).trim();

  // 1. Busca direta por código
  if (MAPA_AUTORES_POR_CODIGO.has(limpo)) {
    return MAPA_AUTORES_POR_CODIGO.get(limpo) || null;
  }

  // 2. Busca por nome normalizado
  const chave = normalizarChaveAutor(limpo);
  if (MAPA_AUTORES_POR_NOME.has(chave)) {
    return MAPA_AUTORES_POR_NOME.get(chave) || null;
  }

  // 3. Busca parcial
  for (const [k, autor] of MAPA_AUTORES_POR_NOME.entries()) {
    if (k.length > 4 && (k.includes(chave) || (chave.length > 4 && chave.includes(k)))) {
      return autor;
    }
  }

  return null;
}

/**
 * Verifica se um autor possui dotação autorizada ativa na LOA 2026
 */
export function verificarAutorPossuiDotacaoAtiva2026(
  autor: {
    codigoAutor?: string;
    codigoAutorOrcamento?: string;
    codigoParlamentar?: string;
    nomeParlamentar?: string;
    nomeAutor?: string;
    nomeCompleto?: string;
    nome?: string;
    dotacaoTotal?: number;
    casa?: string;
    tipoAutor?: string;
  } | string
): {
  valido: boolean;
  autorOficial: AutorOficialGenerico | null;
  motivo?: string;
  dotacaoPrevista: number;
} {
  if (!autor) {
    return {
      valido: false,
      autorOficial: null,
      motivo: 'Autor não fornecido ou nulo.',
      dotacaoPrevista: 0
    };
  }

  const cod = typeof autor === 'string' 
    ? autor 
    : (autor.codigoAutor || (autor as any).codigoAutorOrcamento || autor.codigoParlamentar || '');
  const nome = typeof autor === 'string' 
    ? autor 
    : (autor.nomeParlamentar || autor.nomeAutor || (autor as any).nomeCompleto || autor.nome || '');

  const oficial = buscarAutorOficial2026(cod) || buscarAutorOficial2026(nome);

  if (!oficial) {
    return {
      valido: false,
      autorOficial: null,
      motivo: `Autor "${nome || cod}" não encontrado na base oficial de parlamentares autorizados da LOA 2026.`,
      dotacaoPrevista: 0
    };
  }

  // Determina cota orçamentária legal
  let dotacao = ('dotacaoTotal' in oficial ? oficial.dotacaoTotal : 0) || 0;
  if (dotacao <= 0) {
    const casa = ('casa' in oficial ? oficial.casa : '') || (typeof autor === 'object' ? autor.casa : '') || '';
    const tipo = ('tipo' in oficial ? (oficial as any).tipo : '') || (typeof autor === 'object' ? autor.tipoAutor : '') || '';
    if (tipo === 'BANCADA' || String(nome).toUpperCase().includes('BANCADA')) {
      dotacao = COTA_CONSTITUCIONAL_BANCADA_2026;
    } else if (tipo === 'COMISSAO' || String(nome).toUpperCase().includes('COMISSAO') || String(nome).toUpperCase().includes('COMISSÃO')) {
      dotacao = 150000000;
    } else if (casa === 'SENADO') {
      dotacao = COTA_CONSTITUCIONAL_SENADOR_2026;
    } else {
      dotacao = COTA_CONSTITUCIONAL_DEPUTADO_2026;
    }
  }

  return {
    valido: true,
    autorOficial: oficial,
    dotacaoPrevista: dotacao
  };
}

/**
 * Verifica se o código da emenda pertence à base de emendas da LOA 2026
 */
export function isCodigoEmendaAutorizada2026(codigoEmenda: string): boolean {
  if (!codigoEmenda) return false;
  const limpo = String(codigoEmenda).trim();
  if (SET_CODIGOS_EMENDAS_AUTORIZADAS.has(limpo)) return true;

  // Código com 12 dígitos: AAAA + CCCC + EEEE (Ex: 202642810001)
  if (limpo.startsWith('2026') && limpo.length === 12) {
    const codAutor = limpo.substring(4, 8);
    const autor = buscarAutorOficial2026(codAutor);
    if (autor) {
      return true;
    }
  }

  return false;
}
