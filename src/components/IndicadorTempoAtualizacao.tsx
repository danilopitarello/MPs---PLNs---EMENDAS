import React, { useState, useEffect } from "react";
import { RotateCw } from "lucide-react";
import { formatarTempoDecorridoBase } from "../utils/periodoAtualizacaoUtils";

export interface IndicadorTempoAtualizacaoProps {
  timestamp?: number | null;
  id?: string;
  className?: string;
}

/**
 * Componente que exibe há quanto tempo a base de dados foi atualizada:
 * - Sem badge (sem moldura/fundo)
 * - Ícone de atualizar (RotateCw) com sombra preta
 * - Menos de 15 minutos: ícone verde com sombra preta
 * - Mais de 15 minutos e menos de 12 horas: ícone amarelo dourado com sombra preta
 * - 12 horas ou mais: ícone vermelho com sombra preta
 * - Mensagem descritiva: "Há X minutos", "Há X horas", "Há X dias"
 */
export const IndicadorTempoAtualizacao: React.FC<IndicadorTempoAtualizacaoProps> = ({
  timestamp,
  id,
  className = ""
}) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    // Atualiza a cada 30 segundos para refletir a passagem do tempo
    const interval = setInterval(() => {
      setTick(t => t + 1);
    }, 30000);

    const handleUpdate = () => setTick(t => t + 1);
    window.addEventListener("atualizacao_mps_timestamp", handleUpdate);
    window.addEventListener("atualizacao_emendas_timestamp", handleUpdate);
    window.addEventListener("atualizacao_plns_timestamp", handleUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener("atualizacao_mps_timestamp", handleUpdate);
      window.removeEventListener("atualizacao_emendas_timestamp", handleUpdate);
      window.removeEventListener("atualizacao_plns_timestamp", handleUpdate);
    };
  }, []);

  const { texto, corIcone } = formatarTempoDecorridoBase(timestamp);

  // Determina as cores e filtros de sombra preta
  let corClasse = "text-emerald-500";
  if (corIcone === "AMARELO_DOURADO") {
    corClasse = "text-amber-500";
  } else if (corIcone === "VERMELHO") {
    corClasse = "text-red-900";
  }

  return (
    <div
      id={id}
      className={`inline-flex items-center gap-1.5 select-none ${className}`}
      title={`Base atualizada: ${texto}`}
    >
      <RotateCw
        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 stroke-[2.2] ${corClasse}`}
        style={{
          filter: "drop-shadow(0px 1px 1px rgba(0, 0, 0, 0.9)) drop-shadow(0px 0px 1px rgba(0, 0, 0, 0.7))"
        }}
        aria-hidden="true"
      />
      <span className="text-[10px] xs:text-[11px] sm:text-xs font-semibold text-slate-700 leading-none">
        {texto}
      </span>
    </div>
  );
};
