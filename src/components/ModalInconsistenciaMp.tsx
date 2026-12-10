import React from "react";
import { createPortal } from "react-dom";
import { 
  ShieldAlert, 
  X, 
  ArrowLeft, 
  Flag, 
  AlertCircle, 
  ChevronRight,
  RefreshCw
} from "lucide-react";
import { ResultadoConsistenciaMp, InconsistenciaMp } from "../utils/mpValidadorConsistencia";

interface ModalInconsistenciaMpProps {
  aberto: boolean;
  onFechar: () => void;
  resultado?: ResultadoConsistenciaMp | null;
  inconsistencias?: InconsistenciaMp[];
  anoExercicio?: number;
  onIrParaTelaInicial: () => void;
  onIrParaAreaAlertas: () => void;
  onSincronizarOnline?: () => void;
}

export const ModalInconsistenciaMp: React.FC<ModalInconsistenciaMpProps> = ({
  aberto,
  onFechar,
  resultado,
  inconsistencias = [],
  anoExercicio = 2026,
  onIrParaTelaInicial,
  onIrParaAreaAlertas,
  onSincronizarOnline
}) => {
  if (!aberto || typeof document === "undefined") return null;

  const listaInconsistencias = (resultado?.inconsistencias && resultado.inconsistencias.length > 0)
    ? resultado.inconsistencias
    : (inconsistencias && inconsistencias.length > 0 ? inconsistencias : []);

  const anoEfetivo = resultado?.anoExercicio || anoExercicio || 2026;
  const totalInconsistencias = resultado?.totalInconsistencias ?? (listaInconsistencias.length || 1);
  const totalCriticas = resultado?.totalCriticas ?? (listaInconsistencias.filter(i => i.severidade === "CRITICA").length || totalInconsistencias);

  const itensExibicao: InconsistenciaMp[] = listaInconsistencias.length > 0 ? listaInconsistencias : [
    {
      id: `inc-mp-bloqueio-${anoEfetivo}`,
      tipo: "DIVERGENCIA_ONLINE_SIOP_SENADO",
      regra: "INTEGRIDADE_BASES_OFICIAIS_MPS",
      titulo: "Inconsistência de Dados de Medidas Provisórias",
      descricao: `A checagem prévia identificou inconsistências entre as bases do SIOP e do Senado Federal para o exercício ${anoEfetivo}. Os dados foram bloqueados preventivamente.`,
      severidade: "CRITICA",
      dataHora: new Date().toLocaleTimeString("pt-BR")
    }
  ];

  return createPortal(
    <div 
      id="modal-inconsistencia-mp-backdrop"
      className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onFechar}
    >
      <div 
        id="modal-inconsistencia-mp-card"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-red-800 overflow-hidden flex flex-col max-h-[90vh] my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="titulo-inconsistencia-mp"
      >
        {/* Cabeçalho Vermelho Carmesim de Alerta Crítico */}
        <div className="py-3.5 px-4 sm:px-6 bg-gradient-to-r from-red-900 via-red-950 to-red-900 text-white flex items-center justify-between border-b border-red-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-white shadow-inner shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="titulo-inconsistencia-mp" className="font-black text-sm sm:text-base tracking-tight text-white uppercase">
                  Inconsistência de Dados - Medidas Provisórias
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
            id="btn-fechar-modal-inconsistencia-mp"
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-red-950 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-900"></span>
                      {inc.titulo}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-900/10 text-red-900 border border-red-200">
                      {inc.regra}
                    </span>
                  </div>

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

          {/* Explicação da Cláusula Pétrea e Integridade */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
            <p className="font-bold text-slate-800">
              Diretriz Inviolável de Fidelidade aos Dados Oficiais
            </p>
            <p className="leading-relaxed">
              As informações de dotação, empenho, liquidação e pagamento devem provir estritamente das fontes oficiais do Orçamento da União e das APIs abertas do Congresso Nacional. É estritamente vedada a exibição de simulações, valores aproximados ou dados desatualizados.
            </p>
          </div>

        </div>

        {/* Rodapé com Ações */}
        <div className="py-3 px-4 sm:px-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <button
            id="btn-modal-inconsistencia-mp-voltar-inicio"
            onClick={onIrParaTelaInicial}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Início</span>
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onSincronizarOnline && (
              <button
                id="btn-modal-inconsistencia-mp-sincronizar"
                onClick={onSincronizarOnline}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sincronizar Dados</span>
              </button>
            )}

            <button
              id="btn-modal-inconsistencia-mp-ver-alertas"
              onClick={onIrParaAreaAlertas}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-900 hover:bg-red-950 border border-red-950 text-white font-bold text-xs transition cursor-pointer shadow-xs"
            >
              <span>Ver na Área de Alertas</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};
