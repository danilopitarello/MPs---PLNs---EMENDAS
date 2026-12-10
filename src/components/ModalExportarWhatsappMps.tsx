import React from "react";
import { PaginaExportarWhatsappMps, PaginaExportarWhatsappMpsProps } from "./PaginaExportarWhatsappMps";

export interface ModalExportarWhatsappMpsProps extends Omit<PaginaExportarWhatsappMpsProps, "onVoltar"> {
  aberto: boolean;
  onFechar: () => void;
}

export const ModalExportarWhatsappMps: React.FC<ModalExportarWhatsappMpsProps> = ({
  aberto,
  onFechar,
  ...props
}) => {
  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-100 overflow-y-auto animate-in fade-in duration-150">
      <PaginaExportarWhatsappMps
        {...props}
        onVoltar={onFechar}
      />
    </div>
  );
};
