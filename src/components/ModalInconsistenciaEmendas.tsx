import React from "react";
import { createPortal } from "react-dom";
import { 
  ShieldAlert, 
  X, 
  ArrowLeft, 
  Flag, 
  AlertCircle
} from "lucide-react";
import { ResultadoConsistenciaEmendas, InconsistenciaEmenda } from "../utils/emendasValidadorConsistencia";

interface ModalInconsistenciaEmendasProps {
  aberto: boolean;
  onFechar: () => void;
  resultado?: ResultadoConsistenciaEmendas | null;
  inconsistencias?: InconsistenciaEmenda[];
  anoExercicio?: number;
  onIrParaTelaInicial: () => void;
  onIrParaAreaAlertas: () => void;
}

export const ModalInconsistenciaEmendas: React.FC<ModalInconsistenciaEmendasProps> = ({
  aberto,
  onFechar,
  resultado,
  inconsistencias = [],
  anoExercicio = 2026,
  onIrParaTelaInicial,
  onIrParaAreaAlertas
}) => {
  if (!aberto || typeof document === "undefined") return null;

  // Lista efetiva de inconsistências: usa resultado se disponível, ou inconsistencias como fallback
  const listaInconsistencias = (resultado?.inconsistencias && resultado.inconsistencias.length > 0)
    ? resultado.inconsistencias
    : (inconsistencias && inconsistencias.length > 0 ? inconsistencias : []);

  const anoEfetivo = resultado?.anoExercicio || anoExercicio || 2026;
  const totalInconsistencias = resultado?.totalInconsistencias ?? (listaInconsistencias.length || 1);
  const totalCriticas = resultado?.totalCriticas ?? (listaInconsistencias.filter(i => i.severidade === "CRITICA").length || totalInconsistencias);

  // Se não houver itens específicos na lista, cria um item explicativo com base no bloqueio detectado
  const itensExibicao: InconsistenciaEmenda[] = listaInconsistencias.length > 0 ? listaInconsistencias : [
    {
      id: `inc-bloqueio-previo-${anoEfetivo}`,
      tipo: "VALORES_ZERADOS",
      regra: "BLOQUEIO_PREVENTIVO_ORCAMENTARIO",
      titulo: "Inconsistência de Integridade Orçamentária",
      descricao: `A checagem prévia identificou inconsistência orçamentária nos dados do exercício ${anoEfetivo}. A apresentação dos dados na tabela foi suspensa preventivamente para resguardar a integridade das informações fiscais e os erros foram arquivados na Área de Alertas.`,
      severidade: "CRITICA",
      dataHora: new Date().toLocaleTimeString("pt-BR")
    }
  ];

  return createPortal(
    <div 
      id="modal-inconsistencia-emendas-backdrop"
      className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onFechar}
    >
      <div 
        id="modal-inconsistencia-emendas-card"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-red-800 overflow-hidden flex flex-col max-h-[90vh] my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="titulo-inconsistencia-emendas"
      >
        {/* Cabeçalho Vermelho Carmesim de Alerta Crítico */}
        <div className="py-3.5 px-4 sm:px-6 bg-gradient-to-r from-red-900 via-red-950 to-red-900 text-white flex items-center justify-between border-b border-red-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-white shadow-inner shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="titulo-inconsistencia-emendas" className="font-black text-sm sm:text-base tracking-tight text-white uppercase">
                  Inconsistência de Dados Detectada
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-950/80 text-red-200 border border-red-800/40">
                  BLOQUEIO PRÉVIO
                </span>
              </div>
              <p className="text-[11px] text-red-100 font-medium">
                Auditoria de integridade orçamentária vetou a apresentação dos dados
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-inconsistencia"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          
          {/* Banner de Aviso e Orientação */}
          <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-start gap-3">
            <div className="p-1.5 bg-red-900/10 rounded-lg text-red-900 shrink-0 mt-0.5">
              <Flag className="w-5 h-5 text-red-900 fill-red-900" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-bold text-red-950">
                Apresentação suspensa preventivamente
              </p>
              <p className="text-red-900 leading-relaxed">
                Os dados retornados na consulta do exercício <strong>{anoEfetivo}</strong> apresentaram inconsistências orçamentárias ou ausência de dados válidos. Por diretriz de conformidade legal, <strong>os dados não foram apresentados na tabela</strong> e o sistema retornou à <strong>tela inicial</strong>.
              </p>
              <p className="text-red-900 font-semibold text-[11px] pt-1">
                Uma Flag Vermelha foi ativada no grid do módulo e as inconsistências foram registradas como Alerta de Erro na Área de Alertas.
              </p>
            </div>
          </div>

          {/* Resumo Quantitativo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Inconsistências</div>
              <div className="text-lg font-black text-red-900">{totalInconsistencias}</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-bold text-red-900 uppercase">Gravidade</div>
              <div className="text-lg font-black text-red-900">{totalCriticas > 0 ? "Crítica" : "Alerta"}</div>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Ação Tomada</div>
              <div className="text-xs font-bold text-slate-800 mt-1">Bloqueio & Tela Inicial</div>
            </div>
          </div>

          {/* Lista das Inconsistências Detectadas */}
          <div className="space-y-2.5">
            <div className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-900" />
              <span>Detalhamento das Regras Violadas ({itensExibicao.length})</span>
            </div>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {itensExibicao.map((inc, index) => (
                <div 
                  key={inc.id || index}
                  className="bg-white border border-red-200 rounded-xl p-3 shadow-2xs space-y-1.5 hover:border-red-300 transition"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-xs text-red-950 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${inc.severidade === "CRITICA" ? "bg-red-900" : "bg-amber-500"}`}></span>
                      {inc.titulo}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-900/10 text-red-900 border border-red-200">
                      {inc.regra}
                    </span>
                  </div>

                  {inc.parlamentar && (
                    <div className="text-[11px] text-slate-700 font-semibold flex items-center gap-1.5">
                      <span>Autor / Parlamentar:</span>
                      <span className="text-[#003366] font-bold">{inc.parlamentar}</span>
                      {inc.casa && <span className="text-slate-400">({inc.casa}{inc.partido ? ` - ${inc.partido}` : ''})</span>}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {inc.descricao}
                  </p>

                  {(inc.valorEncontrado !== undefined || inc.valorEsperado !== undefined) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] pt-1 bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono">
                      {inc.valorEncontrado !== undefined && (
                        <div>
                          <span className="text-slate-400">Valor Encontrado:</span>{" "}
                          <span className="font-bold text-red-700">{String(inc.valorEncontrado)}</span>
                        </div>
                      )}
                      {inc.valorEsperado !== undefined && (
                        <div>
                          <span className="text-slate-400">Regra / Esperado:</span>{" "}
                          <span className="font-bold text-emerald-700">{String(inc.valorEsperado)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Rodapé com Botões de Ação Claros */}
        <div className="py-3 px-4 sm:px-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-slate-500 font-medium text-center sm:text-left">
            Retorno automático à tela inicial aplicado.
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              id="btn-ir-area-alertas-inconsistencia"
              type="button"
              onClick={() => {
                onFechar();
                onIrParaAreaAlertas();
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-red-900 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition cursor-pointer shadow-2xs"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-red-900" />
              <span>Ver na Área de Alertas</span>
            </button>

            <button
              id="btn-confirmar-voltar-inicio-inconsistencia"
              type="button"
              onClick={() => {
                onFechar();
                onIrParaTelaInicial();
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-[#003366] hover:bg-[#002244] rounded-xl transition cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ir para Tela Inicial</span>
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};
