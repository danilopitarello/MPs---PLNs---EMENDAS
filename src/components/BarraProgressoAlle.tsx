import React from "react";
import { 
  Check, 
  Sparkles, 
  FileText, 
  Trash2, 
  Database, 
  Layers, 
  ShieldCheck, 
  Clock 
} from "lucide-react";

export interface PassoProgresso {
  id: string;
  titulo: string;
  detalhe?: string;
  modulo?: "LIMPEZA" | "MPS" | "EMENDAS" | "FINALIZACAO";
  icone?: React.ComponentType<{ className?: string }>;
}

interface BarraProgressoAlleProps {
  passos: PassoProgresso[];
  passoAtualIndex: number;
  status: "EM_ANDAMENTO" | "SUCESSO" | "ERRO";
}

export const BarraProgressoAlle: React.FC<BarraProgressoAlleProps> = ({
  passos,
  passoAtualIndex,
  status
}) => {
  if (!passos || passos.length === 0) return null;

  const passoAtivo = passos[Math.min(passoAtualIndex, passos.length - 1)];

  return (
    <div className="w-full flex flex-col items-center py-4 px-2 select-none">
      {/* 1. Linha Horizontal com Bolas Sequenciais Estilo Alle */}
      <div className="w-full max-w-xl flex items-center justify-between relative px-4">
        {passos.map((passo, idx) => {
          const isConcluido = idx < passoAtualIndex || (idx === passoAtualIndex && status === "SUCESSO");
          const isAtivo = idx === passoAtualIndex && status !== "SUCESSO";
          const isPendente = idx > passoAtualIndex;
          const isUltimo = idx === passos.length - 1;

          // Seleção de ícone do passo
          const IconePadrao = passo.icone || (
            passo.modulo === "LIMPEZA" ? Trash2 :
            passo.modulo === "MPS" ? FileText :
            passo.modulo === "EMENDAS" ? Layers :
            passo.modulo === "FINALIZACAO" ? ShieldCheck : Clock
          );

          return (
            <React.Fragment key={passo.id}>
              {/* Círculo do Passo */}
              <div className="relative flex flex-col items-center z-10">
                {/* Halo pulsante / radar vermelho para o passo ativo em execução */}
                {isAtivo && (
                  <>
                    <span 
                      className="absolute -inset-2 rounded-full bg-red-500/25 animate-ping pointer-events-none" 
                      aria-hidden="true" 
                    />
                    <span 
                      className="absolute -inset-1.5 rounded-full bg-red-400/30 animate-pulse pointer-events-none" 
                      aria-hidden="true" 
                    />
                  </>
                )}

                <div 
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all duration-300 shadow-xs ${
                    isConcluido
                      ? "bg-emerald-700 text-white ring-2 ring-emerald-600/30"
                      : isAtivo
                      ? "bg-[#8B0000] text-white ring-3 ring-red-400/50 scale-105"
                      : "bg-white border-2 border-slate-300 text-slate-400"
                  }`}
                  title={`${idx + 1}. ${passo.titulo}`}
                >
                  {isConcluido ? (
                    <Check className="w-5 h-5 text-white stroke-[2.5]" />
                  ) : isAtivo ? (
                    <Sparkles className="w-5 h-5 text-amber-200 animate-spin-slow" />
                  ) : (
                    <IconePadrao className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* Linha conectora entre círculos adjacentes */}
              {!isUltimo && (
                <div className="flex-1 h-0.5 mx-1 relative overflow-hidden bg-slate-200">
                  <div 
                    className={`h-full transition-all duration-500 ${
                      idx < passoAtualIndex
                        ? "w-full bg-emerald-600"
                        : idx === passoAtualIndex && status !== "SUCESSO"
                        ? "w-1/2 bg-red-700 animate-pulse"
                        : "w-0 bg-transparent"
                    }`}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 2. Informação Mínima com Passos Reais Sendo Executados */}
      {passoAtivo && (
        <div className="mt-6 flex flex-col items-center text-center max-w-md animate-in fade-in duration-200">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
            <h4 className="font-extrabold text-sm sm:text-base text-slate-900 tracking-tight">
              {status === "SUCESSO" ? "Carga concluída com sucesso!" : passoAtivo.titulo}
            </h4>
          </div>

          <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-sm">
            {status === "SUCESSO" 
              ? "Todos os registros foram consolidados e persistidos no provedor." 
              : passoAtivo.detalhe || "Aguarde a conclusão da operação..."}
          </p>
        </div>
      )}
    </div>
  );
};
