import React, { useState } from "react";
import { 
  ShieldCheck, 
  Database, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle, 
  ChevronDown, 
  ChevronUp, 
  Layers, 
  Building2, 
  FileText,
  Activity,
  RefreshCw
} from "lucide-react";

interface PublicArchitectureBannerProps {
  ano: number;
  totalMps: number;
  totalEmpenhado: number;
  totalPago: number;
  creditoTotalAutorizado: number;
  onAtualizar?: () => void;
  carregando?: boolean;
}

export const PublicArchitectureBanner: React.FC<PublicArchitectureBannerProps> = ({
  ano,
  totalMps,
  totalEmpenhado,
  totalPago,
  creditoTotalAutorizado,
  onAtualizar,
  carregando = false
}) => {
  const [expandido, setExpandido] = useState(false);

  return (
    <div 
      id="banner-arquitetura-publica"
      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden mb-6"
    >
      <div className="bg-gradient-to-r from-[#003366] to-[#002244] text-white p-4 sm:p-4.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                Arquitetura de Dados Públicos Oficiais Federais
              </h2>
              <span className="text-[10px] sm:text-[11px] font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                Dados Abertos Governamentais
              </span>
            </div>
            <p className="text-xs text-blue-100/90 font-medium mt-0.5">
              Integração ativa: Congresso Nacional (Lexor), Portal da Transparência (SIAFI), Transferegov e Tesouro Transparente.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onAtualizar && (
            <button
              id="btn-recarregar-dados-publicos"
              onClick={onAtualizar}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${carregando ? "animate-spin" : ""}`} />
              <span>{carregando ? "Consultando APIs..." : "Reconsultar Fontes"}</span>
            </button>
          )}

          <button
            id="btn-toggle-detalhes-arquitetura"
            onClick={() => setExpandido(!expandido)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <span>{expandido ? "Ocultar Detalhes" : "Ver Fontes e Regras"}</span>
            {expandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Métricas Resumidas em Faixa Rápida */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-100 bg-slate-50 border-b border-slate-200 text-center py-2.5 px-2">
        <div className="px-3">
          <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">Exercício</span>
          <span className="text-sm font-black text-slate-800">{ano}</span>
        </div>
        <div className="px-3">
          <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">Total de MPs</span>
          <span className="text-sm font-black text-slate-800">{totalMps} MPs</span>
        </div>
        <div className="px-3">
          <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">Crédito Autorizado (Congresso)</span>
          <span className="text-sm font-black text-[#003366]">
            {creditoTotalAutorizado > 0 ? `R$ ${creditoTotalAutorizado.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "—"}
          </span>
        </div>
        <div className="px-3">
          <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">Empenhado (SIAFI)</span>
          <span className="text-sm font-black text-emerald-800">
            {totalEmpenhado > 0 ? `R$ ${totalEmpenhado.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "—"}
          </span>
        </div>
      </div>

      {/* Bloco Expandido: Explicação Técnica das Fontes e Pipeline de Auditoria */}
      {expandido && (
        <div className="p-4 sm:p-5 bg-white space-y-4 animate-in fade-in duration-150">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            {/* Fonte 1 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Building2 className="w-4 h-4 text-[#003366]" />
                  <span className="font-extrabold text-slate-900 uppercase">1. Congresso Nacional</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Autoridade primária da existência jurídica da MP, do valor aberto pelo ato legal e da tramitação legislativa (Art. 62 CF).
                </p>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>API Senado / Lexor</span>
                <span className="text-emerald-700">Público</span>
              </div>
            </div>

            {/* Fonte 2 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Database className="w-4 h-4 text-emerald-700" />
                  <span className="font-extrabold text-slate-900 uppercase">2. Portal Transparência</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Execução física e contábil real extraída do SIAFI: notas de empenho, liquidações, ordens bancárias e favoecidos.
                </p>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>Dados Abertos CGU</span>
                <span className="text-emerald-700">SIAFI Real</span>
              </div>
            </div>

            {/* Fonte 3 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Layers className="w-4 h-4 text-purple-700" />
                  <span className="font-extrabold text-slate-900 uppercase">3. Transferegov</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Acompanhamento direto de Emendas Parlamentares (Pix e convênios federativos) com contas bancárias e planos de aplicação.
                </p>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>API Pública MGI</span>
                <span className="text-emerald-700">Emendas Pix</span>
              </div>
            </div>

            {/* Fonte 4 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Activity className="w-4 h-4 text-amber-700" />
                  <span className="font-extrabold text-slate-900 uppercase">4. Tesouro Transparente</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Batimento com dados abertos da Secretaria do Tesouro Nacional (STN) para validação cruzada independente de repasses.
                </p>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>CKAN STN</span>
                <span className="text-emerald-700">Auditoria</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Garantia contra bases estáticas: </span>
              <span>
                Esta consulta substitui qualquer base de dados simulada por consultas diretas às APIs e conjuntos de dados abertos do Governo Federal e do Congresso Nacional. O vínculo entre o ato normativo e a execução contábil é auditado por validação estrita de 4 estados (Confirmado, Provável, Ambíguo e Não Identificado), garantindo que nenhuma despesa seja atribuída indevidamente.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
