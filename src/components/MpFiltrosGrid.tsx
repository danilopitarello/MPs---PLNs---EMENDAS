import React from "react";
import {
  FileText,
  Calendar,
  Landmark,
  ChevronDown,
  Layers,
  Search,
  X,
  Eraser,
  Percent,
  FileCode,
  MessageSquare
} from "lucide-react";
import { FiltrosMpState } from "../types";
import { OpcoesFiltrosDinamicos } from "../utils/filtroMpUtils";

export interface MpFiltrosGridProps {
  filtros: FiltrosMpState;
  onFiltroChange?: (campo: keyof FiltrosMpState, valor: string) => void;
  onFiltroMpChange?: (campo: keyof FiltrosMpState, valor: string) => void;
  onLimparFiltros?: () => void;
  opcoes: OpcoesFiltrosDinamicos;
  totalMedidasTotal: number;
  totalMedidasFiltradas: number;
  incluirReabertas?: boolean;
  onToggleIncluirReabertas?: (incluir: boolean) => void;
  valorTotal?: boolean;
  anoCorrente?: number;
  onAbrirConfiguracoes?: () => void;
  busca?: string;
  setBusca?: (busca: string) => void;
  onConsultar?: () => void;
  onExportarCsv?: () => void;
  onExportarMpsEmpenhado?: () => void;
  onExportarMpsStatusPrazos?: () => void;
  onExportarDadosConsolidados?: () => void;
  onExportarHtmlReport?: () => void;
  onExportarWhatsapp?: () => void;
  abaAtiva?: string;
  dimensaoAtualInfo?: { id: string; nome: string };
  carregando?: boolean;
}

export const MpFiltrosGrid: React.FC<MpFiltrosGridProps> = ({
  filtros,
  onFiltroChange,
  onFiltroMpChange,
  onLimparFiltros,
  opcoes,
  busca = "",
  setBusca,
  onConsultar,
  onExportarCsv,
  onExportarMpsEmpenhado,
  onExportarMpsStatusPrazos,
  onExportarDadosConsolidados,
  onExportarHtmlReport,
  onExportarWhatsapp,
  abaAtiva = "CONSOLIDADO",
  dimensaoAtualInfo = { id: "ORGAO", nome: "Órgão" },
  carregando = false
}) => {
  const dispararFiltro = onFiltroMpChange || onFiltroChange || (() => {});

  const {
    numeros = [],
    anos = [],
    orgaos = []
  } = opcoes || {};

  const temBotoesExportacao = Boolean(
    onExportarMpsEmpenhado ||
    onExportarMpsStatusPrazos ||
    onExportarDadosConsolidados ||
    onExportarCsv ||
    onExportarHtmlReport ||
    onExportarWhatsapp
  );

  return (
    <div id="mp-filtros-grid-container" className="w-full">
      {/* Grid responsivo com os 4 campos de filtro (ANO, NÚMERO, ÓRGÃO, BUSCA) e botões de ação/exportação */}
      <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-12 xl:flex xl:items-end gap-2.5">

        {/* 1. ANO */}
        <div className="space-y-1 col-span-1 sm:col-span-2 lg:col-span-3 xl:w-[140px] xl:shrink-0 min-w-0">
          <label
            htmlFor="select-filtro-mp-ano"
            className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
          >
            <Calendar className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="truncate">ANO</span>
          </label>
          <div className="relative">
            <select
              id="select-filtro-mp-ano"
              value={filtros.ano}
              onChange={(e) => dispararFiltro("ano", e.target.value)}
              className={`w-full h-[32px] px-2.5 py-1 pr-7 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                filtros.ano !== "TODOS"
                  ? "bg-blue-50 border-blue-600 text-blue-900 focus:ring-blue-500/20"
                  : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
              }`}
            >
              <option value="TODOS" className="text-slate-500 font-normal">Todos ({anos.length})</option>
              {anos.map((ano) => (
                <option key={ano} value={ano} className="text-slate-900 font-bold">
                  {ano}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 2. NÚMERO */}
        <div className="space-y-1 col-span-1 sm:col-span-2 lg:col-span-4 xl:w-[175px] xl:shrink-0 min-w-0">
          <label
            htmlFor="select-filtro-mp-numero"
            className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
          >
            <FileText className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="truncate">NÚMERO</span>
          </label>
          <div className="relative">
            <select
              id="select-filtro-mp-numero"
              value={filtros.numero}
              onChange={(e) => dispararFiltro("numero", e.target.value)}
              className={`w-full h-[32px] px-2.5 py-1 pr-7 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                filtros.numero !== "TODOS"
                  ? "bg-blue-50 border-blue-600 text-blue-900 focus:ring-blue-500/20"
                  : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
              }`}
            >
              <option value="TODOS" className="text-slate-500 font-normal">Todas ({numeros.length})</option>
              {numeros.map((item) => (
                <option key={item.valor} value={item.valor} className="text-slate-900 font-bold">
                  {item.rotulo}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 3. ÓRGÃO */}
        <div className="space-y-1 col-span-2 sm:col-span-2 lg:col-span-5 xl:flex-1 xl:min-w-[180px] min-w-0">
          <label
            htmlFor="select-filtro-mp-orgao"
            className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
          >
            <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="truncate">ÓRGÃO</span>
          </label>
          <div className="relative">
            <select
              id="select-filtro-mp-orgao"
              value={filtros.orgao}
              onChange={(e) => dispararFiltro("orgao", e.target.value)}
              className={`w-full h-[32px] px-2.5 py-1 pr-7 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                filtros.orgao !== "TODOS"
                  ? "bg-emerald-50 border-emerald-600 text-emerald-950 focus:ring-emerald-500/20"
                  : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
              }`}
            >
              <option value="TODOS" className="text-slate-500 font-normal">Todos os Órgãos ({orgaos.length})</option>
              {orgaos.map((org) => (
                <option key={org} value={org} className="text-slate-900 font-bold">
                  {org}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 4. BUSCA (com ícone Consultar clicável alinhado à direita dentro do campo) + Botões de Ação e Exportação */}
        <div className="col-span-2 sm:col-span-6 lg:col-span-12 xl:flex-[1.35] xl:min-w-[390px] min-w-0 flex flex-col sm:flex-row sm:items-end gap-2">
          {/* Campo BUSCA */}
          <div className="flex-1 min-w-0 space-y-1">
            <label
              htmlFor="input-busca-palavra-chave-anexo"
              className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
            >
              <Search className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span className="truncate">BUSCA</span>
            </label>
            <div
              id="campo-busca-unificado-container"
              className="w-full h-[32px] flex items-center gap-1.5 pl-3 pr-1.5 border rounded-lg bg-white border-slate-300 hover:border-[#003366] focus-within:border-[#003366] shadow-[0_1px_3px_rgba(0,0,0,0.1)] focus-within:ring-2 focus-within:ring-[#003366]/20 transition"
            >
              <input
                id="input-busca-palavra-chave-anexo"
                type="text"
                placeholder="Buscar por palavras..."
                value={busca}
                onChange={(e) => setBusca?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && onConsultar && !carregando) {
                    e.preventDefault();
                    onConsultar();
                  }
                }}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[#003366] font-bold text-xs placeholder:text-slate-400 placeholder:font-normal leading-none"
                title="Buscar por palavras..."
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca?.("")}
                  className="text-slate-400 hover:text-red-900 p-1 rounded cursor-pointer shrink-0 transition"
                  title="Limpar busca"
                  aria-label="Limpar busca"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                id="btn-consultar-grid-mps"
                type="button"
                onClick={onConsultar}
                disabled={carregando}
                className="text-[#003366] hover:text-blue-700 p-1 rounded cursor-pointer shrink-0 transition active:scale-90 disabled:opacity-40"
                title="Consultar e filtrar dados de Medidas Provisórias"
                aria-label="Consultar Medidas Provisórias"
              >
                <Search className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Barra de Botões: Limpar Filtros + Botões Individuais de Exportação (cores escuras dos títulos do PAINEL) */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 flex-wrap">
            {/* Botão Limpar Filtros (preenchimento branco) */}
            <button
              id="btn-limpar-filtros-grid-mps"
              type="button"
              onClick={onLimparFiltros}
              className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-white hover:bg-slate-100 text-[#003366] border border-slate-300 hover:border-[#003366] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
              title="Limpar todos os filtros da base"
              aria-label="Limpar todos os filtros"
            >
              <Eraser className="w-3.5 h-3.5 shrink-0" />
            </button>

            {temBotoesExportacao && (
              <>
                <span className="hidden sm:block w-px h-5 bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />
                <div
                  id="botoes-exportar-grid-container"
                  className="flex items-center gap-1.5 flex-wrap"
                  role="group"
                  aria-label="Exportar arquivos"
                >
                  {/* 1. MPs: % Empenhado (Excel) — laranja escuro */}
                  {onExportarMpsEmpenhado && (
                    <button
                      id="btn-exportar-mps-empenhado-grid"
                      type="button"
                      onClick={onExportarMpsEmpenhado}
                      className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#9A3412] hover:bg-[#7C2D12] text-white border border-[#7C2D12] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
                      title="Exportar MPs: % Empenhado (Excel)"
                      aria-label="Exportar MPs: % Empenhado em Excel"
                    >
                      <Percent className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* 2. MPs: Status e Prazos (Excel) — cor do título VENCIMENTO: #7F1D1D */}
                  {onExportarMpsStatusPrazos && (
                    <button
                      id="btn-exportar-mps-status-prazos-grid"
                      type="button"
                      onClick={onExportarMpsStatusPrazos}
                      className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#7F1D1D] hover:bg-[#631515] text-white border border-[#5c1414] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
                      title="Exportar MPs: Status e Prazos (Excel)"
                      aria-label="Exportar MPs: Status e Prazos em Excel"
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* 3. Dados Consolidados (Excel/CSV) — cor do título TOTAIS: #0F2942 */}
                  {(onExportarDadosConsolidados || onExportarCsv) && (
                    <button
                      id="btn-exportar-dados-consolidados-grid"
                      type="button"
                      onClick={() => {
                        if (onExportarDadosConsolidados) onExportarDadosConsolidados();
                        else if (onExportarCsv) onExportarCsv();
                      }}
                      className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#0F2942] hover:bg-[#0a1d30] text-white border border-[#0a1d30] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
                      title={`Exportar Dados Consolidados (${abaAtiva === "PLANOS_ORCAMENTARIOS" ? dimensaoAtualInfo.nome : "MP"})`}
                      aria-label="Exportar Dados Consolidados"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* 4. Tabela Completa (HTML) — cor do título PUBLICADAS: #003366 */}
                  {onExportarHtmlReport && (
                    <button
                      id="btn-exportar-mps-html-grid"
                      type="button"
                      onClick={onExportarHtmlReport}
                      className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
                      title="Exportar Tabela Completa (HTML)"
                      aria-label="Exportar Tabela Completa em HTML"
                    >
                      <FileCode className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* 5. Resumo para WhatsApp — cor do título TRAMITANDO: #064E3B */}
                  {onExportarWhatsapp && (
                    <button
                      id="btn-exportar-mps-whatsapp-grid"
                      type="button"
                      onClick={onExportarWhatsapp}
                      className="h-[32px] w-[32px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#064E3B] hover:bg-[#043a2c] text-white border border-[#043a2c] shadow-xs hover:shadow-sm active:scale-95 shrink-0"
                      title="Exportar Resumo para WhatsApp"
                      aria-label="Exportar Resumo para WhatsApp"
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
