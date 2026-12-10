/**
 * Utilitários para gestão de configurações de pesquisa inicial
 * Persistência via localStorage para Emendas Parlamentares e Medidas Provisórias
 */

import { CasaLegislativaOpcao, TipoAutorOpcao, TipoEmendaOpcao } from "../types";

export const CHAVE_CONFIG_EMENDAS = "painel_orcamento_config_inicial_emendas";
export const CHAVE_CONFIG_MPS = "painel_orcamento_config_inicial_mps";
export const CHAVE_MPS_REABERTAS_USUARIO = "painel_orcamento_mps_reabertas_customizadas";

export interface MpReabertaEntradaUsuario {
  numero: string;
  anoOriginal: number;
  exercicioReabertura: number;
  ementa: string;
  apelido?: string;
  orgaos?: string; // string separada por vírgula ou nome do órgão
  dotacaoTotalOriginal: number; // Dotação ano n-1
  empenhadoAnoAnterior: number; // Empenhado ano n-1
  dotacaoRemanescente?: number; // Saldo reaberto = dotacaoTotalOriginal - empenhadoAnoAnterior
  empenhadoNoExercicio?: number;
  liquidadoNoExercicio?: number;
  pagoNoExercicio?: number;
  situacaoLegislativa?: string;
}

export function obterMpsReabertasUsuario(): MpReabertaEntradaUsuario[] {
  try {
    const raw = localStorage.getItem(CHAVE_MPS_REABERTAS_USUARIO);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn("Erro ao carregar MPs reabertas customizadas:", e);
  }
  return [];
}

export function salvarMpsReabertasUsuario(mps: MpReabertaEntradaUsuario[]): void {
  try {
    localStorage.setItem(CHAVE_MPS_REABERTAS_USUARIO, JSON.stringify(mps));
    window.dispatchEvent(new CustomEvent("mps_reabertas_usuario_atualizada", { detail: mps }));
    import("../services/persistenciaGlobalService")
      .then(m => m.salvarPreferenciasEConfiguracoesNoProvedor())
      .catch(() => {});
  } catch (e) {
    console.warn("Erro ao salvar MPs reabertas customizadas:", e);
  }
}


export interface ConfigInicialEmendas {
  casas: CasaLegislativaOpcao[];
  tiposAutor: TipoAutorOpcao[];
  tiposEmenda: TipoEmendaOpcao[];
  anoExercicio: number;
  partido?: string;
  autor?: string;
  orgao?: string;
  acao?: string;
  busca?: string;
}

export interface ConfigInicialMps {
  anoExercicio: number;
  anoInicialBase: number; // Linha do tempo desde 2013: a partir de qual ano a base será atualizada
  incluirReabertas: boolean;
  valorTotal: boolean;
}

/**
 * Obtém a configuração de pesquisa inicial para Emendas.
 * Retorna null se o usuário nunca definiu ou se limpou a configuração,
 * indicando que todas as caixas devem vir desticadas (não ativadas).
 */
export function obterConfigInicialEmendas(): ConfigInicialEmendas | null {
  try {
    const raw = localStorage.getItem(CHAVE_CONFIG_EMENDAS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        casas: Array.isArray(parsed.casas) ? parsed.casas : [],
        tiposAutor: Array.isArray(parsed.tiposAutor) ? parsed.tiposAutor : [],
        tiposEmenda: Array.isArray(parsed.tiposEmenda) ? parsed.tiposEmenda : [],
        anoExercicio: typeof parsed.anoExercicio === "number" ? parsed.anoExercicio : 2026,
        partido: typeof parsed.partido === "string" ? parsed.partido : "TODOS",
        autor: typeof parsed.autor === "string" ? parsed.autor : "TODOS",
        orgao: typeof parsed.orgao === "string" ? parsed.orgao : "TODOS",
        acao: typeof parsed.acao === "string" ? parsed.acao : "TODAS",
        busca: typeof parsed.busca === "string" ? parsed.busca : ""
      };
    }
  } catch (e) {
    console.warn("Erro ao ler configuração inicial de emendas do localStorage:", e);
  }
  return null;
}

/**
 * Salva a configuração de pesquisa inicial para Emendas no localStorage
 */
export function salvarConfigInicialEmendas(config: ConfigInicialEmendas | null): void {
  try {
    if (!config) {
      localStorage.removeItem(CHAVE_CONFIG_EMENDAS);
    } else {
      localStorage.setItem(CHAVE_CONFIG_EMENDAS, JSON.stringify(config));
    }
    // Notifica listeners no mesmo documento
    window.dispatchEvent(new CustomEvent("config_inicial_emendas_atualizada", { detail: config }));
    import("../services/persistenciaGlobalService")
      .then(m => m.salvarPreferenciasEConfiguracoesNoProvedor())
      .catch(() => {});
  } catch (e) {
    console.warn("Erro ao salvar configuração inicial de emendas no localStorage:", e);
  }
}

/**
 * Obtém a configuração de pesquisa inicial para MPs
 */
export function obterConfigInicialMps(): ConfigInicialMps {
  try {
    const raw = localStorage.getItem(CHAVE_CONFIG_MPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          anoExercicio: typeof parsed.anoExercicio === "number" ? parsed.anoExercicio : 2026,
          anoInicialBase: typeof parsed.anoInicialBase === "number" ? parsed.anoInicialBase : 2023,
          incluirReabertas: typeof parsed.incluirReabertas === "boolean" ? parsed.incluirReabertas : true,
          valorTotal: typeof parsed.valorTotal === "boolean" ? parsed.valorTotal : false
        };
      }
    }
  } catch (e) {
    console.warn("Erro ao ler configuração inicial de MPs do localStorage:", e);
  }
  return {
    anoExercicio: 2026,
    anoInicialBase: 2023,
    incluirReabertas: true,
    valorTotal: false
  };
}

/**
 * Salva a configuração de pesquisa inicial para MPs no localStorage
 */
export function salvarConfigInicialMps(config: ConfigInicialMps): void {
  try {
    localStorage.setItem(CHAVE_CONFIG_MPS, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent("config_inicial_mps_atualizada", { detail: config }));
    import("../services/persistenciaGlobalService")
      .then(m => m.salvarPreferenciasEConfiguracoesNoProvedor())
      .catch(() => {});
  } catch (e) {
    console.warn("Erro ao salvar configuração inicial de MPs no localStorage:", e);
  }
}
