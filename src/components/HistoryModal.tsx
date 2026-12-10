import React from "react";
import { ItemHistoricoConsulta } from "../types";
import { 
  History, 
  X, 
  Clock, 
  Database, 
  Calendar, 
  Trash2, 
  ArrowRight, 
  CheckCircle2, 
  Layers,
  FileSpreadsheet,
  RefreshCw
} from "lucide-react";

interface HistoryModalProps {
  aberto: boolean;
  onFechar: () => void;
  historico: ItemHistoricoConsulta[];
  onCarregarConsulta: (item: ItemHistoricoConsulta) => void;
  onDeletarItem: (id: string, e: React.MouseEvent) => void;
  onLimparHistorico: () => void;
  onNovaConsulta: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  aberto,
  onFechar,
  historico,
  onCarregarConsulta,
  onDeletarItem,
  onLimparHistorico,
  onNovaConsulta
}) => {
  if (!aberto) return null;

  const formatBRL = (val: number) => {
    if (val >= 1e9) {
      return `R$ ${(val / 1e9).toFixed(2)} bi`;
    }
    if (val >= 1e6) {
      return `R$ ${(val / 1e6).toFixed(2)} mi`;
    }
    return `R$ ${(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div 
      id="modal-historico-consultas-overlay"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onFechar}
    >
      <div 
        id="modal-historico-consultas-card"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-[#003366] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <History className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Histórico de Consultas às APIs Oficiais
                <span className="text-xs bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded-full font-semibold">
                  {historico.length} {historico.length === 1 ? 'consulta salva' : 'consultas salvas'}
                </span>
              </h2>
              <p className="text-xs text-blue-100/80">
                Registro detalhado de cada consulta executada contra as APIs do Senado Federal e Bases Orçamentárias Oficiais
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-historico"
            onClick={onFechar}
            className="text-white/70 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer"
            title="Fechar histórico"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {historico.length === 0 ? (
            <div className="text-center py-12 px-4 bg-slate-50 border border-slate-200 rounded-xl">
              <Clock className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">Nenhuma consulta no histórico</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                Ao abrir o app a base ativa inicia vazia. Realize uma consulta às APIs oficiais para carregar as Medidas Provisórias e registrá-la neste histórico.
              </p>
              <button
                onClick={() => {
                  onFechar();
                  onNovaConsulta();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Consultar APIs Oficiais Agora</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {historico.map((item, index) => (
                <div 
                  key={item.id}
                  id={`item-historico-${item.id}`}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50/80 transition shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#003366]" />
                        {item.dataHora}
                      </span>
                      <span className="text-[10px] font-extrabold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-md">
                        Exercício(s): {item.anosConsultados.join(", ")}
                      </span>
                      {item.incluirReabertas && (
                        <span className="text-[10px] font-bold bg-purple-100 text-purple-900 px-2 py-0.5 rounded-md">
                          Com Reaberturas
                        </span>
                      )}
                      {index === 0 && (
                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-md">
                          Mais Recente
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-[10px] font-medium text-slate-500 block">Medidas Provisórias</span>
                        <span className="text-xs font-bold text-slate-900">{item.totalMedidas} MPs</span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-[10px] font-medium text-slate-500 block">Dotação Total</span>
                        <span className="text-xs font-bold text-blue-900">{formatBRL(item.dotacaoTotal)}</span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-[10px] font-medium text-slate-500 block">Empenhado Total</span>
                        <span className="text-xs font-bold text-emerald-900">{formatBRL(item.empenhadoTotal)} ({item.percentualEmpenhadoMedio.toFixed(1)}%)</span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-[10px] font-medium text-slate-500 block">Pago Total</span>
                        <span className="text-xs font-bold text-indigo-900">{formatBRL(item.pagoTotal)}</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                      <div className="flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>{item.apisConsultadas?.join(" • ") || (item.tipoOrigem === 'UPLOAD_CSV' ? 'Arquivo CSV Orçamentário' : 'APIs do Senado e Execução Federal')}</span>
                      </div>
                      {item.totalLinhasSiop > 0 && (
                        <div className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Layers className="w-3 h-3 text-indigo-600 shrink-0" />
                          <span>{item.totalLinhasSiop} linhas brutas de POs/PIs (todas as visões salvas)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <button
                      id={`btn-carregar-historico-${item.id}`}
                      onClick={() => {
                        onCarregarConsulta(item);
                        onFechar();
                      }}
                      className="px-3 py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-lg font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                      title="Visualizar e carregar esta consulta em todas as suas visões e dimensões"
                    >
                      <span>Visualizar Consulta</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      id={`btn-deletar-item-historico-${item.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletarItem(item.id, e);
                      }}
                      className="p-2 text-slate-400 hover:text-red-900 hover:bg-red-50 border border-slate-200 hover:border-red-300 rounded-lg transition cursor-pointer"
                      title="Excluir esta consulta individualmente do histórico"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          {historico.length > 0 ? (
            <button
              id="btn-limpar-todo-historico"
              onClick={onLimparHistorico}
              className="text-red-700 hover:text-red-900 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar Histórico de Consultas</span>
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={onFechar}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
