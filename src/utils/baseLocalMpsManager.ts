import { MedidaProvisoria, RespostaConsultaSiop } from "../types";
import { deveOcultarMp, obterDotacaoMp } from "./filtroMpUtils";
import { 
  obterBaseConsolidadaDoFirestore, 
  obterStatusBasesFirestore,
  salvarBaseConsolidadaNoFirestore
} from "../services/firebaseAuthService";

export const CHAVE_COPIA_LOCAL_BASE_MPS = "siop_mps_copia_local_provedor";
export const CHAVE_TIMESTAMP_COPIA_LOCAL = "siop_mps_copia_local_timestamp";
export const CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS = "siop_mps_timestamp_carga_provedor";
export const INTERVALO_CACHE_LOCAL_MPS_MS = 60 * 60 * 1000; // 1 hora (3.600.000 ms)

// Cache em memória para ultra-performance durante a sessão
let copiaEmMemoria: RespostaConsultaSiop | null = null;
let timestampEmMemoria: number | null = null;
let timestampCargaProvedorMemoria: number | null = null;

/**
 * Verifica se um determinado timestamp corresponde ao dia de hoje no fuso local
 */
export function verificarSeFoiAtualizadoHoje(timestamp?: number | null): boolean {
  if (!timestamp || isNaN(timestamp) || timestamp <= 0) return false;
  const dataGravada = new Date(timestamp);
  const agora = new Date();
  return (
    dataGravada.getFullYear() === agora.getFullYear() &&
    dataGravada.getMonth() === agora.getMonth() &&
    dataGravada.getDate() === agora.getDate()
  );
}

/**
 * Verifica se a cópia local da base de MPs existe com dados válidos e foi replicada
 * dentro da janela de cache configurada (padrão: 1 hora).
 */
export function isCopiaLocalMpsValidaNoIntervalo(
  intervaloMs: number = INTERVALO_CACHE_LOCAL_MPS_MS
): boolean {
  const { dados, timestamp } = obterCopiaLocalBaseMps();
  if (!dados || !Array.isArray(dados.medidas) || dados.medidas.length === 0) {
    return false;
  }
  if (!timestamp || isNaN(timestamp) || timestamp <= 0) {
    return false;
  }
  return (Date.now() - timestamp) < intervaloMs;
}

/**
 * Determina se a cópia local mantida no navegador está desatualizada
 * em relação a um timestamp mais recente informado pelo provedor (Firestore/servidor).
 */
export function isCopiaLocalDesatualizadaEmRelacaoAoProvedor(
  timestampProvedorConhecido?: number | null
): boolean {
  if (!timestampProvedorConhecido || timestampProvedorConhecido <= 0) return false;
  const { timestampCargaProvedor, dados } = obterCopiaLocalBaseMps();
  if (!dados) return true;
  if (!timestampCargaProvedor || timestampCargaProvedor <= 0) return true;
  return timestampProvedorConhecido > timestampCargaProvedor;
}

/**
 * Rotina automática que sincroniza a base mantida no localStorage com a base do provedor,
 * respeitando a janela de cache local de 1 hora (exceto quando forcarSincronizacao = true).
 */
export async function sincronizarBaseLocalComProvedorAutomatico(
  timestampProvedorHint?: number | null,
  forcarSincronizacao: boolean = false
): Promise<{
  sincronizou: boolean;
  usouCacheLocal?: boolean;
  timestampCarga: number;
  totalMedidas?: number;
  mensagem: string;
}> {
  if (!forcarSincronizacao && isCopiaLocalMpsValidaNoIntervalo(INTERVALO_CACHE_LOCAL_MPS_MS)) {
    const copiaLocal = obterCopiaLocalBaseMps();
    return {
      sincronizou: false,
      usouCacheLocal: true,
      timestampCarga: copiaLocal.timestampCargaProvedor || copiaLocal.timestamp || 0,
      totalMedidas: copiaLocal.dados?.medidas?.length || 0,
      mensagem: "Utilizando cópia local da base de MPs sincronizada há menos de 1 hora."
    };
  }

  try {
    const resultado = await baixarECopiarBaseDoProvedor(timestampProvedorHint);
    return {
      sincronizou: true,
      usouCacheLocal: false,
      timestampCarga: resultado.timestampCargaProvedor,
      totalMedidas: resultado.dados?.medidas?.length || 0,
      mensagem: resultado.mensagem || "Base local storage sincronizada com a base mais recente do provedor."
    };
  } catch (err: any) {
    console.warn("[baseLocalMpsManager] Aviso na sincronização automática inicial:", err.message);
    const { dados: baseLocal, timestampCargaProvedor } = obterCopiaLocalBaseMps();
    return {
      sincronizou: false,
      usouCacheLocal: Boolean(baseLocal),
      timestampCarga: timestampCargaProvedor || 0,
      totalMedidas: baseLocal?.medidas?.length || 0,
      mensagem: `Falha na sincronização: ${err.message}`
    };
  }
}

/**
 * Limpa o cache em memória e armazenamento local para forçar nova obtenção do provedor
 */
export function limparCacheLocalBaseMps(): void {
  copiaEmMemoria = null;
  timestampEmMemoria = null;
  timestampCargaProvedorMemoria = null;
  try {
    localStorage.removeItem(CHAVE_COPIA_LOCAL_BASE_MPS);
    localStorage.removeItem(CHAVE_TIMESTAMP_COPIA_LOCAL);
  } catch {}
}

/**
 * Grava a cópia da base de dados de MPs no armazenamento local do navegador
 */
export function salvarCopiaLocalBaseMps(
  dados: RespostaConsultaSiop, 
  timestamp: number = Date.now(),
  timestampCargaProvedor?: number
): void {
  const tsCargaEfetivo = timestampCargaProvedor || timestamp;
  copiaEmMemoria = dados;
  timestampEmMemoria = timestamp;
  timestampCargaProvedorMemoria = tsCargaEfetivo;

  try {
    localStorage.setItem(CHAVE_COPIA_LOCAL_BASE_MPS, JSON.stringify(dados));
    localStorage.setItem(CHAVE_TIMESTAMP_COPIA_LOCAL, String(timestamp));
    localStorage.setItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS, String(tsCargaEfetivo));
  } catch (e) {
    console.warn("[baseLocalMpsManager] Aviso ao persistir no localStorage (mantido em memória):", e);
  }
}

/**
 * Recupera a cópia da base de dados salva localmente
 */
export function obterCopiaLocalBaseMps(): {
  dados: RespostaConsultaSiop | null;
  timestamp: number | null;
  foiAtualizadoHoje: boolean;
  timestampCargaProvedor: number | null;
} {
  const rawCarga = typeof window !== "undefined" ? localStorage.getItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS) : null;
  const rawUltima = typeof window !== "undefined" ? localStorage.getItem("app_mps_ultima_atualizacao_timestamp") : null;
  const tsCargaArmazenado =
    timestampCargaProvedorMemoria ||
    (rawCarga ? parseInt(rawCarga, 10) : null) ||
    (rawUltima ? parseInt(rawUltima, 10) : null);

  if (copiaEmMemoria && timestampEmMemoria) {
    return {
      dados: copiaEmMemoria,
      timestamp: timestampEmMemoria,
      foiAtualizadoHoje: verificarSeFoiAtualizadoHoje(timestampEmMemoria),
      timestampCargaProvedor: tsCargaArmazenado
    };
  }

  try {
    const rawTs = localStorage.getItem(CHAVE_TIMESTAMP_COPIA_LOCAL);
    const rawDados = localStorage.getItem(CHAVE_COPIA_LOCAL_BASE_MPS);

    if (rawDados) {
      const dados = JSON.parse(rawDados) as RespostaConsultaSiop;
      const timestamp = rawTs ? parseInt(rawTs, 10) : null;
      copiaEmMemoria = dados;
      timestampEmMemoria = timestamp;

      return {
        dados,
        timestamp,
        foiAtualizadoHoje: verificarSeFoiAtualizadoHoje(timestamp),
        timestampCargaProvedor: tsCargaArmazenado || timestamp
      };
    }
  } catch (e) {
    console.error("[baseLocalMpsManager] Erro ao carregar cópia local:", e);
  }

  return {
    dados: null,
    timestamp: null,
    foiAtualizadoHoje: false,
    timestampCargaProvedor: tsCargaArmazenado
  };
}

/**
 * Reconcilia e obtém a versão mais recente da base de dados de MPs entre:
 * 1) Cloud Firestore (provedor persistente na nuvem)
 * 2) Cópia local no navegador (localStorage)
 * 3) Servidor do container (/api/siop/base-consolidada)
 * 
 * Garante que uma republicação do aplicativo (que reinicia o container com arquivos estáticos antigos)
 * NUNCA sobrescreva uma base mais recente salva no Firestore ou no localStorage.
 */
export async function baixarECopiarBaseDoProvedor(
  timestampHint?: number | null
): Promise<{
  sucesso: boolean;
  dados: RespostaConsultaSiop | null;
  timestamp: number;
  timestampCargaProvedor: number;
  mensagem?: string;
}> {
  let dadosFirestore: RespostaConsultaSiop | null = null;
  let tsFirestore = timestampHint && timestampHint > 0 ? timestampHint : 0;

  // 1. Consulta status global e base consolidada no Cloud Firestore
  try {
    const [statusFs, firestoreBase] = await Promise.all([
      obterStatusBasesFirestore().catch(() => null),
      obterBaseConsolidadaDoFirestore("MPS").catch(() => null)
    ]);

    if (statusFs?.timestampCargaMps && statusFs.timestampCargaMps > tsFirestore) {
      tsFirestore = Number(statusFs.timestampCargaMps);
    }

    if (
      firestoreBase &&
      firestoreBase.dados &&
      Array.isArray(firestoreBase.dados.medidas) &&
      firestoreBase.dados.medidas.length > 0
    ) {
      dadosFirestore = firestoreBase.dados;
      if (firestoreBase.timestamp > tsFirestore) {
        tsFirestore = firestoreBase.timestamp;
      }
    }
  } catch (errFirestore) {
    console.warn("[baseLocalMpsManager] Aviso ao consultar base no Firestore:", errFirestore);
  }

  // 2. Verifica a cópia atualmente salva no localStorage do navegador
  const copiaLocalAtual = obterCopiaLocalBaseMps();
  const dadosLocal =
    copiaLocalAtual.dados &&
    Array.isArray(copiaLocalAtual.dados.medidas) &&
    copiaLocalAtual.dados.medidas.length > 0
      ? copiaLocalAtual.dados
      : null;
  const tsLocal = dadosLocal ? Number(copiaLocalAtual.timestampCargaProvedor || copiaLocalAtual.timestamp || 0) : 0;

  // 3. Consulta o servidor do applet (/api/siop/base-consolidada)
  let dadosServidor: RespostaConsultaSiop | null = null;
  let tsServidor = 0;
  let msgServidor = "";
  try {
    const resp = await fetch("/api/siop/base-consolidada");
    if (resp.ok) {
      const json = await resp.json();
      if (json?.sucesso && json?.dados && Array.isArray(json.dados.medidas) && json.dados.medidas.length > 0) {
        dadosServidor = json.dados;
        tsServidor = Number(json.timestampCargaProvedor) || 0;
        msgServidor = json.mensagem || "";
      }
    }
  } catch (errServer) {
    console.warn("[baseLocalMpsManager] Aviso ao consultar /api/siop/base-consolidada:", errServer);
  }

  // 4. Seleciona a fonte com o timestamp de carga MAIS RECENTE
  let dadosFinal: RespostaConsultaSiop | null = null;
  let timestampCargaFinal = 0;
  let mensagemFinal = "Base de dados obtida do provedor.";

  // Candidato 1: Firestore
  if (dadosFirestore) {
    dadosFinal = dadosFirestore;
    timestampCargaFinal = tsFirestore;
    mensagemFinal = "Base de dados de MPs atualizada obtida da nuvem do provedor.";
  }

  // Candidato 2: LocalStorage (se for mais recente que o Firestore ou se o Firestore não tinha a base completa)
  if (dadosLocal && (!dadosFinal || tsLocal > timestampCargaFinal)) {
    dadosFinal = dadosLocal;
    timestampCargaFinal = Math.max(tsLocal, tsFirestore);
    mensagemFinal = "Base de dados de MPs preservada a partir da carga mais recente.";
  }

  // Candidato 3: Servidor (SOMENTE se for mais recente que Firestore/LocalStorage ou se nenhum deles existir)
  if (dadosServidor && (!dadosFinal || tsServidor > timestampCargaFinal)) {
    dadosFinal = dadosServidor;
    // Se o Firestore tinha um timestamp de status mais novo mas sem documento em bases_consolidadas, preserva o maior timestamp
    timestampCargaFinal = Math.max(tsServidor, tsFirestore);
    mensagemFinal = msgServidor || "Base de dados de MPs recuperada do servidor.";
  }

  if (!dadosFinal) {
    throw new Error("Base de dados de Medidas Provisórias não encontrada no provedor.");
  }

  // 5. Auto-regeneração (Self-Healing):
  // Se a base vencedora é mais recente que a do container do servidor (ex: após republicação do app),
  // atualiza imediatamente o servidor com os dados e o timestamp corretos!
  if (timestampCargaFinal > tsServidor) {
    fetch("/api/siop/base-consolidada", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dados: dadosFinal,
        timestampCargaProvedor: timestampCargaFinal
      })
    }).catch(() => {});
  }

  // Se o Firestore ainda não tinha os dados consolidados ou estava com timestamp menor, sincroniza na nuvem
  if (!dadosFirestore || timestampCargaFinal > tsFirestore) {
    salvarBaseConsolidadaNoFirestore("MPS", dadosFinal, {
      timestampCarga: timestampCargaFinal,
      dataHoraConsulta: dadosFinal.dataHoraConsulta
    }).catch(() => {});
  }

  const timestampAgora = Date.now();
  const tsCargaParaSalvar = timestampCargaFinal || timestampAgora;
  salvarCopiaLocalBaseMps(dadosFinal, timestampAgora, tsCargaParaSalvar);

  if (tsCargaParaSalvar > 0) {
    try {
      localStorage.setItem(CHAVE_TIMESTAMP_CARGA_PROVEDOR_MPS, String(tsCargaParaSalvar));
      localStorage.setItem("app_mps_ultima_atualizacao_timestamp", String(tsCargaParaSalvar));
      window.dispatchEvent(new CustomEvent("atualizacao_mps_timestamp", { detail: tsCargaParaSalvar }));
    } catch {}
  }

  return {
    sucesso: true,
    dados: dadosFinal,
    timestamp: timestampAgora,
    timestampCargaProvedor: tsCargaParaSalvar,
    mensagem: mensagemFinal
  };
}

export interface FiltrosConsultaLocalMp {
  ano?: number | string;
  incluirReabertas?: boolean;
  busca?: string;
  filtroAtributo?: string;
  filtroValorAtributo?: string;
  filtroTipoCredito?: string;
  filtroStatus?: string;
  filtroReabertura?: string;
}

/**
 * Aplica os filtros selecionados diretamente sobre os dados que estão gravados localmente
 */
export function filtrarBaseLocalMps(
  baseCompleta: RespostaConsultaSiop,
  filtros: FiltrosConsultaLocalMp
): RespostaConsultaSiop {
  if (!baseCompleta || !baseCompleta.medidas) {
    return baseCompleta;
  }

  const {
    ano,
    incluirReabertas = true,
    busca = "",
    filtroAtributo = "TODOS",
    filtroValorAtributo = "TODOS",
    filtroTipoCredito = "TODOS",
    filtroStatus = "TODOS",
    filtroReabertura = "TODOS"
  } = filtros;

  const anoNumerico = ano && ano !== "TODOS" ? parseInt(String(ano), 10) : null;
  const termoBusca = busca.trim().toLowerCase();

  const medidasFiltradas = baseCompleta.medidas.filter((mp: MedidaProvisoria) => {
    // 0. Validação de integridade: rejeita qualquer linha sem identificação válida de MP ou com números fictícios
    const numLimpo = String(mp.numero || "").replace(/\D/g, "");
    const numInt = parseInt(numLimpo, 10);
    if (!numLimpo || numLimpo.length < 3 || isNaN(numInt) || numInt >= 9000 || !mp.ano || isNaN(mp.ano)) {
      return false;
    }
    if (mp.numero === "0" || /^total/i.test(mp.numero || "") || /^subtotal/i.test(mp.numero || "") || /edi[çc][ãa]o/i.test(mp.numero || "")) {
      return false;
    }

    // Regra de filtragem da pesquisa:
    // As MPs que têm DOTAÇÃO menor que R$ 5,00 ou que venceram sem empenho não devem aparecer no resultado das consultas
    const dotacaoMp = obterDotacaoMp(mp);
    if (deveOcultarMp(mp, dotacaoMp) || dotacaoMp < 5) {
      return false;
    }

    // 1. Filtro por Exercício/Ano
    if (anoNumerico !== null && !isNaN(anoNumerico)) {
      if (mp.ano !== anoNumerico) {
        // Se for reaberta no exercício consultado
        if (incluirReabertas && mp.isReaberta && mp.anoOriginal && mp.anoOriginal !== anoNumerico) {
          // pode ser reaberta
        } else {
          return false;
        }
      }
    }

    // 2. Filtro de Reabertas
    if (!incluirReabertas && mp.isReaberta) {
      return false;
    }

    if (filtroReabertura === "SIM" && !mp.isReaberta) return false;
    if (filtroReabertura === "NAO" && mp.isReaberta) return false;

    // 3. Filtro por Tipo de Crédito
    if (filtroTipoCredito && filtroTipoCredito !== "TODOS") {
      const tipo = (mp.tipoCredito || "").toUpperCase();
      if (!tipo.includes(filtroTipoCredito.toUpperCase())) {
        return false;
      }
    }

    // 4. Filtro por Status Legislativo
    if (filtroStatus && filtroStatus !== "TODOS") {
      const st = (mp.statusLegislativo || mp.situacaoAtual || "").toUpperCase();
      if (!st.includes(filtroStatus.toUpperCase())) {
        return false;
      }
    }

    // 5. Filtro por Atributo Específico (Órgão, Ação, PO)
    if (filtroAtributo && filtroAtributo !== "TODOS" && filtroValorAtributo && filtroValorAtributo !== "TODOS") {
      const valFiltro = filtroValorAtributo.toUpperCase();
      if (filtroAtributo === "orgao") {
        const orgaos = (mp.orgaosBeneficiarios || (mp as any).orgaosBeneficiados || []) as string[];
        const tem = orgaos.some(o => o.toUpperCase().includes(valFiltro)) ||
          (mp.linhasSiop || []).some(l => (l.orgao && l.orgao.toUpperCase().includes(valFiltro)) || (l.descricaoorgao && l.descricaoorgao.toUpperCase().includes(valFiltro)));
        if (!tem) return false;
      } else if (filtroAtributo === "acao") {
        const acoes = (mp.acoesEnvolvidas || []) as string[];
        const tem = acoes.some(a => a.toUpperCase().includes(valFiltro)) ||
          (mp.linhasSiop || []).some(l => (l.acao && l.acao.toUpperCase().includes(valFiltro)) || (l.tituloacao && l.tituloacao.toUpperCase().includes(valFiltro)));
        if (!tem) return false;
      } else if (filtroAtributo === "po") {
        const tem = (mp.linhasSiop || []).some(l => (l.po && l.po.toUpperCase().includes(valFiltro)) || (l.descricaopo && l.descricaopo.toUpperCase().includes(valFiltro)) || (l.pidescricao && l.pidescricao.toUpperCase().includes(valFiltro)));
        if (!tem) return false;
      }
    }

    // 6. Busca Textual Livre
    if (termoBusca) {
      const orgaos = ((mp.orgaosBeneficiarios || (mp as any).orgaosBeneficiados || []) as string[]).join(" ");
      const acoes = ((mp.acoesEnvolvidas || []) as string[]).join(" ");
      const textoCompleto = `${mp.numero} ${mp.ementa || ""} ${mp.situacaoAtual || ""} ${orgaos} ${acoes}`.toLowerCase();
      if (!textoCompleto.includes(termoBusca)) {
        return false;
      }
    }

    return true;
  });

  // Recalcular totais consolidados fiéis baseados no conjunto filtrado
  const dotacaoAtualizada = medidasFiltradas.reduce((acc, m) => {
    return acc + (m.dotacaoAnoConsultado || m.dotacaoTotalOriginal || 0);
  }, 0);
  const empenhado = medidasFiltradas.reduce((acc, m) => acc + (m.empenhado || 0), 0);
  const empenholiquidado = medidasFiltradas.reduce((acc, m) => acc + (m.empenholiquidado || 0), 0);
  const pago = medidasFiltradas.reduce((acc, m) => acc + (m.pago || 0), 0);

  const saldoAEmpenhar = dotacaoAtualizada - empenhado;
  const saldoAPagar = empenhado - pago;
  const percentualEmpenhado = dotacaoAtualizada > 0 ? (empenhado / dotacaoAtualizada) * 100 : 0;
  const percentualPago = dotacaoAtualizada > 0 ? (pago / dotacaoAtualizada) * 100 : 0;

  // Filtrar linhas brutas SIOP pertencentes às MPs filtradas
  const numerosMPsFiltradas = new Set(medidasFiltradas.map(m => String(m.numero).replace(/\D/g, "")));
  const linhasFiltradas = (baseCompleta.linhasSiopDetalhadas || []).filter(l => {
    const numL = String(l.mp_vinculada || l.numeroAto || "").replace(/\D/g, "");
    return numerosMPsFiltradas.has(numL);
  });

  return {
    ...baseCompleta,
    anoConsultado: anoNumerico || baseCompleta.anoConsultado,
    medidas: medidasFiltradas,
    totalMedidas: medidasFiltradas.length,
    linhasSiopDetalhadas: linhasFiltradas,
    totaisGerais: {
      dotacaoTotal: dotacaoAtualizada,
      empenhadoTotal: empenhado,
      liquidadoTotal: empenholiquidado,
      pagoTotal: pago,
      saldoAEmpenharTotal: saldoAEmpenhar,
      saldoAPagarTotal: saldoAPagar,
      percentualEmpenhadoMedio: percentualEmpenhado,
      percentualPagoMedio: percentualPago,
      mpsComReabertura: medidasFiltradas.filter(m => m.isReaberta).length,
      reconciliacoesValidas: medidasFiltradas.length
    }
  };
}
