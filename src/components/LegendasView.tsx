import React, { useState, useMemo } from "react";
import { useStatusMapping, useSituacoesOficiais } from "../utils/statusMappingUtils";
import { SituacaoSenadoOficial } from "../types";
import { 
  Calendar, 
  Hourglass, 
  RefreshCw, 
  Check, 
  ExternalLink, 
  Scale, 
  BarChart3,
  Info,
  Search,
  Database,
  Building2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Filter,
  Layers,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  Equal
} from "lucide-react";

export const LegendasView: React.FC = () => {
  const { obterCurto } = useStatusMapping();
  const { 
    situacoes, 
    carregando, 
    dataUltimaConsulta, 
    diasDesdeUltima, 
    atualizarAgora 
  } = useSituacoesOficiais();

  // Estados de busca e filtro para o Catálogo de Situações
  const [busca, setBusca] = useState("");
  const [filtroFase, setFiltroFase] = useState<string>("TODAS");
  const [paginaAtual, setPaginaAtual] = useState(1);
  const ITENS_POR_PAGINA = 15;

  // Lista única de fases presentes
  const fasesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    situacoes.forEach(s => {
      if (s.fase) set.add(s.fase);
    });
    return Array.from(set);
  }, [situacoes]);

  // Filtragem dos status oficiais (apenas ativas já são salvas/carregadas)
  const situacoesFiltradas = useMemo(() => {
    return situacoes.filter((item: SituacaoSenadoOficial) => {
      // Filtro por Fase Legislativa
      if (filtroFase !== "TODAS" && item.fase !== filtroFase) return false;

      // Filtro de Busca textual
      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const bateCodigo = (item.codigo || "").toLowerCase().includes(termo);
        const bateSigla = (item.sigla || "").toLowerCase().includes(termo);
        const bateDesc = (item.descricao || "").toLowerCase().includes(termo);
        const bateMapeado = (item.termoCurtoMapeado || "").toLowerCase().includes(termo);
        const bateFase = (item.fase || "").toLowerCase().includes(termo);
        if (!bateCodigo && !bateSigla && !bateDesc && !bateMapeado && !bateFase) {
          return false;
        }
      }

      return true;
    });
  }, [situacoes, filtroFase, busca]);

  // Paginação
  const totalPaginas = Math.max(1, Math.ceil(situacoesFiltradas.length / ITENS_POR_PAGINA));
  const paginaCorrigida = Math.min(paginaAtual, totalPaginas);
  const inicio = (paginaCorrigida - 1) * ITENS_POR_PAGINA;
  const itensExibidos = situacoesFiltradas.slice(inicio, inicio + ITENS_POR_PAGINA);

  // Formatação da data da última consulta
  const formatarDataConsulta = (isoStr: string | null) => {
    if (!isoStr) return "Sincronização inicial embutida";
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div id="visao-legendas-container" className="space-y-6 animate-in fade-in duration-200">
      
      {/* 1. Cabeçalho da Aba Legendas */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-omni flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shadow-omni-btn">
            <Info className="w-4 h-4 text-emerald-300" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#003366] tracking-tight uppercase">
              Guia de Legendas & Convenções
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Convenções visuais, status legislativos do Senado Federal e métricas da Execução Orçamentária Federal.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#003366]" />
            <span>{situacoes.length} Situações de MP Catalogadas</span>
          </span>
        </div>
      </div>

      {/* 2. Grid de 3 Colunas com os Guias de Legenda */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-omni-md p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Coluna 1: Coluna Datas e Ícones */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <div className="text-xs font-black text-[#003366] uppercase tracking-wide mb-3 pb-2 border-b border-slate-200 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#003366] shrink-0" />
              <span>Coluna "Datas" e Prazos</span>
            </div>
            
            <ul className="space-y-3 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-blue-100 text-[#003366] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                  Pub
                </span>
                <div>
                  <strong className="text-slate-900 font-bold block">Publicação (DOU)</strong>
                  <span className="text-[11px] text-slate-500">Data de edição da MP pelo Presidente da República e início da vigência imediata com força de lei.</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                  Emd
                </span>
                <div>
                  <strong className="text-slate-900 font-bold block">Prazo de Emendas</strong>
                  <span className="text-[11px] text-slate-500">Prazo regimental oficial (6 primeiros dias) perante a Comissão Mista do Congresso Nacional.</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                  60d
                </span>
                <div>
                  <strong className="text-slate-900 font-bold block">Vigência Inicial (60 dias)</strong>
                  <span className="text-[11px] text-slate-500">Prazo inicial de 60 dias determinado pelo art. 62 da CF/88.</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-rose-100 text-rose-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                  120d
                </span>
                <div>
                  <strong className="text-slate-900 font-bold block">Prazo Final / Prorrogado (120 dias)</strong>
                  <span className="text-[11px] text-slate-500">Prazo final após prorrogação automática por Ato do Presidente da Mesa do Congresso Nacional.</span>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 text-[10.5px] text-slate-500 flex items-center gap-1.5">
            <Hourglass className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Prazos calculados e sincronizados com os dados oficiais do Senado Federal.</span>
          </div>
        </div>

        {/* Coluna 2: Ícones de Ação e Interação */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <div className="text-xs font-black text-[#003366] uppercase tracking-wide mb-3 pb-2 border-b border-slate-200 flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-[#003366] shrink-0" />
              <span>Ações & Links Rápidos</span>
            </div>

            <ul className="space-y-3 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <div className="p-1 rounded bg-blue-100 text-[#003366] shrink-0 mt-0.5">
                  <ExternalLink className="w-3.5 h-3.5" />
                </div>
                <div>
                  <strong className="text-slate-900 font-bold block">Portal da Legislação (Planalto)</strong>
                  <span className="text-[11px] text-slate-500">Acesso direto ao texto integral da Medida Provisória ou da Lei Ordinária originada no portal oficial do Planalto.</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1 rounded bg-teal-100 text-teal-800 shrink-0 mt-0.5">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <strong className="text-slate-900 font-bold block">Ficha no Senado Federal</strong>
                  <span className="text-[11px] text-slate-500">Abre a página oficial de tramitação da matéria no Portal do Senado Federal (Dados Abertos).</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1 rounded bg-purple-100 text-purple-800 shrink-0 mt-0.5">
                  <Scale className="w-3.5 h-3.5" />
                </div>
                <div>
                  <strong className="text-slate-900 font-bold block">Auditoria Constitucional</strong>
                  <span className="text-[11px] text-slate-500">Verificação automática de pressupostos (Relevância, Urgência e Imprevisibilidade - Art. 167, §3º da CF/88).</span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1 rounded bg-emerald-100 text-emerald-800 shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <strong className="text-slate-900 font-bold block">Cruzamento Orçamentário / Senado</strong>
                  <span className="text-[11px] text-slate-500">Conciliação financeira em tempo real da dotação orçamentária autorizada vs empenho/pagamento executado.</span>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 text-[10.5px] text-slate-500 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Links abrem em nova aba com destino seguro aos portais governamentais.</span>
          </div>
        </div>

        {/* Coluna 3: Execução Financeira & Métricas */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <div className="text-xs font-black text-[#003366] uppercase tracking-wide mb-3 pb-2 border-b border-slate-200 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#003366] shrink-0" />
              <span>Execução Financeira da União</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700">
              <div>
                <strong className="text-slate-900 font-bold block mb-1">Ritmo de Execução Orçamentária:</strong>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  A barra de progresso colorida indica a proporção entre o valor empenhado/liquidado e o total da dotação autorizada pela MP de crédito:
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-2 text-[11px]">
                  <div className="w-12 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <strong className="text-emerald-800 font-bold">≥ 80%</strong>
                  <span className="text-slate-600">Execução Alta / Avançada</span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <div className="w-12 h-1.5 rounded-full bg-blue-500 shrink-0" />
                  <strong className="text-blue-800 font-bold">50% a 79%</strong>
                  <span className="text-slate-600">Execução Regular / Em andamento</span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <div className="w-12 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  <strong className="text-amber-800 font-bold">1% a 49%</strong>
                  <span className="text-slate-600">Execução Inicial</span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <div className="w-12 h-1.5 rounded-full bg-slate-300 shrink-0" />
                  <strong className="text-slate-600 font-bold">0%</strong>
                  <span className="text-slate-600">Sem empenho emitido no período consultado.</span>
                </div>
              </div>
            </ul>
          </div>
        </div>

      </div>

      {/* Seção de Ícones da Coluna 1 da Tabela */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-omni-md p-5">
        <div className="text-xs font-black text-[#003366] uppercase tracking-wide mb-3 pb-2 border-b border-slate-200 flex items-center gap-2">
          <Info className="w-4 h-4 text-[#003366] shrink-0" />
          <span>Ícones e Indicadores da Primeira Coluna da Tabela (Variação de Empenho e Reconciliação)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/80">
            <span className="p-1 rounded bg-emerald-100 text-emerald-600 shrink-0 mt-0.5">
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </span>
            <div>
              <strong className="text-emerald-950 font-bold block">Empenho Maior</strong>
              <span className="text-[11px] text-slate-600">O valor empenhado atual é superior ao registrado na versão anterior da base.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50/60 border border-blue-200/80">
            <span className="p-1 rounded bg-blue-100 text-blue-600 shrink-0 mt-0.5">
              <Info className="w-4 h-4" />
            </span>
            <div>
              <strong className="text-blue-950 font-bold block">Empenho Menor (&gt; 0)</strong>
              <span className="text-[11px] text-slate-600">O valor empenhado é menor que o anterior, porém maior que zero. O tooltip detalha a diferença.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="p-1 rounded bg-slate-200 text-slate-700 shrink-0 mt-0.5 font-bold">
              <Equal className="w-4 h-4" />
            </span>
            <div>
              <strong className="text-slate-900 font-bold block">Empenho Inalterado</strong>
              <span className="text-[11px] text-slate-600">O valor empenhado permaneceu exatamente o mesmo em relação à versão anterior da base.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50/60 border border-amber-200/80">
            <span className="p-1 rounded bg-amber-100 text-amber-600 shrink-0 mt-0.5">
              <AlertCircle className="w-4 h-4" />
            </span>
            <div>
              <strong className="text-amber-950 font-bold block">Alerta Portal / SIOP</strong>
              <span className="text-[11px] text-slate-600">Prevaleceu valor do SIOP quando a consulta ao Portal retornou zero com diferença ativa.</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. CATÁLOGO DE SITUAÇÕES ESPECÍFICAS DE MEDIDAS PROVISÓRIAS (MPV DE CRÉDITO) */}
      <div id="secao-catalogo-situacoes-senado" className="bg-white border border-slate-200 rounded-xl shadow-omni-md overflow-hidden">
        
        {/* Topo do Catálogo */}
        <div className="p-4 bg-gradient-to-r from-slate-50 via-slate-50/80 to-blue-50/30 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shadow-xs">
              <Building2 className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-black text-[#003366] uppercase tracking-wide">
                  Situações Aplicáveis a MPs de Crédito
                </h3>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Situações Ativas
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right hidden sm:block">
              <span className="text-[10.5px] text-slate-500 font-medium block">
                Última consulta: <strong className="text-slate-700">{formatarDataConsulta(dataUltimaConsulta)}</strong>
              </span>
              <span className="text-[9.5px] text-slate-400">
                {diasDesdeUltima !== null ? `(${diasDesdeUltima} dias atrás • Ciclo: 7 dias)` : "Sincronização automática ativa"}
              </span>
            </div>

            <button
              id="btn-atualizar-situacoes-agora"
              onClick={() => atualizarAgora()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#003366] bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
              title="Forçar consulta agora na API do Senado Federal"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#003366] ${carregando ? "animate-spin" : ""}`} />
              <span>{carregando ? "Sincronizando..." : "Atualizar Agora"}</span>
            </button>
          </div>
        </div>

        {/* Filtros e Busca Rápida */}
        <div className="p-3.5 bg-slate-50/50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          
          {/* Campo de Busca */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-busca-situacoes-legenda"
              type="text"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPaginaAtual(1);
              }}
              placeholder="Buscar código, sigla, fase ou descrição oficial de MP..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366] focus:border-[#003366]"
            />
            {busca && (
              <button
                onClick={() => {
                  setBusca("");
                  setPaginaAtual(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro por Fase / Casa Legislativa */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                id="select-filtro-fase-situacoes"
                value={filtroFase}
                onChange={(e) => {
                  setFiltroFase(e.target.value);
                  setPaginaAtual(1);
                }}
                className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#003366] focus:border-[#003366]"
              >
                <option value="TODAS">Todas as Fases / Casas ({situacoes.length})</option>
                {fasesDisponiveis.map((fase) => {
                  const qtd = situacoes.filter(s => s.fase === fase).length;
                  return (
                    <option key={fase} value={fase}>
                      {fase} ({qtd})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

        </div>

        {/* Tabela de Situações Oficiais (Apenas Ativas) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 text-[#003366] border-b border-slate-200 font-extrabold text-[10.5px] uppercase tracking-wider">
                <th className="px-3.5 py-2.5 w-16 text-center">Cód.</th>
                <th className="px-3 py-2.5 w-24">Sigla</th>
                <th className="px-4 py-2.5">Descrição Oficial da Situação (API Senado)</th>
                <th className="px-3.5 py-2.5 w-44">Fase / Rito da MP</th>
                <th className="px-4 py-2.5 w-52">Forma Curta no App</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {itensExibidos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500 font-medium">
                    Nenhuma situação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                itensExibidos.map((item) => {
                  let faseBadgeClass = "bg-slate-100 text-slate-700 border-slate-200";
                  if (item.fase?.includes("Câmara")) {
                    faseBadgeClass = "bg-blue-50 text-blue-800 border-blue-200";
                  } else if (item.fase?.includes("Senado")) {
                    faseBadgeClass = "bg-teal-50 text-teal-800 border-teal-200";
                  } else if (item.fase?.includes("Comissão Mista")) {
                    faseBadgeClass = "bg-purple-50 text-purple-800 border-purple-200";
                  } else if (item.fase?.includes("Sanção")) {
                    faseBadgeClass = "bg-emerald-50 text-emerald-800 border-emerald-200";
                  } else if (item.fase?.includes("Perda de Eficácia") || item.fase?.includes("Rejeição") || item.fase?.includes("Encerramento")) {
                    faseBadgeClass = "bg-rose-50 text-rose-800 border-rose-200";
                  }

                  const formaCurtaAtual = item.termoCurtoMapeado || obterCurto(item.descricao);

                  return (
                    <tr 
                      key={item.codigo || item.descricao} 
                      className="hover:bg-blue-50/40 transition-colors"
                      title={item.descricao}
                    >
                      {/* Código */}
                      <td className="px-3.5 py-2 text-center font-mono text-[11px] text-slate-600 bg-slate-50/50">
                        {item.codigo || "-"}
                      </td>

                      {/* Sigla */}
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-[#003366]">
                        {item.sigla ? (
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">
                            {item.sigla}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Descrição Oficial */}
                      <td className="px-4 py-2 font-medium text-slate-900 leading-snug">
                        <div className="flex items-center gap-2">
                          <span title={item.descricao}>{item.descricao}</span>
                        </div>
                      </td>

                      {/* Fase / Rito da MP */}
                      <td className="px-3.5 py-2">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-semibold border ${faseBadgeClass}`}>
                          {item.fase || "Plenário & Tramitação"}
                        </span>
                      </td>

                      {/* Mapeamento Simplificado (Forma Curta em 1-2 palavras) */}
                      <td className="px-4 py-2">
                        <span 
                          className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 text-[#003366] border border-blue-200/80 cursor-help"
                          title={item.descricao}
                        >
                          {formaCurtaAtual}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Tabela com Paginação */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span className="text-[11px] text-slate-500">
            Exibindo <strong>{itensExibidos.length}</strong> de <strong>{situacoesFiltradas.length}</strong> situações ativas catalogadas
          </span>

          {totalPaginas > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPaginaAtual(prev => Math.max(1, prev - 1))}
                disabled={paginaCorrigida === 1}
                className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-2 text-[11px] font-bold text-slate-700">
                Página {paginaCorrigida} de {totalPaginas}
              </span>

              <button
                onClick={() => setPaginaAtual(prev => Math.min(totalPaginas, prev + 1))}
                disabled={paginaCorrigida === totalPaginas}
                className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Próxima página"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
