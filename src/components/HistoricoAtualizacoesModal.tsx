import React, { useState, useEffect, useMemo } from "react";
import { 
  History, 
  X, 
  Clock, 
  Database, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  FileCode, 
  Download, 
  ExternalLink, 
  Filter, 
  Layers, 
  Server, 
  Laptop, 
  ChevronRight,
  ShieldCheck,
  Zap,
  ArrowDownToLine
} from "lucide-react";

export interface RegistroAtualizacaoUI {
  id: string;
  dataHora: string;
  timestamp: number;
  modulo: "MPS" | "EMENDAS";
  anoExercicio: number;
  origem: "PROVEDOR_AUTOMATICO" | "PROVEDOR_MANUAL" | "COPIA_LOCAL";
  usuarioResponsavel: string;
  status: "SUCESSO" | "SUCESSO_PARCIAL" | "FALHA";
  fontes: {
    siop: { consultado: boolean; status: "ONLINE" | "FALLBACK_BASE_OFICIAL" | "ERRO"; totalRegistros: number; tempoMs: number; arquivoBruto?: string };
    portalTransparencia: { consultado: boolean; status: "ONLINE" | "CACHE_LOCAL" | "ERRO" | "SEM_CHAVE"; totalRegistros: number; tempoMs: number; arquivoBruto?: string };
    senado: { consultado: boolean; status: "ONLINE" | "CACHE_LOCAL" | "ERRO"; totalMpsIdentificadas: number };
  };
  totais: {
    totalMps: number;
    totalDotacao: number;
    totalEmpenhado: number;
    totalPago: number;
    percentualEmpenhado: number;
  };
  arquivosBrutos: Array<{
    tipo: "SIOP" | "PORTAL_TRANSPARENCIA" | "CONSOLIDADO" | "SENADO";
    nomeArquivo: string;
    tamanhoBytes: number;
    caminhoRelativo: string;
  }>;
  resumoOperacao: string;
}

interface HistoricoAtualizacoesModalProps {
  aberto: boolean;
  onFechar: () => void;
  moduloAtivo?: "INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN";
  onCarregarBaseHistorica?: (registro: RegistroAtualizacaoUI) => void;
  onSincronizacaoConcluida?: () => void;
}

export const HistoricoAtualizacoesModal: React.FC<HistoricoAtualizacoesModalProps> = ({
  aberto,
  onFechar,
  moduloAtivo = "MPS",
  onCarregarBaseHistorica,
  onSincronizacaoConcluida
}) => {
  const [historico, setHistorico] = useState<RegistroAtualizacaoUI[]>([]);
  const [carregando, setCarregando] = useState<boolean>(false);
  const [sincronizandoAgora, setSincronizandoAgora] = useState<boolean>(false);
  const [filtroAba, setFiltroAba] = useState<"TODOS" | "MPS" | "EMENDAS" | "PROVEDOR">("TODOS");
  const [msgSucesso, setMsgSucesso] = useState<string | null>(null);
  const [msgErro, setMsgErro] = useState<string | null>(null);

  // Carrega o histórico do backend
  const carregarHistorico = async () => {
    try {
      setCarregando(true);
      const resp = await fetch("/api/atualizacoes/historico");
      if (resp.ok) {
        const json = await resp.json();
        if (json.sucesso && Array.isArray(json.historico)) {
          setHistorico(json.historico);
        }
      }
    } catch (err) {
      console.error("Erro ao carregar histórico de atualizações:", err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (aberto) {
      carregarHistorico();
      setMsgSucesso(null);
      setMsgErro(null);
    }
  }, [aberto]);

  // Disparar sincronização dual direta com SIOP + Transparência + Senado
  const handleSincronizarDualAgora = async () => {
    try {
      setSincronizandoAgora(true);
      setMsgSucesso(null);
      setMsgErro(null);

      const resp = await fetch("/api/atualizacoes/sincronizar-dual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ano: 2026,
          modulo: moduloAtivo === "EMENDAS" ? "EMENDAS" : "MPS",
          origem: "PROVEDOR_MANUAL",
          usuario: "Usuário Atual"
        })
      });

      const json = await resp.json();
      if (json.sucesso) {
        setMsgSucesso("Consulta dual concluída e base do provedor atualizada com sucesso!");
        await carregarHistorico();
        if (onSincronizacaoConcluida) {
          onSincronizacaoConcluida();
        }
      } else {
        setMsgErro(json.erro || "Falha na sincronização dual com os portais.");
      }
    } catch (err: any) {
      setMsgErro(err.message || "Erro inesperado ao consultar APIs oficiais.");
    } finally {
      setSincronizandoAgora(false);
    }
  };

  // Filtragem dos registros
  const registrosFiltrados = useMemo(() => {
    return historico.filter(reg => {
      if (filtroAba === "MPS") return reg.modulo === "MPS";
      if (filtroAba === "EMENDAS") return reg.modulo === "EMENDAS";
      if (filtroAba === "PROVEDOR") return reg.origem.startsWith("PROVEDOR");
      return true;
    });
  }, [historico, filtroAba]);

  const formatBRL = (val: number) => {
    if (val >= 1e9) {
      return `R$ ${(val / 1e9).toFixed(2)} bi`;
    }
    if (val >= 1e6) {
      return `R$ ${(val / 1e6).toFixed(2)} mi`;
    }
    return `R$ ${(val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
  };

  if (!aberto) return null;

  return (
    <div 
      id="modal-historico-atualizacoes-overlay"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onFechar}
    >
      <div 
        id="modal-historico-atualizacoes-card"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho Oficial */}
        <div className="bg-[#003366] text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b border-[#002244]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <History className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-wide text-white uppercase">
                  Histórico de atualizações
                </h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/15 text-sky-200 border border-white/20">
                  {moduloAtivo === "EMENDAS" ? "Emendas" : "MPs"}
                </span>
              </div>
              <p className="text-xs text-blue-100/90 font-medium">
                Registro unificado das sincronizações no provedor e cópias locais com guarda dos arquivos brutos
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-historico-atualizacoes"
            onClick={onFechar}
            className="text-white/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra Superior: Gatilho de Sincronização Dual e Filtros */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Seletor de Abas de Filtro */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setFiltroAba("TODOS")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filtroAba === "TODOS" 
                  ? "bg-[#003366] text-white shadow-xs" 
                  : "bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200"
              }`}
            >
              Todos ({historico.length})
            </button>
            <button
              onClick={() => setFiltroAba("MPS")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filtroAba === "MPS" 
                  ? "bg-[#003366] text-white shadow-xs" 
                  : "bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200"
              }`}
            >
              MPs ({historico.filter(h => h.modulo === "MPS").length})
            </button>
            <button
              onClick={() => setFiltroAba("EMENDAS")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filtroAba === "EMENDAS" 
                  ? "bg-[#003366] text-white shadow-xs" 
                  : "bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200"
              }`}
            >
              Emendas ({historico.filter(h => h.modulo === "EMENDAS").length})
            </button>
            <button
              onClick={() => setFiltroAba("PROVEDOR")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filtroAba === "PROVEDOR" 
                  ? "bg-[#003366] text-white shadow-xs" 
                  : "bg-white text-slate-700 hover:bg-slate-200/70 border border-slate-200"
              }`}
            >
              Provedor ({historico.filter(h => h.origem.startsWith("PROVEDOR")).length})
            </button>
          </div>

          {/* Botão de Disparo Imediato: Consulta Dual */}
          <div className="flex items-center gap-2">
            <button
              id="btn-sincronizar-dual-imediato"
              onClick={handleSincronizarDualAgora}
              disabled={sincronizandoAgora}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition shadow-xs cursor-pointer ${
                sincronizandoAgora
                  ? "bg-slate-400 cursor-not-allowed"
                  : "bg-emerald-600 hover:bg-emerald-700 active:scale-95"
              }`}
              title="Disparar consulta dual paralela (SIOP + Portal da Transparência + Senado) e salvar arquivos brutos"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sincronizandoAgora ? "animate-spin" : ""}`} />
              <span>{sincronizandoAgora ? "Consultando Portais..." : "Sincronizar Dual Agora"}</span>
            </button>
          </div>
        </div>

        {/* Alertas de Notificação */}
        {msgSucesso && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2 animate-fadeIn">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{msgSucesso}</span>
            </div>
            <button onClick={() => setMsgSucesso(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {msgErro && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between gap-2 animate-fadeIn">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{msgErro}</span>
            </div>
            <button onClick={() => setMsgErro(null)} className="text-red-700 hover:text-red-900 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Corpo: Lista Cronológica de Atualizações */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3.5">
          {carregando ? (
            <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-8 h-8 animate-spin text-[#003366]" />
              <p className="text-xs font-medium">Carregando histórico de atualizações do provedor...</p>
            </div>
          ) : registrosFiltrados.length === 0 ? (
            <div className="text-center py-12 px-4 bg-slate-50 border border-slate-200 rounded-xl">
              <Clock className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">Nenhuma atualização registrada nesta visualização</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                Execute uma sincronização dual para consultar o SIOP e o Portal da Transparência e salvar os arquivos brutos.
              </p>
              <button
                onClick={handleSincronizarDualAgora}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003366] text-white text-xs font-bold hover:brightness-110 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>Iniciar Primeira Sincronização Dual</span>
              </button>
            </div>
          ) : (
            registrosFiltrados.map((item) => (
              <div 
                key={item.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl p-4 shadow-xs hover:shadow-md transition flex flex-col gap-3"
              >
                {/* Linha 1: Data, Origem, Módulo e Status */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                      <Clock className="w-3.5 h-3.5 text-[#003366]" />
                      <span>{item.dataHora}</span>
                    </div>

                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                      item.origem === "PROVEDOR_AUTOMATICO" 
                        ? "bg-blue-50 text-[#003366] border border-blue-200" 
                        : item.origem === "PROVEDOR_MANUAL"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-slate-100 text-slate-700 border border-slate-300"
                    }`}>
                      {item.origem === "PROVEDOR_AUTOMATICO" ? (
                        <>
                          <Server className="w-3 h-3 text-[#003366]" />
                          <span>Provedor (Automático)</span>
                        </>
                      ) : item.origem === "PROVEDOR_MANUAL" ? (
                        <>
                          <Server className="w-3 h-3 text-emerald-700" />
                          <span>Provedor (Manual)</span>
                        </>
                      ) : (
                        <>
                          <Laptop className="w-3 h-3 text-slate-600" />
                          <span>Cópia Local</span>
                        </>
                      )}
                    </span>

                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {item.modulo === "EMENDAS" ? "Emendas" : "MPs"} • {item.anoExercicio}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-medium">
                      Por: <strong>{item.usuarioResponsavel}</strong>
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      item.status === "SUCESSO" 
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300" 
                        : "bg-amber-100 text-amber-800 border border-amber-300"
                    }`}>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>{item.status === "SUCESSO" ? "Conciliado" : "Parcial"}</span>
                    </span>
                  </div>
                </div>

                {/* Linha 2: Diagnóstico Dual das Fontes Consultadas */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50/70 p-2.5 rounded-lg border border-slate-100 text-xs">
                  {/* SIOP */}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-medium">SIOP (SPARQL):</span>
                    <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                      item.fontes.siop.status === "ONLINE"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-blue-100 text-blue-800"
                    }`}>
                      {item.fontes.siop.status === "ONLINE" ? "Online (SPARQL)" : "Base Oficial Dados Abertos"}
                      {item.fontes.siop.totalRegistros > 0 && ` (${item.fontes.siop.totalRegistros} itens)`}
                    </span>
                  </div>

                  {/* Portal da Transparência */}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-medium">Portal Transparência:</span>
                    <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                      item.fontes.portalTransparencia.status === "ONLINE"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}>
                      {item.fontes.portalTransparencia.status === "ONLINE" ? "Online (CGU API)" : "Cache / SIAFI Integrado"}
                    </span>
                  </div>

                  {/* Senado Federal */}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-medium">Senado Federal:</span>
                    <span className="font-bold px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800">
                      Legislação Sincronizada
                    </span>
                  </div>
                </div>

                {/* Linha 3: Métricas Financeiras Consolidadas */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Dotação Total</span>
                    <strong className="text-slate-900 font-black text-xs sm:text-sm">
                      {formatBRL(item.totais.totalDotacao)}
                    </strong>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Empenhado</span>
                    <strong className="text-emerald-700 font-black text-xs sm:text-sm">
                      {formatBRL(item.totais.totalEmpenhado)}
                    </strong>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">% Executado</span>
                    <strong className="text-purple-900 font-black text-xs sm:text-sm">
                      {item.totais.percentualEmpenhado.toFixed(2)}%
                    </strong>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Pago</span>
                    <strong className="text-blue-900 font-black text-xs sm:text-sm">
                      {formatBRL(item.totais.totalPago)}
                    </strong>
                  </div>
                </div>

                {/* Linha 4: Arquivos Brutos Salvos para Auditoria */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <FileCode className="w-3 h-3 text-slate-400" />
                      Arquivos Brutos Salvos:
                    </span>
                    {item.arquivosBrutos.map((arq, idx) => (
                      <a
                        key={idx}
                        href={arq.caminhoRelativo}
                        download={arq.nomeArquivo}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 hover:text-[#003366] border border-slate-200 text-[10px] font-bold text-slate-700 transition cursor-pointer"
                        title={`Baixar ${arq.nomeArquivo} (${formatBytes(arq.tamanhoBytes)})`}
                      >
                        <ArrowDownToLine className="w-3 h-3 text-[#003366]" />
                        <span>{arq.tipo}</span>
                        <span className="text-[9px] text-slate-400 font-normal">({formatBytes(arq.tamanhoBytes)})</span>
                      </a>
                    ))}
                  </div>

                  {onCarregarBaseHistorica && (
                    <button
                      onClick={() => onCarregarBaseHistorica(item)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1 rounded-lg text-xs font-bold text-[#003366] hover:bg-blue-50 border border-[#003366] transition cursor-pointer self-end sm:self-auto shadow-2xs"
                      title="Carregar esta base histórica na visualização ativa da tela"
                    >
                      <span>Carregar Esta Base</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé Informativo */}
        <div className="bg-slate-50 px-5 sm:px-6 py-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Dados Oficiais: SIOP (SOF/Planejamento), Portal da Transparência (CGU) e Senado Federal</span>
          </div>
          <span className="text-[11px] font-medium text-slate-400">
            Total de {historico.length} sincronizações gravadas no provedor
          </span>
        </div>
      </div>
    </div>
  );
};
