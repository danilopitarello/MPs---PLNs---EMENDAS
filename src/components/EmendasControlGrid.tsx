import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ChevronDown, 
  ChevronUp, 
  Landmark, 
  DollarSign, 
  Search, 
  X, 
  Check,
  Filter, 
  FileSpreadsheet, 
  FileText,
  FileCode,
  Calendar,
  Layers,
  Building2,
  Users,
  User,
  MapPin,
  RefreshCw,
  RotateCcw,
  Table,
  Cpu,
  Flag,
  AlertOctagon,
  Download,
  Play,
  UploadCloud,
  Trash2,
  BrushCleaning,
  Droplet,
  ArrowLeft,
  ChevronRight,
  SlidersHorizontal
} from "lucide-react";
import { RespostaConsultaEmendas, StatusBaseOficial } from "../types";
import { InconsistenciaEmenda } from "../utils/emendasValidadorConsistencia";
import { VariavelConsolidacao } from "../utils/emendasConsolidador";
import { formatarDataHoraDDMMAAAA } from "../utils/dateUtils";
import { isBaseEmendasAtualizada, obterUltimaAtualizacaoEmendas } from "../utils/periodoAtualizacaoUtils";
import { IndicadorTempoAtualizacao } from "./IndicadorTempoAtualizacao";
import { useTituloModuloResponsivo } from "../hooks/useTituloModuloResponsivo";

export type CasaLegislativaOpcao = "SENADO" | "CAMARA";
export type TipoAutorOpcao = "DEPUTADO" | "SENADOR" | "BANCADA" | "COMISSAO";
export type TipoEmendaOpcao = "RP6" | "RP7" | "RP8";
export type { VariavelConsolidacao };

export interface EmendasControlGridProps {
  anoCorrente: number;
  setAnoCorrente: (ano: number) => void;
  carregando: boolean;
  onIniciarConsulta: () => void;
  dados: RespostaConsultaEmendas | null;
  flagVermelha?: boolean;
  inconsistencias?: InconsistenciaEmenda[];
  onAbrirModalInconsistencia?: () => void;
  statusBaseOficial?: StatusBaseOficial | null;
  onForcarAtualizacaoBase?: () => void;
  onAtualizarBaseDados?: () => void;
  onAtualizarConsulta?: () => void;
  ultimaAtualizacaoBase?: number;

  // 1. Filtro de Ano e Consolidação por Ano
  filtroAno?: string;
  setFiltroAno?: (ano: string) => void;
  consolidarPorAno?: boolean;
  onToggleConsolidarPorAno?: () => void;
  anosDisponiveis?: number[];

  // 2. Casas Legislativas (SENADO, CAMARA) - Caixas de seleção
  casasSelecionadas: CasaLegislativaOpcao[];
  onToggleCasa: (casa: CasaLegislativaOpcao) => void;
  onSelecionarTodasCasas?: () => void;
  onLimparCasas?: () => void;

  // 3. Tipo de Autor (DEPUTADO, SENADOR, BANCADA, COMISSAO) - Caixas de seleção
  tiposAutorSelecionados: TipoAutorOpcao[];
  onToggleTipoAutor: (tipo: TipoAutorOpcao) => void;
  onSelecionarTodosTiposAutor?: () => void;
  onLimparTiposAutor?: () => void;

  // 4. Tipo de Emenda (Individual RP6, Coletiva com Bancada RP7 e Comissão RP8) - Caixas de seleção
  tiposEmendaSelecionados: TipoEmendaOpcao[];
  onToggleTipoEmenda: (tipo: TipoEmendaOpcao) => void;
  onSelecionarTodosTiposEmenda?: () => void;
  onLimparTiposEmenda?: () => void;
  coletivaAtiva?: boolean;
  onToggleColetiva?: () => void;

  // 5. Partido
  filtroPartido: string;
  setFiltroPartido: (val: string) => void;
  opcoesPartidos: string[];

  // 6. Autor
  filtroAutor: string;
  setFiltroAutor: (val: string) => void;
  opcoesAutores: Array<{ nome: string; casa?: string; partido?: string; uf?: string; tipoAutor?: string; codigo?: string }>;

  // 7. Órgão
  filtroOrgao: string;
  setFiltroOrgao: (val: string) => void;
  opcoesOrgaos: string[];

  // 8. Ação
  filtroAcao: string;
  setFiltroAcao: (val: string) => void;
  opcoesAcoes: string[];

  // 9. Município de Aplicação (Destino)
  filtroMunicipio?: string;
  setFiltroMunicipio?: (val: string) => void;
  opcoesMunicipios?: Array<{ chave: string; label: string; nome: string; uf?: string; ibge?: string }>;

  // Busca Rápida
  busca: string;
  setBusca: (busca: string) => void;

  // Variável de Consolidação Única
  variavelConsolidacao: VariavelConsolidacao;
  onToggleConsolidacao: (variavel: VariavelConsolidacao) => void;

  // Ações da Barra de Comandos
  onResetFiltros: () => void;
  onVoltarInicio?: () => void;
  onExportarExcel: () => void;
  onExportarCsv: () => void;
  onExportarHtml?: () => void;
  onAbrirUploadEmendas?: () => void;
  onAbrirLimparBaseEmendas?: () => void;
  onAbrirHistorico?: () => void;

  // Painéis expansíveis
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
  onAbrirPainelAdmin?: () => void;

  totalExibido?: number;
  totalGeral?: number;
}

export const EmendasControlGrid: React.FC<EmendasControlGridProps> = ({
  anoCorrente,
  setAnoCorrente,
  anosDisponiveis,
  carregando,
  onIniciarConsulta,
  dados,
  statusBaseOficial,
  onForcarAtualizacaoBase,
  onAtualizarBaseDados,
  onAtualizarConsulta,
  ultimaAtualizacaoBase,
  filtroAno,
  setFiltroAno,
  consolidarPorAno = false,
  onToggleConsolidarPorAno,
  casasSelecionadas,
  onToggleCasa,
  onSelecionarTodasCasas,
  onLimparCasas,
  tiposAutorSelecionados,
  onToggleTipoAutor,
  onSelecionarTodosTiposAutor,
  onLimparTiposAutor,
  tiposEmendaSelecionados,
  onToggleTipoEmenda,
  onSelecionarTodosTiposEmenda,
  onLimparTiposEmenda,
  coletivaAtiva,
  onToggleColetiva,
  filtroPartido,
  setFiltroPartido,
  opcoesPartidos,
  filtroAutor,
  setFiltroAutor,
  opcoesAutores,
  filtroOrgao,
  setFiltroOrgao,
  opcoesOrgaos,
  filtroAcao,
  setFiltroAcao,
  opcoesAcoes,
  filtroMunicipio = "TODOS",
  setFiltroMunicipio,
  opcoesMunicipios = [],
  busca,
  setBusca,
  variavelConsolidacao,
  onToggleConsolidacao,
  onResetFiltros,
  onVoltarInicio,
  onExportarExcel,
  onExportarCsv,
  onExportarHtml,
  onAbrirUploadEmendas,
  onAbrirLimparBaseEmendas,
  onAbrirHistorico,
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
  onAbrirPainelAdmin,
  flagVermelha = false,
  inconsistencias = [],
  onAbrirModalInconsistencia,
  totalExibido,
  totalGeral
}) => {
  const [exportDropdownAberto, setExportDropdownAberto] = useState<boolean>(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown de exportação ao clicar fora
  useEffect(() => {
    const handleClickFora = (event: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(event.target as Node)) {
        setExportDropdownAberto(false);
      }
    };
    if (exportDropdownAberto) {
      document.addEventListener("mousedown", handleClickFora);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
    };
  }, [exportDropdownAberto]);

  // Estado local de Coletiva caso não venha controlado de fora
  const [coletivaLocal, setColetivaLocal] = useState<boolean>(() => {
    return tiposEmendaSelecionados.includes("RP7") || tiposEmendaSelecionados.includes("RP8");
  });

  const coletivaEfetiva = coletivaAtiva !== undefined ? coletivaAtiva : coletivaLocal;

  const handleToggleColetivaInterno = () => {
    if (onToggleColetiva) {
      onToggleColetiva();
    } else {
      if (coletivaEfetiva) {
        setColetivaLocal(false);
        if (tiposEmendaSelecionados.includes("RP7")) onToggleTipoEmenda("RP7");
        if (tiposEmendaSelecionados.includes("RP8")) onToggleTipoEmenda("RP8");
        if (tiposAutorSelecionados.includes("BANCADA")) onToggleTipoAutor("BANCADA");
        if (tiposAutorSelecionados.includes("COMISSAO")) onToggleTipoAutor("COMISSAO");
      } else {
        setColetivaLocal(true);
        if (!tiposEmendaSelecionados.includes("RP7")) onToggleTipoEmenda("RP7");
        if (!tiposEmendaSelecionados.includes("RP8")) onToggleTipoEmenda("RP8");
        if (!tiposAutorSelecionados.includes("BANCADA")) onToggleTipoAutor("BANCADA");
        if (!tiposAutorSelecionados.includes("COMISSAO")) onToggleTipoAutor("COMISSAO");
      }
    }
  };

  // Regras de Habilitação e Dependência
  // 1. Origem: obrigatório ativar Senado ou Câmara
  const temOrigem = casasSelecionadas.length > 0;

  // 2. Tipo de Emenda: liberado quando temOrigem === true
  const tipoEmendaLiberado = temOrigem;
  const individualAtivo = tiposEmendaSelecionados.includes("RP6");
  const bancadaAtiva = tiposEmendaSelecionados.includes("RP7");
  const comissaoAtiva = tiposEmendaSelecionados.includes("RP8");

  // 3. Tipo de Autor: regras condicionais estritas
  const podeEscolherSenadores = temOrigem && casasSelecionadas.includes("SENADO") && individualAtivo;
  const podeEscolherDeputados = temOrigem && casasSelecionadas.includes("CAMARA") && individualAtivo;
  const podeEscolherBancada = temOrigem && coletivaEfetiva;
  const podeEscolherComissao = temOrigem && coletivaEfetiva;

  const senadorAtivo = podeEscolherSenadores && tiposAutorSelecionados.includes("SENADOR");
  const deputadoAtivo = podeEscolherDeputados && tiposAutorSelecionados.includes("DEPUTADO");
  const bancadaAtivaBtn = podeEscolherBancada && tiposAutorSelecionados.includes("BANCADA");
  const comissaoAtivaBtn = podeEscolherComissao && tiposAutorSelecionados.includes("COMISSAO");

  // Filtro de Ano e Consolidação
  const listaAnos = useMemo(() => {
    const setAnos = new Set<number>();
    if (anosDisponiveis && anosDisponiveis.length > 0) {
      anosDisponiveis.forEach(a => setAnos.add(a));
    }
    if (anoCorrente) setAnos.add(anoCorrente);
    dados?.senadores?.forEach(p => {
      p.emendas?.forEach(em => {
        const a = Number(em.anoExercicio || em.anoEmenda || em.ano);
        if (a && !isNaN(a) && a > 2000) {
          setAnos.add(a);
        }
      });
    });
    if (setAnos.size === 0) setAnos.add(anoCorrente || 2026);
    return Array.from(setAnos).sort((a, b) => b - a);
  }, [anosDisponiveis, anoCorrente, dados]);

  const anoValor = filtroAno !== undefined ? filtroAno : String(anoCorrente);
  const anoEhTodos = anoValor === "TODOS";
  const consolidarPorAnoAtivo = anoEhTodos ? true : consolidarPorAno;

  const totalParlamentares = dados?.senadores?.length || 0;
  const todasCasasMarcadas = casasSelecionadas.length === 2;
  const todosAutoresMarcados = tiposAutorSelecionados.length === 4;
  const todasEmendasMarcadas = tiposEmendaSelecionados.length === 3;

  const temFiltroAtivo = 
    !todasCasasMarcadas ||
    !todosAutoresMarcados ||
    !todasEmendasMarcadas ||
    filtroPartido !== "TODOS" ||
    filtroAutor !== "TODOS" ||
    filtroOrgao !== "TODOS" ||
    filtroAcao !== "TODAS" ||
    filtroMunicipio !== "TODOS" ||
    anoEhTodos ||
    consolidarPorAnoAtivo ||
    busca.trim() !== "" ||
    variavelConsolidacao !== "NENHUMA";

  // Conta filtros ativos para exibir badge
  const filtrosAtivosCount = [
    !todasCasasMarcadas,
    !todosAutoresMarcados,
    !todasEmendasMarcadas,
    filtroPartido !== "TODOS",
    filtroAutor !== "TODOS",
    filtroOrgao !== "TODOS",
    filtroAcao !== "TODAS",
    filtroMunicipio !== "TODOS",
    busca.trim() !== "",
    variavelConsolidacao !== "NENHUMA"
  ].filter(Boolean).length;

  const exibirPaineis = moduloIniciado && !telaInicial;

  // Responsividade do título: quando não couber no grid, abrevia para "Emendas"
  const {
    deveAbreviar,
    containerRef,
    fullTextRef,
    flagRef,
    tituloExibido
  } = useTituloModuloResponsivo({
    textoCompleto: "Emendas Parlamentares",
    textoAbreviado: "Emendas",
    temFlagVermelha: Boolean(flagVermelha)
  });

  return (
    <section 
      id="secao-modulo-emendas-parlamentares" 
      aria-label="Módulo de Emendas Parlamentares"
      className="w-full mb-6"
    >
      {/* Medidor invisível para cálculo exato da largura do texto completo */}
      <span
        ref={fullTextRef}
        aria-hidden="true"
        className="invisible fixed -top-[9999px] -left-[9999px] pointer-events-none whitespace-nowrap text-lg sm:text-xl md:text-2xl font-black uppercase tracking-wider"
      >
        Emendas Parlamentares
      </span>

      {/* 1. GRID DO TÍTULO DO MÓDULO (Card independente) */}
      <div 
        id="grid-titulo-modulo-emendas" 
        role={telaInicial || !moduloIniciado ? "button" : undefined}
        tabIndex={telaInicial || !moduloIniciado ? 0 : undefined}
        onClick={telaInicial || !moduloIniciado ? onIniciarConsulta : undefined}
        onKeyDown={telaInicial || !moduloIniciado ? (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onIniciarConsulta();
          }
        } : undefined}
        className={`relative z-30 bg-slate-50/90 border ${
          flagVermelha 
            ? "border-red-800 ring-2 ring-red-900/20 shadow-xs" 
            : "border-slate-200/90"
        } rounded-2xl ${
          telaInicial || !moduloIniciado 
            ? "shadow-xs hover:shadow-md hover:border-[#003366] hover:ring-2 hover:ring-[#003366]/20 group active:scale-[0.99] select-none p-3.5 sm:p-4 cursor-pointer" 
            : "shadow-xs px-2.5 sm:px-4 py-2 sm:py-2.5"
        } flex items-center justify-between gap-2 sm:gap-3 transition`}
      >
        {/* Bloco com Ícone, Título e Badge de Ano à direita */}
        <div id="grid-titulo-emendas" className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
          <div className={`${
            telaInicial || !moduloIniciado
              ? "w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#003366] text-white border border-[#002244] shadow-xs"
              : "w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#003366]/10 text-[#003366] border border-[#003366]/20"
          } flex items-center justify-center shrink-0 transition-all`}>
            <DollarSign className={`${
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
                title="Emendas Parlamentares"
              >
                {tituloExibido}
              </h2>

              {/* Flag Vermelha Proeminente no Grid do Módulo quando houver inconsistência */}
              {flagVermelha && (
                <button
                  ref={flagRef as React.RefObject<HTMLButtonElement>}
                  id="badge-flag-vermelha-grid"
                  type="button"
                  onClick={onAbrirModalInconsistencia}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9px] sm:text-[11px] font-black uppercase bg-red-900 hover:bg-red-950 text-white shadow-xs border border-red-950 animate-pulse cursor-pointer shrink-0 transition"
                  title="Clique para abrir detalhes da inconsistência de dados"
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
                  timestamp={obterUltimaAtualizacaoEmendas()}
                  id="indicador-tempo-atualizacao-emendas-grid"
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

      {/* Banner de Flag Vermelha - Alerta de Inconsistência Bloqueada */}
      {flagVermelha && exibirPaineis && (
        <div 
          id="banner-flag-vermelha-grid" 
          className="my-3 sm:my-4 p-3.5 bg-red-50/90 border-2 border-red-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 bg-red-900 text-white rounded-lg shrink-0 mt-0.5 shadow-xs">
              <Flag className="w-4.5 h-4.5 fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-xs sm:text-sm text-red-950 uppercase tracking-wide">
                  Flag Vermelha: Inconsistência de Dados Detectada
                </span>
                <span className="px-2 py-0.5 bg-red-900 text-white text-[9px] font-black rounded-full uppercase tracking-wider">
                  Bloqueio Preventivo
                </span>
              </div>
              <p className="text-xs text-red-800 mt-1 leading-relaxed">
                A checagem prévia identificou {inconsistencias.length} inconsistência(s) orçamentária(s) nos dados do exercício {anoCorrente}. A apresentação foi vetada preventivamente para resguardar a integridade e os erros foram registrados na Área de Alertas.
              </p>
            </div>
          </div>

          {onAbrirModalInconsistencia && (
            <button
              id="btn-ver-inconsistencias-grid"
              type="button"
              onClick={onAbrirModalInconsistencia}
              className="self-end sm:self-center shrink-0 px-3.5 py-2 bg-red-900 hover:bg-red-950 text-white rounded-xl text-xs font-black shadow-xs hover:shadow-sm border border-red-950 transition cursor-pointer flex items-center gap-1.5"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Ver Inconsistências</span>
            </button>
          )}
        </div>
      )}

      {/* 2. PAINEL DE CONTROLE DE EXPANSÃO E RETRAÇÃO DOS GRIDS */}
      {/* Posicionado ABAIXO do Grid de Botões */}
      {exibirPaineis && (
        <div 
          id="painel-controle-expansao-emendas" 
          className="flex justify-center my-2 sm:my-2.5 select-none"
        >
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 bg-white/95 backdrop-blur-xs rounded-full border border-slate-300 shadow-md">
            {/* 1. Botão para o Grid de Filtros */}
            <button
              type="button"
              id="btn-seta-filtros-emendas"
              onClick={onToggleGridAnexo}
              title={gridAnexoExpandido ? "Recolher Grid de Filtros" : "Expandir Grid de Filtros"}
              className={`flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold border transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                gridAnexoExpandido
                  ? "bg-amber-50/95 border-amber-400 text-amber-950 ring-1.5 ring-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]"
                  : "bg-white hover:bg-slate-50 border-slate-300 text-slate-700 hover:text-[#003366] shadow-2xs hover:shadow-xs"
              }`}
            >
              <Filter className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${temFiltroAtivo ? "text-red-900 animate-pulse" : "text-[#003366]"}`} />
              <span>Filtros</span>
              {gridAnexoExpandido ? (
                <ChevronUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-900" />
              ) : (
                <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-500" />
              )}
            </button>

            {/* 3. Botão para o Grid de Totais */}
            <button
              type="button"
              id="btn-seta-totais-emendas"
              onClick={onToggleTotais}
              title={totaisExpandido ? "Recolher Grid de Totais" : "Expandir Grid de Totais"}
              className={`flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold border transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                totaisExpandido
                  ? "bg-amber-50/95 border-amber-400 text-amber-950 ring-1.5 ring-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]"
                  : "bg-white hover:bg-slate-50 border-slate-300 text-slate-700 hover:text-[#003366] shadow-2xs hover:shadow-xs"
              }`}
            >
              <Layers className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#003366]" />
              <span>Totais</span>
              {totaisExpandido ? (
                <ChevronUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-900" />
              ) : (
                <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-500" />
              )}
            </button>

            {/* 4. Botão para a Tabela de Resultados */}
            <button
              type="button"
              id="btn-seta-tabela-emendas"
              onClick={onToggleTabela}
              title={tabelaExpandida ? "Recolher Tabela de Resultados" : "Expandir Tabela de Resultados"}
              className={`flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold border transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                tabelaExpandida
                  ? "bg-amber-50/95 border-amber-400 text-amber-950 ring-1.5 ring-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]"
                  : "bg-white hover:bg-slate-50 border-slate-300 text-slate-700 hover:text-[#003366] shadow-2xs hover:shadow-xs"
              }`}
            >
              <Table className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#003366]" />
              <span>Tabela</span>
              {tabelaExpandida ? (
                <ChevronUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-900" />
              ) : (
                <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-500" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* 4. GRID DOS FILTROS (Grid próprio separado dos títulos e dos botões) */}
      <AnimatePresence initial={false}>
        {exibirPaineis && gridAnexoExpandido && (
          <motion.div 
            id="grid-filtros-modulo-emendas" 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{
              height: { duration: 0.35, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.24, ease: [0.4, 0, 0.2, 1] }
            }}
            style={{ overflow: exportDropdownAberto ? "visible" : (gridAnexoExpandido ? "visible" : "hidden") }}
            className={`bg-white border border-slate-200/90 rounded-2xl shadow-omni-md p-3 sm:p-4 mb-4 relative ${exportDropdownAberto ? "z-50" : "z-30"}`}
          >
            <div className="p-1 sm:p-2">
              <div 
                id="grid-controles-unificado-emendas"
                className="w-full bg-slate-50/70 border border-slate-200/80 rounded-xl px-3 sm:px-4 pt-4 sm:pt-5 pb-3.5 sm:pb-4 shadow-omni hover:border-slate-300 transition relative z-30 flex flex-col gap-4 sm:gap-5"
              >
                {/* 1. Grid com as Caixas de Seleção em 5 Colunas (Ano, Origem, Tipo de Emenda, Tipo de Autor) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pb-2 sm:pb-3">
              
              {/* Nível 1: Ano do Exercício + Consolidação por Ano */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-ano-emendas"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <Calendar className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Ano</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-ano-emendas"
                    disabled={anoEhTodos}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!anoEhTodos && onToggleConsolidarPorAno) {
                        onToggleConsolidarPorAno();
                      }
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all select-none ${
                      anoEhTodos
                        ? "bg-white text-slate-600 border-slate-300 opacity-90 cursor-not-allowed shadow-2xs"
                        : consolidarPorAnoAtivo
                        ? "bg-white text-[#003366] border-[#003366] ring-1 ring-[#003366]/20 shadow-2xs cursor-pointer active:scale-95"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50 cursor-pointer active:scale-95"
                    }`}
                    title={
                      anoEhTodos
                        ? "Consolidação por ano obrigatória quando selecionado 'Todos os Anos'"
                        : consolidarPorAnoAtivo
                        ? "Consolidação por ano ativa. Clique para desativar."
                        : "Consolidar valores por ano"
                    }
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      (anoEhTodos || consolidarPorAnoAtivo) ? "bg-[#003366] border-[#003366] text-white" : "border-slate-400 bg-white"
                    }`}>
                      {(anoEhTodos || consolidarPorAnoAtivo) && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>

                <div className="relative">
                  <select
                    id="select-filtro-ano-emendas"
                    value={anoValor}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (setFiltroAno) {
                        setFiltroAno(val);
                      }
                      if (val !== "TODOS") {
                        setAnoCorrente(parseInt(val, 10));
                      }
                    }}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      anoValor !== "TODOS"
                        ? "bg-blue-50 border-blue-600 text-blue-900 focus:ring-blue-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODOS" className="text-slate-500 font-normal">Todos os Anos ({listaAnos.length})</option>
                    {listaAnos.map(a => (
                      <option key={a} value={String(a)} className="text-slate-900 font-bold">
                        Exercício de {a}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              
              {/* Nível 2: Origem (Senado e/ou Câmara) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate">
                    <Landmark className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Origem</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-casa"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("CASA");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "CASA"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "CASA" ? "Consolidação por Origem ativa. Clique para desativar." : "Consolidar valores por Origem"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "CASA" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "CASA" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { 
                      id: "SENADO" as CasaLegislativaOpcao, 
                      label: "Senado",
                      corAtiva: "bg-[#003366] border-[#002244] text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-[#002244]"
                    },
                    { 
                      id: "CAMARA" as CasaLegislativaOpcao, 
                      label: "Câmara",
                      corAtiva: "bg-emerald-800 border-emerald-900 text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-emerald-900"
                    }
                  ].map(item => {
                    const selecionado = casasSelecionadas.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        id={`checkbox-casa-${item.id.toLowerCase()}`}
                        onClick={() => onToggleCasa(item.id)}
                        aria-pressed={selecionado}
                        className={`w-full h-[32px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-left transition-all cursor-pointer select-none ${
                          selecionado
                            ? item.corAtiva
                            : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)]"
                        }`}
                      >
                        <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                          selecionado 
                            ? "bg-white/20 border-white/60 text-white" 
                            : "bg-white border-slate-300"
                        }`}>
                          {selecionado && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <span className="text-xs font-bold truncate leading-none flex-1">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nível 3: Tipo de Emenda (Individual e Coletiva com Bancada e Comissão) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate">
                    <Layers className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Tipo de Emenda</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-tipo-emenda"
                    disabled={!tipoEmendaLiberado}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (tipoEmendaLiberado) onToggleConsolidacao("TIPO_EMENDA");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all select-none ${
                      !tipoEmendaLiberado
                        ? "opacity-40 cursor-not-allowed bg-white border-slate-250 text-slate-400"
                        : variavelConsolidacao === "TIPO_EMENDA"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400 cursor-pointer active:scale-95"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50 cursor-pointer active:scale-95"
                    }`}
                    title={variavelConsolidacao === "TIPO_EMENDA" ? "Consolidação por Tipo de Emenda ativa. Clique para desativar." : "Consolidar valores por Tipo de Emenda"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "TIPO_EMENDA" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "TIPO_EMENDA" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {/* Linha principal: Individual (RP6) e Coletiva */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Individual */}
                    <button
                      type="button"
                      id="checkbox-tipo-emenda-rp6"
                      disabled={!tipoEmendaLiberado}
                      onClick={() => onToggleTipoEmenda("RP6")}
                      aria-pressed={individualAtivo}
                      className={`w-full h-[32px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-left transition-all select-none ${
                        !tipoEmendaLiberado
                          ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                          : individualAtivo
                          ? "bg-[#003366] border-[#002244] text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-[#002244] cursor-pointer"
                          : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                      }`}
                      title={!tipoEmendaLiberado ? "Ative Senado ou Câmara em Origem primeiro" : "Emendas Individuais (RP 6)"}
                    >
                      <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                        individualAtivo 
                          ? "bg-white/20 border-white/60 text-white" 
                          : "bg-white border-slate-300"
                      }`}>
                        {individualAtivo && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                      <span className="text-xs font-bold truncate leading-none flex-1">
                        Individual
                      </span>
                    </button>

                    {/* Coletiva (engloba Bancada e Comissão) */}
                    <button
                      type="button"
                      id="checkbox-tipo-emenda-coletiva"
                      disabled={!tipoEmendaLiberado}
                      onClick={handleToggleColetivaInterno}
                      aria-pressed={coletivaEfetiva}
                      className={`w-full h-[32px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-left transition-all select-none ${
                        !tipoEmendaLiberado
                          ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                          : coletivaEfetiva
                          ? "bg-slate-800 border-slate-900 text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-slate-900 cursor-pointer"
                          : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                      }`}
                      title={!tipoEmendaLiberado ? "Ative Senado ou Câmara em Origem primeiro" : "Emendas Coletivas (Bancada e Comissão)"}
                    >
                      <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                        coletivaEfetiva 
                          ? "bg-white/20 border-white/60 text-white" 
                          : "bg-white border-slate-300"
                      }`}>
                        {coletivaEfetiva && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                      <span className="text-xs font-bold truncate leading-none flex-1">
                        Coletiva
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Nível 4: Tipo de Autor (Senadores, Deputados, Bancada, Comissão) */}
              <div className="space-y-1 col-span-1 sm:col-span-2 md:col-span-3 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate">
                    <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Tipo de Autor</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-tipo-autor"
                    disabled={!temOrigem}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (temOrigem) onToggleConsolidacao("TIPO_AUTOR");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all select-none ${
                      !temOrigem
                        ? "opacity-40 cursor-not-allowed bg-white border-slate-250 text-slate-400"
                        : variavelConsolidacao === "TIPO_AUTOR"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400 cursor-pointer active:scale-95"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50 cursor-pointer active:scale-95"
                    }`}
                    title={variavelConsolidacao === "TIPO_AUTOR" ? "Consolidação por Tipo de Autor ativa. Clique para desativar." : "Consolidar valores por Tipo de Autor"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "TIPO_AUTOR" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "TIPO_AUTOR" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {/* Senadores */}
                  <button
                    type="button"
                    id="checkbox-tipo-autor-senador"
                    disabled={!podeEscolherSenadores}
                    onClick={() => onToggleTipoAutor("SENADOR")}
                    aria-pressed={senadorAtivo}
                    className={`w-full h-[32px] flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left transition-all select-none ${
                      !podeEscolherSenadores
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                        : senadorAtivo
                        ? "bg-[#003366] border-[#002244] text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-[#002244] cursor-pointer"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                    }`}
                    title={!podeEscolherSenadores ? "Habilitado quando 'Senado' em Origem e 'Individual' em Tipo de Emenda estiverem ativos" : "Senadores da República"}
                  >
                    <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                      senadorAtivo
                        ? "bg-white/20 border-white/60 text-white" 
                        : "bg-white border-slate-300"
                    }`}>
                      {senadorAtivo && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                    <span className="text-xs font-bold truncate leading-none flex-1">
                      Senadores
                    </span>
                  </button>

                  {/* Deputados */}
                  <button
                    type="button"
                    id="checkbox-tipo-autor-deputado"
                    disabled={!podeEscolherDeputados}
                    onClick={() => onToggleTipoAutor("DEPUTADO")}
                    aria-pressed={deputadoAtivo}
                    className={`w-full h-[32px] flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left transition-all select-none ${
                      !podeEscolherDeputados
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                        : deputadoAtivo
                        ? "bg-emerald-800 border-emerald-900 text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-emerald-900 cursor-pointer"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                    }`}
                    title={!podeEscolherDeputados ? "Habilitado quando 'Câmara' em Origem e 'Individual' em Tipo de Emenda estiverem ativos" : "Deputados Federais"}
                  >
                    <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                      deputadoAtivo
                        ? "bg-white/20 border-white/60 text-white" 
                        : "bg-white border-slate-300"
                    }`}>
                      {deputadoAtivo && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                    <span className="text-xs font-bold truncate leading-none flex-1">
                      Deputados
                    </span>
                  </button>

                  {/* Bancada */}
                  <button
                    type="button"
                    id="checkbox-tipo-autor-bancada"
                    disabled={!podeEscolherBancada}
                    onClick={() => onToggleTipoAutor("BANCADA")}
                    aria-pressed={bancadaAtivaBtn}
                    className={`w-full h-[32px] flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left transition-all select-none ${
                      !podeEscolherBancada
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                        : bancadaAtivaBtn
                        ? "bg-slate-800 border-slate-900 text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-slate-900 cursor-pointer"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                    }`}
                    title={!podeEscolherBancada ? "Habilitado quando 'Coletiva' estiver ativa em Tipo de Emenda" : "Bancadas Estaduais"}
                  >
                    <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                      bancadaAtivaBtn
                        ? "bg-white/20 border-white/60 text-white" 
                        : "bg-white border-slate-300"
                    }`}>
                      {bancadaAtivaBtn && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                    <span className="text-xs font-bold truncate leading-none flex-1">
                      Bancada
                    </span>
                  </button>

                  {/* Comissão */}
                  <button
                    type="button"
                    id="checkbox-tipo-autor-comissao"
                    disabled={!podeEscolherComissao}
                    onClick={() => onToggleTipoAutor("COMISSAO")}
                    aria-pressed={comissaoAtivaBtn}
                    className={`w-full h-[32px] flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left transition-all select-none ${
                      !podeEscolherComissao
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                        : comissaoAtivaBtn
                        ? "bg-orange-800 border-orange-900 text-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] hover:bg-orange-900 cursor-pointer"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-600 hover:text-slate-900 shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] cursor-pointer"
                    }`}
                    title={!podeEscolherComissao ? "Habilitado quando 'Coletiva' estiver ativa em Tipo de Emenda" : "Comissões Permanentes"}
                  >
                    <div className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                      comissaoAtivaBtn
                        ? "bg-white/20 border-white/60 text-white" 
                        : "bg-white border-slate-300"
                    }`}>
                      {comissaoAtivaBtn && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                    <span className="text-xs font-bold truncate leading-none flex-1">
                      Comissão
                    </span>
                  </button>
                </div>
              </div>

            </div>

            {/* Bloco Inferior: Campos de Seleção com Listas Suspensas e Busca em 5 Colunas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
              
              {/* Nível 5: Partido */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-partido"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Partido</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-partido"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("PARTIDO");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "PARTIDO"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "PARTIDO" ? "Consolidação por Partido ativa. Clique para desativar." : "Consolidar valores por Partido"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "PARTIDO" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "PARTIDO" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>
                <div className="relative">
                  <select
                    id="select-filtro-partido"
                    value={filtroPartido}
                    onChange={(e) => setFiltroPartido(e.target.value)}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      filtroPartido !== "TODOS"
                        ? "bg-blue-50 border-blue-600 text-blue-900 focus:ring-blue-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODOS" className="text-slate-500 font-normal">Todos os Partidos</option>
                    {opcoesPartidos.map((p, idx) => (
                      <option key={`${p}-${idx}`} value={p} className="text-slate-900 font-bold">
                        {p}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Nível 6: Autor */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-autor"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="truncate">Autor</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-autor"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("AUTOR");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "AUTOR"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "AUTOR" ? "Consolidação por Autor ativa. Clique para desativar." : "Consolidar valores por Autor"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "AUTOR" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "AUTOR" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>
                <div className="relative">
                  <select
                    id="select-filtro-autor"
                    value={filtroAutor}
                    onChange={(e) => setFiltroAutor(e.target.value)}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      filtroAutor !== "TODOS"
                        ? "bg-emerald-50 border-emerald-600 text-emerald-950 focus:ring-emerald-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODOS" className="text-slate-500 font-normal">Todos os Autores</option>
                    {opcoesAutores.map((aut, idx) => (
                      <option key={`${aut.codigo || aut.nome}-${idx}`} value={aut.nome} className="text-slate-900 font-bold">
                        {aut.nome} {aut.partido ? `(${aut.partido}${aut.uf ? `-${aut.uf}` : ''})` : ''} {aut.casa === 'CAMARA' ? '• CD' : aut.casa === 'SENADO' ? '• SF' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Nível 7: Órgão */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-orgao"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <Building2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="truncate">Órgão</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-orgao"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("ORGAO");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "ORGAO"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "ORGAO" ? "Consolidação por Órgão ativa. Clique para desativar." : "Consolidar valores por Órgão"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "ORGAO" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "ORGAO" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>
                <div className="relative">
                  <select
                    id="select-filtro-orgao"
                    value={filtroOrgao}
                    onChange={(e) => setFiltroOrgao(e.target.value)}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      filtroOrgao !== "TODOS"
                        ? "bg-emerald-50 border-emerald-600 text-emerald-950 focus:ring-emerald-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODOS" className="text-slate-500 font-normal">Todos os Órgãos</option>
                    {opcoesOrgaos.map((org, idx) => (
                      <option key={`${org}-${idx}`} value={org} className="text-slate-900 font-bold">
                        {org}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Nível 8: Ação */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-acao"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="truncate">Ação</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-acao"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("ACAO");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "ACAO"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "ACAO" ? "Consolidação por Ação ativa. Clique para desativar." : "Consolidar valores por Ação"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "ACAO" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "ACAO" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>
                <div className="relative">
                  <select
                    id="select-filtro-acao"
                    value={filtroAcao}
                    onChange={(e) => setFiltroAcao(e.target.value)}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      filtroAcao !== "TODAS"
                        ? "bg-emerald-50 border-emerald-600 text-emerald-950 focus:ring-emerald-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODAS" className="text-slate-500 font-normal">Todas as Ações</option>
                    {opcoesAcoes.map((ac, idx) => (
                      <option key={`${ac}-${idx}`} value={ac} title={ac} className="text-slate-900 font-bold">
                        {ac.length > 55 ? `${ac.substring(0, 55)}...` : ac}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Nível 9: Município de Aplicação (Destino) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="select-filtro-municipio"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">Município</span>
                  </label>
                  <button
                    type="button"
                    id="btn-consolidar-municipio"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleConsolidacao("MUNICIPIO");
                    }}
                    className={`h-[19px] inline-flex items-center gap-1 px-1.5 py-0 rounded text-[9px] font-bold border transition-all cursor-pointer select-none active:scale-95 ${
                      variavelConsolidacao === "MUNICIPIO"
                        ? "bg-[#003366] text-white border-[#002244] shadow-[0_0_8px_rgba(250,204,21,0.75)] ring-1.5 ring-yellow-400"
                        : "bg-white text-slate-500 hover:text-[#003366] border-slate-300 hover:border-[#003366] shadow-2xs hover:bg-slate-50"
                    }`}
                    title={variavelConsolidacao === "MUNICIPIO" ? "Consolidação por Município de Aplicação ativa. Clique para desativar." : "Consolidar valores por Município de Aplicação"}
                  >
                    <div className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center transition-colors ${
                      variavelConsolidacao === "MUNICIPIO" ? "bg-white border-white text-[#003366]" : "border-slate-400 bg-white"
                    }`}>
                      {variavelConsolidacao === "MUNICIPIO" && <Check className="w-2 h-2 stroke-[3.5]" />}
                    </div>
                    <span>Consolidar</span>
                  </button>
                </div>
                <div className="relative">
                  <select
                    id="select-filtro-municipio"
                    value={filtroMunicipio}
                    onChange={(e) => setFiltroMunicipio && setFiltroMunicipio(e.target.value)}
                    className={`w-full h-[32px] px-3 py-1 pr-8 border rounded-lg text-xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:shadow-[0_2px_5px_rgba(0,0,0,0.15)] focus:ring-2 focus:outline-none transition cursor-pointer appearance-none ${
                      filtroMunicipio !== "TODOS"
                        ? "bg-amber-50 border-amber-600 text-amber-950 focus:ring-amber-500/20"
                        : "bg-white border-slate-300 hover:border-[#003366] text-slate-500 font-normal focus:border-[#003366] focus:ring-[#003366]/20"
                    }`}
                  >
                    <option value="TODOS" className="text-slate-500 font-normal">Todos os Municípios</option>
                    {opcoesMunicipios.map((mun, idx) => (
                      <option key={`${mun.chave || mun.nome}-${idx}`} value={mun.chave || mun.nome} title={mun.label} className="text-slate-900 font-bold">
                        {mun.label.length > 40 ? `${mun.label.substring(0, 40)}...` : mun.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Busca por palavras e Botão Limpar Filtros */}
              <div className="space-y-1 col-span-1 sm:col-span-2 md:col-span-3 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <label 
                    htmlFor="input-busca-emendas-dinamica"
                    className="text-[10.5px] font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5 truncate"
                  >
                    <Search className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">Busca por palavras</span>
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <div 
                    id="campo-busca-unificado-emendas-container"
                    className="flex-1 min-w-0 h-[32px] flex items-center gap-2 px-3 border rounded-lg bg-white border-slate-300 hover:border-[#003366] focus-within:border-[#003366] shadow-[0_1px_3px_rgba(0,0,0,0.1)] focus-within:ring-2 focus-within:ring-[#003366]/20 transition"
                  >
                    <Search className="w-3.5 h-3.5 shrink-0 text-[#003366]" />
                    <input
                      id="input-busca-emendas-dinamica"
                      type="text"
                      placeholder="Busca por palavras..."
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      className="w-full bg-transparent border-0 outline-none text-[#003366] font-bold text-xs placeholder:text-slate-400 placeholder:font-normal leading-none"
                      title="Busca por palavras..."
                    />
                    {busca && (
                      <button
                        type="button"
                        onClick={() => setBusca("")}
                        className="text-slate-400 hover:text-red-900 p-0.5 cursor-pointer shrink-0 transition"
                        title="Limpar busca"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* 1. Botão Limpar Filtros (Somente Ícone, metade da largura) */}
                  <button
                    type="button"
                    id="btn-limpar-filtros-grid-emendas"
                    onClick={onResetFiltros}
                    className="h-[32px] w-[34px] flex items-center justify-center rounded-lg text-[10.5px] font-bold uppercase tracking-tight transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-xs hover:shadow-sm active:scale-[0.98] shrink-0"
                    title="Limpar todos os filtros da base de Emendas"
                  >
                    <BrushCleaning className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  </button>

                  {/* 2. Botão Exportar (À direita de Limpar Filtros, somente ícone, cor verde escuro, metade da largura) */}
                  <div className={`relative shrink-0 ${exportDropdownAberto ? "z-50" : "z-10"}`} ref={exportDropdownRef}>
                    <button
                      type="button"
                      id="btn-exportar-grid-emendas"
                      onClick={() => setExportDropdownAberto(prev => !prev)}
                      className="h-[32px] w-[34px] flex items-center justify-center rounded-lg transition cursor-pointer select-none bg-[#065f46] hover:bg-[#044e38] text-white border border-[#044e38] shadow-xs hover:shadow-sm active:scale-[0.98] shrink-0"
                      title="Exportar arquivos (HTML, Excel, CSV)"
                      aria-expanded={exportDropdownAberto}
                      aria-haspopup="true"
                    >
                      <Download className="w-3.5 h-3.5 text-white shrink-0" />
                    </button>

                    <AnimatePresence>
                      {exportDropdownAberto && (
                        <motion.div
                          id="dropdown-menu-exportar-emendas-grid"
                          initial={{ opacity: 0, y: 4, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.96 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 top-full mt-2 z-[100] min-w-[220px] bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 overflow-hidden ring-1 ring-black/10"
                        >
                          <div className="px-3 py-1 text-[9px] font-extrabold uppercase text-slate-400 tracking-wider">
                            Formato de Exportação
                          </div>
                          <button
                            type="button"
                            id="btn-exportar-html-opcao"
                            onClick={() => {
                              setExportDropdownAberto(false);
                              if (onExportarHtml) onExportarHtml();
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-900 flex items-center gap-2 transition cursor-pointer border-b border-slate-100"
                          >
                            <FileCode className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Exportar Relatório HTML (.html)</span>
                          </button>
                          <button
                            type="button"
                            id="btn-exportar-excel-opcao"
                            onClick={() => {
                              setExportDropdownAberto(false);
                              if (onExportarExcel) onExportarExcel();
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 transition cursor-pointer"
                          >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Exportar Excel (.xlsx)</span>
                          </button>
                          <button
                            type="button"
                            id="btn-exportar-csv-opcao"
                            onClick={() => {
                              setExportDropdownAberto(false);
                              if (onExportarCsv) onExportarCsv();
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#003366] flex items-center gap-2 transition cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Exportar CSV (.csv)</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* 3. Botão Consultar (À direita de Exportar, com ícone e texto, tamanho que o botão limpar filtros tinha) */}
                  <button
                    type="button"
                    id="btn-consultar-grid-emendas"
                    onClick={onAtualizarConsulta || onIniciarConsulta}
                    disabled={carregando}
                    className="h-[32px] px-3 sm:px-3.5 flex items-center justify-center gap-1.5 rounded-lg text-[10.5px] font-bold uppercase tracking-tight transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-xs hover:shadow-sm active:scale-[0.98] shrink-0 disabled:opacity-50"
                    title="Executar ou atualizar consulta com os filtros selecionados"
                  >
                    <Search className="w-3.5 h-3.5 text-amber-400 shrink-0 stroke-[2.5]" />
                    <span>{carregando ? "Consultando..." : "Consultar"}</span>
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      </motion.div>
      )}
      </AnimatePresence>
    </section>
  );
};
