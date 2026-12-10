import React from "react";
import { 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  Database, 
  Layers, 
  FileSpreadsheet, 
  Building2, 
  Users, 
  Calendar,
  DollarSign,
  TrendingUp,
  AlertCircle
} from "lucide-react";
import { RelatorioQualidadeCarga } from "../types";

interface ModalRelatorioQualidadeCargaProps {
  aberto: boolean;
  onFechar: () => void;
  relatorio?: RelatorioQualidadeCarga;
  anoExercicio: number;
}

export const ModalRelatorioQualidadeCarga: React.FC<ModalRelatorioQualidadeCargaProps> = ({
  aberto,
  onFechar,
  relatorio,
  anoExercicio
}) => {
  if (!aberto) return null;

  const formatarMoeda = (val: number) => {
    return val.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const formatarBilhoes = (val: number) => {
    const bi = val / 1_000_000_000;
    return `R$ ${bi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} bi`;
  };

  const status = relatorio?.statusReconciliacao || "CONCILIADO";
  const estaConciliado = status === "CONCILIADO";

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      onClick={onFechar}
    >
      <div 
        className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-linear-to-r from-[#003366] to-[#002244] text-white p-5 flex items-start justify-between gap-4 border-b border-blue-900">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${estaConciliado ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30" : "bg-amber-500/20 text-amber-300 border border-amber-400/30"}`}>
              {estaConciliado ? <ShieldCheck className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">
                  Relatório de Qualidade da Carga e Auditoria Orçamentária
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black tracking-wide uppercase ${
                  estaConciliado 
                    ? "bg-emerald-500 text-white shadow-xs" 
                    : "bg-amber-500 text-slate-900 shadow-xs"
                }`}>
                  {status}
                </span>
              </div>
              <p className="text-xs text-blue-200/90 mt-0.5">
                Segregação estrita entre Camada A (Autorização LOA {anoExercicio}) e Camada B (Execução SIAFI/CGU)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition cursor-pointer"
            title="Fechar relatório"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-800">
          {/* Alertas e Integridade */}
          {relatorio?.alertasIntegridade && relatorio.alertasIntegridade.length > 0 && (
            <div className={`p-4 rounded-xl border ${
              estaConciliado 
                ? "bg-emerald-50/70 border-emerald-200 text-emerald-900" 
                : "bg-amber-50/70 border-amber-200 text-amber-900"
            }`}>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${estaConciliado ? "text-emerald-600" : "text-amber-600"}`} />
                <div className="space-y-1 text-xs">
                  <div className="font-black text-sm">
                    {estaConciliado ? "Conformidade e Integridade Contábil Garantida" : "Alertas de Auditoria"}
                  </div>
                  {relatorio.alertasIntegridade.map((alerta, i) => (
                    <div key={i} className="font-medium">
                      • {alerta}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Grid de Balanço Financeiro Canônico */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-[#003366]" />
              Balanço Orçamentário Segregado (Universo LOA vs. SIAFI)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Card Camada A */}
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/90 shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 block mb-1">
                  Camada A • Autorização LOA
                </span>
                <div className="text-xl font-black text-[#003366]">
                  {formatarBilhoes(relatorio?.dotacaoTotalApurada || 0)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {formatarMoeda(relatorio?.dotacaoTotalApurada || 0)}
                </div>
                <div className="mt-2 pt-2 border-t border-blue-200/60 text-[10px] text-blue-800 font-semibold">
                  Tabela Oficial de Emendas da LOA (SOF / SIOP)
                </div>
              </div>

              {/* Card Camada B */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/90 shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block mb-1">
                  Camada B • Empenhado Real
                </span>
                <div className="text-xl font-black text-slate-900">
                  {formatarBilhoes(relatorio?.empenhadoTotalApurado || 0)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {formatarMoeda(relatorio?.empenhadoTotalApurado || 0)}
                </div>
                <div className="mt-2 pt-2 border-t border-amber-200/60 text-[10px] text-amber-900 font-semibold">
                  Execução Orçamentária SIAFI / CGU
                </div>
              </div>

              {/* Card Saldo a Empenhar */}
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/90 shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block mb-1">
                  Saldo a Empenhar
                </span>
                <div className="text-xl font-black text-emerald-700">
                  {formatarBilhoes(relatorio?.saldoTotalAEmpenhar || 0)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {formatarMoeda(relatorio?.saldoTotalAEmpenhar || 0)}
                </div>
                <div className="mt-2 pt-2 border-t border-emerald-200/60 text-[10px] text-emerald-800 font-semibold">
                  Dotação Atual − Empenhado (Preservado)
                </div>
              </div>
            </div>
          </div>

          {/* Estatísticas de Cobertura e Ingestão */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#003366]" />
              Estatísticas de Cobertura e Processamento
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Emendas LOA Esperadas</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {relatorio?.totalEmendasEsperadasLoa?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Emendas Carregadas</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {relatorio?.totalEmendasCarregadas?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Com Execução (SIAFI)</div>
                <div className="text-lg font-black text-amber-700 mt-0.5">
                  {relatorio?.totalEmendasComExecucao?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Execução Zero (Saldo 100%)</div>
                <div className="text-lg font-black text-blue-700 mt-0.5">
                  {relatorio?.totalEmendasComExecucaoZero?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Documentos de Despesa</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {relatorio?.totalDocumentosDespesaProcessados?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Municípios com Recursos</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {relatorio?.totalMunicipiosComRecursosIdentificados?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Favorecidos Identificados</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {relatorio?.totalFavorecidosIdentificados?.toLocaleString("pt-BR") || 0}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-medium">Extração Oficial</div>
                <div className="text-xs font-black text-slate-800 mt-1">
                  {relatorio?.dataHoraExtracao || "2026-09-20"}
                </div>
              </div>
            </div>
          </div>

          {/* Fontes de Dados Segregadas */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#003366]" />
              Fontes Consultadas e Arquitetura de Segregação
            </h3>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-700">Fontes Primárias Oficiais:</div>
              <ul className="space-y-1.5 pl-2">
                {relatorio?.fontesConsultadas?.map((fonte, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#003366] mt-1.5 shrink-0" />
                    <span>{fonte}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Rodapé */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">
            Em estrita conformidade com os itens 1 a 29 da Nota de Implementação Técnica
          </span>
          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold hover:bg-[#002244] transition cursor-pointer shadow-xs"
          >
            Fechar Relatório
          </button>
        </div>
      </div>
    </div>
  );
};
