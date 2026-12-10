import React, { useState } from "react";
import { RespostaConsultaSiop } from "../types";
import { Sparkles, ExternalLink, RefreshCw, CheckCircle, Search, ShieldCheck, Database, Globe, ArrowUpRight } from "lucide-react";

interface AiIntelligencePanelProps {
  dados: RespostaConsultaSiop;
  onReexecutarAnalise: () => void;
  carregandoIA: boolean;
}

export const AiIntelligencePanel: React.FC<AiIntelligencePanelProps> = ({
  dados,
  onReexecutarAnalise,
  carregandoIA
}) => {
  const [analiseExpandida, setAnaliseExpandida] = useState(true);

  return (
    <div id="ai-intelligence-panel" className="space-y-6 mb-8">
      
      {/* Header do Painel de IA - Geometric Balance */}
      <div className="bg-[#003366] border border-[#002244] rounded-xl p-6 text-white shadow-omni">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <Sparkles className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/10 text-white border border-white/20 uppercase tracking-wide">
                  Inteligência Artificial Orçamentária
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Cruzamento Ativo Planalto & Congresso
                </span>
              </div>
              <h2 className="text-base font-black tracking-tight text-white mt-1">
                Auditoria e Cruzamento Inteligente de Medidas Provisórias
              </h2>
              <p className="text-xs text-blue-100 mt-1 max-w-3xl leading-relaxed">
                A IA analisa as linhas de execução orçamentária e cruza valores, datas de abertura de crédito extraordinário e órgãos executores com os bancos de dados legislativos da Presidência da República e do Congresso Nacional para identificar com precisão a MPV correspondente, mesmo quando o código da MP não consta explicitamente no texto original da dotação.
              </p>
            </div>
          </div>

          <button
            id="btn-reanalisar-ia"
            onClick={onReexecutarAnalise}
            disabled={carregandoIA}
            className="flex items-center gap-2 bg-white hover:bg-slate-100 text-[#003366] font-bold px-4 py-2.5 rounded-lg text-xs transition shadow-omni-btn disabled:opacity-50 self-start lg:self-center shrink-0 border border-slate-200 cursor-pointer"
          >
            {carregandoIA ? (
              <RefreshCw className="w-3.5 h-3.5 text-[#003366] animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-[#003366]" />
            )}
            <span>{carregandoIA ? "Cruzando Dados..." : "Reexecutar Cruzamento IA"}</span>
          </button>
        </div>
      </div>

      {/* Grid de Portais Oficiais Conectados */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Link 1: Presidência da República (Planalto) */}
        <a
          id="link-portal-planalto"
          href="https://www4.planalto.gov.br/legislacao/portal-legis/legislacao-1/medidas-provisorias"
          target="_blank"
          rel="noreferrer noopener"
          className="group bg-white border border-slate-200 hover:border-[#003366] rounded-xl p-4 shadow-omni transition flex items-start justify-between"
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-blue-50 text-[#003366] border border-blue-200">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm group-hover:text-[#003366] transition">
                <span>Portal de Legislação da Presidência da República (Planalto)</span>
                <ArrowUpRight className="w-4 h-4 text-[#003366] opacity-0 group-hover:opacity-100 transition" />
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Consulta aos textos integrais publicados no Diário Oficial da União (DOU), ementas e decretos de créditos extraordinários.
              </p>
              <span className="text-[11px] font-mono text-blue-700 mt-2 inline-block font-semibold">
                https://www4.planalto.gov.br/legislacao/...
              </span>
            </div>
          </div>
        </a>

        {/* Link 2: Congresso Nacional */}
        <a
          id="link-portal-congresso"
          href="https://www.congressonacional.leg.br/materias/medidas-provisorias"
          target="_blank"
          rel="noreferrer noopener"
          className="group bg-white border border-slate-200 hover:border-emerald-600 rounded-xl p-4 shadow-omni transition flex items-start justify-between"
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                <span>Congresso Nacional - Tramitação de Medidas Provisórias</span>
                <ArrowUpRight className="w-4 h-4 text-emerald-600 opacity-0 group-hover:opacity-100 transition" />
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Acompanhamento legislativo de tramitação, comissões mistas, votações na Câmara e Senado, e conversão em lei ordinária.
              </p>
              <span className="text-[11px] font-mono text-emerald-700 mt-2 inline-block font-semibold">
                https://www.congressonacional.leg.br/materias/medidas-provisorias
              </span>
            </div>
          </div>
        </a>

      </div>

      {/* Relatório de Auditoria da IA */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-omni">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Parecer Consolidado do Auditor IA
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Atualizado em: {dados.auditoriaIA.dataConsulta}
          </span>
        </div>

        <div className="text-xs text-slate-700 space-y-3 leading-relaxed">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 font-medium text-slate-800">
            {dados.auditoriaIA.resumoGeral}
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 text-xs">
              Alertas de Conformidade e Metodologia de Reconciliação:
            </h4>
            <ul className="space-y-1.5 list-disc list-inside text-slate-600">
              {(dados.auditoriaIA?.alertasConstitucionais || []).map((alerta, i) => (
                <li key={i}>{alerta}</li>
              ))}
              <li>
                Identificação por valores empenhados e cruzamento de CNPJ de fundos setoriais (FGO, Fundo Nacional de Saúde, Fundo Penitenciário e Fundo de Calamidades).
              </li>
            </ul>
          </div>
        </div>
      </div>

    </div>
  );
};
