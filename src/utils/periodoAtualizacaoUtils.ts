/**
 * Utilitário para gerenciamento do ciclo de atualização periódica de bases de dados
 * (Medidas Provisórias e Emendas Parlamentares).
 * 
 * Regra:
 * - Intervalo de referência: 15 minutos (900.000 ms).
 * - Se o usuário clicar nos botões Iniciar, Consultar ou Atualizar Consulta e tiver decorrido
 *   mais de 15 minutos desde a última atualização, o app deve antes de tudo atualizar a base
 *   e depois iniciar o módulo.
 * - O botão "Base de Dados" em ambos os grids de filtros permite atualizar a base sob demanda.
 */

export const INTERVALO_ATUALIZACAO_BASE_MS = 15 * 60 * 1000; // 15 minutos padrão

export const KEY_ULTIMA_ATUALIZACAO_MPS = "app_mps_ultima_atualizacao_timestamp";
export const KEY_ULTIMA_ATUALIZACAO_EMENDAS = "app_emendas_ultima_atualizacao_timestamp";
export const CHAVE_CONFIG_ATUALIZACAO_BASES = "app_config_atualizacao_bases";

export type ModoAtualizacao = "AUTOMATICA" | "MANUAL";
export type FrequenciaAtualizacaoMinutos = 0 | 5 | 15 | 30 | 60 | 120 | 360 | 720 | 1440 | 10080;

export interface ConfigAtualizacaoBases {
  modo: ModoAtualizacao;
  frequenciaMinutos: FrequenciaAtualizacaoMinutos;
  atualizarMpsAuto: boolean;
  atualizarEmendasAuto: boolean;
  avisarAoIniciarApp: boolean;
  avisarAoConsultar: boolean;
  avisarAoExportar: boolean;
}

export const CONFIG_ATUALIZACAO_PADRAO: ConfigAtualizacaoBases = {
  modo: "MANUAL",
  frequenciaMinutos: 0,
  atualizarMpsAuto: false,
  atualizarEmendasAuto: false,
  avisarAoIniciarApp: false,
  avisarAoConsultar: false,
  avisarAoExportar: false,
};

/**
 * Obtém a configuração de atualização de bases salva no localStorage
 */
export function obterConfigAtualizacaoBases(): ConfigAtualizacaoBases {
  try {
    const raw = localStorage.getItem(CHAVE_CONFIG_ATUALIZACAO_BASES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          modo: parsed.modo === "AUTOMATICA" ? "AUTOMATICA" : "MANUAL",
          frequenciaMinutos: typeof parsed.frequenciaMinutos === "number" ? parsed.frequenciaMinutos : 0,
          atualizarMpsAuto: typeof parsed.atualizarMpsAuto === "boolean" ? parsed.atualizarMpsAuto : false,
          atualizarEmendasAuto: typeof parsed.atualizarEmendasAuto === "boolean" ? parsed.atualizarEmendasAuto : false,
          avisarAoIniciarApp: typeof parsed.avisarAoIniciarApp === "boolean" ? parsed.avisarAoIniciarApp : false,
          avisarAoConsultar: typeof parsed.avisarAoConsultar === "boolean" ? parsed.avisarAoConsultar : false,
          avisarAoExportar: typeof parsed.avisarAoExportar === "boolean" ? parsed.avisarAoExportar : false,
        };
      }
    }
  } catch (e) {
    console.warn("Erro ao ler configuração de atualização de bases:", e);
  }
  return { ...CONFIG_ATUALIZACAO_PADRAO };
}

/**
 * Salva a configuração de atualização de bases no localStorage
 */
export function salvarConfigAtualizacaoBases(config: ConfigAtualizacaoBases): void {
  try {
    localStorage.setItem(CHAVE_CONFIG_ATUALIZACAO_BASES, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent("config_atualizacao_bases_alterada", { detail: config }));
  } catch (e) {
    console.warn("Erro ao salvar configuração de atualização de bases:", e);
  }
}

export const CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS = "siop_mps_timestamp_carga_provedor";
export const CHAVE_TIMESTAMP_CARGA_PROVEDOR_EMENDAS = "siop_emendas_timestamp_carga_provedor";

/**
 * Lê o timestamp exato da última carga efetuada pelo administrador para a base de MPs
 */
export function obterUltimaAtualizacaoMps(): number {
  try {
    const rawCarga = localStorage.getItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS);
    if (rawCarga) {
      const numCarga = parseInt(rawCarga, 10);
      if (!isNaN(numCarga) && numCarga > 0) return numCarga;
    }
    const val = localStorage.getItem(KEY_ULTIMA_ATUALIZACAO_MPS);
    if (!val) return 0;
    const num = parseInt(val, 10);
    return isNaN(num) ? 0 : num;
  } catch {
    return 0;
  }
}

/**
 * Salva o timestamp da carga efetuada pelo administrador para a base de MPs
 */
export function salvarUltimaAtualizacaoMps(timestamp: number): void {
  if (!timestamp || isNaN(timestamp) || timestamp <= 0) return;
  try {
    localStorage.setItem(KEY_ULTIMA_ATUALIZACAO_MPS, String(timestamp));
    localStorage.setItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS, String(timestamp));
    window.dispatchEvent(new CustomEvent("atualizacao_mps_timestamp", { detail: timestamp }));
  } catch (err) {
    console.warn("[PeriodoAtualizacao] Falha ao salvar timestamp de MPs:", err);
  }
}

/**
 * Lê o timestamp exato da última carga efetuada pelo administrador para a base de Emendas
 */
export function obterUltimaAtualizacaoEmendas(): number {
  try {
    const rawCarga = localStorage.getItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_EMENDAS);
    if (rawCarga) {
      const numCarga = parseInt(rawCarga, 10);
      if (!isNaN(numCarga) && numCarga > 0) return numCarga;
    }
    const val = localStorage.getItem(KEY_ULTIMA_ATUALIZACAO_EMENDAS);
    if (!val) return 0;
    const num = parseInt(val, 10);
    return isNaN(num) ? 0 : num;
  } catch {
    return 0;
  }
}

export const KEY_ULTIMA_ATUALIZACAO_PLNS = "app_plns_ultima_atualizacao_timestamp";
export const CHAVE_TIMESTAMP_CARGA_PROVEDOR_PLNS = "siop_plns_timestamp_carga_provedor";

/**
 * Lê o timestamp exato da última atualização da base de PLNs
 */
export function obterUltimaAtualizacaoPlns(): number {
  try {
    const rawCarga = localStorage.getItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_PLNS);
    if (rawCarga) {
      const numCarga = parseInt(rawCarga, 10);
      if (!isNaN(numCarga) && numCarga > 0) return numCarga;
    }
    const val = localStorage.getItem(KEY_ULTIMA_ATUALIZACAO_PLNS);
    if (!val) {
      // Fallback: se houver updatedAt no cache do plns:2026:updatedAt
      const cache2026 = localStorage.getItem("plns:2026:updatedAt");
      if (cache2026) {
        const time = new Date(cache2026).getTime();
        if (!isNaN(time) && time > 0) return time;
      }
      return Date.now() - (14 * 60 * 1000); // 14 minutos atrás por padrão se recém inicializado
    }
    const num = parseInt(val, 10);
    return isNaN(num) ? 0 : num;
  } catch {
    return 0;
  }
}

/**
 * Salva o timestamp da última atualização para a base de PLNs
 */
export function salvarUltimaAtualizacaoPlns(timestamp: number): void {
  if (!timestamp || isNaN(timestamp) || timestamp <= 0) return;
  try {
    localStorage.setItem(KEY_ULTIMA_ATUALIZACAO_PLNS, String(timestamp));
    localStorage.setItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_PLNS, String(timestamp));
    window.dispatchEvent(new CustomEvent("atualizacao_plns_timestamp", { detail: timestamp }));
  } catch (err) {
    console.warn("[PeriodoAtualizacao] Falha ao salvar timestamp de PLNs:", err);
  }
}

/**
 * Salva o timestamp da carga efetuada pelo administrador para a base de Emendas
 */
export function salvarUltimaAtualizacaoEmendas(timestamp: number): void {
  if (!timestamp || isNaN(timestamp) || timestamp <= 0) return;
  try {
    localStorage.setItem(KEY_ULTIMA_ATUALIZACAO_EMENDAS, String(timestamp));
    localStorage.setItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_EMENDAS, String(timestamp));
    window.dispatchEvent(new CustomEvent("atualizacao_emendas_timestamp", { detail: timestamp }));
  } catch (err) {
    console.warn("[PeriodoAtualizacao] Falha ao salvar timestamp de Emendas:", err);
  }
}

/**
 * Sincroniza o timestamp e a base de Emendas entre Cloud Firestore, localStorage e o servidor,
 * garantindo que uma republicação do app nunca reverta para uma base anterior.
 */
export async function sincronizarStatusEmendasComProvedor(
  timestampProvedorHint?: number | null
): Promise<number> {
  const tsLocal = obterUltimaAtualizacaoEmendas();
  let tsFirestore = timestampProvedorHint && timestampProvedorHint > 0 ? timestampProvedorHint : 0;
  let tsServidor = 0;

  try {
    const { obterStatusBasesFirestore, obterBaseConsolidadaDoFirestore, salvarStatusBaseNoFirestore } =
      await import("../services/firebaseAuthService");

    const [firestoreStatus, respServ] = await Promise.all([
      obterStatusBasesFirestore().catch(() => null),
      fetch("/api/emendas/status-base").catch(() => null)
    ]);

    if (firestoreStatus?.timestampCargaEmendas && firestoreStatus.timestampCargaEmendas > tsFirestore) {
      tsFirestore = Number(firestoreStatus.timestampCargaEmendas);
    }

    if (respServ && respServ.ok) {
      const json = await respServ.json().catch(() => null);
      const tsS = Number(json?.timestampCargaProvedor) || (json?.ultimaAtualizacao ? new Date(json.ultimaAtualizacao).getTime() : 0);
      if (tsS > 0) tsServidor = tsS;
    }

    const tsMaisRecente = Math.max(tsFirestore, tsLocal, tsServidor);

    // Se o Firestore ou o navegador tem uma carga mais recente que o container do servidor (ex: após republicação):
    if (tsMaisRecente > tsServidor && tsMaisRecente > 0) {
      let csvSalvo: string | undefined;
      let nomeArqSalvo: string | undefined = firestoreStatus?.nomeArquivoEmendas;
      try {
        const baseFsEmendas = await obterBaseConsolidadaDoFirestore("EMENDAS");
        if (baseFsEmendas?.dados) {
          if (typeof baseFsEmendas.dados === "string") {
            csvSalvo = baseFsEmendas.dados;
          } else if (typeof baseFsEmendas.dados.csvConteudo === "string") {
            csvSalvo = baseFsEmendas.dados.csvConteudo;
          }
          if (baseFsEmendas.nomeArquivo) {
            nomeArqSalvo = baseFsEmendas.nomeArquivo;
          }
        }
      } catch (_) {}

      fetch("/api/emendas/sincronizar-base-provedor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestampCargaProvedor: tsMaisRecente,
          csvConteudo: csvSalvo,
          nomeArquivo: nomeArqSalvo
        })
      }).catch(() => {});
    }

    // Se o local/servidor tem um timestamp mais recente que o Firestore, atualiza o status no Firestore
    if (tsMaisRecente > tsFirestore && tsMaisRecente > 0) {
      salvarStatusBaseNoFirestore("EMENDAS", tsMaisRecente).catch(() => {});
    }

    if (tsMaisRecente > 0) {
      salvarUltimaAtualizacaoEmendas(tsMaisRecente);
      return tsMaisRecente;
    }
  } catch (_) {}

  const fallbackTs = Math.max(tsFirestore, tsLocal, tsServidor);
  if (fallbackTs > 0) {
    salvarUltimaAtualizacaoEmendas(fallbackTs);
  }
  return fallbackTs;
}

/**
 * Verifica se decorreram mais de 15 minutos desde a última atualização
 */
export function decorreuMaisDe15Minutos(ultimoTimestampMs?: number | null): boolean {
  if (!ultimoTimestampMs || ultimoTimestampMs <= 0) {
    return true;
  }
  const decorrido = Date.now() - ultimoTimestampMs;
  return decorrido >= INTERVALO_ATUALIZACAO_BASE_MS;
}

/**
 * Retorna os minutos decorridos desde a última atualização
 */
export function obterMinutosDecorridos(ultimoTimestampMs?: number | null): number {
  if (!ultimoTimestampMs || ultimoTimestampMs <= 0) return 999;
  return Math.floor((Date.now() - ultimoTimestampMs) / 60000);
}

/**
 * Retorna uma descrição textual amigável do tempo decorrido
 */
export function obterTextoTempoDecorrido(ultimoTimestampMs?: number | null): string {
  if (!ultimoTimestampMs || ultimoTimestampMs <= 0) {
    return "Nunca atualizado nesta sessão";
  }
  const minutos = obterMinutosDecorridos(ultimoTimestampMs);
  if (minutos < 1) {
    return "Atualizado há menos de 1 minuto";
  }
  if (minutos === 1) {
    return "Atualizado há 1 minuto";
  }
  if (minutos < 60) {
    return `Atualizado há ${minutos} minutos`;
  }
  const horas = Math.floor(minutos / 60);
  return `Atualizado há mais de ${horas} hora(s)`;
}

export interface TempoDecorridoBaseFormatado {
  texto: string;
  minutos: number;
  horas: number;
  dias: number;
  corIcone: "VERDE" | "AMARELO_DOURADO" | "VERMELHO";
}

/**
 * Formata o tempo decorrido desde a última atualização da base para a tela inicial:
 * - Menos de 15 minutos: verde
 * - De 15 minutos a menos de 12 horas: amarelo dourado
 * - 12 horas ou mais: vermelho
 * Mensagens no formato: "Há 2 minutos", "Há 2 horas", "Há 1 dia"
 */
export function formatarTempoDecorridoBase(timestamp?: number | null): TempoDecorridoBaseFormatado {
  if (!timestamp || timestamp <= 0) {
    return {
      texto: "Aguardando carga do administrador",
      minutos: 999999,
      horas: 9999,
      dias: 99,
      corIcone: "VERMELHO",
    };
  }

  const agora = Date.now();
  const diffMs = Math.max(0, agora - timestamp);
  const minutos = Math.floor(diffMs / 60000);
  const horas = Math.floor(minutos / 60);
  const dias = Math.floor(horas / 24);

  let texto = "";
  if (minutos < 1) {
    texto = "Há menos de 1 minuto";
  } else if (minutos === 1) {
    texto = "Há 1 minuto";
  } else if (minutos < 60) {
    texto = `Há ${minutos} minutos`;
  } else if (horas === 1) {
    texto = "Há 1 hora";
  } else if (horas < 24) {
    texto = `Há ${horas} horas`;
  } else if (dias === 1) {
    texto = "Há 1 dia";
  } else {
    texto = `Há ${dias} dias`;
  }

  let corIcone: "VERDE" | "AMARELO_DOURADO" | "VERMELHO" = "VERMELHO";
  if (minutos < 15) {
    corIcone = "VERDE";
  } else if (horas < 12) {
    corIcone = "AMARELO_DOURADO";
  } else {
    corIcone = "VERMELHO";
  }

  return { texto, minutos, horas, dias, corIcone };
}

/**
 * Retorna mensagem sobre o status da periodicidade de 15 minutos
 */
export function obterStatusPeriodicidade(ultimoTimestampMs?: number | null): {
  precisaAtualizar: boolean;
  minutosRestantes: number;
  mensagem: string;
} {
  const precisa = decorreuMaisDe15Minutos(ultimoTimestampMs);
  if (precisa) {
    return {
      precisaAtualizar: true,
      minutosRestantes: 0,
      mensagem: "Mais de 15 minutos decorridos. A base será atualizada antes de iniciar."
    };
  }
  const decorridos = obterMinutosDecorridos(ultimoTimestampMs);
  const restantes = Math.max(1, 15 - decorridos);
  return {
    precisaAtualizar: false,
    minutosRestantes: restantes,
    mensagem: `Base atualizada recentemente (${obterTextoTempoDecorrido(ultimoTimestampMs)}). Próxima atualização periódica em ~${restantes} min.`
  };
}

/**
 * Verifica se o timestamp fornecido é da data de hoje
 */
export function foiAtualizadaHoje(timestamp?: number | null): boolean {
  if (!timestamp || timestamp <= 0) return false;
  const d = new Date(timestamp);
  const agora = new Date();
  return (
    d.getDate() === agora.getDate() &&
    d.getMonth() === agora.getMonth() &&
    d.getFullYear() === agora.getFullYear()
  );
}

/**
 * Verifica se o timestamp é de menos de 15 minutos atrás
 */
export function haMenosDe15Minutos(timestamp?: number | null): boolean {
  if (!timestamp || timestamp <= 0) return false;
  return (Date.now() - timestamp) < INTERVALO_ATUALIZACAO_BASE_MS;
}

export interface StatusDuploCheck {
  atualizadaHoje: boolean;
  menosDe15Minutos: boolean;
  corIcone1: "VERDE" | "VERMELHO";
  corIcone2: "VERDE" | "CINZA" | "VERMELHO";
  piscando: boolean;
  tooltip: string;
}

/**
 * Calcula o status dos dois ícones ✔️✔️ conforme a regra:
 * - Caso a base não tenha sido atualizada no dia ainda: ✔️✔️ em vermelho piscando suavemente.
 * - Caso a base tenha sido atualizada no dia, mas não nos últimos 15 minutos: primeiro ✔️ verde e segundo ✔️ cinza.
 * - Se a base foi atualizada no dia e também há menos de 15 minutos: ambos ✔️✔️ verdes.
 */
export function calcularStatusDuploCheck(timestamp?: number | null): StatusDuploCheck {
  const hoje = foiAtualizadaHoje(timestamp);
  const recente = haMenosDe15Minutos(timestamp);

  if (!hoje) {
    return {
      atualizadaHoje: false,
      menosDe15Minutos: false,
      corIcone1: "VERMELHO",
      corIcone2: "VERMELHO",
      piscando: true,
      tooltip: "Base não foi atualizada hoje (desatualizada)",
    };
  }

  if (!recente) {
    return {
      atualizadaHoje: true,
      menosDe15Minutos: false,
      corIcone1: "VERDE",
      corIcone2: "CINZA",
      piscando: false,
      tooltip: "Base atualizada hoje, porém desatualizada (há mais de 15 minutos)",
    };
  }

  return {
    atualizadaHoje: true,
    menosDe15Minutos: true,
    corIcone1: "VERDE",
    corIcone2: "VERDE",
    piscando: false,
    tooltip: "Base atualizada hoje e há menos de 15 minutos",
  };
}

/**
 * Verifica se a base de dados precisa ser atualizada, respeitando a configuração
 * do usuário (Automática com frequência definida ou Manual).
 * Por diretriz: para qualquer caso, consideramos a base desatualizada caso
 * não tenha sido atualizada nos últimos 15 minutos ou se não foi atualizada hoje.
 */
export function precisaAtualizarBase(
  ultimoTimestampMs?: number | null, 
  config?: ConfigAtualizacaoBases
): boolean {
  if (!ultimoTimestampMs || ultimoTimestampMs <= 0) {
    return true;
  }
  // Se não foi atualizada hoje ou se passaram mais de 15 minutos
  return !foiAtualizadaHoje(ultimoTimestampMs) || !haMenosDe15Minutos(ultimoTimestampMs);
}

/**
 * Retorna se a base de Medidas Provisórias está atualizada
 */
export function isBaseMpsAtualizada(ultimoTimestampMs?: number | null): boolean {
  const ts = ultimoTimestampMs !== undefined && ultimoTimestampMs !== null 
    ? ultimoTimestampMs 
    : obterUltimaAtualizacaoMps();
  return !precisaAtualizarBase(ts);
}

/**
 * Retorna se a base de Emendas Parlamentares está atualizada
 */
export function isBaseEmendasAtualizada(ultimoTimestampMs?: number | null): boolean {
  const ts = ultimoTimestampMs !== undefined && ultimoTimestampMs !== null 
    ? ultimoTimestampMs 
    : obterUltimaAtualizacaoEmendas();
  return !precisaAtualizarBase(ts);
}

/**
 * Retorna a mensagem de status da base local atualizada:
 * "A base local já foi atualizada no dia a partir da base do provedor atualizada há [tempo decorrido]"
 * Exemplo real: "A base local já foi atualizada no dia a partir da base do provedor atualizada há 1 dia."
 */
export function formatarMensagemBaseLocalAtualizada(timestampCargaProvedor?: number | null): string {
  if (!timestampCargaProvedor || timestampCargaProvedor <= 0) {
    return "A base local já foi atualizada no dia a partir da base do provedor.";
  }
  const decorrido = formatarTempoDecorridoBase(timestampCargaProvedor);
  const tempoTexto = decorrido.texto.toLowerCase();
  return `A base local já foi atualizada no dia a partir da base do provedor atualizada ${tempoTexto}.`;
}

