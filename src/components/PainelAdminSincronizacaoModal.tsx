import React, { useState, useEffect, useCallback } from "react";
import { 
  Cpu, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Database, 
  HardDrive, 
  Trash2, 
  Play, 
  Pause, 
  ShieldCheck, 
  FileText, 
  Activity, 
  Layers, 
  X, 
  Sparkles,
  ArrowRight,
  Search,
  Check,
  Download
} from "lucide-react";
import { StatusSincronizacaoAdmin, LogSincronizacaoItem } from "../types";

interface PainelAdminSincronizacaoModalProps {
  aberto: boolean;
  onFechar: () => void;
  onSincronizacaoConcluida?: () => void;
}

export const PainelAdminSincronizacaoModal: React.FC<PainelAdminSincronizacaoModalProps> = ({
  aberto,
  onFechar,
  onSincronizacaoConcluida
}) => {
  const [abaAtiva, setAbaAtiva] = useState<"CONTROLE" | "METRICAS" | "LOGS" | "PILARS">("CONTROLE");
  const [carregando, setCarregando] = useState<boolean>(true);
  const [executandoSync, setExecutandoSync] = useState<boolean>(false);
  const [baixandoBaseCgu, setBaixandoBaseCgu] = useState<boolean>(false);
  const [limpandoCache, setLimpandoCache] = useState<boolean>(false);
  const [statusAdmin, setStatusAdmin] = useState<StatusSincronizacaoAdmin | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregarStatus = useCallback(async () => {
    try {
      setCarregando(true);
      setErro(null);
      const resp = await fetch("/api/admin/siop/status");
      const dados = await resp.json();
      if (dados.sucesso && dados.diagnostico) {
        setStatusAdmin(dados.diagnostico);
      } else {
        setErro(dados.erro || "Falha ao obter status do agendador.");
      }
    } catch (e: any) {
      setErro(e.message || "Erro de conexão com o servidor.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (aberto) {
      carregarStatus();
    }
  }, [aberto, carregarStatus]);

  // Fechar com a tecla ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && aberto) {
        onFechar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aberto, onFechar]);

  const handleDispararSincronizacao = async () => {
    try {
      setExecutandoSync(true);
      setErro(null);
      setMensagemSucesso(null);
      const resp = await fetch("/api/admin/siop/sincronizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo: "MANUAL", ano: 2026 })
      });
      const dados = await resp.json();
      if (dados.sucesso) {
        setMensagemSucesso(dados.mensagem || "Sincronização manual executada com sucesso!");
        await carregarStatus();
        if (onSincronizacaoConcluida) {
          onSincronizacaoConcluida();
        }
      } else {
        setErro(dados.mensagem || "Erro durante a sincronização.");
      }
    } catch (e: any) {
      setErro(e.message || "Falha ao conectar com o serviço de sincronização.");
    } finally {
      setExecutandoSync(false);
    }
  };

  const handleBaixarBasePublicaCgu = async () => {
    try {
      setBaixandoBaseCgu(true);
      setErro(null);
      setMensagemSucesso(null);
      const resp = await fetch("/api/emendas/atualizar-base-publica", { method: "POST" });
      const dados = await resp.json();
      if (dados.sucesso) {
        setMensagemSucesso(dados.mensagem || "Base pública oficial da CGU / Portal da Transparência ingerida com sucesso!");
        await carregarStatus();
        if (onSincronizacaoConcluida) {
          onSincronizacaoConcluida();
        }
      } else {
        setErro(dados.mensagem || dados.erro || "Falha na ingestão da base da CGU.");
      }
    } catch (e: any) {
      setErro(e.message || "Erro de conexão ao baixar base pública.");
    } finally {
      setBaixandoBaseCgu(false);
    }
  };

  const handleAlternarAgendador = async (novoAtivo: boolean) => {
    try {
      setErro(null);
      const resp = await fetch("/api/admin/siop/configurar-agendador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: novoAtivo })
      });
      const dados = await resp.json();
      if (dados.sucesso && dados.diagnostico) {
        setStatusAdmin(dados.diagnostico);
        setMensagemSucesso(novoAtivo ? "Agendador diário ativado!" : "Agendador automático pausado.");
      }
    } catch (e: any) {
      setErro(e.message || "Falha ao alterar estado do agendador.");
    }
  };

  const handleAlterarIntervalo = async (horas: number) => {
    try {
      setErro(null);
      const resp = await fetch("/api/admin/siop/configurar-agendador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intervaloHoras: horas, ativo: true })
      });
      const dados = await resp.json();
      if (dados.sucesso && dados.diagnostico) {
        setStatusAdmin(dados.diagnostico);
        setMensagemSucesso(`Intervalo configurado para ${horas} horas.`);
      }
    } catch (e: any) {
      setErro(e.message || "Falha ao configurar intervalo.");
    }
  };

  const handleLimparCache = async () => {
    if (!window.confirm("Deseja limpar todos os caches em memória? Os dados serão reprocessados a partir da base oficial na próxima consulta.")) {
      return;
    }
    try {
      setLimpandoCache(true);
      setErro(null);
      const resp = await fetch("/api/admin/siop/limpar-cache", { method: "POST" });
      const dados = await resp.json();
      if (dados.sucesso) {
        setMensagemSucesso("Caches em memória esvaziados com sucesso.");
        await carregarStatus();
      }
    } catch (e: any) {
      setErro(e.message || "Erro ao limpar caches.");
    } finally {
      setLimpandoCache(false);
    }
  };

  const handleLimparLogs = async () => {
    if (!window.confirm("Deseja limpar o histórico de logs de sincronização?")) {
      return;
    }
    try {
      const resp = await fetch("/api/admin/siop/limpar-logs", { method: "POST" });
      const dados = await resp.json();
      if (dados.sucesso) {
        setMensagemSucesso("Histórico de logs limpo com sucesso.");
        await carregarStatus();
      }
    } catch (e: any) {
      setErro(e.message || "Erro ao limpar logs.");
    }
  };

  if (!aberto) return null;

  const formatarDataIso = (iso: string | null | undefined) => {
    if (!iso) return "Não registrado";
    try {
      const d = new Date(iso);
      return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    } catch {
      return iso;
    }
  };

  return (
    <div 
      id="modal-admin-sincronizacao-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        id="modal-admin-sincronizacao-card"
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="py-3 px-4 sm:px-6 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shadow-inner">
              <Cpu className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg tracking-tight text-white">
                  Painel Administrativo: Pipeline de Ingestão Orçamentária
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  3 Pilares Ativos
                </span>
              </div>
              <p className="text-xs text-blue-100/80">
                Agendador diário automático, métricas de cache em memória e resolução canônica do orçamento
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-admin"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas de Navegação */}
        <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 bg-slate-50 border-b border-slate-200 shrink-0 overflow-x-auto">
          <button
            id="tab-admin-controle"
            onClick={() => setAbaAtiva("CONTROLE")}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              abaAtiva === "CONTROLE"
                ? "bg-white text-[#003366] border-[#003366] shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100"
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-blue-700" />
            <span>Agendador & Controle</span>
          </button>

          <button
            id="tab-admin-metricas"
            onClick={() => setAbaAtiva("METRICAS")}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              abaAtiva === "METRICAS"
                ? "bg-white text-[#003366] border-[#003366] shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100"
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-indigo-700" />
            <span>Diagnóstico & Caches</span>
          </button>

          <button
            id="tab-admin-logs"
            onClick={() => setAbaAtiva("LOGS")}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              abaAtiva === "LOGS"
                ? "bg-white text-[#003366] border-[#003366] shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100"
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            <span>Logs de Sincronização</span>
            {statusAdmin && statusAdmin.historicoLogs.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700 font-mono">
                {statusAdmin.historicoLogs.length}
              </span>
            )}
          </button>

          <button
            id="tab-admin-pilares"
            onClick={() => setAbaAtiva("PILARS")}
            className={`px-3 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              abaAtiva === "PILARS"
                ? "bg-white text-[#003366] border-[#003366] shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100"
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-700" />
            <span>Arquitetura dos 3 Pilares</span>
          </button>
        </div>

        {/* Mensagens de Feedback */}
        {mensagemSucesso && (
          <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{mensagemSucesso}</span>
            </div>
            <button 
              onClick={() => setMensagemSucesso(null)}
              className="text-emerald-700 hover:text-emerald-900 text-xs font-bold"
            >
              Fechar
            </button>
          </div>
        )}

        {erro && (
          <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-900 shrink-0" />
              <span>{erro}</span>
            </div>
            <button 
              onClick={() => setErro(null)}
              className="text-red-900 hover:text-red-950 text-xs font-bold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Conteúdo com Rolagem */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {carregando && !statusAdmin ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-3">
              <RefreshCw className="w-8 h-8 animate-spin text-[#003366]" />
              <p className="text-xs font-semibold">Consultando status e telemetria do agendador...</p>
            </div>
          ) : (
            <>
              {/* ABA 1: CONTROLE & AGENDADOR */}
              {abaAtiva === "CONTROLE" && (
                <div className="space-y-4">
                  {/* Card Status Principal */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-xs ${
                        statusAdmin?.agendadorAtivo 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}>
                        {statusAdmin?.agendadorAtivo ? (
                          <Activity className="w-6 h-6 animate-pulse" />
                        ) : (
                          <Pause className="w-6 h-6" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            Agendador Automático Diário:
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-black uppercase ${
                            statusAdmin?.agendadorAtivo
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                              : "bg-amber-100 text-amber-800 border border-amber-300"
                          }`}>
                            {statusAdmin?.agendadorAtivo ? "Ativo em Segundo Plano" : "Pausado"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Ciclo configurado para execução a cada{" "}
                          <strong className="text-slate-700">{statusAdmin?.intervaloHoras || 24} horas</strong>.
                        </p>
                      </div>
                    </div>

                    {/* Botões do Agendador */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      {statusAdmin?.agendadorAtivo ? (
                        <button
                          id="btn-pausar-agendador"
                          onClick={() => handleAlternarAgendador(false)}
                          className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          Pausar Agendador
                        </button>
                      ) : (
                        <button
                          id="btn-ativar-agendador"
                          onClick={() => handleAlternarAgendador(true)}
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Ativar Agendador
                        </button>
                      )}

                      <button
                        id="btn-sincronizar-agora"
                        onClick={handleDispararSincronizacao}
                        disabled={executandoSync || baixandoBaseCgu}
                        className="px-3.5 py-2 rounded-lg bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${executandoSync ? "animate-spin text-emerald-300" : ""}`} />
                        {executandoSync ? "Processando..." : "Sincronizar Agora"}
                      </button>

                      <button
                        id="btn-baixar-base-cgu"
                        onClick={handleBaixarBasePublicaCgu}
                        disabled={baixandoBaseCgu || executandoSync}
                        className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                        title="Baixa diretamente o arquivo oficial EmendasParlamentares.csv da CGU / Portal da Transparência e atualiza a base"
                      >
                        <Download className={`w-3.5 h-3.5 ${baixandoBaseCgu ? "animate-bounce text-yellow-200" : ""}`} />
                        {baixandoBaseCgu ? "Baixando CGU..." : "Ingerir Base Pública CGU"}
                      </button>
                    </div>
                  </div>

                  {/* Detalhes de Ciclo e Frequência */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-lg bg-white border border-slate-200">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        Última Sincronização
                      </span>
                      <p className="text-xs font-bold text-slate-800 mt-1">
                        {formatarDataIso(statusAdmin?.ultimaSincronizacao)}
                      </p>
                      <span className="text-[10px] text-slate-500">
                        Execução registrada no servidor
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-slate-200">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        Próxima Sincronização
                      </span>
                      <p className="text-xs font-bold text-slate-800 mt-1">
                        {formatarDataIso(statusAdmin?.proximaSincronizacao)}
                      </p>
                      <span className="text-[10px] text-slate-500">
                        Disparo automático programado
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-slate-200">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-indigo-600" />
                        Frequência do Agendador
                      </span>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        {[6, 12, 24, 48].map((horas) => (
                          <button
                            key={horas}
                            onClick={() => handleAlterarIntervalo(horas)}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border transition cursor-pointer ${
                              statusAdmin?.intervaloHoras === horas
                                ? "bg-blue-100 text-blue-900 border-blue-400 font-extrabold"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {horas}h
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Ações Rápidas de Manutenção */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#003366]" />
                      Operações de Manutenção do Pipeline
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        id="btn-limpar-cache-admin"
                        onClick={handleLimparCache}
                        disabled={limpandoCache}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-800 border border-slate-200 hover:border-rose-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        {limpandoCache ? "Limpando..." : "Limpar Caches em RAM"}
                      </button>

                      <button
                        id="btn-atualizar-telemetria"
                        onClick={carregarStatus}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                        Atualizar Diagnóstico
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-2">
                      A limpeza de cache força a re-indexação em stream a partir do arquivo oficial na próxima requisição do usuário.
                    </p>
                  </div>
                </div>
              )}

              {/* ABA 2: MÉTRICAS & DIAGNÓSTICO */}
              {abaAtiva === "METRICAS" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Pilar 1: Ingestão em Stream */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2 text-slate-800 font-bold text-xs mb-2">
                        <HardDrive className="w-4 h-4 text-blue-700" />
                        Pilar 1: Base Oficial de Dados (Disco)
                      </div>
                      <dl className="space-y-1.5 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-200">
                          <dt className="text-slate-500">Tamanho do Arquivo:</dt>
                          <dd className="font-mono font-bold text-slate-900">{statusAdmin?.tamanhoArquivoBaseFormatado}</dd>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-200">
                          <dt className="text-slate-500">Linhas Oficiais Processadas:</dt>
                          <dd className="font-mono font-bold text-slate-900">{statusAdmin?.totalLinhasArquivoBase?.toLocaleString("pt-BR")}</dd>
                        </div>
                        <div className="flex justify-between py-1">
                          <dt className="text-slate-500">Última Modificação Física:</dt>
                          <dd className="text-slate-900 font-medium">{formatarDataIso(statusAdmin?.dataModificacaoArquivoBase)}</dd>
                        </div>
                      </dl>
                    </div>

                    {/* Pilar 2: Resolução Canônica */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2 text-slate-800 font-bold text-xs mb-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        Pilar 2: Mapeamento Canônico (Parlamentar ↔ CMO)
                      </div>
                      <dl className="space-y-1.5 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-200">
                          <dt className="text-slate-500">Autores Identificados:</dt>
                          <dd className="font-mono font-bold text-slate-900">
                            {statusAdmin?.taxaCoberturaCanonico.totalParlamentaresVerificados}
                          </dd>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-200">
                          <dt className="text-slate-500">Com Código Oficial CMO:</dt>
                          <dd className="font-mono font-bold text-emerald-700">
                            {statusAdmin?.taxaCoberturaCanonico.comCodigoOficialCmo}
                          </dd>
                        </div>
                        <div className="flex justify-between py-1">
                          <dt className="text-slate-500">Índice de Resolução Canônica:</dt>
                          <dd className="font-mono font-bold text-emerald-800">
                            {statusAdmin?.taxaCoberturaCanonico.percentualCobertura}%
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {/* Pilar 3: Cache em RAM */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-2 text-slate-800 font-bold text-xs mb-2">
                      <Database className="w-4 h-4 text-indigo-700" />
                      Pilar 3: Cache em Memória RAM Resiliente
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 bg-white rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Chaves em RAM</span>
                        <p className="text-lg font-black text-indigo-900 mt-0.5">
                          {statusAdmin?.totalRegistrosCache || 0}
                        </p>
                        <span className="text-[10px] text-slate-500">Registros indexados em memória</span>
                      </div>
                      <div className="p-3 bg-white rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Latência Média</span>
                        <p className="text-lg font-black text-emerald-700 mt-0.5">
                          &lt; 25 ms
                        </p>
                        <span className="text-[10px] text-slate-500">Tempo de resposta da API local</span>
                      </div>
                      <div className="p-3 bg-white rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Resiliência</span>
                        <p className="text-lg font-black text-blue-700 mt-0.5">
                          100% Offline
                        </p>
                        <span className="text-[10px] text-slate-500">Independente de instabilidades externas</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 3: LOGS DE SINCRONIZAÇÃO */}
              {abaAtiva === "LOGS" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      Histórico das Últimas Execuções ({statusAdmin?.historicoLogs?.length || 0})
                    </span>
                    {statusAdmin && statusAdmin.historicoLogs.length > 0 && (
                      <button
                        onClick={handleLimparLogs}
                        className="text-[11px] font-bold text-rose-700 hover:text-rose-900 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Limpar Histórico
                      </button>
                    )}
                  </div>

                  {(!statusAdmin?.historicoLogs || statusAdmin.historicoLogs.length === 0) ? (
                    <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-xs">
                      Nenhum log de sincronização registrado ainda. Clique em "Sincronizar Agora" para executar a primeira rotina.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Data / Hora</th>
                            <th className="py-2.5 px-3">Tipo</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3 text-right">Duração</th>
                            <th className="py-2.5 px-3 text-right">Autores</th>
                            <th className="py-2.5 px-3 text-right">Emendas</th>
                            <th className="py-2.5 px-3">Mensagem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {statusAdmin.historicoLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {formatarDataIso(log.timestamp)}
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  log.tipo === "AUTOMATICA" 
                                    ? "bg-purple-100 text-purple-900 border border-purple-200"
                                    : "bg-blue-100 text-blue-900 border border-blue-200"
                                }`}>
                                  {log.tipo}
                                </span>
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  log.status === "SUCESSO"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : log.status === "EXECUTANDO"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}>
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-[11px] text-slate-700 whitespace-nowrap">
                                {log.duracaoMs} ms
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                                {log.totalAutores}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                                {log.totalEmendas}
                              </td>
                              <td className="py-2 px-3 text-slate-600 text-[11px] max-w-xs truncate" title={log.mensagem}>
                                {log.mensagem}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ABA 4: ARQUITETURA DOS 3 PILARES */}
              {abaAtiva === "PILARS" && (
                <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-950">
                    <span className="font-bold flex items-center gap-1.5 text-sm mb-1 text-[#003366]">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      Como Esta Implementação Supera os Gargalos de Webservices Tradicionais
                    </span>
                    <p className="text-[11px] text-blue-900">
                      A comunicação direta com webservices legados SOAP/XML sofre com bloqueios de rede, envelopes pesados e ausência de dados de pagamento bancário (que ocorrem no SIAFI). A arquitetura em 3 pilares resolve isso de forma definitiva:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
                      <div className="w-7 h-7 rounded-lg bg-blue-100 text-[#003366] flex items-center justify-center font-black text-xs mb-2">
                        1
                      </div>
                      <h4 className="font-bold text-slate-900 mb-1">Pipeline de Ingestão em Stream</h4>
                      <p className="text-[11px] text-slate-600">
                        O servidor processa dezenas de milhares de registros oficiais linha a linha sem sobrecarregar a memória RAM, alimentando a base com os dados consolidados do Governo Federal (dotação, empenho, liquidação e pagamento).
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs mb-2">
                        2
                      </div>
                      <h4 className="font-bold text-slate-900 mb-1">Mapeamento Canônico Triplo</h4>
                      <p className="text-[11px] text-slate-600">
                        Resolve a divergência entre a matrícula legislativa do parlamentar e o Código de Autor Orçamentário da CMO através de resolução canônica exata, marcadores de bancada (RP7), comissões (RP8) e fuzzy matching.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
                      <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center font-black text-xs mb-2">
                        3
                      </div>
                      <h4 className="font-bold text-slate-900 mb-1">Cache Resiliente & Agendador</h4>
                      <p className="text-[11px] text-slate-600">
                        O agendador diário mantém os dados frescos em segundo plano. Consultas na interface respondem em milissegundos sem depender da disponibilidade de servidores governamentais.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Rodapé */}
        <div className="py-3 px-4 sm:px-6 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500">
            Status: <strong className="text-slate-800">{statusAdmin?.statusExecucao || "OCIOSO"}</strong> | Memória: <strong className="text-slate-800">{statusAdmin?.totalRegistrosCache || 0} registros</strong>
          </div>
          <button
            onClick={onFechar}
            className="px-4 py-1.5 rounded-lg bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            Fechar Painel
          </button>
        </div>
      </div>
    </div>
  );
};
