import React, { useState, useMemo, useEffect } from "react";
import { SiopItem, DimensaoVisualizacao } from "../types";
import { formatarDataHoraExibicao } from "../utils/dateUtils";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { 
  Search, 
  Filter, 
  Layers, 
  Building2, 
  Landmark, 
  FolderTree, 
  Compass, 
  Target, 
  PieChart, 
  Coins, 
  Wallet, 
  Table, 
  ChevronDown, 
  ChevronRight, 
  FileText,
  Percent,
  CheckCircle2,
  ListFilter,
  Scale
} from "lucide-react";
import { mapearDescricaoResultadoPrimario } from "../utils/siopParser";

interface BudgetPlanViewProps {
  linhasSiop?: SiopItem[];
  onAbrirFontesConsultadas?: () => void;
  onAbrirDadosBrutos?: () => void;
  dimensaoAtiva?: DimensaoVisualizacao | "TODAS_LINHAS";
  setDimensaoAtiva?: (dim: DimensaoVisualizacao | "TODAS_LINHAS") => void;
  todosExpandidos?: boolean;
  busca?: string;
  setBusca?: (b: string) => void;
  dataHoraConsulta?: string;
}

interface ItemAgrupadoDimensao {
  id: string;
  codigo: string;
  descricao: string;
  subdescricao?: string;
  totalLinhas: number;
  mpsVinculadas: string[];
  orgaosVinculados: string[];
  dotacaoAtual: number;
  empenhado: number;
  liquidado: number;
  pago: number;
  saldoAEmpenhar: number;
  saldoAPagar: number;
  percentualEmpenhado: number;
  percentualPago: number;
  linhasOriginais: SiopItem[];
}

export const BudgetPlanView: React.FC<BudgetPlanViewProps> = ({ 
  linhasSiop = [],
  onAbrirFontesConsultadas,
  onAbrirDadosBrutos,
  dimensaoAtiva: dimensaoAtivaProp,
  setDimensaoAtiva: setDimensaoAtivaProp,
  todosExpandidos,
  busca: buscaProp,
  setBusca: setBuscaProp,
  dataHoraConsulta
}) => {
  const [dimensaoAtivaLocal, setDimensaoAtivaLocal] = useState<DimensaoVisualizacao | "TODAS_LINHAS">("ORGAO");
  const dimensaoAtiva = dimensaoAtivaProp !== undefined ? dimensaoAtivaProp : dimensaoAtivaLocal;
  const setDimensaoAtiva = setDimensaoAtivaProp !== undefined ? setDimensaoAtivaProp : setDimensaoAtivaLocal;

  const dataHoraFormatada = useMemo(() => {
    return formatarDataHoraExibicao(dataHoraConsulta);
  }, [dataHoraConsulta]);

  const [buscaLocal, setBuscaLocal] = useState("");
  const busca = buscaProp !== undefined ? buscaProp : buscaLocal;
  const setBusca = setBuscaProp !== undefined ? setBuscaProp : setBuscaLocal;

  const [orgaoFiltro, setOrgaoFiltro] = useState("TODOS");
  const [itensExpandidos, setItensExpandidos] = useState<Set<string>>(new Set());

  const formatBRL = (valor: number) => {
    return "R$ " + (valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const orgaosUnicos = useMemo(() => {
    const lista = Array.isArray(linhasSiop) ? linhasSiop : [];
    return Array.from(new Set(lista.map(l => l?.descricaoorgao).filter(Boolean))).sort();
  }, [linhasSiop]);

  // Lista das 9 Dimensões de Visualização solicitadas
  const configDimensoes = [
    {
      id: "ORGAO" as DimensaoVisualizacao,
      nome: "Órgão",
      descricao: "Órgão Orçamentário / Ministerial",
      icone: Building2,
      cor: "text-blue-700 bg-blue-50 border-blue-200"
    },
    {
      id: "UO" as DimensaoVisualizacao,
      nome: "Unidade Orçamentária (UO)",
      descricao: "Unidade executora e gestora do crédito",
      icone: Landmark,
      cor: "text-indigo-700 bg-indigo-50 border-indigo-200"
    },
    {
      id: "FUNCAO_SUBFUNCAO" as DimensaoVisualizacao,
      nome: "Função / Subfunção",
      descricao: "Classificação funcional do gasto (ex: Assistência Social / Proteção Comunitária)",
      icone: FolderTree,
      cor: "text-purple-700 bg-purple-50 border-purple-200"
    },
    {
      id: "PROGRAMA" as DimensaoVisualizacao,
      nome: "Programa",
      descricao: "Programa de Governo no Orçamento da União",
      icone: Compass,
      cor: "text-teal-700 bg-teal-50 border-teal-200"
    },
    {
      id: "ACAO" as DimensaoVisualizacao,
      nome: "Ação Orçamentária",
      descricao: "Ação específica e operações orçamentárias",
      icone: Target,
      cor: "text-emerald-700 bg-emerald-50 border-emerald-200"
    },
    {
      id: "PO" as DimensaoVisualizacao,
      nome: "Plano Orçamentário (PO)",
      descricao: "Detalhamento operacional da despesa orçamentária",
      icone: Layers,
      cor: "text-cyan-700 bg-cyan-50 border-cyan-200"
    },
    {
      id: "PI" as DimensaoVisualizacao,
      nome: "Plano Interno (PI)",
      descricao: "Plano Interno de detalhamento setorial",
      icone: FileText,
      cor: "text-amber-700 bg-amber-50 border-amber-200"
    },
    {
      id: "GND" as DimensaoVisualizacao,
      nome: "Grupo de Despesa (GND)",
      descricao: "Custeio (GND 3), Investimentos (GND 4), Pessoal (GND 1), Inversões (GND 5)",
      icone: Coins,
      cor: "text-orange-700 bg-orange-50 border-orange-200"
    },
    {
      id: "FONTE" as DimensaoVisualizacao,
      nome: "Fonte de Recursos",
      descricao: "Classificação da fonte pagadora e origem de recursos",
      icone: Wallet,
      cor: "text-rose-700 bg-rose-50 border-rose-200"
    },
    {
      id: "RP" as DimensaoVisualizacao,
      nome: "Resultado Primário (RP)",
      descricao: "Identificador de Resultado Primário (Obrigatórias, Discricionárias)",
      icone: Scale,
      cor: "text-emerald-700 bg-emerald-50 border-emerald-200"
    },
    {
      id: "TODAS_LINHAS" as any,
      nome: "Linhas Detalhadas (PO/PI)",
      descricao: "Visualização individual completa das linhas de execução",
      icone: Table,
      cor: "text-slate-700 bg-slate-100 border-slate-300"
    }
  ];

  // Filtro básico das linhas de execução orçamentária
  const linhasFiltradas = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const lista = Array.isArray(linhasSiop) ? linhasSiop : [];
    return lista.filter(l => {
      if (!l) return false;
      const coincideOrgao = orgaoFiltro === "TODOS" || l.descricaoorgao === orgaoFiltro;
      if (!coincideOrgao) return false;

      if (!termo) return true;

      return (
        (l.pidescricao && l.pidescricao.toLowerCase().includes(termo)) ||
        (l.plano_interno && l.plano_interno.toLowerCase().includes(termo)) ||
        (l.tituloacao && l.tituloacao.toLowerCase().includes(termo)) ||
        (l.acao && l.acao.toLowerCase().includes(termo)) ||
        (l.mp_vinculada && l.mp_vinculada.toLowerCase().includes(termo)) ||
        (l.descricaoorgao && l.descricaoorgao.toLowerCase().includes(termo)) ||
        (l.descricaouo && l.descricaouo.toLowerCase().includes(termo)) ||
        (l.descricaofuncao && l.descricaofuncao.toLowerCase().includes(termo)) ||
        (l.descricaosubfuncao && l.descricaosubfuncao.toLowerCase().includes(termo)) ||
        (l.tituloprograma && l.tituloprograma.toLowerCase().includes(termo)) ||
        (l.descricaognd && l.descricaognd.toLowerCase().includes(termo)) ||
        (l.descricaofonte && l.descricaofonte.toLowerCase().includes(termo)) ||
        (l.rp_atual && `rp ${l.rp_atual}`.toLowerCase().includes(termo))
      );
    });
  }, [linhasSiop, busca, orgaoFiltro]);

  // Agrupamento dinâmico baseado na Dimensão Selecionada
  const dadosAgrupadosPorDimensao = useMemo((): ItemAgrupadoDimensao[] => {
    if (dimensaoAtiva === "TODAS_LINHAS") return [];

    const mapa = new Map<string, {
      codigo: string;
      descricao: string;
      subdescricao?: string;
      linhas: SiopItem[];
    }>();

    linhasFiltradas.forEach(linha => {
      let chave = "";
      let codigo = "";
      let descricao = "";
      let subdescricao = "";

      switch (dimensaoAtiva) {
        case "ORGAO":
          chave = linha.descricaoorgao || linha.orgao || "Órgão Não Especificado";
          codigo = linha.orgao;
          descricao = linha.descricaoorgao || linha.orgao;
          subdescricao = `${linha.uo || 'UO Central'}`;
          break;

        case "UO":
          chave = linha.descricaouo || linha.uo || "UO Não Especificada";
          codigo = linha.uo || "UO";
          descricao = linha.descricaouo || linha.uo;
          subdescricao = linha.descricaoorgao;
          break;

        case "FUNCAO_SUBFUNCAO":
          chave = `${linha.funcao}/${linha.subfuncao} - ${linha.descricaofuncao} / ${linha.descricaosubfuncao}`;
          codigo = `${linha.funcao}.${linha.subfuncao}`;
          descricao = `${linha.descricaofuncao || 'Função'} / ${linha.descricaosubfuncao || 'Subfunção'}`;
          subdescricao = `Classificação Funcional-Programática (${linha.funcao}.${linha.subfuncao})`;
          break;

        case "PROGRAMA":
          chave = linha.tituloprograma || linha.programa || "Programa Não Especificado";
          codigo = linha.programa;
          descricao = linha.tituloprograma || linha.programa;
          subdescricao = `Programa de Governo (${linha.programa})`;
          break;

        case "ACAO":
          chave = linha.tituloacao || linha.acao || "Ação Não Especificada";
          codigo = linha.acao;
          descricao = linha.tituloacao || linha.acao;
          subdescricao = `Programa: ${linha.programa} • Função: ${linha.descricaofuncao || ''}`;
          break;

        case "PO":
          chave = linha.po || linha.pidescricao || "PO Não Especificado";
          codigo = linha.po || "PO";
          descricao = linha.descricaopo || linha.pidescricao;
          subdescricao = linha.descricaoorgao;
          break;

        case "PI":
          chave = linha.plano_interno || linha.pidescricao || "PI Não Especificado";
          codigo = linha.plano_interno;
          descricao = linha.pidescricao || linha.plano_interno;
          subdescricao = `Plano Interno: ${linha.plano_interno} • ${linha.origem_credito}`;
          break;

        case "GND":
          chave = linha.descricaognd || `GND ${linha.gnd || '3'}`;
          codigo = `GND ${linha.gnd || '3'}`;
          descricao = linha.descricaognd || `GND ${linha.gnd || '3'} - Outras Despesas Correntes`;
          subdescricao = "Natureza Econômica da Despesa";
          break;

        case "FONTE":
          chave = linha.descricaofonte || `Fonte ${linha.fonte || '100'}`;
          codigo = `Fonte ${linha.fonte || '100'}`;
          descricao = linha.descricaofonte || `Fonte ${linha.fonte || '100'} - Recursos Ordinários do Tesouro`;
          subdescricao = "Classificação da Fonte Pagadora";
          break;

        case "RP": {
          const rawRp = linha.rp_atual ? String(linha.rp_atual).trim() : "2";
          const rpLimpo = rawRp.replace(/^rp\s*/i, "");
          const descRP = mapearDescricaoResultadoPrimario(rpLimpo);
          const codFormatado = `RP ${rpLimpo || "2"}`;
          chave = `${codFormatado} - ${descRP}`;
          codigo = codFormatado;
          descricao = `${codFormatado} - ${descRP}`;
          subdescricao = "Identificador de Resultado Primário (Impacto Fiscal)";
          break;
        }

        default:
          chave = linha.descricaoorgao;
          codigo = linha.orgao;
          descricao = linha.descricaoorgao;
      }

      if (!mapa.has(chave)) {
        mapa.set(chave, {
          codigo,
          descricao,
          subdescricao,
          linhas: []
        });
      }

      mapa.get(chave)!.linhas.push(linha);
    });

    const resultado: ItemAgrupadoDimensao[] = [];

    mapa.forEach((grupo, chave) => {
      const dotacaoAtual = grupo.linhas.reduce((acc, l) => acc + l.dotacaoatual, 0);
      const empenhado = grupo.linhas.reduce((acc, l) => acc + l.empenhado, 0);
      const liquidado = grupo.linhas.reduce((acc, l) => acc + l.empenholiquidado, 0);
      const pago = grupo.linhas.reduce((acc, l) => acc + l.pago, 0);

      const mpsSet = new Set<string>();
      const orgaosSet = new Set<string>();

      grupo.linhas.forEach(l => {
        if (l.mp_vinculada) mpsSet.add(l.mp_vinculada);
        if (l.descricaoorgao) orgaosSet.add(l.descricaoorgao);
      });

      const percEmpenhado = dotacaoAtual > 0 ? (empenhado / dotacaoAtual) * 100 : 0;
      const percPago = dotacaoAtual > 0 ? (pago / dotacaoAtual) * 100 : 0;

      resultado.push({
        id: chave,
        codigo: grupo.codigo,
        descricao: grupo.descricao,
        subdescricao: grupo.subdescricao,
        totalLinhas: grupo.linhas.length,
        mpsVinculadas: Array.from(mpsSet),
        orgaosVinculados: Array.from(orgaosSet),
        dotacaoAtual,
        empenhado,
        liquidado,
        pago,
        saldoAEmpenhar: Math.max(0, dotacaoAtual - empenhado),
        saldoAPagar: Math.max(0, empenhado - pago),
        percentualEmpenhado: percEmpenhado,
        percentualPago: percPago,
        linhasOriginais: grupo.linhas
      });
    });

    // Ordenar pelo maior volume de Dotação Atualizada
    return resultado.sort((a, b) => b.dotacaoAtual - a.dotacaoAtual);
  }, [linhasFiltradas, dimensaoAtiva]);

  // Totais consolidados da seleção
  const totalDotacaoAtual = useMemo(() => linhasFiltradas.reduce((acc, curr) => acc + curr.dotacaoatual, 0), [linhasFiltradas]);
  const totalEmpenhado = useMemo(() => linhasFiltradas.reduce((acc, curr) => acc + curr.empenhado, 0), [linhasFiltradas]);
  const totalLiquidado = useMemo(() => linhasFiltradas.reduce((acc, curr) => acc + curr.empenholiquidado, 0), [linhasFiltradas]);
  const totalPago = useMemo(() => linhasFiltradas.reduce((acc, curr) => acc + curr.pago, 0), [linhasFiltradas]);
  const totalSaldoAEmpenhar = useMemo(() => Math.max(0, totalDotacaoAtual - totalEmpenhado), [totalDotacaoAtual, totalEmpenhado]);
  const totalSaldoAPagar = useMemo(() => Math.max(0, totalEmpenhado - totalPago), [totalEmpenhado, totalPago]);

  const percEmpenhadoGlobal = totalDotacaoAtual > 0 ? ((totalEmpenhado / totalDotacaoAtual) * 100).toFixed(1) : "0.0";
  const percPagoGlobal = totalDotacaoAtual > 0 ? ((totalPago / totalDotacaoAtual) * 100).toFixed(1) : "0.0";

  useEffect(() => {
    if (todosExpandidos !== undefined) {
      if (todosExpandidos) {
        setItensExpandidos(new Set(dadosAgrupadosPorDimensao.map(d => d.id)));
      } else {
        setItensExpandidos(new Set());
      }
    }
  }, [todosExpandidos, dadosAgrupadosPorDimensao]);

  const alternarExpansao = (id: string) => {
    setItensExpandidos(prev => {
      const novo = new Set(prev);
      if (novo.has(id)) {
        novo.delete(id);
      } else {
        novo.add(id);
      }
      return novo;
    });
  };

  const dimensaoAtualInfo = configDimensoes.find(d => d.id === dimensaoAtiva) || configDimensoes[0];

  return (
    <>
    <div id="budget-dimensions-view-container" className="bg-white border border-slate-200 rounded-2xl shadow-omni-md overflow-hidden mb-0">
      
      {/* 2. BARRA DE FILTROS E PESQUISA */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800">
            Visão Ativa: <span className="text-[#003366] font-black">{dimensaoAtualInfo.nome}</span>
          </span>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-500">{dimensaoAtualInfo.descricao}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Campo de Busca Rápida */}
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="input-busca-dimensao-orcamentaria"
              type="text"
              placeholder={`Filtrar ${dimensaoAtualInfo.nome}...`}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white"
            />
          </div>

          {/* Filtro por Órgão */}
          <select
            id="select-filtro-orgao-dimensao"
            value={orgaoFiltro}
            onChange={(e) => setOrgaoFiltro(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer max-w-[220px] truncate"
          >
            <option value="TODOS">Todos os Órgãos ({orgaosUnicos.length})</option>
            {orgaosUnicos.map((orgao, i) => (
              <option key={i} value={orgao}>{orgao}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. CARDS DE RESUMO DA DIMENSÃO */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 p-4 bg-slate-50/50 border-b border-slate-200 text-xs">
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-slate-500 text-[10px] block font-bold uppercase tracking-wider">
            {dimensaoAtiva === "TODAS_LINHAS" ? "Linhas Totais" : `Grupos de ${dimensaoAtualInfo.nome}`}
          </span>
          <span className="text-base font-black text-slate-900">
            {dimensaoAtiva === "TODAS_LINHAS" ? linhasFiltradas.length : dadosAgrupadosPorDimensao.length}
          </span>
          <span className="text-[10px] text-slate-500 block mt-0.5">{linhasFiltradas.length} linhas de execução</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-slate-500 text-[10px] block font-bold uppercase tracking-wider">Dotação Atualizada</span>
          <span className="text-sm font-black text-[#003366]">{formatBRL(totalDotacaoAtual)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">100.0% do total aberto</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-emerald-700 text-[10px] block font-bold uppercase tracking-wider">Total Empenhado</span>
          <span className="text-sm font-black text-emerald-800">{formatBRL(totalEmpenhado)}</span>
          <span className="text-[10px] text-emerald-700 font-bold block mt-0.5">{percEmpenhadoGlobal}% executado</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-teal-700 text-[10px] block font-bold uppercase tracking-wider">Total Liquidado</span>
          <span className="text-sm font-black text-teal-800">{formatBRL(totalLiquidado)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Bens/serviços atestados</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-sky-700 text-[10px] block font-bold uppercase tracking-wider">Total Pago</span>
          <span className="text-sm font-black text-sky-800">{formatBRL(totalPago)}</span>
          <span className="text-[10px] text-sky-700 font-bold block mt-0.5">{percPagoGlobal}% pago</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-omni">
          <span className="text-amber-700 text-[10px] block font-bold uppercase tracking-wider">Saldo a Empenhar</span>
          <span className="text-sm font-black text-amber-800">{formatBRL(totalSaldoAEmpenhar)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">A pagar: {formatBRL(totalSaldoAPagar)}</span>
        </div>
      </div>

      {/* 4. CONTEÚDO: TABELA DA DIMENSÃO AGRUPADA COM DRILL-DOWN */}
      {dimensaoAtiva !== "TODAS_LINHAS" ? (
        <EdgeScrollTableContainer id="grid-dimensao-scroll">
          <table id={`tabela-dimensao-${dimensaoAtiva.toLowerCase()}`} className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244]">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th className="py-3 px-3 min-w-[240px]">{dimensaoAtualInfo.nome}</th>
                <th className="py-3 px-3 text-center min-w-[100px]">MPs & Linhas</th>
                <th className="py-3 px-3 text-right min-w-[130px]">Dotação Atual</th>
                <th className="py-3 px-3 text-right min-w-[130px]">Empenhado</th>
                <th className="py-3 px-3 text-right min-w-[120px]">Liquidado</th>
                <th className="py-3 px-3 text-right min-w-[130px]">Pago</th>
                <th className="py-3 px-3 text-right min-w-[120px]">Saldo a Empenhar</th>
                <th className="py-3 px-3 text-center min-w-[150px]">Execução (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dadosAgrupadosPorDimensao.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Nenhum registro encontrado para esta dimensão com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                dadosAgrupadosPorDimensao.map((item, idx) => {
                  const isExpandido = itensExpandidos.has(item.id);
                  const isEven = idx % 2 === 0;

                  return (
                    <React.Fragment key={item.id}>
                      <tr 
                        onClick={() => alternarExpansao(item.id)}
                        className={`transition-colors cursor-pointer select-none ${
                          isExpandido 
                            ? "bg-blue-50/60 hover:bg-blue-50/90 font-medium" 
                            : isEven 
                              ? "bg-white hover:bg-slate-50" 
                              : "bg-slate-50/40 hover:bg-slate-100/60"
                        }`}
                      >
                        {/* Botão de Expansão */}
                        <td className="py-3 px-2 text-center text-slate-400">
                          <button 
                            type="button"
                            className="p-1 rounded hover:bg-slate-200 text-slate-600 transition"
                            aria-label={isExpandido ? "Recolher detalhes" : "Expandir detalhes"}
                          >
                            {isExpandido ? <ChevronDown className="w-4 h-4 text-[#003366]" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </td>

                        {/* Nome & Descrição da Dimensão */}
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 flex items-center gap-2">
                            <span>{item.descricao}</span>
                          </div>
                          {item.subdescricao && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {item.subdescricao}
                            </div>
                          )}
                        </td>

                        {/* MPs e Linhas */}
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 text-[11px] font-bold px-2 py-0.5 rounded-full">
                            <span>{item.mpsVinculadas.length} MP{item.mpsVinculadas.length !== 1 ? 's' : ''}</span>
                            <span className="text-slate-400">•</span>
                            <span>{item.totalLinhas} lin</span>
                          </div>
                        </td>

                        {/* Dotação Atual */}
                        <td className="py-3 px-3 text-right font-bold text-slate-900">
                          {formatBRL(item.dotacaoAtual)}
                        </td>

                        {/* Empenhado */}
                        <td className="py-3 px-3 text-right font-bold text-emerald-700">
                          {formatBRL(item.empenhado)}
                          <span className="block text-[10px] text-emerald-600 font-semibold">
                            {item.percentualEmpenhado.toFixed(1)}%
                          </span>
                        </td>

                        {/* Liquidado */}
                        <td className="py-3 px-3 text-right font-bold text-teal-700">
                          {formatBRL(item.liquidado)}
                        </td>

                        {/* Pago */}
                        <td className="py-3 px-3 text-right font-bold text-sky-700">
                          {formatBRL(item.pago)}
                          <span className="block text-[10px] text-sky-600 font-semibold">
                            {item.percentualPago.toFixed(1)}%
                          </span>
                        </td>

                        {/* Saldo a Empenhar */}
                        <td className="py-3 px-3 text-right text-slate-700">
                          <span className="font-semibold text-amber-700">{formatBRL(item.saldoAEmpenhar)}</span>
                        </td>

                        {/* Barra de Progresso Visual */}
                        <td className="py-3 px-3">
                          <div className="w-full max-w-[130px] mx-auto">
                            <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold mb-1">
                              <span>Emp: {item.percentualEmpenhado.toFixed(0)}%</span>
                              <span>Pago: {item.percentualPago.toFixed(0)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden flex">
                              <div 
                                className="h-full bg-sky-600" 
                                style={{ width: `${Math.min(100, item.percentualPago)}%` }}
                                title={`Pago: ${item.percentualPago.toFixed(1)}%`}
                              />
                              <div 
                                className="h-full bg-emerald-500" 
                                style={{ width: `${Math.max(0, Math.min(100, item.percentualEmpenhado) - Math.min(100, item.percentualPago))}%` }}
                                title={`Empenhado não pago: ${(item.percentualEmpenhado - item.percentualPago).toFixed(1)}%`}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* DRILL-DOWN EXPANDIDO: Todas as linhas orçamentárias deste grupo */}
                      {isExpandido && (
                        <tr className="bg-slate-50/90 border-y border-blue-200">
                          <td colSpan={9} className="p-3 pl-8">
                            <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-inner">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold text-[#003366] uppercase tracking-wider flex items-center gap-1.5">
                                  <Layers className="w-3.5 h-3.5" />
                                  Detalhamento de Linhas e MPs vinculadas ({item.linhasOriginais.length} registros)
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  MPs: {item.mpsVinculadas.join(", ") || "Crédito Aberto"}
                                </span>
                              </div>

                              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                <table className="w-full text-left text-[11px]">
                                  <thead>
                                    <tr className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                                      <th className="py-2 px-2">Ano & MP</th>
                                      <th className="py-2 px-2">Ação & PO</th>
                                      <th className="py-2 px-2">GND / Fonte</th>
                                      <th className="py-2 px-2 text-right">Dotação</th>
                                      <th className="py-2 px-2 text-right">Empenhado</th>
                                      <th className="py-2 px-2 text-right">Pago</th>
                                      <th className="py-2 px-2 text-center">RP</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {item.linhasOriginais.map((l, lIdx) => (
                                      <tr key={lIdx} className="hover:bg-slate-50">
                                        <td className="py-2 px-2 font-semibold text-slate-900">
                                          <span className="text-[#003366]">{l.mp_vinculada || `MP ${l.anoexercicio}`}</span>
                                        </td>
                                        <td className="py-2 px-2">
                                          <div className="font-semibold text-slate-800">{l.pidescricao}</div>
                                          <div className="text-[10px] text-slate-500">{l.tituloacao}</div>
                                        </td>
                                        <td className="py-2 px-2">
                                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                            {l.descricaognd || `GND ${l.gnd || '3'}`}
                                          </span>
                                        </td>
                                        <td className="py-2 px-2 text-right font-bold text-slate-900">
                                          {formatBRL(l.dotacaoatual)}
                                        </td>
                                        <td className="py-2 px-2 text-right font-bold text-emerald-700">
                                          {formatBRL(l.empenhado)}
                                        </td>
                                        <td className="py-2 px-2 text-right font-bold text-sky-700">
                                          {formatBRL(l.pago)}
                                        </td>
                                        <td className="py-2 px-2 text-center">
                                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                                            RP {l.rp_atual}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </EdgeScrollTableContainer>
      ) : (
        /* 5. VISUALIZAÇÃO DETALHADA: TODAS AS LINHAS INDIVIDUAIS DE EXECUÇÃO */
        <EdgeScrollTableContainer id="grid-siop-linhas-scroll">
          <table id="tabela-todas-linhas-siop-detalhadas" className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244]">
                <th className="py-3 px-3 min-w-[120px]">Ano & MP</th>
                <th className="py-3 px-3 min-w-[180px]">Órgão</th>
                <th className="py-3 px-3 min-w-[160px]">UO</th>
                <th className="py-3 px-3 min-w-[180px]">Função / Subfunção</th>
                <th className="py-3 px-3 min-w-[180px]">Programa / Ação</th>
                <th className="py-3 px-3 min-w-[220px]">Plano Orçamentário (PO/PI)</th>
                <th className="py-3 px-3 min-w-[140px]">GND & Fonte</th>
                <th className="py-3 px-3 text-right min-w-[120px]">Dotação</th>
                <th className="py-3 px-3 text-right min-w-[120px]">Empenhado</th>
                <th className="py-3 px-3 text-right min-w-[120px]">Pago</th>
                <th className="py-3 px-3 text-center min-w-[80px]">RP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {linhasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-500">
                    Nenhuma linha encontrada para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                linhasFiltradas.map((linha, idx) => {
                  const isEven = idx % 2 === 0;
                  return (
                    <tr key={idx} className={`transition-colors ${isEven ? "bg-white hover:bg-slate-50" : "bg-slate-50/40 hover:bg-slate-100/60"}`}>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 text-[10px] font-bold mr-1">
                          {linha.anoexercicio}
                        </span>
                        <span className="text-[#003366] font-bold block mt-0.5">
                          {linha.mp_vinculada || "Crédito Aberto"}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 truncate max-w-[180px]" title={linha.descricaoorgao}>
                          {linha.descricaoorgao}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-slate-800 truncate max-w-[160px]" title={linha.descricaouo}>
                          {linha.descricaouo}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-purple-900">{linha.descricaofuncao}</div>
                        <div className="text-[10px] text-slate-500">{linha.descricaosubfuncao}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-emerald-800">{linha.tituloacao}</div>
                        <div className="text-[10px] text-slate-500">{linha.tituloprograma}</div>
                      </td>

                      <td className="py-3 px-3 font-semibold text-[#003366]">
                        <div>{linha.pidescricao}</div>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">PI: {linha.plano_interno}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-[10px] font-bold text-slate-700">{linha.descricaognd || `GND ${linha.gnd || '3'}`}</div>
                        <div className="text-[10px] text-slate-500">{linha.descricaofonte || `Fonte ${linha.fonte || '100'}`}</div>
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {formatBRL(linha.dotacaoatual)}
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-emerald-700">
                        {formatBRL(linha.empenhado)}
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-sky-700">
                        {formatBRL(linha.pago)}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300">
                          RP {linha.rp_atual}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </EdgeScrollTableContainer>
      )}

      {/* 6. RODAPÉ INFORMATIVO */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end text-xs text-slate-500 gap-2">
        <span className="text-[11px] text-slate-500">
          Dimensão Selecionada: <strong>{dimensaoAtualInfo.nome}</strong> • {linhasFiltradas.length} de {linhasSiop.length} linhas filtradas
        </span>
      </div>

    </div>

    {/* Rodapé da tabela: Data/Hora da consulta alinhada à borda limite direita da tabela */}
    {dataHoraFormatada && (
      <div id="container-data-hora-orcamento-rodape" className="mt-[19px] mb-6 flex justify-end">
        <div id="data-hora-consulta-rodape-orcamento" className="flex flex-col items-end text-right shrink-0 select-none">
          <span className="text-[11px] sm:text-xs font-bold text-slate-700 leading-tight">
            {dataHoraFormatada.data}
          </span>
          {dataHoraFormatada.hora && (
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight mt-0.5">
              {dataHoraFormatada.hora}
            </span>
          )}
        </div>
      </div>
    )}
    </>
  );
};
