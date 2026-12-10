/**
 * Estrutura e Gerenciador de Integração em Tempo Real com a API do SIOP
 * 
 * DIRETRIZ ESTRITA DE DADOS REAIS:
 * - É terminantemente proibido manter dados estáticos/chumbados sobre dotação, valores, empenhos e pagamentos.
 * - Toda e qualquer métrica financeira deve provir exclusivamente da resposta das APIs oficiais
 *   ou do processamento de relatórios oficiais gerados pelo SIOP.
 */

import { DestinoEmendaItem } from '../src/types';

export interface RegistroOficialSiopEmenda {
  codigoAutor: string;
  nomeAutor: string;
  nomeParlamentarPadronizado: string;
  partido: string;
  uf: string;
  casa: 'SENADO' | 'CAMARA';
  tipoEmenda: 'RP6' | 'RP7' | 'RP8';
  marcadorResultadoPrimario: 6 | 7 | 8;
  tipoAutor: 'INDIVIDUAL' | 'BANCADA' | 'COMISSAO';
  emExercicio: boolean;
  cargoOficial?: string;
  dotacaoTotalSiop: number;
  valorEmpenhadoSiop: number;
  valorLiquidadoSiop: number;
  valorPagoSiop: number;
  quantidadeEmendasSiop: number;
  anoExercicio: number;
  dataHoraConsultaSiop: string;
  statusRegistroSiop: 'REGISTRADO_SIOP' | 'SEM_REGISTRO_SIOP';
  urlFotoOficial?: string;
  emailOficial?: string;
  destinos?: DestinoEmendaItem[];
}

// Array vazio para compatibilidade: proibido manter dados estáticos de emendas
export const BASE_OFICIAL_SIOP_PARLAMENTARES: RegistroOficialSiopEmenda[] = [];

/**
 * Armazenamento dinâmico em memória para dados obtidos diretamente das APIs ou relatórios oficiais do SIOP
 */
export const REGISTROS_SIOP_DINAMICOS = new Map<string, RegistroOficialSiopEmenda>();
export const COLECAO_OFICIAL_SIOP_POR_CHAVE = new Map<string, RegistroOficialSiopEmenda>();

export function normalizarNomeAutorSiop(nome: string): string {
  return (nome || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function carregarBaseCompletaSiopJson(): RegistroOficialSiopEmenda[] {
  // Retorna os registros dinâmicos únicos recebidos via API ou importação oficial
  return Array.from(COLECAO_OFICIAL_SIOP_POR_CHAVE.values());
}

export function limparRegistrosSiopDinamicos(): void {
  REGISTROS_SIOP_DINAMICOS.clear();
  COLECAO_OFICIAL_SIOP_POR_CHAVE.clear();
}

export function registrarConsultaApiSiopEmendas(registros: RegistroOficialSiopEmenda[]): number {
  let contador = 0;
  for (const reg of registros) {
    const ano = reg.anoExercicio || 2026;
    const chaveUnica = `${reg.codigoAutor}_${reg.tipoEmenda || 'RP6'}_${ano}`;
    COLECAO_OFICIAL_SIOP_POR_CHAVE.set(chaveUnica, reg);

    // Chave por nome normalizado + casa + ano
    const chaveNome = `${normalizarNomeAutorSiop(reg.nomeAutor)}_${reg.casa}_${ano}`;
    REGISTROS_SIOP_DINAMICOS.set(chaveNome, reg);

    // Chave por código de autor + tipo de emenda + ano
    if (reg.codigoAutor) {
      const chaveCodigo = `COD_${reg.codigoAutor}_${reg.tipoEmenda || 'RP6'}_${ano}`;
      REGISTROS_SIOP_DINAMICOS.set(chaveCodigo, reg);
      const chaveCodigoGeral = `COD_${reg.codigoAutor}_${ano}`;
      REGISTROS_SIOP_DINAMICOS.set(chaveCodigoGeral, reg);
    }
    contador++;
  }
  return contador;
}

export function buscarRegistroOficialSiop(
  nomeParlamentar: string, 
  ano: number = 2026,
  codigoAutor?: string,
  uf?: string,
  tipoEmenda?: 'RP6' | 'RP7' | 'RP8'
): RegistroOficialSiopEmenda | null {
  const anoNum = Number(ano) || 2026;

  // 1. Busca prioritária por Código Oficial de Autor Orçamentário (SIOP / Congresso)
  if (codigoAutor) {
    const codLimpo = String(codigoAutor).trim();
    if (tipoEmenda) {
      const regCodTipo = REGISTROS_SIOP_DINAMICOS.get(`COD_${codLimpo}_${tipoEmenda}_${anoNum}`);
      if (regCodTipo && regCodTipo.tipoEmenda === tipoEmenda) return regCodTipo;
    } else {
      const regCod = REGISTROS_SIOP_DINAMICOS.get(`COD_${codLimpo}_${anoNum}`);
      if (regCod) return regCod;
    }

    for (const reg of REGISTROS_SIOP_DINAMICOS.values()) {
      if (String(reg.codigoAutor).trim() === codLimpo && (reg.anoExercicio === anoNum || !reg.anoExercicio)) {
        if (!tipoEmenda || reg.tipoEmenda === tipoEmenda) {
          return reg;
        }
      }
    }
  }

  // 2. Busca para Bancadas Estaduais (RP7)
  if (tipoEmenda === 'RP7' && uf) {
    const ufUpper = uf.toUpperCase().trim();
    for (const reg of REGISTROS_SIOP_DINAMICOS.values()) {
      if (reg.tipoEmenda === 'RP7' && (reg.anoExercicio === anoNum || !reg.anoExercicio)) {
        if (reg.uf?.toUpperCase() === ufUpper) return reg;
        const nomeUpper = (reg.nomeAutor || '').toUpperCase();
        if (nomeUpper.includes(`BANCADA`) && nomeUpper.includes(ufUpper)) return reg;
      }
    }
  }

  // 3. Busca por Nome Normalizado
  const nomeNorm = normalizarNomeAutorSiop(nomeParlamentar);
  if (!nomeNorm) return null;

  // Tentativa exata
  for (const reg of REGISTROS_SIOP_DINAMICOS.values()) {
    if (reg.anoExercicio === anoNum || !reg.anoExercicio) {
      if (tipoEmenda && reg.tipoEmenda !== tipoEmenda) continue;
      const regNomeNorm = normalizarNomeAutorSiop(reg.nomeAutor);
      if (regNomeNorm === nomeNorm) {
        return reg;
      }
    }
  }

  // Tentativa por inclusão de termos significativos
  const termosBusca = nomeNorm.split(" ").filter(t => t.length > 2);
  let melhorCandidato: RegistroOficialSiopEmenda | null = null;
  let maxTermosCoincidentes = 0;

  for (const reg of REGISTROS_SIOP_DINAMICOS.values()) {
    if (reg.anoExercicio === anoNum || !reg.anoExercicio) {
      if (tipoEmenda && reg.tipoEmenda !== tipoEmenda) continue;
      const regNomeNorm = normalizarNomeAutorSiop(reg.nomeAutor);

      if (regNomeNorm.includes(nomeNorm) || nomeNorm.includes(regNomeNorm)) {
        return reg;
      }

      const termosReg = new Set(regNomeNorm.split(" ").filter(t => t.length > 2));
      let count = 0;
      for (const t of termosBusca) {
        if (termosReg.has(t)) count++;
      }

      // Se coincidir em pelo menos 2 termos significativos (ex: "humberto" e "costa")
      if (count >= 2 && count > maxTermosCoincidentes) {
        maxTermosCoincidentes = count;
        melhorCandidato = reg;
      }
    }
  }

  return melhorCandidato;
}

/**
 * Retorna os registros oficiais de parlamentares extraídos das consultas às APIs oficiais
 */
export function obterRegistrosOficiaisSiop(filtros: {
  ano?: number;
  casas?: Array<'SENADO' | 'CAMARA'>;
  partido?: string;
  rps?: Array<'RP6' | 'RP7' | 'RP8'>;
}): RegistroOficialSiopEmenda[] {
  const ano = filtros.ano || 2026;
  const casas = filtros.casas || ['SENADO', 'CAMARA'];
  const partidoFiltro = (filtros.partido || 'TODOS').toUpperCase().trim();
  const rps = filtros.rps || ['RP6'];

  const todos = Array.from(COLECAO_OFICIAL_SIOP_POR_CHAVE.values()).filter(r => r.anoExercicio === ano || !r.anoExercicio);

  return todos.filter(reg => {
    // 1. Filtro por RP
    if (rps.length > 0 && !rps.includes(reg.tipoEmenda)) {
      return false;
    }

    // 2. Filtro por Casa Legislativa
    if (reg.tipoAutor === 'INDIVIDUAL') {
      if (!casas.includes(reg.casa)) {
        return false;
      }
    } else {
      // Bancadas (RP7) e Comissões (RP8)
      // Se tiver casa específica no nome ou metadados
      if (reg.casa && !casas.includes(reg.casa) && reg.casa !== ('CONGRESSO' as any)) {
        return false;
      }
    }

    // 3. Filtro por Partido
    if (partidoFiltro !== 'TODOS') {
      let regPart = (reg.partido || '').toUpperCase().trim();
      if (regPart === 'PODE') regPart = 'PODEMOS';
      if (regPart === 'UNIAO') regPart = 'UNIÃO';

      let partBusca = partidoFiltro;
      if (partBusca === 'PODE') partBusca = 'PODEMOS';
      if (partBusca === 'UNIAO') partBusca = 'UNIÃO';

      if (regPart !== partBusca) {
        return false;
      }
    }

    return true;
  });
}
