import React from "react";
import { ChevronRight } from "lucide-react";
import { CongressIcon } from "../icons/CongressIcon";
import { IndicadorTempoAtualizacao } from "../IndicadorTempoAtualizacao";
import { obterUltimaAtualizacaoPlns } from "../../utils/periodoAtualizacaoUtils";

export interface PLNControlGridProps {
  onConsultar: () => void;
  moduloIniciado?: boolean;
  telaInicial?: boolean;
  onIniciar?: () => void;
  children?: React.ReactNode;
}

export const PLNControlGrid: React.FC<PLNControlGridProps> = ({
  onConsultar,
  moduloIniciado = false,
  telaInicial = false,
  onIniciar,
  children
}) => {
  const isCardAcesso = telaInicial || !moduloIniciado;

  return (
    <div id="secao-modulo-pln" className={`w-full ${telaInicial ? "mb-6" : "mb-2.5"}`}>
      {/* GRID DO TÍTULO DO MÓDULO (Card independente idêntico ao módulo de MPs) */}
      <div
        id="grid-titulo-modulo-pln"
        aria-label="Título do Módulo de Projetos de Lei do Congresso Nacional (PLN)"
        role={isCardAcesso ? "button" : undefined}
        tabIndex={isCardAcesso ? 0 : undefined}
        onClick={isCardAcesso ? (onIniciar || onConsultar) : undefined}
        onKeyDown={
          isCardAcesso
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (onIniciar) onIniciar();
                  else onConsultar();
                }
              }
            : undefined
        }
        className={`bg-white border border-slate-200/90 rounded-2xl ${
          isCardAcesso
            ? "shadow-xs hover:shadow-md hover:border-[#003366] hover:ring-2 hover:ring-[#003366]/20 group active:scale-[0.99] select-none p-3.5 sm:p-4 cursor-pointer"
            : "shadow-xs px-2.5 sm:px-4 py-2 sm:py-2.5"
        } transition flex items-center justify-between gap-2 sm:gap-3`}
      >
        {/* Bloco Esquerdo: Ícone, Título e Indicador de Tempo de Atualização */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
          <div
            className={`${
              isCardAcesso
                ? "w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#003366] text-white border border-[#002244] shadow-xs"
                : "w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#003366]/10 text-[#003366] border border-[#003366]/20"
            } flex items-center justify-center shrink-0 transition-all`}
          >
            <CongressIcon
              className={`${
                isCardAcesso
                  ? "w-5 h-5 sm:w-6 sm:h-6 text-amber-400"
                  : "w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#003366]"
              } transition-all`}
            />
          </div>

          <div className="min-w-0 flex flex-col justify-center">
            <h2 className="text-xl sm:text-2xl md:text-2xl font-black text-[#003366] tracking-normal truncate">
              PLNs
            </h2>

            {/* Tempo Decorrido Desde a Última Atualização */}
            <div className="flex items-center gap-1.5 text-slate-500 mt-0.5 flex-wrap">
              <IndicadorTempoAtualizacao
                timestamp={obterUltimaAtualizacaoPlns()}
                id="indicador-tempo-atualizacao-plns-grid"
              />
            </div>
          </div>
        </div>

        {/* Na tela inicial, exibe o botão Acessar em largura fixa */}
        {isCardAcesso && (
          <div className="shrink-0 flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-white bg-[#003366] group-hover:bg-[#002244] ml-auto px-3 sm:px-3.5 py-2 rounded-xl border border-[#002244] shadow-xs group-hover:translate-x-0.5 transition-all">
            <span>Acessar</span>
            <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
          </div>
        )}
      </div>

      {/* Conteúdo Dinâmico (Painel Consolidado com BUSCA e Tabela de PLNs) */}
      {children}
    </div>
  );
};
