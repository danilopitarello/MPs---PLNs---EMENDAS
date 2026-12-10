import React from "react";
import { X, Download, FileText } from "lucide-react";

export interface ConfirmDownloadModalProps {
  aberto: boolean;
  tipoDocumento: string; // e.g. "avulso inicial da matéria", "relatório legislativo", "nota informativa"
  numeroPln: string; // e.g. "28/2024"
  url: string;
  onFechar: () => void;
  onConfirmar?: () => void;
}

export const ConfirmDownloadModal: React.FC<ConfirmDownloadModalProps> = ({
  aberto,
  tipoDocumento,
  numeroPln,
  url,
  onFechar,
  onConfirmar
}) => {
  if (!aberto) return null;

  const handleConfirmar = () => {
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    if (onConfirmar) {
      onConfirmar();
    }
    onFechar();
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        className="bg-white text-slate-800 w-full max-w-md rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header #003366 */}
        <div className="bg-[#003366] text-white px-4 py-3 flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-amber-300" />
            <h3 className="font-bold text-sm text-white">Confirmação de Download</h3>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3 bg-white">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-full bg-blue-50 text-[#003366] shrink-0 border border-blue-100">
              <FileText className="w-5 h-5 text-[#003366]" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                Realizar o download do arquivo <span className="font-bold text-[#003366]">{tipoDocumento}</span> do <span className="font-bold text-[#003366]">PLN {numeroPln}</span>?
              </p>
              <p className="text-[11px] text-slate-500">
                O arquivo oficial será aberto em uma nova aba do navegador.
              </p>
            </div>
          </div>
        </div>

        {/* Footer with Fechar and Sim */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-2 text-xs font-bold rounded-lg text-slate-700 bg-slate-200 hover:bg-slate-300 transition cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            className="px-4 py-2 text-xs font-bold rounded-lg text-white bg-[#003366] hover:bg-[#002244] active:scale-95 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sim</span>
          </button>
        </div>
      </div>
    </div>
  );
};
