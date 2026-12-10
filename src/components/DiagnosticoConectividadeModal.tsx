import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  Activity, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  Copy, 
  Check, 
  X, 
  Server, 
  Database, 
  Play, 
  Sliders, 
  Terminal, 
  ChevronDown, 
  ChevronUp, 
  FileText, 
  ShieldAlert,
  Zap,
  Radio,
  Search,
  Filter,
  Trash2,
  ExternalLink
} from "lucide-react";
import { obterChaveApiDados } from "../utils/chaveApiStorage";
import { obterUsuarioLogado, isUsuarioAdministrador } from "../utils/googleAuthUtils";

export interface ItemLogDiagnostico {
  id: string;
  timestamp: string;
  timestampFormatado: string;
  rota: "/api/siop/consultar" | "/api/emendas/verificar-atualizacao" | string;
  nomeRota: string;
  metodo: "GET" | "POST";
  statusHttp: number;
  statusDesc: string;
  sucesso: boolean;
  duracaoMs: number;
  tamanhoBytes: number;
  tamanhoFormatado: string;
  parametros: Record<string, any>;
  resumo?: string;
  detalhes?: any;
  erro?: string;
  dicaSolucao?: string;
  rawResponse?: string;
}

export interface DiagnosticoConectividadeModalProps {
  aberto: boolean;
  onFechar: () => void;
  rotaInicialDestaque?: "/api/siop/consultar" | "/api/emendas/verificar-atualizacao";
}

function formatarBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatarHoraAtual(): string {
  const d = new Date();
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  const hora = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const seg = String(d.getSeconds()).padStart(2, "0");
  return `${dia}/${mes}/${ano} ${hora}:${min}:${seg}`;
}

export const DiagnosticoConectividadeModal: React.FC<DiagnosticoConectividadeModalProps> = ({
  aberto,
  onFechar,
  rotaInicialDestaque
}) => {
  // Configurações do teste para /api/siop/consultar
  const [siopAno, setSiopAno] = useState<number>(2026);
  const [siopIncluirReabertas, setSiopIncluirReabertas] = useState<boolean>(true);
  const [siopForcarAtualizacao, setSiopForcarAtualizacao] = useState<boolean>(false);
  const [siopMetodo, setSiopMetodo] = useState<"GET" | "POST">("GET");
  const [siopTimeoutSegundos, setSiopTimeoutSegundos] = useState<number>(30);

  // Configurações do teste para /api/emendas/verificar-atualizacao
  const [emendasForcar, setEmendasForcar] = useState<boolean>(false);
  const [emendasTimeoutSegundos, setEmendasTimeoutSegundos] = useState<number>(30);

  // Estados de execução
  const [testandoSiop, setTestandoSiop] = useState<boolean>(false);
  const [testandoEmendas, setTestandoEmendas] = useState<boolean>(false);
  const [testandoGeral, setTestandoGeral] = useState<boolean>(false);

  // Resultados mais recentes de cada rota
  const [ultimoResultadoSiop, setUltimoResultadoSiop] = useState<ItemLogDiagnostico | null>(null);
  const [ultimoResultadoEmendas, setUltimoResultadoEmendas] = useState<ItemLogDiagnostico | null>(null);

  // Histórico de logs
  const [historicoLogs, setHistoricoLogs] = useState<ItemLogDiagnostico[]>([]);
  const [filtroStatusLogs, setFiltroStatusLogs] = useState<"TODOS" | "SUCESSO" | "ERRO">("TODOS");
  const [termoBuscaLogs, setTermoBuscaLogs] = useState<string>("");

  // Detalhes abertos
  const [logExpandidoId, setLogExpandidoId] = useState<string | null>(null);
  const [mostrarParametrosAvancados, setMostrarParametrosAvancados] = useState<boolean>(false);

  // Feedback de cópia
  const [copiadoRelatorio, setCopiadoRelatorio] = useState<boolean>(false);
  const [copiadoLogId, setCopiadoLogId] = useState<string | null>(null);

  // Fecha no ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && aberto) {
        onFechar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aberto, onFechar]);

  // Função para testar a rota /api/siop/consultar
  const executarTesteSiop = useCallback(async (): Promise<ItemLogDiagnostico> => {
    setTestandoSiop(true);
    const inicio = performance.now();
    const timestamp = new Date().toISOString();
    const timestampFormatado = formatarHoraAtual();
    const id = `siop-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const controller = new AbortController();
    const timeoutTimer = setTimeout(() => controller.abort(), siopTimeoutSegundos * 1000);

    const chaveLocal = obterChaveApiDados();
    const requestHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (chaveLocal) {
      requestHeaders["chave-api-dados"] = chaveLocal;
    }

    let statusHttp = 0;
    let statusDesc = "Falha de Conexão";
    let sucesso = false;
    let duracaoMs = 0;
    let tamanhoBytes = 0;
    let resumo = "";
    let detalhesJson: any = null;
    let rawText = "";
    let erroMsg = "";
    let dica = "";

    const paramsEnviados: Record<string, any> = {
      ano: siopAno,
      incluirReabertas: siopIncluirReabertas,
      forcarAtualizacao: siopForcarAtualizacao,
      metodo: siopMetodo,
      timeoutSegundos: siopTimeoutSegundos,
      chaveCguConfigurada: Boolean(chaveLocal)
    };

    try {
      let url = "/api/siop/consultar";
      let fetchOptions: RequestInit = {
        signal: controller.signal,
        headers: requestHeaders,
      };

      if (siopMetodo === "GET") {
        const queryParams = new URLSearchParams({
          ano: String(siopAno),
          incluirReabertas: String(siopIncluirReabertas),
          dataHoraLocal: timestampFormatado,
        });
        if (siopForcarAtualizacao) {
          queryParams.append("forcarAtualizacao", "true");
        }
        url += `?${queryParams.toString()}`;
        fetchOptions.method = "GET";
      } else {
        fetchOptions.method = "POST";
        requestHeaders["Content-Type"] = "application/json";
        fetchOptions.body = JSON.stringify({
          ano: siopAno,
          incluirReabertas: siopIncluirReabertas,
          dataHoraLocal: timestampFormatado,
          forcarAtualizacao: siopForcarAtualizacao,
        });
      }

      const response = await fetch(url, fetchOptions);
      clearTimeout(timeoutTimer);
      duracaoMs = Math.round(performance.now() - inicio);
      statusHttp = response.status;
      statusDesc = `${response.status} ${response.statusText || (response.ok ? "OK" : "Erro")}`;

      rawText = await response.text();
      tamanhoBytes = new TextEncoder().encode(rawText).length;

      try {
        detalhesJson = JSON.parse(rawText);
      } catch {
        detalhesJson = null;
      }

      if (response.ok) {
        if (detalhesJson) {
          if (detalhesJson.sucesso === false) {
            sucesso = false;
            erroMsg = detalhesJson.erro || detalhesJson.mensagem || "A API retornou sucesso: false";
            dica = "O endpoint respondeu com status 200, mas com flag de falha operacional interna. Verifique parâmetros ou integração upstream.";
          } else {
            sucesso = true;
            const totalMps = Array.isArray(detalhesJson.medidas) ? detalhesJson.medidas.length : 0;
            const totalLinhas = Array.isArray(detalhesJson.linhasSiop) ? detalhesJson.linhasSiop.length : 0;
            const statusBase = detalhesJson.statusBaseLegal?.mensagem || "Base legal verificada";
            resumo = `${totalMps} MP(s) carregada(s), ${totalLinhas} linha(s) orçamentária(s). ${statusBase}.`;
            dica = "Conexão perfeita com a rota /api/siop/consultar. As consultas de Medidas Provisórias e do SIOP estão operando normalmente.";
          }
        } else {
          sucesso = false;
          erroMsg = "A resposta do servidor não é um JSON válido. Foi retornado texto simples ou HTML.";
          dica = "O servidor pode estar em processo de reinicialização ou ocorreu um erro de middleware.";
        }
      } else {
        sucesso = false;
        if (detalhesJson && detalhesJson.erro) {
          erroMsg = detalhesJson.erro;
        } else {
          erroMsg = `Servidor retornou código HTTP ${statusHttp}: ${rawText.slice(0, 300) || "Sem corpo de erro"}`;
        }
        dica = statusHttp === 500
          ? "Erro 500 interno no backend. Verifique a integração com a API do Senado (legis.senado.leg.br) ou a conexão com a base local."
          : `Erro HTTP ${statusHttp}. Verifique permissões ou roteamento da aplicação.`;
      }
    } catch (err: any) {
      clearTimeout(timeoutTimer);
      duracaoMs = Math.round(performance.now() - inicio);
      sucesso = false;
      if (err.name === "AbortError") {
        statusHttp = 408;
        statusDesc = "408 Timeout / Abortado";
        erroMsg = `A requisição excedeu o tempo limite configurado de ${siopTimeoutSegundos} segundos.`;
        dica = "O backend pode estar aguardando a sincronização inicial pesada de arquivos ou respostas lentas de portais governamentais. Aumente o timeout ou teste novamente.";
      } else {
        statusHttp = 0;
        statusDesc = "Erro de Rede (Network Error)";
        erroMsg = err.message || "Falha de conexão com o servidor local (Failed to fetch).";
        dica = "Não foi possível alcançar o servidor backend. Verifique se o servidor Express está ativo ou se há bloqueio de rede.";
      }
    } finally {
      setTestandoSiop(false);
    }

    const logItem: ItemLogDiagnostico = {
      id,
      timestamp,
      timestampFormatado,
      rota: "/api/siop/consultar",
      nomeRota: "Consulta SIOP & MPs (/api/siop/consultar)",
      metodo: siopMetodo,
      statusHttp,
      statusDesc,
      sucesso,
      duracaoMs,
      tamanhoBytes,
      tamanhoFormatado: formatarBytes(tamanhoBytes),
      parametros: paramsEnviados,
      resumo,
      detalhes: detalhesJson,
      rawResponse: rawText ? rawText.slice(0, 20000) : undefined,
      erro: erroMsg || undefined,
      dicaSolucao: dica,
    };

    setUltimoResultadoSiop(logItem);
    setHistoricoLogs((prev) => [logItem, ...prev]);
    return logItem;
  }, [siopAno, siopIncluirReabertas, siopForcarAtualizacao, siopMetodo, siopTimeoutSegundos]);

  // Função para testar a rota /api/emendas/verificar-atualizacao
  const executarTesteEmendas = useCallback(async (): Promise<ItemLogDiagnostico> => {
    setTestandoEmendas(true);
    const inicio = performance.now();
    const timestamp = new Date().toISOString();
    const timestampFormatado = formatarHoraAtual();
    const id = `emendas-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const controller = new AbortController();
    const timeoutTimer = setTimeout(() => controller.abort(), emendasTimeoutSegundos * 1000);

    const chaveLocal = obterChaveApiDados();
    const requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (chaveLocal) {
      requestHeaders["chave-api-dados"] = chaveLocal;
    }

    let statusHttp = 0;
    let statusDesc = "Falha de Conexão";
    let sucesso = false;
    let duracaoMs = 0;
    let tamanhoBytes = 0;
    let resumo = "";
    let detalhesJson: any = null;
    let rawText = "";
    let erroMsg = "";
    let dica = "";

    const paramsEnviados: Record<string, any> = {
      forcar: emendasForcar,
      timeoutSegundos: emendasTimeoutSegundos,
      chaveCguConfigurada: Boolean(chaveLocal)
    };

    try {
      const response = await fetch("/api/emendas/verificar-atualizacao", {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({ forcar: emendasForcar }),
        signal: controller.signal,
      });

      clearTimeout(timeoutTimer);
      duracaoMs = Math.round(performance.now() - inicio);
      statusHttp = response.status;
      statusDesc = `${response.status} ${response.statusText || (response.ok ? "OK" : "Erro")}`;

      rawText = await response.text();
      tamanhoBytes = new TextEncoder().encode(rawText).length;

      try {
        detalhesJson = JSON.parse(rawText);
      } catch {
        detalhesJson = null;
      }

      if (response.ok) {
        if (detalhesJson) {
          if (detalhesJson.sucesso === false) {
            sucesso = false;
            erroMsg = detalhesJson.erro || detalhesJson.mensagem || "A rota retornou sucesso: false";
            dica = "O endpoint respondeu com status 200 mas indicou falha na verificação da base de dados.";
          } else {
            sucesso = true;
            const statusBase = detalhesJson.status;
            const totalReg = statusBase?.totalRegistros ? statusBase.totalRegistros.toLocaleString("pt-BR") : "N/D";
            const tamFmt = statusBase?.tamanhoFormatado || "N/D";
            const dataFmt = statusBase?.dataAtualizacaoFormatada || "Hoje";
            const atualizouTexto = detalhesJson.atualizou ? "Nova base baixada da CGU" : "Base já atualizada";
            resumo = `${atualizouTexto} (${totalReg} registros, ${tamFmt}, data: ${dataFmt}). ${detalhesJson.mensagem || ""}`;
            dica = "Conexão perfeita com a rota de verificação de emendas parlamentares. A sincronização com a base do Portal da Transparência está saudável.";
          }
        } else {
          sucesso = false;
          erroMsg = "A resposta do servidor não é um JSON válido.";
          dica = "O servidor pode ter retornado uma página HTML de erro ou estar em reinicialização.";
        }
      } else {
        sucesso = false;
        if (detalhesJson && detalhesJson.erro) {
          erroMsg = detalhesJson.erro;
        } else {
          erroMsg = `Servidor retornou código HTTP ${statusHttp}: ${rawText.slice(0, 300) || "Sem corpo de erro"}`;
        }
        dica = statusHttp === 500
          ? "Erro 500 interno no backend ao verificar a base de emendas. Verifique permissões de gravação de arquivo ou conexão com o portal de dados abertos da CGU."
          : `Erro HTTP ${statusHttp}. Verifique roteamento.`;
      }
    } catch (err: any) {
      clearTimeout(timeoutTimer);
      duracaoMs = Math.round(performance.now() - inicio);
      sucesso = false;
      if (err.name === "AbortError") {
        statusHttp = 408;
        statusDesc = "408 Timeout / Abortado";
        erroMsg = `A requisição de verificação de emendas excedeu o limite de ${emendasTimeoutSegundos} segundos.`;
        dica = "Se o download da base completa de emendas estiver em curso (arquivo .zip de ~45MB da CGU), pode demorar mais tempo. Aumente o timeout ou aguarde a conclusão.";
      } else {
        statusHttp = 0;
        statusDesc = "Erro de Rede (Network Error)";
        erroMsg = err.message || "Falha de conexão com o servidor local (Failed to fetch).";
        dica = "Não foi possível contatar o servidor backend para verificar a atualização de emendas.";
      }
    } finally {
      setTestandoEmendas(false);
    }

    const logItem: ItemLogDiagnostico = {
      id,
      timestamp,
      timestampFormatado,
      rota: "/api/emendas/verificar-atualizacao",
      nomeRota: "Verificação de Emendas (/api/emendas/verificar-atualizacao)",
      metodo: "POST",
      statusHttp,
      statusDesc,
      sucesso,
      duracaoMs,
      tamanhoBytes,
      tamanhoFormatado: formatarBytes(tamanhoBytes),
      parametros: paramsEnviados,
      resumo,
      detalhes: detalhesJson,
      rawResponse: rawText ? rawText.slice(0, 20000) : undefined,
      erro: erroMsg || undefined,
      dicaSolucao: dica,
    };

    setUltimoResultadoEmendas(logItem);
    setHistoricoLogs((prev) => [logItem, ...prev]);
    return logItem;
  }, [emendasForcar, emendasTimeoutSegundos]);

  // Executar ambos os testes juntos
  const executarDiagnosticoCompleto = useCallback(async () => {
    setTestandoGeral(true);
    try {
      await Promise.all([executarTesteSiop(), executarTesteEmendas()]);
    } finally {
      setTestandoGeral(false);
    }
  }, [executarTesteSiop, executarTesteEmendas]);

  // Executa automaticamente na primeira abertura se ainda não houver testes
  useEffect(() => {
    if (aberto && historicoLogs.length === 0) {
      executarDiagnosticoCompleto();
    }
  }, [aberto, historicoLogs.length, executarDiagnosticoCompleto]);

  // Gera relatório completo em Markdown para copiar
  const handleCopiarRelatorio = () => {
    const dataHora = formatarHoraAtual();
    const chaveConfigurada = Boolean(obterChaveApiDados());

    let md = `# RELATÓRIO DE DIAGNÓSTICO DE CONECTIVIDADE\n`;
    md += `Data/Hora da Emissão: ${dataHora}\n`;
    md += `Navegador: ${navigator.userAgent}\n`;
    md += `Chave de API CGU/Portal da Transparência: ${chaveConfigurada ? "Configurada" : "Não cadastrada"}\n\n`;

    md += `## 1. ROTA /api/siop/consultar (Medidas Provisórias & SIOP)\n`;
    if (ultimoResultadoSiop) {
      md += `- Status: ${ultimoResultadoSiop.statusDesc} (${ultimoResultadoSiop.sucesso ? "SUCESSO" : "FALHA"})\n`;
      md += `- Tempo de Resposta: ${ultimoResultadoSiop.duracaoMs} ms\n`;
      md += `- Tamanho da Resposta: ${ultimoResultadoSiop.tamanhoFormatado}\n`;
      md += `- Método: ${ultimoResultadoSiop.metodo}\n`;
      md += `- Parâmetros: ${JSON.stringify(ultimoResultadoSiop.parametros)}\n`;
      if (ultimoResultadoSiop.resumo) {
        md += `- Resumo: ${ultimoResultadoSiop.resumo}\n`;
      }
      if (ultimoResultadoSiop.erro) {
        md += `- ERRO DETALHADO: ${ultimoResultadoSiop.erro}\n`;
        md += `- Sugestão de Solução: ${ultimoResultadoSiop.dicaSolucao}\n`;
      }
    } else {
      md += `- Nenhum teste executado ainda nesta rota.\n`;
    }
    md += `\n`;

    md += `## 2. ROTA /api/emendas/verificar-atualizacao (Emendas Parlamentares)\n`;
    if (ultimoResultadoEmendas) {
      md += `- Status: ${ultimoResultadoEmendas.statusDesc} (${ultimoResultadoEmendas.sucesso ? "SUCESSO" : "FALHA"})\n`;
      md += `- Tempo de Resposta: ${ultimoResultadoEmendas.duracaoMs} ms\n`;
      md += `- Tamanho da Resposta: ${ultimoResultadoEmendas.tamanhoFormatado}\n`;
      md += `- Método: ${ultimoResultadoEmendas.metodo}\n`;
      md += `- Parâmetros: ${JSON.stringify(ultimoResultadoEmendas.parametros)}\n`;
      if (ultimoResultadoEmendas.resumo) {
        md += `- Resumo: ${ultimoResultadoEmendas.resumo}\n`;
      }
      if (ultimoResultadoEmendas.erro) {
        md += `- ERRO DETALHADO: ${ultimoResultadoEmendas.erro}\n`;
        md += `- Sugestão de Solução: ${ultimoResultadoEmendas.dicaSolucao}\n`;
      }
    } else {
      md += `- Nenhum teste executado ainda nesta rota.\n`;
    }
    md += `\n`;

    md += `## 3. HISTÓRICO DE TENTATIVAS RECENTES (${historicoLogs.length})\n`;
    historicoLogs.forEach((l, idx) => {
      md += `${idx + 1}. [${l.timestampFormatado}] ${l.metodo} ${l.rota} -> ${l.statusDesc} em ${l.duracaoMs}ms (${l.tamanhoFormatado})${l.erro ? ` [ERRO: ${l.erro}]` : ""}\n`;
    });

    navigator.clipboard.writeText(md);
    setCopiadoRelatorio(true);
    setTimeout(() => setCopiadoRelatorio(false), 2500);
  };

  const handleCopiarLogJson = (log: ItemLogDiagnostico) => {
    const texto = JSON.stringify(log, null, 2);
    navigator.clipboard.writeText(texto);
    setCopiadoLogId(log.id);
    setTimeout(() => setCopiadoLogId(null), 2000);
  };

  // Filtragem dos logs
  const logsFiltrados = useMemo(() => {
    return historicoLogs.filter((l) => {
      if (filtroStatusLogs === "SUCESSO" && !l.sucesso) return false;
      if (filtroStatusLogs === "ERRO" && l.sucesso) return false;
      if (termoBuscaLogs.trim()) {
        const termo = termoBuscaLogs.toLowerCase();
        const naRota = l.rota.toLowerCase().includes(termo);
        const noErro = (l.erro || "").toLowerCase().includes(termo);
        const noResumo = (l.resumo || "").toLowerCase().includes(termo);
        const noStatus = l.statusDesc.toLowerCase().includes(termo);
        if (!naRota && !noErro && !noResumo && !noStatus) return false;
      }
      return true;
    });
  }, [historicoLogs, filtroStatusLogs, termoBuscaLogs]);

  // Avaliação Geral do Sistema
  const statusGeral = useMemo(() => {
    const temTeste = ultimoResultadoSiop !== null || ultimoResultadoEmendas !== null;
    if (!temTeste) {
      return {
        tipo: "PENDENTE",
        titulo: "Diagnóstico Pendente",
        descricao: "Execute o diagnóstico para testar as rotas de consulta.",
        corBadge: "bg-slate-100 text-slate-700 border-slate-300",
        corBorda: "border-slate-200",
      };
    }

    const siopFalhou = ultimoResultadoSiop && !ultimoResultadoSiop.sucesso;
    const emendasFalhou = ultimoResultadoEmendas && !ultimoResultadoEmendas.sucesso;

    if (siopFalhou && emendasFalhou) {
      return {
        tipo: "CRITICO",
        titulo: "Falha Crítica de Conectividade",
        descricao: "Ambas as rotas principais retornaram erro. O backend pode estar offline ou bloqueado.",
        corBadge: "bg-red-100 text-red-800 border-red-300",
        corBorda: "border-red-400 bg-red-50/50",
      };
    }

    if (siopFalhou || emendasFalhou) {
      const rotaFalha = siopFalhou ? "SIOP/MPs (/api/siop/consultar)" : "Emendas (/api/emendas/verificar-atualizacao)";
      return {
        tipo: "ALERTA",
        titulo: "Instabilidade Parcial Detectada",
        descricao: `Falha identificada na rota de ${rotaFalha}. Veja os detalhes de erro abaixo.`,
        corBadge: "bg-amber-100 text-amber-800 border-amber-300",
        corBorda: "border-amber-400 bg-amber-50/50",
      };
    }

    const latenciaAlta = (ultimoResultadoSiop?.duracaoMs || 0) > 6000 || (ultimoResultadoEmendas?.duracaoMs || 0) > 6000;
    if (latenciaAlta) {
      return {
        tipo: "ATENCAO",
        titulo: "Operacional com Latência Elevada",
        descricao: "Rotas responderam com sucesso, porém o tempo de resposta superou 6 segundos.",
        corBadge: "bg-yellow-100 text-yellow-800 border-yellow-300",
        corBorda: "border-yellow-300 bg-yellow-50/30",
      };
    }

    return {
      tipo: "SUCESSO",
      titulo: "Todas as Rotas Operacionais",
      descricao: "Comunicação perfeita com /api/siop/consultar e /api/emendas/verificar-atualizacao.",
      corBadge: "bg-emerald-100 text-emerald-800 border-emerald-300",
      corBorda: "border-emerald-300 bg-emerald-50/30",
    };
  }, [ultimoResultadoSiop, ultimoResultadoEmendas]);

  const usuarioAtual = obterUsuarioLogado();
  const ehAdmin = isUsuarioAdministrador(usuarioAtual);

  if (!aberto || !ehAdmin) return null;

  return (
    <div
      id="modal-diagnostico-conectividade-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150 overflow-y-auto"
      onClick={onFechar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-diagnostico-conectividade"
    >
      <div
        id="modal-diagnostico-conectividade-card"
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho Oficial no Padrão #003366 */}
        <div className="bg-[#003366] text-white px-5 py-3.5 flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white border border-white/15">
              <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
            </div>
            <div>
              <h2 id="titulo-diagnostico-conectividade" className="font-bold text-sm sm:text-base tracking-tight text-white flex items-center gap-2 flex-wrap">
                Diagnóstico de Conectividade
                <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                  Tempo Real
                </span>
                <span className="text-[10px] font-bold bg-blue-800 text-blue-100 px-2 py-0.5 rounded border border-blue-600">
                  Menu do Administrador
                </span>
              </h2>
              <p className="text-[11px] text-blue-200">
                Teste de integridade e latência das rotas de consulta do SIOP e Emendas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-copiar-relatorio-diagnostico-header"
              onClick={handleCopiarRelatorio}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border border-white/15"
              title="Copiar relatório completo para área de transferência"
            >
              {copiadoRelatorio ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copiar Relatório</span>
                </>
              )}
            </button>

            <button
              id="btn-fechar-modal-diagnostico"
              onClick={onFechar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer border border-white/10"
              title="Fechar janela (ESC)"
              aria-label="Fechar janela"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo com Scroll */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-slate-800 bg-slate-50/50">

          {/* Banner de Status Geral e Ações Rápidas */}
          <div className={`p-4 rounded-xl border ${statusGeral.corBorda} transition-all shadow-xs`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  {statusGeral.tipo === "SUCESSO" && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                  {statusGeral.tipo === "CRITICO" && <XCircle className="w-5 h-5 text-red-600" />}
                  {statusGeral.tipo === "ALERTA" && <AlertTriangle className="w-5 h-5 text-amber-600" />}
                  {statusGeral.tipo === "ATENCAO" && <Clock className="w-5 h-5 text-yellow-600" />}
                  {statusGeral.tipo === "PENDENTE" && <Radio className="w-5 h-5 text-slate-500" />}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">{statusGeral.titulo}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${statusGeral.corBadge}`}>
                      {statusGeral.tipo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{statusGeral.descricao}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  id="btn-executar-todos-testes"
                  onClick={executarDiagnosticoCompleto}
                  disabled={testandoGeral || testandoSiop || testandoEmendas}
                  className="w-full sm:w-auto px-4 py-2 bg-[#003366] hover:bg-[#002244] disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testandoGeral || testandoSiop || testandoEmendas ? "animate-spin" : ""}`} />
                  <span>{testandoGeral ? "Testando Ambas..." : "Executar Diagnóstico Completo"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Grid dos Dois Cartões de Rota em Destaque */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* CARD 1: /api/siop/consultar */}
            <div 
              id="card-diagnostico-siop" 
              className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between transition ${
                rotaInicialDestaque === "/api/siop/consultar" ? "ring-2 ring-blue-500 border-blue-400" : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                      <Server className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-slate-900">Rota SIOP & MPs</h3>
                      <code className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 px-1 py-0.5 rounded">
                        /api/siop/consultar
                      </code>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                    testandoSiop
                      ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                      : ultimoResultadoSiop
                      ? ultimoResultadoSiop.sucesso
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-red-50 text-red-800 border-red-200"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}>
                    {testandoSiop ? "Testando..." : ultimoResultadoSiop ? ultimoResultadoSiop.statusDesc : "Pendente"}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 mb-3">
                  Responsável pela consulta de dotações, empenhos e liquidações de Medidas Provisórias junto à SOF/SIOP.
                </p>

                {/* Métricas do Último Teste SIOP */}
                {ultimoResultadoSiop ? (
                  <div className="grid grid-cols-3 gap-2 mb-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-center">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Latência</span>
                      <span className={`text-xs font-mono font-bold ${
                        ultimoResultadoSiop.duracaoMs < 1500 ? "text-emerald-700" : ultimoResultadoSiop.duracaoMs < 5000 ? "text-yellow-700" : "text-red-700"
                      }`}>
                        {ultimoResultadoSiop.duracaoMs} ms
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Payload</span>
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {ultimoResultadoSiop.tamanhoFormatado}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Status HTTP</span>
                      <span className={`text-xs font-mono font-bold ${ultimoResultadoSiop.sucesso ? "text-emerald-700" : "text-red-700"}`}>
                        {ultimoResultadoSiop.statusHttp || "Erro"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-center text-[11px] text-slate-400 mb-3">
                    Nenhum teste executado ainda nesta rota.
                  </div>
                )}

                {/* Resumo ou Erro Detalhado */}
                {ultimoResultadoSiop && (
                  <div className="mb-3">
                    {ultimoResultadoSiop.sucesso ? (
                      <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
                        <strong className="font-bold">Resposta Válida:</strong> {ultimoResultadoSiop.resumo}
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-900 space-y-1">
                        <div className="flex items-center gap-1 font-bold text-red-950">
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span>Falha Detectada:</span>
                        </div>
                        <p className="font-mono text-[10px] bg-red-100/70 p-1.5 rounded border border-red-200 break-all text-red-950">
                          {ultimoResultadoSiop.erro}
                        </p>
                        {ultimoResultadoSiop.dicaSolucao && (
                          <p className="text-[10px] text-red-800 italic mt-1">
                            💡 {ultimoResultadoSiop.dicaSolucao}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Botões do Card SIOP */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <span>Ano: <strong>{siopAno}</strong></span>
                  <span>•</span>
                  <span>Método: <strong>{siopMetodo}</strong></span>
                </div>
                <button
                  id="btn-testar-siop-individual"
                  onClick={executarTesteSiop}
                  disabled={testandoSiop}
                  className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Play className={`w-3 h-3 ${testandoSiop ? "animate-spin" : ""}`} />
                  <span>{testandoSiop ? "Testando..." : "Testar Rota"}</span>
                </button>
              </div>
            </div>

            {/* CARD 2: /api/emendas/verificar-atualizacao */}
            <div 
              id="card-diagnostico-emendas" 
              className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between transition ${
                rotaInicialDestaque === "/api/emendas/verificar-atualizacao" ? "ring-2 ring-emerald-500 border-emerald-400" : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-slate-900">Rota Atualização Emendas</h3>
                      <code className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded">
                        /api/emendas/verificar-atualizacao
                      </code>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                    testandoEmendas
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 animate-pulse"
                      : ultimoResultadoEmendas
                      ? ultimoResultadoEmendas.sucesso
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-red-50 text-red-800 border-red-200"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}>
                    {testandoEmendas ? "Testando..." : ultimoResultadoEmendas ? ultimoResultadoEmendas.statusDesc : "Pendente"}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 mb-3">
                  Verifica a base oficial diária da CGU (Portal da Transparência) e sincroniza os 94 mil registros de emendas.
                </p>

                {/* Métricas do Último Teste Emendas */}
                {ultimoResultadoEmendas ? (
                  <div className="grid grid-cols-3 gap-2 mb-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-center">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Latência</span>
                      <span className={`text-xs font-mono font-bold ${
                        ultimoResultadoEmendas.duracaoMs < 1000 ? "text-emerald-700" : ultimoResultadoEmendas.duracaoMs < 3000 ? "text-yellow-700" : "text-red-700"
                      }`}>
                        {ultimoResultadoEmendas.duracaoMs} ms
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Payload</span>
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {ultimoResultadoEmendas.tamanhoFormatado}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold uppercase">Status HTTP</span>
                      <span className={`text-xs font-mono font-bold ${ultimoResultadoEmendas.sucesso ? "text-emerald-700" : "text-red-700"}`}>
                        {ultimoResultadoEmendas.statusHttp || "Erro"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-center text-[11px] text-slate-400 mb-3">
                    Nenhum teste executado ainda nesta rota.
                  </div>
                )}

                {/* Resumo ou Erro Detalhado */}
                {ultimoResultadoEmendas && (
                  <div className="mb-3">
                    {ultimoResultadoEmendas.sucesso ? (
                      <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
                        <strong className="font-bold">Status da Base:</strong> {ultimoResultadoEmendas.resumo}
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-900 space-y-1">
                        <div className="flex items-center gap-1 font-bold text-red-950">
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span>Falha Detectada:</span>
                        </div>
                        <p className="font-mono text-[10px] bg-red-100/70 p-1.5 rounded border border-red-200 break-all text-red-950">
                          {ultimoResultadoEmendas.erro}
                        </p>
                        {ultimoResultadoEmendas.dicaSolucao && (
                          <p className="text-[10px] text-red-800 italic mt-1">
                            💡 {ultimoResultadoEmendas.dicaSolucao}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Botões do Card Emendas */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <span>Método: <strong>POST</strong></span>
                  <span>•</span>
                  <span>Forçar: <strong>{emendasForcar ? "Sim" : "Não"}</strong></span>
                </div>
                <button
                  id="btn-testar-emendas-individual"
                  onClick={executarTesteEmendas}
                  disabled={testandoEmendas}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Play className={`w-3 h-3 ${testandoEmendas ? "animate-spin" : ""}`} />
                  <span>{testandoEmendas ? "Testando..." : "Testar Rota"}</span>
                </button>
              </div>
            </div>

          </div>

          {/* Parâmetros Avançados (Colapsável) */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <button
              id="btn-toggle-parametros-avancados"
              onClick={() => setMostrarParametrosAvancados(!mostrarParametrosAvancados)}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-slate-500" />
                <span>Parâmetros de Teste & Simulação de Carga</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                <span>{mostrarParametrosAvancados ? "Ocultar" : "Personalizar Parâmetros"}</span>
                {mostrarParametrosAvancados ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </button>

            {mostrarParametrosAvancados && (
              <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  {/* Ano SIOP */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Ano Exercício (SIOP)
                    </label>
                    <select
                      value={siopAno}
                      onChange={(e) => setSiopAno(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003366]"
                    >
                      <option value={2026}>2026 (Ano Corrente)</option>
                      <option value={2025}>2025</option>
                      <option value={2024}>2024</option>
                      <option value={2023}>2023</option>
                    </select>
                  </div>

                  {/* Método HTTP SIOP */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Método HTTP (SIOP)
                    </label>
                    <select
                      value={siopMetodo}
                      onChange={(e) => setSiopMetodo(e.target.value as "GET" | "POST")}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003366]"
                    >
                      <option value="GET">GET (Query String)</option>
                      <option value="POST">POST (Body JSON)</option>
                    </select>
                  </div>

                  {/* Timeout Limite */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Timeout Máximo
                    </label>
                    <select
                      value={siopTimeoutSegundos}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSiopTimeoutSegundos(val);
                        setEmendasTimeoutSegundos(val);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003366]"
                    >
                      <option value={10}>10 segundos (Rápido)</option>
                      <option value={30}>30 segundos (Padrão)</option>
                      <option value={60}>60 segundos (Bases Pesadas)</option>
                      <option value={90}>90 segundos (Extremo)</option>
                    </select>
                  </div>

                  {/* Forçar Sincronização */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Bypass de Cache
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={siopForcarAtualizacao}
                          onChange={(e) => setSiopForcarAtualizacao(e.target.checked)}
                          className="rounded text-[#003366] focus:ring-0"
                        />
                        <span>Forçar SIOP</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={emendasForcar}
                          onChange={(e) => setEmendasForcar(e.target.checked)}
                          className="rounded text-emerald-600 focus:ring-0"
                        />
                        <span>Forçar CGU</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Histórico Detalhado de Chamadas e Logs de Erro */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/60">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-700" />
                <h3 className="font-bold text-xs text-slate-900">
                  Logs Detalhados das Requisições ({logsFiltrados.length})
                </h3>
              </div>

              {/* Filtros e Busca de Logs */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3 h-3 absolute left-2.5 top-2 text-slate-400" />
                  <input
                    type="text"
                    value={termoBuscaLogs}
                    onChange={(e) => setTermoBuscaLogs(e.target.value)}
                    placeholder="Filtrar logs..."
                    className="pl-7 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 w-32 sm:w-44 focus:outline-none focus:ring-1 focus:ring-[#003366]"
                  />
                </div>

                <div className="flex items-center gap-1 bg-white p-0.5 border border-slate-200 rounded-lg text-[11px]">
                  <button
                    onClick={() => setFiltroStatusLogs("TODOS")}
                    className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                      filtroStatusLogs === "TODOS" ? "bg-slate-800 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setFiltroStatusLogs("SUCESSO")}
                    className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                      filtroStatusLogs === "SUCESSO" ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Sucesso
                  </button>
                  <button
                    onClick={() => setFiltroStatusLogs("ERRO")}
                    className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                      filtroStatusLogs === "ERRO" ? "bg-red-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Erros
                  </button>
                </div>

                {historicoLogs.length > 0 && (
                  <button
                    onClick={() => {
                      setHistoricoLogs([]);
                      setUltimoResultadoSiop(null);
                      setUltimoResultadoEmendas(null);
                    }}
                    title="Limpar histórico de diagnósticos"
                    className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Lista dos Logs de Requisição */}
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {logsFiltrados.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Nenhum registro de teste correspondente ao filtro aplicado.
                </div>
              ) : (
                logsFiltrados.map((item) => {
                  const expandido = logExpandidoId === item.id;
                  return (
                    <div key={item.id} className="p-3 hover:bg-slate-50/70 transition">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.sucesso ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          )}

                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            item.metodo === "GET" ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"
                          }`}>
                            {item.metodo}
                          </span>

                          <span className="font-mono text-xs font-semibold text-slate-800 truncate">
                            {item.rota}
                          </span>

                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            item.sucesso
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-800"
                          }`}>
                            {item.statusHttp || "ERR"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs font-mono font-bold ${
                            item.duracaoMs < 1500 ? "text-emerald-700" : item.duracaoMs < 5000 ? "text-amber-700" : "text-red-700"
                          }`}>
                            {item.duracaoMs} ms
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                            {item.tamanhoFormatado}
                          </span>
                          <span className="text-[10px] text-slate-400 hidden md:inline">
                            {item.timestampFormatado.split(" ")[1]}
                          </span>

                          <button
                            onClick={() => handleCopiarLogJson(item)}
                            title="Copiar JSON da requisição e resposta"
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                          >
                            {copiadoLogId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => setLogExpandidoId(expandido ? null : item.id)}
                            className="p-1 rounded text-slate-500 hover:bg-slate-200 transition cursor-pointer"
                            title={expandido ? "Recolher detalhes" : "Expandir detalhes"}
                          >
                            {expandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* Linha de Erro ou Resumo Curto */}
                      {item.erro && (
                        <div className="mt-1.5 pl-6 text-[11px] text-red-700 font-mono">
                          ❌ {item.erro}
                        </div>
                      )}
                      {item.sucesso && item.resumo && !expandido && (
                        <div className="mt-1 pl-6 text-[11px] text-slate-500 truncate">
                          {item.resumo}
                        </div>
                      )}

                      {/* Painel Expandido com JSON completo e Dicas */}
                      {expandido && (
                        <div className="mt-3 pl-6 pr-2 space-y-2 text-xs">
                          {item.dicaSolucao && (
                            <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
                              <strong className="font-bold">Diagnóstico Técnico:</strong> {item.dicaSolucao}
                            </div>
                          )}

                          <div className="bg-slate-900 text-slate-100 p-3 rounded-lg font-mono text-[11px] overflow-x-auto max-h-56">
                            <div className="text-slate-400 mb-1 pb-1 border-b border-slate-800 flex justify-between">
                              <span>Payload & Resposta Técnica</span>
                              <span className="text-slate-500">{item.timestampFormatado}</span>
                            </div>
                            <pre className="whitespace-pre-wrap">
                              {JSON.stringify({
                                rota: item.rota,
                                metodo: item.metodo,
                                statusHttp: item.statusHttp,
                                duracaoMs: item.duracaoMs,
                                parametros: item.parametros,
                                erro: item.erro,
                                detalhes: item.detalhes || item.rawResponse?.slice(0, 1000)
                              }, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Dicas para Solução de Problemas Recorrentes */}
          <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 text-xs text-blue-950 space-y-1.5">
            <h4 className="font-bold flex items-center gap-1.5 text-blue-900">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Guia Rápido para Resolução de Erros de Consulta:
            </h4>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-blue-900/90 pl-1 leading-relaxed">
              <li>
                <strong>Timeout na consulta:</strong> O primeiro acesso do dia pode levar até 20 segundos enquanto o servidor baixa e indexa a base de 94.663 emendas e as MPs oficiais.
              </li>
              <li>
                <strong>Erro 500 ou Falha de Rede:</strong> Verifique se a sua conexão com os portais oficiais (legis.senado.leg.br e dadosabertos.cgu.gov.br) está permitida ou utilize o botão de recarga da base.
              </li>
              <li>
                <strong>Chave da CGU:</strong> Caso as consultas à execução orçamentária do Portal da Transparência falhem, configure sua Chave de API no menu <em>Ajustes &gt; Chave API</em>.
              </li>
            </ul>
          </div>

        </div>

        {/* Rodapé */}
        <div className="px-5 py-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Monitor de Conectividade em tempo real do Senado Federal & SIOP</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleCopiarRelatorio}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1.5 text-xs"
            >
              {copiadoRelatorio ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiadoRelatorio ? "Relatório Copiado" : "Copiar Relatório"}</span>
            </button>
            <button
              onClick={onFechar}
              className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white rounded-lg font-bold transition cursor-pointer text-xs"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
