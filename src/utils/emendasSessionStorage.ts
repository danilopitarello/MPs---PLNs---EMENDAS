import { CasaLegislativaOpcao, TipoAutorOpcao, TipoEmendaOpcao, VariavelConsolidacao } from "../components/EmendasControlGrid";
import { RespostaConsultaEmendas } from "../types";

export interface EmendasSessaoConsulta {
  anoCorrente: number;
  filtroAno: string;
  consolidarPorAno: boolean;
  casasSelecionadas: CasaLegislativaOpcao[];
  tiposAutorSelecionados: TipoAutorOpcao[];
  tiposEmendaSelecionados: TipoEmendaOpcao[];
  coletivaAtiva: boolean;
  filtroPartido: string;
  filtroAutor: string;
  filtroOrgao: string;
  filtroAcao: string;
  filtroMunicipio?: string;
  busca: string;
  variavelConsolidacao: VariavelConsolidacao;
  dadosEmendas: RespostaConsultaEmendas | null;
  foiConsultado: boolean;
  tabelaExpandida: boolean;
  totaisExpandido: boolean;
  gridAnexoExpandido: boolean;
  botoesExpandido?: boolean;
  timestamp?: number;
}

const CHAVE_SESSAO_EMENDAS = "siop_sessao_emendas_ultima_consulta";
const CHAVE_SESSAO_INICIADO = "siop_sessao_emendas_ja_iniciou";

// Cache em memória (persistência garantida durante a navegação entre telas do app)
let cacheMemoriaEmendas: EmendasSessaoConsulta | null = null;

/**
 * Salva a última consulta realizada e suas opções de filtro na sessão do navegador.
 * Os dados são mantidos em memória no contexto da aplicação e sincronizados de forma segura.
 */
export function salvarConsultaEmendasSessao(dados: EmendasSessaoConsulta): void {
  try {
    cacheMemoriaEmendas = { ...dados, timestamp: Date.now() };
    if (typeof window !== "undefined" && window.sessionStorage) {
      // Salva metadados e filtros no sessionStorage, evitando estouro de cota (5MB) de payloads volumosos
      const estadoFiltrosSemPayloadPesado = {
        ...dados,
        dadosEmendas: null, // O dataset completo reside no cache em memória
        timestamp: Date.now()
      };
      try {
        window.sessionStorage.setItem(CHAVE_SESSAO_EMENDAS, JSON.stringify(estadoFiltrosSemPayloadPesado));
      } catch {
        // Se a cota estiver no limite por outros itens, limpa chaves residuais
        try {
          window.sessionStorage.removeItem(CHAVE_SESSAO_EMENDAS);
        } catch {
          // No-op
        }
      }
    }
  } catch (e) {
    console.warn("[emendasSessionStorage] Erro ao salvar consulta na sessão:", e);
  }
}

/**
 * Obtém as opções de filtro e resultados da última consulta realizada pelo usuário na sessão.
 */
export function obterConsultaEmendasSessao(): EmendasSessaoConsulta | null {
  if (cacheMemoriaEmendas) {
    return cacheMemoriaEmendas;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(CHAVE_SESSAO_EMENDAS);
      if (raw) {
        const parsed = JSON.parse(raw) as EmendasSessaoConsulta;
        cacheMemoriaEmendas = parsed;
        return parsed;
      }
    }
  } catch (e) {
    console.warn("[emendasSessionStorage] Erro ao ler consulta da sessão:", e);
  }
  return null;
}

/**
 * Limpa a consulta guardada na sessão e na memória (acionado ao clicar em 'Filtros' ou limpar base).
 */
export function limparConsultaEmendasSessao(): void {
  cacheMemoriaEmendas = null;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(CHAVE_SESSAO_EMENDAS);
    }
  } catch (e) {
    console.warn("[emendasSessionStorage] Erro ao limpar consulta da sessão:", e);
  }
}

/**
 * Verifica se já existe consulta salva na sessão contínua.
 */
export function temConsultaEmendasSessao(): boolean {
  return obterConsultaEmendasSessao() !== null;
}

/**
 * Verifica se o módulo de Emendas já foi iniciado nesta sessão.
 */
export function jaIniciouModuloEmendasSessao(): boolean {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage.getItem(CHAVE_SESSAO_INICIADO) === "true";
    }
  } catch {
    // Silencioso
  }
  return false;
}

/**
 * Registra que o módulo de Emendas foi iniciado nesta sessão contínua.
 */
export function marcarModuloEmendasIniciadoSessao(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(CHAVE_SESSAO_INICIADO, "true");
    }
  } catch {
    // Silencioso
  }
}

/**
 * Remove o registro de inicialização do módulo de Emendas nesta sessão contínua.
 */
export function desmarcarModuloEmendasIniciadoSessao(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(CHAVE_SESSAO_INICIADO);
    }
  } catch {
    // Silencioso
  }
}
