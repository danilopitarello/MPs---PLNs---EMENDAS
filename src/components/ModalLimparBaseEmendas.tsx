import React from "react";
import { Trash2, AlertTriangle, X } from "lucide-react";

export interface ModalLimparBaseEmendasProps {
  aberto: boolean;
  onFechar: () => void;
  onConfirmar: () => void;
  carregando?: boolean;
}

export const ModalLimparBaseEmendas: React.FC<ModalLimparBaseEmendasProps> = ({
  aberto,
  onFechar,
  onConfirmar,
  carregando = false
}) => {
  if (!aberto) return null;

  return (
    <div 
      id="modal-limpar-base-emendas-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div 
        id="modal-limpar-base-emendas-container"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col"
      >
        <div className="bg-rose-50 px-5 py-4 border-b border-rose-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-xs">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-rose-950 uppercase tracking-wide">
                Limpar Base de Dados
              </h3>
              <p className="text-[11px] text-rose-700 font-medium">
                Módulo de Emendas Parlamentares
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            disabled={carregando}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-rose-100/60 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-start gap-3 text-slate-700 text-xs leading-relaxed">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <p>
              Esta ação limpará o cache local e os dados carregados em memória do módulo de 
              <strong> Emendas Parlamentares</strong>. Você poderá recarregar a base oficial a qualquer momento 
              clicando em <strong>Atualizar Base</strong> ou <strong>Consultar</strong>.
            </p>
          </div>
          <p className="text-[11px] text-slate-500 font-medium bg-slate-50 p-2.5 rounded-lg border border-slate-200">
            Deseja prosseguir com a limpeza da base de dados?
          </p>
        </div>

        <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onFechar}
            disabled={carregando}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wide bg-rose-600 hover:bg-rose-700 text-white shadow-xs hover:shadow-sm disabled:opacity-50 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpar Base</span>
          </button>
        </div>
      </div>
    </div>
  );
};
