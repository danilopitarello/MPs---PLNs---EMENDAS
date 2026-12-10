import React, { useState, useEffect } from "react";
import { Info, LogOut, CheckCircle2 } from "lucide-react";

interface ModalAvisoFaseTestesProps {
  aberto: boolean;
  numeroAcesso: number;
  onConfirmar: (naoMostrarNovamente: boolean) => void;
  onSair: () => void;
}

export const ModalAvisoFaseTestes: React.FC<ModalAvisoFaseTestesProps> = ({
  aberto,
  numeroAcesso,
  onConfirmar,
  onSair
}) => {
  // A partir do 3o. acesso deve vir selecionada por default
  const [naoMostrarNovamente, setNaoMostrarNovamente] = useState<boolean>(numeroAcesso >= 3);

  useEffect(() => {
    setNaoMostrarNovamente(numeroAcesso >= 3);
  }, [numeroAcesso, aberto]);

  if (!aberto) return null;

  return (
    <div 
      id="modal-aviso-fase-testes-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none animate-in fade-in duration-200"
    >
      <div 
        id="modal-aviso-fase-testes-card"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800"
      >
        {/* Cabeçalho do Modal */}
        <div className="bg-[#003366] px-6 py-4 flex items-center gap-3 text-white">
          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/20">
            <Info className="w-5 h-5 text-blue-200" />
          </div>
          <div>
            <h3 className="text-base font-bold leading-tight">
              Aviso Importante
            </h3>
            <span className="text-xs text-blue-200">
              Ambiente em Fase de Testes
            </span>
          </div>
        </div>

        {/* Conteúdo Informativo */}
        <div className="p-6 space-y-4">
          <div className="p-4.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm leading-relaxed shadow-2xs">
            <div className="mb-2.5 px-3 py-1.5 rounded-lg bg-blue-100/80 border border-blue-200/80 text-[#003366] font-black text-sm sm:text-base inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#003366] animate-pulse"></span>
              <span>O aplicativo está em fase de testes.</span>
            </div>
            <p className="text-slate-700 text-xs sm:text-sm leading-relaxed">
              As informações atualizadas devem ser obtidas a partir das fontes oficiais. Falhas ou erros podem ser reportados por meio do app acessando <strong>INFORMAÇÕES</strong> no menu.
            </p>
          </div>

          {/* Caixa de Seleção: Não mostrar novamente */}
          <div className="pt-2">
            <label 
              id="label-nao-mostrar-aviso"
              className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-900 select-none"
            >
              <input
                id="checkbox-nao-mostrar-aviso"
                type="checkbox"
                checked={naoMostrarNovamente}
                onChange={(e) => setNaoMostrarNovamente(e.target.checked)}
                className="w-4 h-4 rounded text-[#003366] border-slate-300 focus:ring-[#003366] cursor-pointer"
              />
              <span>Não mostrar esta mensagem novamente</span>
            </label>
            {numeroAcesso >= 3 && (
              <p className="text-[11px] text-slate-500 mt-1 ml-6.5">
                (Opção pré-selecionada para sua comodidade a partir do 3º acesso)
              </p>
            )}
          </div>
        </div>

        {/* Rodapé com Botões Sair e OK */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            id="btn-aviso-testes-sair"
            type="button"
            onClick={onSair}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-slate-500" />
            <span>Sair</span>
          </button>

          <button
            id="btn-aviso-testes-ok"
            type="button"
            onClick={() => onConfirmar(naoMostrarNovamente)}
            className="px-5 py-2.5 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>OK</span>
          </button>
        </div>
      </div>
    </div>
  );
};
