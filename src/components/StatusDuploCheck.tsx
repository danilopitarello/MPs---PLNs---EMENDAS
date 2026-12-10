import React, { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { calcularStatusDuploCheck } from "../utils/periodoAtualizacaoUtils";

export interface StatusDuploCheckProps {
  timestamp?: number | null;
  id?: string;
  className?: string;
}

/**
 * Componente que renderiza os dois ícones ✔️✔️ de status da base de dados:
 * 1. Base NÃO atualizada no dia ainda: ✔️✔️ ambos em vermelho piscando suavemente.
 * 2. Base atualizada no dia, mas NÃO nos últimos 15 min: primeiro ✔️ verde e segundo ✔️ cinza.
 * 3. Base atualizada no dia E há menos de 15 minutos: ambos ✔️✔️ verdes.
 */
export const StatusDuploCheck: React.FC<StatusDuploCheckProps> = ({
  timestamp,
  id,
  className = ""
}) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    // Reavalia o status a cada 30 segundos para atualizar transições de 15 minutos em tempo real
    const timer = setInterval(() => {
      setTick(t => t + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const status = calcularStatusDuploCheck(timestamp);

  const cor1 = status.corIcone1 === "VERDE" ? "text-emerald-600" : "text-red-900";
  const cor2 =
    status.corIcone2 === "VERDE"
      ? "text-emerald-600"
      : status.corIcone2 === "CINZA"
      ? "text-slate-400"
      : "text-red-900";

  return (
    <span
      id={id}
      className={`inline-flex items-center gap-0.5 ml-0.5 select-none ${status.piscando ? "animate-pulse" : ""} ${className}`}
      title={status.tooltip}
      aria-label={status.tooltip}
    >
      <Check className={`w-3 h-3 shrink-0 stroke-[2.5] ${cor1}`} />
      <Check className={`w-3 h-3 shrink-0 stroke-[2.5] ${cor2}`} />
    </span>
  );
};
