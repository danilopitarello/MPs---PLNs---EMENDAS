import React, { useState, useMemo } from "react";
import { SiopItem } from "../types";
import { 
  ArrowLeft, 
  FileSpreadsheet, 
  Search, 
  Filter, 
  RotateCcw, 
  Database, 
  Building2, 
  Layers, 
  DollarSign, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight,
  Info,
  SlidersHorizontal,
  FileCheck
} from "lucide-react";
import { exportRawDataToExcel } from "../utils/exportUtils";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { Table as TableIcon } from "lucide-react";

interface RawDataVerificationViewProps {
  linhasSiop?: SiopItem[];
  anoConsultado: number | number[];
  incluirReabertas?: boolean;
  onVoltar: () => void;
  onAbrirTabelaMemoria?: () => void;
}

export const RawDataVerificationView: React.FC<RawDataVerificationViewProps> = ({
  linhasSiop = [],
  anoConsultado,
  incluirReabertas,
  onVoltar,
  onAbrirTabelaMemoria,
}) => {
  const [busca, setBusca] = useState("");
  const [filtroMp, setFiltroMp] = useState("TODAS");
  const [filtroOrgao, setFiltroOrgao] = useState("TODOS");
  const [filtroTipoCredito, setFiltroTipoCredito] = useState("TODOS");
  const [ordenacao, setOrdenacao] = useState<{ campo: keyof SiopItem | "saldoAEmpenhar"; direcao: "asc" | "desc" }>({
    campo: "dotacaoatual",
    direcao: "desc"
  });

  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState<number | "TODOS">(50);

  const formatBRL = (val: number) => {
    return "R$ " + (val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Listas de opções para filtros
  const mpsUnicas = useMemo(() => {
    const set = new Set<string>();
    (linhasSiop || []).forEach(l => {
      if (l && l.mp_vinculada) set.add(l.mp_vinculada);
    });
    return Array.from(set).sort();
  }, [linhasSiop]);

  const orgaosUnicos = useMemo(() => {
    const set = new Set<string>();
    (linhasSiop || []).forEach(l => {
      if (l && l.descricaoorgao) set.add(l.descricaoorgao);
    });
    return Array.from(set).sort();
  }, [linhasSiop]);

  const tiposCreditoUnicos = useMemo(() => {
    const set = new Set<string>();
    (linhasSiop || []).forEach(l => {
      if (l) {
        if (l.tipo_credito) set.add(l.tipo_credito);
        else if (l.origem_credito) set.add(l.origem_credito);
      }
    });
    return Array.from(set).sort();
  }, [linhasSiop]);

  // Filtragem
  const linhasFiltradas = useMemo(() => {
    return (linhasSiop || []).filter(l => {
      if (!l) return false;
      const termo = busca.toLowerCase().trim();
      const coincideBusca = !termo || 
        (l.mp_vinculada && l.mp_vinculada.toLowerCase().includes(termo)) ||
        (l.descricaoorgao && l.descricaoorgao.toLowerCase().includes(termo)) ||
        (l.orgao && l.orgao.toLowerCase().includes(termo)) ||
        (l.descricaouo && l.descricaouo.toLowerCase().includes(termo)) ||
        (l.uo && l.uo.toLowerCase().includes(termo)) ||
        (l.tituloacao && l.tituloacao.toLowerCase().includes(termo)) ||
        (l.acao && l.acao.toLowerCase().includes(termo)) ||
        (l.pidescricao && l.pidescricao.toLowerCase().includes(termo)) ||
        (l.plano_interno && l.plano_interno.toLowerCase().includes(termo)) ||
        (l.descricaofuncao && l.descricaofuncao.toLowerCase().includes(termo)) ||
        (l.descricaosubfuncao && l.descricaosubfuncao.toLowerCase().includes(termo));

      const coincideMp = filtroMp === "TODAS" || l.mp_vinculada === filtroMp;
      const coincideOrgao = filtroOrgao === "TODOS" || l.descricaoorgao === filtroOrgao;
      const coincideTipo = filtroTipoCredito === "TODOS" || l.tipo_credito === filtroTipoCredito || l.origem_credito === filtroTipoCredito;

      return coincideBusca && coincideMp && coincideOrgao && coincideTipo;
    });
  }, [linhasSiop, busca, filtroMp, filtroOrgao, filtroTipoCredito]);

  // Ordenação
  const linhasOrdenadas = useMemo(() => {
    return [...linhasFiltradas].sort((a, b) => {
      let valA: any;
      let valB: any;

      if (ordenacao.campo === "saldoAEmpenhar") {
        valA = (a.dotacaoatual || 0) - (a.empenhado || 0);
        valB = (b.dotacaoatual || 0) - (b.empenhado || 0);
      } else {
        valA = a[ordenacao.campo];
        valB = b[ordenacao.campo];
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return ordenacao.direcao === "asc" ? valA - valB : valB - valA;
      }
      const strA = String(valA || "").toLowerCase();
      const strB = String(valB || "").toLowerCase();
      return ordenacao.direcao === "asc" ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [linhasFiltradas, ordenacao]);

  // Totais consolidados das linhas filtradas
  const totais = useMemo(() => {
    const dotacaoInicial = linhasFiltradas.reduce((acc, curr) => acc + (curr.dotacaoinicial || 0), 0);
    const dotacaoAtual = linhasFiltradas.reduce((acc, curr) => acc + (curr.dotacaoatual || 0), 0);
    const empenhado = linhasFiltradas.reduce((acc, curr) => acc + (curr.empenhado || 0), 0);
    const liquidado = linhasFiltradas.reduce((acc, curr) => acc + (curr.empenholiquidado || 0), 0);
    const pago = linhasFiltradas.reduce((acc, curr) => acc + (curr.pago || 0), 0);
    const saldoAEmpenhar = dotacaoAtual - empenhado;
    const percEmpenhado = dotacaoAtual > 0 ? (empenhado / dotacaoAtual) * 100 : 0;
    const percPago = dotacaoAtual > 0 ? (pago / dotacaoAtual) * 100 : 0;

    return {
      qtd: linhasFiltradas.length,
      dotacaoInicial,
      dotacaoAtual,
      empenhado,
      liquidado,
      pago,
      saldoAEmpenhar,
      percEmpenhado,
      percPago
    };
  }, [linhasFiltradas]);

  // Paginação
  const totalPaginas = itensPorPagina === "TODOS" ? 1 : Math.ceil(linhasOrdenadas.length / (itensPorPagina as number)) || 1;
  
  const linhasPaginadas = useMemo(() => {
    if (itensPorPagina === "TODOS") return linhasOrdenadas;
    const inicio = (paginaAtual - 1) * (itensPorPagina as number);
    return linhasOrdenadas.slice(inicio, inicio + (itensPorPagina as number));
  }, [linhasOrdenadas, paginaAtual, itensPorPagina]);

  const handleExportarExcelBruto = () => {
    exportRawDataToExcel(linhasFiltradas, anoConsultado, {
      busca: busca.trim() || undefined,
      filtroMp: filtroMp !== "TODAS" ? filtroMp : undefined,
      filtroOrgao: filtroOrgao !== "TODOS" ? filtroOrgao : undefined,
      filtroTipoCredito: filtroTipoCredito !== "TODOS" ? filtroTipoCredito : undefined,
      incluirReabertas: incluirReabertas,
      totalLinhasGerais: linhasSiop.length
    });
  };

  const alternarOrdenacao = (campo: keyof SiopItem | "saldoAEmpenhar") => {
    if (ordenacao.campo === campo) {
      setOrdenacao({
        campo,
        direcao: ordenacao.direcao === "asc" ? "desc" : "asc"
      });
    } else {
      setOrdenacao({ campo, direcao: "desc" });
    }
  };

  const limparFiltros = () => {
    setBusca("");
    setFiltroMp("TODAS");
    setFiltroOrgao("TODOS");
    setFiltroTipoCredito("TODOS");
    setPaginaAtual(1);
  };

  const temFiltrosAtivos = busca !== "" || filtroMp !== "TODAS" || filtroOrgao !== "TODOS" || filtroTipoCredito !== "TODOS";

  return (
    <div id="verificacao-dados-brutos-root" className="space-y-6 animate-in fade-in duration-200">
      
      {/* Barra de Navegação e Ações Principais */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-omni flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            id="btn-voltar-consolidado"
            onClick={onVoltar}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer border border-slate-200"
            title="Retornar para o painel principal com a tabela consolidada"
          >
            <ArrowLeft className="w-4 h-4 text-[#003366]" />
            <span>Voltar ao Painel Consolidado</span>
          </button>

          <div>
            <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-[#003366]" />
              Verificação de Dados Brutos Orçamentários da União
            </h1>
            <p className="text-xs text-slate-500">
              Registros orçamentários detalhados (linha a linha) que compõem os cálculos consolidados das Medidas Provisórias.
            </p>
          </div>
        </div>

        {/* Ações: Download Excel e Tabela de Memória */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {onAbrirTabelaMemoria && (
            <button
              id="btn-abrir-memoria-em-dados-brutos"
              type="button"
              onClick={onAbrirTabelaMemoria}
              className="flex items-center gap-2 px-3.5 py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer w-full sm:w-auto justify-center"
              title="Abrir Tabela de Memória de Cálculo detalhada com vínculos e integridade"
            >
              <TableIcon className="w-4 h-4 text-emerald-300" />
              <span>Tabela de Memória de Cálculo</span>
            </button>
          )}

          <button
            id="btn-baixar-excel-dados-brutos"
            onClick={handleExportarExcelBruto}
            disabled={linhasFiltradas.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer w-full sm:w-auto justify-center"
            title="Baixar todas as linhas brutas filtradas em formato Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Baixar Dados Brutos em Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Cards de Métricas e Totais dos Dados Brutos */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-omni">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Linhas / Registros
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black text-slate-900">
              {totais.qtd.toLocaleString("pt-BR")}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              de {linhasSiop.length.toLocaleString("pt-BR")} totais
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-omni">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Dotação Atual Total
          </span>
          <div className="mt-1">
            <span className="text-lg font-black text-[#003366]">
              {formatBRL(totais.dotacaoAtual)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-omni">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Empenhado Total
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-lg font-black text-emerald-800">
              {formatBRL(totais.empenhado)}
            </span>
            <span className="text-xs font-bold text-emerald-700">
              ({totais.percEmpenhado.toFixed(1)}%)
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-omni">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Pago Total
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-lg font-black text-blue-800">
              {formatBRL(totais.pago)}
            </span>
            <span className="text-xs font-bold text-blue-700">
              ({totais.percPago.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-omni space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Campo de Busca Rápida */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="input-busca-dados-brutos"
              type="text"
              placeholder="Buscar por MP, Órgão, Unidade Orçamentária, Ação, PO/PI, Função..."
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPaginaAtual(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
            />
          </div>

          {/* Filtros em Linha */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Filtro por MP */}
            <select
              id="select-filtro-mp-brutos"
              value={filtroMp}
              onChange={(e) => {
                setFiltroMp(e.target.value);
                setPaginaAtual(1);
              }}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer max-w-[180px] truncate"
            >
              <option value="TODAS">Todas as MPs ({mpsUnicas.length})</option>
              {mpsUnicas.map((mp, i) => (
                <option key={i} value={mp}>{mp}</option>
              ))}
            </select>

            {/* Filtro por Órgão */}
            <select
              id="select-filtro-orgao-brutos"
              value={filtroOrgao}
              onChange={(e) => {
                setFiltroOrgao(e.target.value);
                setPaginaAtual(1);
              }}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer max-w-[200px] truncate"
            >
              <option value="TODOS">Todos os Órgãos ({orgaosUnicos.length})</option>
              {orgaosUnicos.map((orgao, i) => (
                <option key={i} value={orgao}>{orgao}</option>
              ))}
            </select>

            {/* Filtro por Tipo de Crédito */}
            <select
              id="select-filtro-tipo-credito-brutos"
              value={filtroTipoCredito}
              onChange={(e) => {
                setFiltroTipoCredito(e.target.value);
                setPaginaAtual(1);
              }}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer max-w-[160px] truncate"
            >
              <option value="TODOS">Todos os Tipos</option>
              {tiposCreditoUnicos.map((tipo, i) => (
                <option key={i} value={tipo}>{tipo}</option>
              ))}
            </select>

            {/* Limpar Filtros */}
            {temFiltrosAtivos && (
              <button
                id="btn-limpar-filtros-brutos"
                onClick={limparFiltros}
                className="flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition cursor-pointer"
                title="Limpar todos os filtros aplicados"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}

          </div>
        </div>
      </div>

      {/* Tabela de Dados Brutos */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-omni-md overflow-hidden">
        
        {/* Cabeçalho da Tabela e Controles de Exibição */}
        <div className="p-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-[#003366]" />
            <span className="font-bold text-slate-800">
              Registros Brutos Consolidados
            </span>
            <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold text-[11px]">
              {linhasFiltradas.length} encontrados
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Exibir:</span>
              <select
                id="select-itens-por-pagina"
                value={itensPorPagina}
                onChange={(e) => {
                  const v = e.target.value === "TODOS" ? "TODOS" : parseInt(e.target.value, 10);
                  setItensPorPagina(v);
                  setPaginaAtual(1);
                }}
                className="bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-[#003366] cursor-pointer"
              >
                <option value={25}>25 por pág.</option>
                <option value={50}>50 por pág.</option>
                <option value={100}>100 por pág.</option>
                <option value={200}>200 por pág.</option>
                <option value="TODOS">Todos ({linhasFiltradas.length})</option>
              </select>
            </div>
          </div>
        </div>

        {/* Container da Tabela com Rolagem Horizontal e Cabeçalho Fixo */}
        <EdgeScrollTableContainer id="grid-dados-brutos-scroll" className="max-h-[600px]">
          <table id="tabela-dados-brutos-siop" className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-20 bg-[#003366] text-white text-[11px] uppercase tracking-wider font-bold select-none shadow-sm">
              <tr>
                <th className="py-2.5 px-3 border-r border-white/10 text-center w-12">#</th>
                <th className="py-2.5 px-3 border-r border-white/10 text-center w-16">Ano</th>
                <th 
                  onClick={() => alternarOrdenacao("mp_vinculada")}
                  className="py-2.5 px-3 border-r border-white/10 cursor-pointer hover:bg-white/10 min-w-[130px]"
                >
                  <div className="flex items-center justify-between">
                    <span>MP Vinculada</span>
                    {ordenacao.campo === "mp_vinculada" && <span>{ordenacao.direcao === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th 
                  onClick={() => alternarOrdenacao("descricaoorgao")}
                  className="py-2.5 px-3 border-r border-white/10 cursor-pointer hover:bg-white/10 min-w-[200px]"
                >
                  <div className="flex items-center justify-between">
                    <span>Órgão / UO</span>
                    {ordenacao.campo === "descricaoorgao" && <span>{ordenacao.direcao === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th className="py-2.5 px-3 border-r border-white/10 min-w-[180px]">
                  Função / Subfunção
                </th>
                <th className="py-2.5 px-3 border-r border-white/10 min-w-[220px]">
                  Programa / Ação
                </th>
                <th className="py-2.5 px-3 border-r border-white/10 min-w-[180px]">
                  Plano Orçamentário / PI
                </th>
                <th className="py-2.5 px-2 border-r border-white/10 text-center w-16">RP</th>
                <th 
                  onClick={() => alternarOrdenacao("dotacaoatual")}
                  className="py-2.5 px-3 border-r border-white/10 text-right cursor-pointer hover:bg-white/10 min-w-[130px]"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Dotação Atual (R$)</span>
                    {ordenacao.campo === "dotacaoatual" && <span>{ordenacao.direcao === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th 
                  onClick={() => alternarOrdenacao("empenhado")}
                  className="py-2.5 px-3 border-r border-white/10 text-right cursor-pointer hover:bg-white/10 min-w-[130px]"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Empenhado (R$)</span>
                    {ordenacao.campo === "empenhado" && <span>{ordenacao.direcao === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th 
                  onClick={() => alternarOrdenacao("pago")}
                  className="py-2.5 px-3 text-right cursor-pointer hover:bg-white/10 min-w-[130px]"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Pago (R$)</span>
                    {ordenacao.campo === "pago" && <span>{ordenacao.direcao === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {linhasPaginadas.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500">
                    <p className="font-semibold text-sm">Nenhum registro bruto encontrado com os filtros selecionados.</p>
                    <p className="text-xs text-slate-400 mt-1">Tente remover os termos de busca ou filtros aplicados.</p>
                    {temFiltrosAtivos && (
                      <button
                        onClick={limparFiltros}
                        className="mt-3 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition"
                      >
                        Limpar Filtros
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                linhasPaginadas.map((l, index) => {
                  const indiceGlobal = itensPorPagina === "TODOS" 
                    ? index + 1 
                    : (paginaAtual - 1) * (itensPorPagina as number) + index + 1;
                  
                  const percEmp = l.dotacaoatual > 0 ? ((l.empenhado / l.dotacaoatual) * 100).toFixed(1) : "0.0";
                  
                  return (
                    <tr 
                      key={`${l.anoexercicio}-${l.orgao}-${l.acao}-${l.plano_interno}-${index}`}
                      className="hover:bg-blue-50/40 transition-colors odd:bg-white even:bg-slate-50/50 text-slate-800"
                    >
                      {/* # Índice */}
                      <td className="py-2 px-3 text-center text-slate-400 font-mono text-[10px] border-r border-slate-200">
                        {indiceGlobal}
                      </td>

                      {/* Ano Exercício */}
                      <td className="py-2 px-3 text-center font-bold text-slate-700 border-r border-slate-200">
                        {l.anoexercicio}
                      </td>

                      {/* MP Vinculada */}
                      <td className="py-2 px-3 border-r border-slate-200">
                        {l.mp_vinculada ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#003366] bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                            {l.mp_vinculada}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Não associada</span>
                        )}
                        {l.tipo_credito && (
                          <span className="block text-[10px] text-slate-500 mt-0.5">
                            {l.tipo_credito}
                          </span>
                        )}
                      </td>

                      {/* Órgão / UO */}
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="font-semibold text-slate-900 leading-tight">
                          {l.descricaoorgao}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          UO {l.uo}: {l.descricaouo}
                        </div>
                      </td>

                      {/* Função / Subfunção */}
                      <td className="py-2 px-3 border-r border-slate-200 text-slate-600">
                        <div className="font-medium text-slate-800 leading-tight">
                          {l.descricaofuncao || l.funcao}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {l.descricaosubfuncao || l.subfuncao}
                        </div>
                      </td>

                      {/* Programa / Ação */}
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="font-medium text-slate-900 leading-tight">
                          <span className="font-bold text-[#003366]">{l.acao}</span> - {l.tituloacao}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Prog: {l.tituloprograma || l.programa}
                        </div>
                      </td>

                      {/* Plano Orçamentário / PI */}
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="font-mono text-[11px] font-bold text-slate-800">
                          {l.plano_interno || "N/A"}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate max-w-[200px]" title={l.pidescricao}>
                          {l.pidescricao || "Sem descrição"}
                        </div>
                      </td>

                      {/* RP */}
                      <td className="py-2 px-2 text-center font-bold text-slate-600 text-[10px] border-r border-slate-200">
                        {l.rp_atual || "-"}
                      </td>

                      {/* Dotação Atual */}
                      <td className="py-2 px-3 text-right border-r border-slate-200">
                        <div className="font-mono font-bold text-slate-900">
                          {formatBRL(l.dotacaoatual)}
                        </div>
                        {l.dotacaoinicial > 0 && l.dotacaoinicial !== l.dotacaoatual && (
                          <div className="text-[10px] text-slate-500 font-mono" title="Dotação Inicial da Linha Orçamentária">
                            Inicial: {formatBRL(l.dotacaoinicial)}
                          </div>
                        )}
                      </td>

                      {/* Empenhado */}
                      <td className="py-2 px-3 text-right border-r border-slate-200">
                        <div className="font-mono font-bold text-emerald-800">
                          {formatBRL(l.empenhado)}
                        </div>
                        <div className="text-[10px] text-emerald-600 font-semibold">
                          {percEmp}%
                        </div>
                      </td>

                      {/* Pago */}
                      <td className="py-2 px-3 text-right">
                        <div className="font-mono font-bold text-blue-800">
                          {formatBRL(l.pago)}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Liq: {formatBRL(l.empenholiquidado)}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Rodapé da Tabela com Totais */}
            {linhasFiltradas.length > 0 && (
              <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 sticky bottom-0 z-10 text-xs">
                <tr>
                  <td colSpan={8} className="py-3 px-3 text-right uppercase tracking-wider text-slate-700 border-r border-slate-300">
                    Total dos Registros Filtrados ({linhasFiltradas.length} linhas):
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[#003366] text-xs border-r border-slate-300">
                    {formatBRL(totais.dotacaoAtual)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-800 text-xs border-r border-slate-300">
                    {formatBRL(totais.empenhado)}
                    <span className="block text-[10px] text-emerald-700 font-normal">
                      ({totais.percEmpenhado.toFixed(1)}%)
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-blue-800 text-xs">
                    {formatBRL(totais.pago)}
                    <span className="block text-[10px] text-blue-700 font-normal">
                      ({totais.percPago.toFixed(1)}%)
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </EdgeScrollTableContainer>

        {/* Rodapé de Paginação */}
        {itensPorPagina !== "TODOS" && totalPaginas > 1 && (
          <div className="p-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              Exibindo página <strong className="text-slate-900">{paginaAtual}</strong> de <strong className="text-slate-900">{totalPaginas}</strong> ({linhasFiltradas.length} registros no total)
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setPaginaAtual(1)}
                disabled={paginaAtual === 1}
                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-slate-700 font-bold cursor-pointer"
                title="Primeira página"
              >
                «
              </button>
              <button
                onClick={() => setPaginaAtual(prev => Math.max(1, prev - 1))}
                disabled={paginaAtual === 1}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-slate-700 font-semibold cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>

              <div className="px-2 font-bold text-slate-800">
                {paginaAtual} / {totalPaginas}
              </div>

              <button
                onClick={() => setPaginaAtual(prev => Math.min(totalPaginas, prev + 1))}
                disabled={paginaAtual === totalPaginas}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-slate-700 font-semibold cursor-pointer"
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPaginaAtual(totalPaginas)}
                disabled={paginaAtual === totalPaginas}
                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-slate-700 font-bold cursor-pointer"
                title="Última página"
              >
                »
              </button>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
