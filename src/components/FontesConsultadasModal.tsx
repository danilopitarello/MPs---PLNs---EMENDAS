import React from "react";
import { 
  Database, 
  X, 
  Building2, 
  ShieldCheck, 
  ExternalLink, 
  Send
} from "lucide-react";

interface FontesConsultadasModalProps {
  aberto: boolean;
  onFechar: () => void;
}

export const FontesConsultadasModal: React.FC<FontesConsultadasModalProps> = ({
  aberto,
  onFechar
}) => {
  if (!aberto) return null;

  return (
    <div 
      id="modal-fontes-consultadas-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150 overflow-y-auto"
      onClick={onFechar}
    >
      <div 
        id="modal-fontes-consultadas-card"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] z-50 animate-in zoom-in-95 duration-150 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-[#003366] text-white px-5 py-4 flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shadow-inner text-emerald-300">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-white">
                Fontes Consultadas
              </h2>
              <p className="text-xs text-blue-100 font-medium">
                As informações sobre empenhos de Emendas e MPs são retiradas do SIOP.
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-fontes"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo Conciso e Direto */}
        <div className="p-5 overflow-y-auto space-y-3.5 flex-1 text-slate-800">
          
          {/* SIOP */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shrink-0">
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                SIOP — Sistema Integrado de Planejamento e Orçamento
              </span>
            </div>
            <a
              href="https://www.siop.planejamento.gov.br/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#003366] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition shrink-0"
            >
              <span>Acessar</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Congresso Nacional */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-blue-300" />
              </div>
              <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Congresso Nacional (Senado & Câmara)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://legis.senado.leg.br/dadosabertos/docs/ui/index.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#003366] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition"
              >
                <span>Senado</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://dadosabertos.camara.leg.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition"
              >
                <span>Câmara</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Transferegov.br */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-700 text-white flex items-center justify-center shrink-0">
                <Send className="w-4 h-4 text-purple-200" />
              </div>
              <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Transferegov.br
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://api-publica.transferegov.gestao.gov.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-purple-800 bg-white hover:bg-purple-50 border border-purple-200 rounded-lg transition"
              >
                <span>API</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.transferegov.sistema.gov.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#003366] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition"
              >
                <span>Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Portal da Transparência & Tesouro Nacional */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
              </div>
              <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Portal da Transparência & Tesouro Nacional
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://portaldatransparencia.gov.br/download-de-dados/orcamento-despesa"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-lg transition"
              >
                <span>Orçamento</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.tesourotransparente.gov.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#003366] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition"
              >
                <span>Tesouro</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

        </div>

        {/* Rodapé */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-end shrink-0">
          <button
            id="btn-fechar-fontes-footer"
            onClick={onFechar}
            className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
