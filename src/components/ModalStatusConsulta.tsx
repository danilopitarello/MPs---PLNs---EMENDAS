import React from "react";
import { JanelaStatusState } from "../types";
import { X, RefreshCw, CheckCircle2, Database, Filter, ShieldCheck, LayoutDashboard } from "lucide-react";
import { LISTA_ETAPAS_PADRAO } from "../utils/consultaEtapas";

export interface ModalStatusConsultaProps {
  status: JanelaStatusState | null;
  onFechar: () => void;
  modulo?: "EMENDAS" | "MPS";
}

export const ModalStatusConsulta: React.FC<ModalStatusConsultaProps> = ({
  status,
  onFechar,
  modulo = "EMENDAS"
}) => {
  if (!status || !status.aberta) return null;

  const isConcluido = status.etapa === "concluido";

  // Modo Medidas Provisórias: janela no padrão visual oficial do app contendo exclusivamente a frase curta
  if (modulo === "MPS") {
    return (
      <div
        id="modal-unificado-status"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-status-mps"
        onClick={onFechar}
      >
        <div
          id="modal-unificado-status-card"
          className="w-full max-w-[420px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabeçalho no padrão visual padrão do app (#003366) */}
          <div className="bg-[#003366] text-white px-5 py-3.5 flex items-center justify-between border-b border-[#002244] shrink-0">
            <h3 id="titulo-modal-status-mps" className="font-bold text-sm tracking-tight text-white">
              {status.titulo || "Medidas Provisórias de Crédito"}
            </h3>
            <button
              id="btn-fechar-modal-unificado-status"
              onClick={onFechar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Fechar janela"
              aria-label="Fechar janela"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Corpo padrão com apenas a frase curta, sem outros textos */}
          <div className="py-8 px-6 flex items-center justify-center text-center">
            <p className="text-sm sm:text-base font-semibold tracking-tight leading-relaxed text-[#003366]">
              {status.mensagem}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const etapaAtual = status.numeroEtapa || (status.etapa === "concluido" ? 4 : 1);
  const totalEtapas = status.totalEtapas || 4;

  const getIconeEtapa = (num: number) => {
    switch (num) {
      case 1:
        return <Database className="w-3 h-3" />;
      case 2:
        return <Filter className="w-3 h-3" />;
      case 3:
        return <ShieldCheck className="w-3 h-3" />;
      case 4:
      default:
        return <LayoutDashboard className="w-3 h-3" />;
    }
  };

  return (
    <div
      id="modal-unificado-status"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-unificado-status"
      onClick={() => {
        if (isConcluido) {
          onFechar();
        }
      }}
    >
      <div
        id="modal-unificado-status-card"
        className="w-full max-w-[390px] bg-white rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.45),0_10px_25px_rgba(0,34,68,0.2)] border border-slate-200/90 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 transition-all"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="titulo-modal-unificado-status"
      >
        {/* Cabeçalho da Janela Padrão Institucional */}
        <div className="py-2.5 px-4 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shadow-inner text-white">
              {isConcluido ? (
                <CheckCircle2 className="w-4 h-4 text-white" />
              ) : (
                <RefreshCw className="w-4 h-4 text-white" />
              )}
            </div>
            <div>
              <h3 id="titulo-modal-unificado-status" className="font-bold text-sm tracking-tight text-white">
                {status.titulo || (modulo === "EMENDAS" ? "Base de Emendas Parlamentares" : "Base de Medidas Provisórias")}
              </h3>
              <p className="text-[10px] text-blue-200/90 font-medium">
                {isConcluido ? "Processamento finalizado" : "Senado Federal • Liderança do PT"}
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-unificado-status"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar janela"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Marcador de Etapas e Barra de Progresso Visual */}
        <div className="px-5 pt-4 pb-3 bg-slate-50/80 border-b border-slate-100">
          <div className="flex items-center justify-end mb-2.5">
            <span className="text-[11px] font-bold text-slate-500">
              {isConcluido ? "100%" : `${status.progresso || Math.round((etapaAtual / totalEtapas) * 100)}%`}
            </span>
          </div>

          {/* Stepper com 4 Marcadores de Processo (sem nomes nem números) */}
          <div className="grid grid-cols-4 gap-2">
            {LISTA_ETAPAS_PADRAO.map((step) => {
              const concluida = etapaAtual > step.numero || isConcluido;
              const ativa = etapaAtual === step.numero && !isConcluido;
              return (
                <div key={step.marcador} className="flex flex-col">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${
                      concluida
                        ? "bg-[#003366]"
                        : ativa
                        ? "bg-[#8B0000] animate-pulse"
                        : "bg-slate-200"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Conteúdo Central */}
        <div className="flex-1 py-7 px-6 flex flex-col items-center justify-center space-y-3 w-full text-center min-h-[96px]">
          {/* Mensagem Principal da Etapa */}
          <div className="px-2">
            <h3 className="text-sm sm:text-base font-black tracking-tight leading-snug text-[#003366]">
              {status.mensagem}
            </h3>
          </div>

          {/* Marcador Informativo Inferior */}
          <div className="w-full pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-500">
              {getIconeEtapa(etapaAtual)}
              <span className={isConcluido ? "text-[#003366] font-bold text-[11px]" : "text-slate-500"}>
                {isConcluido ? "Apresentação consolidada" : "Processando..."}
              </span>
            </span>
            {modulo !== "EMENDAS" && (
              <span className="font-semibold text-slate-500">
                Senado / SIOP / SIAFI
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
