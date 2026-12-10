import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  RefreshCw, 
  Search, 
  Filter, 
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Landmark, 
  DollarSign, 
  Layers, 
  Table, 
  Flag, 
  ChevronRight,
  Trash2,
  BrushCleaning,
  Download,
  UploadCloud,
  FileSpreadsheet,
  FileText,
  Percent,
  ArrowLeft
} from "lucide-react";
import { RespostaConsultaSiop } from "../types";
import { InconsistenciaMp } from "../utils/mpValidadorConsistencia";
import { obterUltimaAtualizacaoMps } from "../utils/periodoAtualizacaoUtils";
import { IndicadorTempoAtualizacao } from "./IndicadorTempoAtualizacao";
import { useTituloModuloResponsivo } from "../hooks/useTituloModuloResponsivo";

export interface ControlGridProps {
  anoCorrente: number;
  setAnoCorrente?: (ano: number) => void;
  anosDisponiveis?: number[];
  incluirReabertas: boolean;
  setIncluirReabertas: React.Dispatch<React.SetStateAction<boolean>>;
  valorTotal?: boolean;
  setValorTotal?: (val: boolean) => void;
  carregando: boolean;
  onAtualizar: () => void;
  onIniciar?: () => void;
  onConsultar?: () => void;
  onVerificarDados: () => void;
  dados: RespostaConsultaSiop | null;
  ultimaAtualizacaoBase?: number;
  filtrosAtivosCount?: number;
  flagVermelha?: boolean;
  inconsistencias?: InconsistenciaMp[];
  onAbrirModalInconsistencia?: () => void;
  onExportarExcel?: () => void;
  onExportarStatusPrazos?: () => void;
  onExportarVisaoXlsx?: () => void;
  onExportarWord?: () => void;
  onExportarHtmlReport?: () => void;
  onExportarCsv?: () => void;
  onInserirDotacoesOmitidas?: () => void;
  onAbrirHistorico?: () => void;
  onAbrirUploadSiop?: () => void;
  totalHistorico?: number;
  onLimparBaseDados?: () => void;
  onLimparFiltros?: () => void;
  onVoltarInicio?: () => void;
  onAtualizarBaseDados?: () => void;
  atualizandoBaseDados?: boolean;
  abaAtiva: "CONSOLIDADO" | "PLANOS_ORCAMENTARIOS" | "RECONCILIACAO_CF" | "CRUZAMENTO_IA" | "VERIFICAR_DADOS" | "LEGENDAS";
  setAbaAtiva: (aba: any) => void;
  busca: string;
  setBusca: (busca: string) => void;
  filtroAtributo?: string;
  setFiltroAtributo?: (atributo: string) => void;
  filtroValorAtributo?: string;
  setFiltroValorAtributo?: (valor: string) => void;
  filtroTipoCredito?: string;
  setFiltroTipoCredito?: (tipo: string) => void;
  filtroStatus?: string;
  setFiltroStatus?: (status: string) => void;
  filtroReabertura?: string;
  setFiltroReabertura?: (reabertura: string) => void;
  botoesExpandido?: boolean;
  onToggleBotoes?: () => void;
  gridAnexoExpandido?: boolean;
  onToggleGridAnexo?: () => void;
  totaisExpandido?: boolean;
  onToggleTotais?: () => void;
  tabelaExpandida?: boolean;
  onToggleTabela?: () => void;
  moduloIniciado?: boolean;
  telaInicial?: boolean;
  children?: React.ReactNode;
}

export const ATRIBUTOS_MP = [
  { id: "tipoCredito", label: "Tipo de Crédito" },
  { id: "situacaoAtual", label: "Situação / Status da MP" },
  { id: "orgaosBeneficiados", label: "Órgão Beneficiado / Ministério" },
  { id: "anoOriginal", label: "Ano de Edição da MP" },
  { id: "origemCredito", label: "Origem do Crédito" },
  { id: "prazoProrrogado", label: "Prorrogação de Prazo" }
];

export const ControlGrid: React.FC<ControlGridProps> = ({
  anoCorrente,
  setAnoCorrente,
  anosDisponiveis,
  incluirReabertas,
  setIncluirReabertas,
  valorTotal = false,
  setValorTotal = (_val: boolean) => {},
  carregando,
  onAtualizar,
  onIniciar,
  onConsultar,
  onVerificarDados,
  dados,
  ultimaAtualizacaoBase,
  filtrosAtivosCount,
  flagVermelha = false,
  inconsistencias = [],
  onAbrirModalInconsistencia,
  onExportarExcel,
  onExportarStatusPrazos,
  onExportarVisaoXlsx,
  onExportarWord,
  onExportarHtmlReport,
  onExportarCsv,
  onInserirDotacoesOmitidas,
  onAbrirHistorico,
  onAbrirUploadSiop,
  totalHistorico = 0,
  onLimparBaseDados,
  onLimparFiltros,
  onVoltarInicio,
  onAtualizarBaseDados,
  atualizandoBaseDados = false,
  abaAtiva,
  setAbaAtiva,
  busca,
  setBusca,
  filtroAtributo = "TODOS",
  setFiltroAtributo,
  filtroValorAtributo = "TODOS",
  setFiltroValorAtributo,
  filtroTipoCredito = "TODOS",
  setFiltroTipoCredito,
  filtroStatus = "TODOS",
  setFiltroStatus,
  filtroReabertura = "TODOS",
  setFiltroReabertura,
  botoesExpandido = true,
  onToggleBotoes,
  gridAnexoExpandido = true,
  onToggleGridAnexo,
  totaisExpandido = false,
  onToggleTotais,
  tabelaExpandida = true,
  onToggleTabela,
  moduloIniciado = false,
  telaInicial = false,
  children
}) => {
  const [dropdownExportAberto, setDropdownExportAberto] = useState(false);
  const dropdownExportRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown de exportação ao clicar fora
  useEffect(() => {
    const handleClickFora = (event: MouseEvent) => {
      if (dropdownExportRef.current && !dropdownExportRef.current.contains(event.target as Node)) {
        setDropdownExportAberto(false);
      }
    };
    if (dropdownExportAberto) {
      document.addEventListener("mousedown", handleClickFora);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
    };
  }, [dropdownExportAberto]);

  // Se estiver na tela inicial, nenhum grid expansível é exibido
  const exibirPaineis = moduloIniciado && !telaInicial;

  // Responsividade do título: quando não couber no grid, abrevia para "MPs" (com 's' minúsculo)
  const {
    deveAbreviar,
    containerRef,
    fullTextRef,
    flagRef,
    tituloExibido
  } = useTituloModuloResponsivo({
    textoCompleto: "Medidas Provisórias",
    textoAbreviado: "MPs",
    temFlagVermelha: Boolean(flagVermelha)
  });

  return (
    <div id="secao-modulo-medidas-provisorias" className={`w-full ${telaInicial ? "mb-6" : "mb-2.5"}`}>
      {/* Medidor invisível para cálculo exato da largura do texto completo */}
      <span
        ref={fullTextRef}
        aria-hidden="true"
        className="invisible fixed -top-[9999px] -left-[9999px] pointer-events-none whitespace-nowrap text-lg sm:text-xl md:text-2xl font-black uppercase tracking-wider"
      >
        Medidas Provisórias
      </span>

      {/* 1. GRID DO TÍTULO DO MÓDULO (Card independente) */}
      <div 
        id="grid-titulo-modulo-mps" 
        aria-label="Título do Módulo de Medidas Provisórias"
        role={telaInicial || !moduloIniciado ? "button" : undefined}
        tabIndex={telaInicial || !moduloIniciado ? 0 : undefined}
        onClick={telaInicial || !moduloIniciado ? (onIniciar || onAtualizar) : undefined}
        onKeyDown={telaInicial || !moduloIniciado ? (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (onIniciar) onIniciar();
            else if (onAtualizar) onAtualizar();
          }
        } : undefined}
        className={`bg-white border ${
          flagVermelha 
            ? "border-red-800 ring-2 ring-red-900/20 shadow-xs" 
            : "border-slate-200/90"
        } rounded-2xl ${
          telaInicial || !moduloIniciado 
            ? "shadow-xs hover:shadow-md hover:border-[#003366] hover:ring-2 hover:ring-[#003366]/20 group active:scale-[0.99] select-none p-3.5 sm:p-4 cursor-pointer" 
            : "shadow-xs px-2.5 sm:px-4 py-2 sm:py-2.5"
        } transition flex items-center justify-between gap-2 sm:gap-3`}
      >
        {/* Bloco com Ícone, Título e Badge de Ano à direita */}
        <div id="grid-titulo-consulta" className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
          <div className={`${
            telaInicial || !moduloIniciado
              ? "w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#003366] text-white border border-[#002244] shadow-xs"
              : "w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#003366]/10 text-[#003366] border border-[#003366]/20"
          } flex items-center justify-center shrink-0 transition-all`}>
            <Landmark className={`${
              telaInicial || !moduloIniciado
                ? "w-5 h-5 sm:w-6 sm:h-6 text-amber-400"
                : "w-4 h-4 sm:w-5 sm:h-5 text-[#003366]"
            }`} />
          </div>
          <div ref={containerRef} className="min-w-0 flex-1 overflow-hidden">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap min-w-0">
              <h2 
                className={`font-black text-[#003366] leading-tight truncate whitespace-nowrap min-w-0 ${
                  deveAbreviar 
                    ? "text-xl sm:text-2xl md:text-2xl normal-case tracking-normal" 
                    : "text-lg sm:text-xl md:text-2xl uppercase tracking-wider"
                }`}
                title="Medidas Provisórias"
              >
                {tituloExibido}
              </h2>

              {/* Flag Vermelha Proeminente no Grid de MPs quando houver inconsistência */}
              {flagVermelha && (
                <button
                  ref={flagRef as React.RefObject<HTMLButtonElement>}
                  id="badge-flag-vermelha-grid-mps"
                  type="button"
                  onClick={onAbrirModalInconsistencia}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9px] sm:text-[11px] font-black uppercase bg-red-900 hover:bg-red-950 text-white shadow-xs border border-red-950 animate-pulse cursor-pointer shrink-0 transition"
                  title="Clique para abrir detalhes da inconsistência de dados orçamentários"
                >
                  <Flag className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-white" />
                  <span>FLAG VERMELHA ({inconsistencias.length})</span>
                </button>
              )}
            </div>

            {/* Tempo de Atualização da Base */}
            <div className="flex items-center gap-1.5 text-slate-500 mt-0.5 flex-wrap">
              <div className="inline-flex items-center gap-1 text-slate-500 text-left">
                <IndicadorTempoAtualizacao
                  timestamp={obterUltimaAtualizacaoMps()}
                  id="indicador-tempo-atualizacao-mps-grid"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Na tela inicial, exibe o botão Acessar sempre ativo */}
        {(telaInicial || !moduloIniciado) && (
          <div className="shrink-0 flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-white bg-[#003366] group-hover:bg-[#002244] ml-auto px-3 sm:px-3.5 py-2 rounded-xl border border-[#002244] shadow-xs group-hover:translate-x-0.5 transition-all">
            <span>Acessar</span>
            <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
          </div>
        )}
      </div>

      {/* 4. GRID DOS FILTROS (Grid próprio separado dos títulos e dos botões) */}
      <AnimatePresence initial={false}>
        {exibirPaineis && gridAnexoExpandido && children && (
          <motion.div 
            id="grid-filtros-modulo-mps" 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{
              height: { duration: 0.35, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.24, ease: [0.4, 0, 0.2, 1] }
            }}
            className="bg-white border border-slate-200/90 rounded-2xl shadow-omni-md p-3 sm:p-4 mb-4 relative z-30"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
