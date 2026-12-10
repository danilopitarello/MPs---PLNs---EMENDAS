import React, { useState } from "react";
import { X, RotateCcw, Loader2 } from "lucide-react";

export interface ModalAtualizacaoInicialProps {
  aberto: boolean;
  onConfirmar: (selecionadas: { mps: boolean; emendas: boolean }) => void | Promise<void>;
  onProsseguirSemAtualizar: () => void;
  mpsDesatualizada?: boolean;
  emendasDesatualizada?: boolean;
  tempoDecorridoMps?: string;
  tempoDecorridoEmendas?: string;
  carregando?: boolean;
}

export const ModalAtualizacaoInicial: React.FC<ModalAtualizacaoInicialProps> = ({
  aberto,
  onConfirmar,
  onProsseguirSemAtualizar,
  mpsDesatualizada = true,
  emendasDesatualizada = true,
  carregando = false
}) => {
  // Caixas de seleção ativadas para as bases que falharam/precisam de atualização
  const [atualizarEmendas, setAtualizarEmendas] = useState<boolean>(emendasDesatualizada);
  const [atualizarMps, setAtualizarMps] = useState<boolean>(mpsDesatualizada);

  if (!aberto) return null;

  const total = (mpsDesatualizada ? 1 : 0) + (emendasDesatualizada ? 1 : 0);
  const textoBases = total > 1 ? "as bases de dados" : "a base de dados";

  const handleConfirmar = () => {
    onConfirmar({
      mps: atualizarMps,
      emendas: atualizarEmendas
    });
  };

  return (
    <div
      id="modal-atualizacao-inicial-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        id="modal-atualizacao-inicial-card"
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
      >
        {/* Cabeçalho no padrão oficial do app (#003366) */}
        <div className="bg-[#003366] text-white px-4 py-3 flex items-center justify-between border-b border-[#002244]">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Atualização Automática das Bases
            </h3>
          </div>
          <button
            type="button"
            onClick={onProsseguirSemAtualizar}
            disabled={carregando}
            className="text-white/70 hover:text-white p-1 rounded transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo direto e minimalista */}
        <div className="p-4 space-y-3.5">
          <p className="text-xs text-slate-700 leading-relaxed">
            Não foi possível atualizar automaticamente {textoBases} em segundo plano. Deseja tentar sincronizar novamente antes de prosseguir?
          </p>

          <div className="space-y-2 pt-1">
            {emendasDesatualizada && (
              <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={atualizarEmendas}
                  onChange={(e) => setAtualizarEmendas(e.target.checked)}
                  className="w-4 h-4 rounded text-[#003366] focus:ring-[#003366] border-slate-300 cursor-pointer"
                />
                <span>Emendas Parlamentares</span>
              </label>
            )}

            {mpsDesatualizada && (
              <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={atualizarMps}
                  onChange={(e) => setAtualizarMps(e.target.checked)}
                  className="w-4 h-4 rounded text-[#003366] focus:ring-[#003366] border-slate-300 cursor-pointer"
                />
                <span>Medidas Provisórias</span>
              </label>
            )}
          </div>
        </div>

        {/* Rodapé com botões de ação */}
        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onProsseguirSemAtualizar}
            disabled={carregando}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Prosseguir sem Atualizar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={carregando || (!atualizarMps && !atualizarEmendas)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#003366] hover:bg-[#002244] transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
          >
            {carregando && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Tentar Novamente</span>
          </button>
        </div>
      </div>
    </div>
  );
};
