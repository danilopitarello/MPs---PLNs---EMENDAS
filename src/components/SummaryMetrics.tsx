import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { RespostaConsultaSiop, DimensaoVisualizacao, FiltrosMpState } from "../types";
import { 
  Database,
  Table, 
  Layers, 
  Download, 
  ChevronDown, 
  Check, 
  Filter,
  ListFilter,
  RotateCcw,
  Landmark,
  FolderTree,
  Compass,
  Target,
  FileText,
  Coins,
  Wallet,
  FileSpreadsheet,
  Percent,
  Clock,
  Calendar,
  Sparkles,
  Scale,
  RefreshCw,
  Search,
  UploadCloud,
  Trash2,
  BrushCleaning,
  Droplet,
  ArrowLeft,
  FileCode
} from "lucide-react";
import { 
  exportToExcel,
  exportStatusAndPrazosToExcel,
  exportMpsToCsv, 
  exportStatusAndPrazosToCsv, 
  exportBudgetPlanToCsv,
  exportarRelatorioHtmlMps 
} from "../utils/exportUtils";
import { MpFiltrosGrid } from "./MpFiltrosGrid";
import { calcularOpcoesFiltrosDinamicos } from "../utils/filtroMpUtils";

export interface SummaryMetricsProps {
  dados: RespostaConsultaSiop | null;
  dadosExibicao?: RespostaConsultaSiop | null;
  abaAtiva: string;
  setAbaAtiva: (aba: any) => void;
  busca: string;
  setBusca: (busca: string) => void;
  dimensaoAtiva?: DimensaoVisualizacao | "TODAS_LINHAS";
  setDimensaoAtiva?: (dim: DimensaoVisualizacao | "TODAS_LINHAS") => void;
  todosExpandidos?: boolean;
  onToggleExpandirTodos?: () => void;
  onExportarCsv?: () => void;
  onExportarMpsEmpenhado?: () => void;
  onExportarMpsStatusPrazos?: () => void;
  onExportarDadosConsolidados?: () => void;
  onExportarHtmlReport?: () => void;
  onExportarWhatsapp?: () => void;
  anoCorrente?: number;
  filtrosMp?: FiltrosMpState;
  onFiltroMpChange?: (campo: keyof FiltrosMpState, valor: string) => void;
  onLimparFiltros?: () => void;
  totalMedidasTotal?: number;
  totalMedidasFiltradas?: number;
  onConsultar?: () => void;
  onAtualizar?: () => void;
  carregando?: boolean;
  incluirReabertas?: boolean;
  onToggleIncluirReabertas?: (incluir: boolean) => void;
  valorTotal?: boolean;
  onAbrirConfiguracoes?: () => void;
  onAbrirUploadSiop?: () => void;
  onAtualizarBaseDados?: () => void;
  atualizandoBaseDados?: boolean;
  ultimaAtualizacaoBase?: number;
  onLimparBaseDados?: () => void;
  onVoltarInicio?: () => void;
  ocultarBarraBotoes?: boolean;
}

export const CONFIG_DIMENSOES_MENU = [
  {
    id: "ORGAO" as DimensaoVisualizacao,
    nome: "Órgão",
    descricao: "Órgão Orçamentário / Ministerial",
    icone: Landmark,
  },
  {
    id: "UO" as DimensaoVisualizacao,
    nome: "Unidade Orçamentária (UO)",
    descricao: "Unidade executora e gestora do crédito",
    icone: Landmark,
  },
  {
    id: "FUNCAO_SUBFUNCAO" as DimensaoVisualizacao,
    nome: "Função / Subfunção",
    descricao: "Classificação funcional do gasto (ex: Saúde, Educação)",
    icone: FolderTree,
  },
  {
    id: "PROGRAMA" as DimensaoVisualizacao,
    nome: "Programa",
    descricao: "Programa de Governo no Orçamento da União",
    icone: Compass,
  },
  {
    id: "ACAO" as DimensaoVisualizacao,
    nome: "Ação Orçamentária",
    descricao: "Ação específica e operações orçamentárias",
    icone: Target,
  },
  {
    id: "PO" as DimensaoVisualizacao,
    nome: "Plano Orçamentário (PO)",
    descricao: "Detalhamento operacional da despesa orçamentária",
    icone: Layers,
  },
  {
    id: "PI" as DimensaoVisualizacao,
    nome: "Plano Interno (PI)",
    descricao: "Plano Interno de detalhamento setorial",
    icone: FileText,
  },
  {
    id: "GND" as DimensaoVisualizacao,
    nome: "Grupo de Despesa (GND)",
    descricao: "Custeio, Investimentos, Pessoal e Inversões",
    icone: Coins,
  },
  {
    id: "FONTE" as DimensaoVisualizacao,
    nome: "Fonte de Recursos",
    descricao: "Classificação da fonte pagadora e recursos",
    icone: Wallet,
  },
  {
    id: "RP" as DimensaoVisualizacao,
    nome: "Resultado Primário (RP)",
    descricao: "Identificador de Resultado Primário (Obrigatórias, Discricionárias)",
    icone: Scale,
  },
  {
    id: "TODAS_LINHAS" as any,
    nome: "Linhas Detalhadas (PO/PI)",
    descricao: "Visualização individual completa das linhas orçamentárias",
    icone: Table,
  }
];

export const SummaryMetrics: React.FC<SummaryMetricsProps> = ({ 
  dados,
  dadosExibicao,
  abaAtiva,
  setAbaAtiva,
  busca,
  setBusca,
  dimensaoAtiva = "ORGAO",
  setDimensaoAtiva,
  todosExpandidos = false,
  onToggleExpandirTodos,
  onExportarCsv,
  onExportarMpsEmpenhado,
  onExportarMpsStatusPrazos,
  onExportarDadosConsolidados,
  onExportarHtmlReport,
  onExportarWhatsapp,
  anoCorrente,
  filtrosMp,
  onFiltroMpChange,
  onLimparFiltros,
  totalMedidasTotal,
  totalMedidasFiltradas,
  onConsultar,
  onAtualizar,
  carregando = false,
  incluirReabertas = true,
  onToggleIncluirReabertas,
  valorTotal = false,
  onAbrirConfiguracoes,
  onAbrirUploadSiop,
  onAtualizarBaseDados,
  atualizandoBaseDados = false,
  ultimaAtualizacaoBase,
  onLimparBaseDados,
  onVoltarInicio,
  ocultarBarraBotoes = true
}: SummaryMetricsProps) => {
  const [dropdownExportAberto, setDropdownExportAberto] = useState(false);
  const dropdownExportRef = useRef<HTMLDivElement>(null);

  // Opções dinâmicas calculadas diretamente da base oficial de MPs de acordo com os filtros ativos (Faceted Search)
  // Se o usuário seleciona 2026, todas as listas suspensas (números, órgãos, situações, relatores, tipos)
  // mostrarão estritamente os resultados possíveis para 2026
  const opcoesFiltros = useMemo(() => {
    const listaMps = dados?.medidas || [];
    const filtrosPadrao: FiltrosMpState = filtrosMp || {
      numero: "TODOS",
      ano: "TODOS",
      tipoCredito: "TODOS",
      status: "TODOS",
      orgao: "TODOS",
      reabertura: "TODOS",
      prazo: "TODOS",
      relator: "TODOS"
    };
    return calcularOpcoesFiltrosDinamicos(listaMps, filtrosPadrao, anoCorrente || 2026);
  }, [dados?.medidas, filtrosMp, anoCorrente]);

  // Fecha dropdowns ao clicar fora
  useEffect(() => {
    const handleClickFora = (event: MouseEvent) => {
      const targetNode = event.target as Node;
      if (dropdownExportRef.current && !dropdownExportRef.current.contains(targetNode)) {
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

  const dimensaoAtualInfo = CONFIG_DIMENSOES_MENU.find(d => d.id === dimensaoAtiva) || CONFIG_DIMENSOES_MENU[0];

  // Handlers para as 3 opções de exportação
  const handleExportarMpsEmpenhadoClick = () => {
    if (onExportarMpsEmpenhado) {
      onExportarMpsEmpenhado();
    } else {
      const dadosParaExportar = dadosExibicao || dados;
      if (dadosParaExportar) exportToExcel(dadosParaExportar);
    }
    setDropdownExportAberto(false);
  };

  const handleExportarMpsStatusPrazosClick = () => {
    if (onExportarMpsStatusPrazos) {
      onExportarMpsStatusPrazos();
    } else {
      const dadosParaExportar = dadosExibicao || dados;
      if (dadosParaExportar) exportStatusAndPrazosToExcel(dadosParaExportar);
    }
    setDropdownExportAberto(false);
  };

  const handleExportarDadosConsolidadosClick = () => {
    if (onExportarDadosConsolidados) {
      onExportarDadosConsolidados();
    } else if (onExportarCsv) {
      onExportarCsv();
    } else {
      if (abaAtiva === "PLANOS_ORCAMENTARIOS") {
        const linhas = dados?.linhasSiopDetalhadas || (dados?.medidas ? dados.medidas.flatMap(m => m.linhasSiop || []) : []);
        exportBudgetPlanToCsv(linhas, dimensaoAtiva);
      } else {
        const mps = dadosExibicao ? dadosExibicao.medidas : (dados?.medidas || []);
        exportMpsToCsv(mps, anoCorrente || dados?.anoConsultado);
      }
    }
    setDropdownExportAberto(false);
  };

  const handleExportarHtmlReportClick = () => {
    if (onExportarHtmlReport) {
      onExportarHtmlReport();
    } else {
      const dadosParaExportar = dadosExibicao || dados;
      if (dadosParaExportar) {
        exportarRelatorioHtmlMps(dadosParaExportar, anoCorrente);
      }
    }
    setDropdownExportAberto(false);
  };

  return (
    <div 
      id="grid-controles-unificado" 
      className="w-full bg-slate-50/70 border border-slate-200/80 rounded-xl px-3 sm:px-4 py-3 sm:py-3.5 shadow-omni hover:border-slate-300 transition relative z-30 flex flex-col gap-3 sm:gap-4"
    >
      {/* 1. Grid de Filtros da Base de Medidas Provisórias com Botões Integrados */}
      {filtrosMp && onFiltroMpChange && (
        <MpFiltrosGrid 
          filtros={filtrosMp}
          onFiltroMpChange={onFiltroMpChange}
          onLimparFiltros={onLimparFiltros}
          opcoes={opcoesFiltros}
          totalMedidasTotal={totalMedidasTotal ?? (dados?.medidas?.length || 0)}
          totalMedidasFiltradas={totalMedidasFiltradas ?? (dadosExibicao?.medidas?.length || 0)}
          incluirReabertas={incluirReabertas}
          onToggleIncluirReabertas={onToggleIncluirReabertas}
          valorTotal={valorTotal}
          anoCorrente={anoCorrente}
          onAbrirConfiguracoes={onAbrirConfiguracoes}
          busca={busca}
          setBusca={setBusca}
          onConsultar={onConsultar || onAtualizar}
          onExportarCsv={onExportarCsv}
          onExportarMpsEmpenhado={handleExportarMpsEmpenhadoClick}
          onExportarMpsStatusPrazos={handleExportarMpsStatusPrazosClick}
          onExportarDadosConsolidados={handleExportarDadosConsolidadosClick}
          onExportarHtmlReport={handleExportarHtmlReportClick}
          onExportarWhatsapp={onExportarWhatsapp}
          abaAtiva={abaAtiva}
          dimensaoAtualInfo={dimensaoAtualInfo}
          carregando={carregando}
        />
      )}
    </div>
  );
};

