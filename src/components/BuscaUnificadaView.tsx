import React, { useState, useMemo } from "react";
import { 
  Search, 
  Filter, 
  FileText, 
  DollarSign, 
  Layers, 
  User, 
  Building2, 
  Tag, 
  CheckCircle2, 
  Clock, 
  X, 
  ExternalLink, 
  Sparkles, 
  ChevronRight, 
  Info,
  Calendar,
  SlidersHorizontal,
  RefreshCw
} from "lucide-react";
import senadoMpvData from "../data/senadoMpvData.json";
import baseEstrutural2026 from "../data/baseEstrutural2026.json";

interface BuscaUnificadaViewProps {
  onVerDetalhesMp?: (mp: any) => void;
  onVerDetalhesEmenda?: (emenda: any) => void;
  onNavegarParaModulo?: (modulo: "MPS" | "EMENDAS") => void;
  dadosMpsAtivos?: any[];
  dadosEmendasAtivos?: any[];
}

export const BuscaUnificadaView: React.FC<BuscaUnificadaViewProps> = ({
  onVerDetalhesMp,
  onVerDetalhesEmenda,
  onNavegarParaModulo,
  dadosMpsAtivos,
  dadosEmendasAtivos
}) => {
  // Estados de Busca e Filtro
  const [termoBusca, setTermoBusca] = useState<string>("");
  const [moduloSelecionado, setModuloSelecionado] = useState<"TODOS" | "MPS" | "EMENDAS" | "PROPOSICOES">("TODOS");
  const [abaAtiva, setAbaAtiva] = useState<"TODAS" | "MPS" | "EMENDAS" | "PROPOSICOES">("TODAS");
  
  // Filtros Avançados
  const [filtroAutor, setFiltroAutor] = useState<string>("TODOS");
  const [filtroOrgao, setFiltroOrgao] = useState<string>("TODOS");
  const [filtroFuncao, setFiltroFuncao] = useState<string>("TODOS");
  const [filtroSituacao, setFiltroSituacao] = useState<string>("TODOS");
  const [mostrarFiltrosAvancados, setMostrarFiltrosAvancados] = useState<boolean>(false);

  // Normalizador para busca insensível a acentos e maiúsculas
  const normalizar = (txt: string | undefined | null): string => {
    if (!txt) return "";
    return String(txt)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  };

  // 1. Processar Base de MPs
  const listaMps = useMemo(() => {
    const fallbackMps = Array.isArray(senadoMpvData) 
      ? senadoMpvData 
      : Object.values(senadoMpvData as Record<string, any>);
    const mpsRaw = (dadosMpsAtivos && dadosMpsAtivos.length > 0) ? dadosMpsAtivos : fallbackMps;
    return mpsRaw.map((mp: any) => ({
      id: `mp-${mp.numero || mp.codigo}-${mp.ano || '2026'}`,
      tipo: "MP" as const,
      numero: String(mp.numero || mp.codigo || ""),
      ano: String(mp.ano || "2026"),
      identificacao: mp.identificacao || `MPV ${mp.numero}/${mp.ano}`,
      ementa: mp.ementa || mp.descricao || mp.apelido || "Medida Provisória",
      autor: mp.autor || "Presidente da República",
      relator: mp.relator || "Não designado",
      orgao: mp.orgaoLocalAtual || mp.orgaoResponsavel || "Congresso Nacional",
      funcao: mp.funcao || "Orçamento & Crédito",
      situacao: mp.situacaoAtual || mp.status_descricao || "Em Tramitação",
      dotacao: mp.dotacaoAtual || mp.valorTotal || 0,
      itemOriginal: mp
    }));
  }, [dadosMpsAtivos]);

  // 2. Processar Base de Emendas
  const listaEmendas = useMemo(() => {
    const emendasList: any[] = [];
    const senadores = (baseEstrutural2026 as any).senadores || [];
    
    senadores.forEach((sen: any) => {
      const emendasSen = sen.emendas || [];
      emendasSen.forEach((em: any) => {
        emendasList.push({
          id: `emenda-${em.codigoEmenda || em.numeroEmenda}-${sen.codigoAutor}`,
          tipo: "EMENDA" as const,
          numero: String(em.numeroEmenda || em.codigoEmenda || ""),
          ano: "2026",
          identificacao: `Emenda ${em.numeroEmenda} - ${sen.nomeParlamentar}`,
          ementa: `${em.tipoEmenda || 'Emenda Individual'} - UF: ${em.uf || sen.uf} - Município: ${em.municipio || 'Estadual/Nacional'}`,
          autor: `${sen.nomeParlamentar} (${sen.partido}/${sen.uf})`,
          relator: sen.partido || "Bancada",
          orgao: em.orgao || `UF: ${sen.uf}`,
          funcao: em.funcao || "Saúde / Infraestrutura",
          situacao: em.dotacaoProposta > 0 ? "Com Dotação Aprovada" : "Em Análise",
          dotacao: em.dotacaoProposta || sen.dotacaoTotal || 0,
          itemOriginal: { ...em, senador: sen }
        });
      });
    });

    return emendasList;
  }, []);

  // 3. Processar Proposições / Legislação
  const listaProposicoes = useMemo(() => {
    return [
      {
        id: "prop-loa-2026",
        tipo: "PROPOSICAO" as const,
        numero: "PLN 26/2025",
        ano: "2026",
        identificacao: "LOA 2026 - Lei Orçamentária Anual",
        ementa: "Estima a receita e fixa a despesa da União para o exercício financeiro de 2026.",
        autor: "Poder Executivo",
        relator: "Comissão Mista de Orçamento (CMO)",
        orgao: "Congresso Nacional",
        funcao: "Planejamento Orçamentário",
        situacao: "Sancionada",
        dotacao: 5800000000000,
        itemOriginal: {}
      },
      {
        id: "prop-[#8B0000]-2026",
        tipo: "PROPOSICAO" as const,
        numero: "LDO 2026",
        ano: "2026",
        identificacao: "Lei de Diretrizes Orçamentárias",
        ementa: "Dispõe sobre as diretrizes para a elaboração e execução da Lei Orçamentária de 2026.",
        autor: "Poder Executivo",
        relator: "Relatoria Geral CMO",
        orgao: "CMO",
        funcao: "Diretrizes Orçamentárias",
        situacao: "Em Vigor",
        dotacao: 0,
        itemOriginal: {}
      }
    ];
  }, []);

  // Opções para Filtros Avançados extraídas dinamicamente
  const opcoesAutores = useMemo(() => {
    const todos = new Set<string>();
    [...listaMps, ...listaEmendas, ...listaProposicoes].forEach(i => {
      if (i.autor) todos.add(i.autor);
    });
    return Array.from(todos).sort();
  }, [listaMps, listaEmendas, listaProposicoes]);

  const opcoesOrgaos = useMemo(() => {
    const todos = new Set<string>();
    [...listaMps, ...listaEmendas, ...listaProposicoes].forEach(i => {
      if (i.orgao) todos.add(i.orgao);
    });
    return Array.from(todos).sort();
  }, [listaMps, listaEmendas, listaProposicoes]);

  const opcoesSituacoes = useMemo(() => {
    const todos = new Set<string>();
    [...listaMps, ...listaEmendas, ...listaProposicoes].forEach(i => {
      if (i.situacao) todos.add(i.situacao);
    });
    return Array.from(todos).sort();
  }, [listaMps, listaEmendas, listaProposicoes]);

  // Filtragem Geral Instantânea
  const resultadosFiltrados = useMemo(() => {
    const termo = normalizar(termoBusca);

    return [...listaMps, ...listaEmendas, ...listaProposicoes].filter(item => {
      // Filtro pré-seleção por módulo
      if (moduloSelecionado !== "TODOS") {
        if (moduloSelecionado === "MPS" && item.tipo !== "MP") return false;
        if (moduloSelecionado === "EMENDAS" && item.tipo !== "EMENDA") return false;
        if (moduloSelecionado === "PROPOSICOES" && item.tipo !== "PROPOSICAO") return false;
      }

      // Filtro por termo digitado (número, relator, ementa, autor)
      if (termo) {
        const numOk = normalizar(item.numero).includes(termo);
        const relatorOk = normalizar(item.relator).includes(termo);
        const ementaOk = normalizar(item.ementa).includes(termo);
        const autorOk = normalizar(item.autor).includes(termo);
        const idOk = normalizar(item.identificacao).includes(termo);

        if (!numOk && !relatorOk && !ementaOk && !autorOk && !idOk) {
          return false;
        }
      }

      // Filtros Avançados
      if (filtroAutor !== "TODOS" && item.autor !== filtroAutor) return false;
      if (filtroOrgao !== "TODOS" && item.orgao !== filtroOrgao) return false;
      if (filtroSituacao !== "TODOS" && item.situacao !== filtroSituacao) return false;

      return true;
    });
  }, [listaMps, listaEmendas, listaProposicoes, termoBusca, moduloSelecionado, filtroAutor, filtroOrgao, filtroSituacao]);

  // Contadores por Módulo para as Abas
  const contadores = useMemo(() => {
    const total = resultadosFiltrados.length;
    const mps = resultadosFiltrados.filter(r => r.tipo === "MP").length;
    const emendas = resultadosFiltrados.filter(r => r.tipo === "EMENDA").length;
    const proposicoes = resultadosFiltrados.filter(r => r.tipo === "PROPOSICAO").length;

    return { total, mps, emendas, proposicoes };
  }, [resultadosFiltrados]);

  // Resultados Exibidos com base na Aba Ativa
  const resultadosExibidos = useMemo(() => {
    if (abaAtiva === "TODAS") return resultadosFiltrados;
    if (abaAtiva === "MPS") return resultadosFiltrados.filter(r => r.tipo === "MP");
    if (abaAtiva === "EMENDAS") return resultadosFiltrados.filter(r => r.tipo === "EMENDA");
    if (abaAtiva === "PROPOSICOES") return resultadosFiltrados.filter(r => r.tipo === "PROPOSICAO");
    return resultadosFiltrados;
  }, [resultadosFiltrados, abaAtiva]);

  // Limpar todos os filtros
  const handleLimparFiltros = () => {
    setTermoBusca("");
    setModuloSelecionado("TODOS");
    setAbaAtiva("TODAS");
    setFiltroAutor("TODOS");
    setFiltroOrgao("TODOS");
    setFiltroFuncao("TODOS");
    setFiltroSituacao("TODOS");
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-slate-800 animate-in fade-in duration-200">
      
      {/* Cabeçalho da Busca Unificada */}
      <div className="bg-gradient-to-r from-[#003366] via-[#002244] to-[#001122] rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-8 opacity-10 pointer-events-none">
          <Search className="w-80 h-80 text-white" />
        </div>
        
        <div className="relative z-10 space-y-4 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Pesquisa Global Multi-Módulo</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Busca Unificada
          </h1>
          
          <p className="text-sm sm:text-base text-blue-100 leading-relaxed font-normal">
            Pesquise instantaneamente por número de MP, relator, autor ou termos na ementa em todos os módulos com refinamento por órgão e situação.
          </p>

          {/* Barra Principál de Pesquisa */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            {/* Pré-Filtro por Módulo */}
            <div className="relative shrink-0">
              <select
                id="select-pre-filtro-modulo"
                value={moduloSelecionado}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setModuloSelecionado(val);
                  setAbaAtiva(val === "TODOS" ? "TODAS" : val);
                }}
                className="w-full sm:w-44 h-12 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer transition [&>option]:text-slate-900"
              >
                <option value="TODOS">Todos os Módulos</option>
                <option value="MPS">Módulo MPs</option>
                <option value="EMENDAS">Módulo Emendas</option>
                <option value="PROPOSICOES">Proposições</option>
              </select>
            </div>

            {/* Input de Busca Instantânea */}
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                id="input-busca-unificada"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Digite o número da MP, nome do relator/autor ou palavra da ementa..."
                className="w-full h-12 pl-11 pr-10 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm font-semibold shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-400 transition"
              />
              {termoBusca && (
                <button
                  type="button"
                  onClick={() => setTermoBusca("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-full cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Botão para Alternar Filtros Avançados */}
            <button
              type="button"
              id="btn-toggle-filtros-avancados"
              onClick={() => setMostrarFiltrosAvancados(!mostrarFiltrosAvancados)}
              className={`h-12 px-4 rounded-xl border flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
                mostrarFiltrosAvancados || filtroAutor !== "TODOS" || filtroOrgao !== "TODOS" || filtroSituacao !== "TODOS"
                  ? "bg-amber-400 text-[#003366] border-amber-300 font-extrabold"
                  : "bg-white/10 hover:bg-white/20 text-white border-white/25"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filtros Avançados</span>
            </button>
          </div>
        </div>
      </div>

      {/* Painel de Filtros Avançados Refinados */}
      {mostrarFiltrosAvancados && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#003366]" />
              <h3 className="text-xs sm:text-sm font-bold text-[#003366] uppercase tracking-wider">
                Refinar Resultados de Busca
              </h3>
            </div>
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="text-xs font-semibold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Limpar Filtros</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Filtro por Autor */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#003366]" />
                <span>Autor / Parlamentar</span>
              </label>
              <select
                id="select-filtro-autor"
                value={filtroAutor}
                onChange={(e) => setFiltroAutor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#003366] cursor-pointer"
              >
                <option value="TODOS">Todos os Autores</option>
                {opcoesAutores.map((aut) => (
                  <option key={aut} value={aut}>{aut}</option>
                ))}
              </select>
            </div>

            {/* Filtro por Órgão */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#003366]" />
                <span>Órgão / Entidade</span>
              </label>
              <select
                id="select-filtro-orgao"
                value={filtroOrgao}
                onChange={(e) => setFiltroOrgao(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#003366] cursor-pointer"
              >
                <option value="TODOS">Todos os Órgãos</option>
                {opcoesOrgaos.map((org) => (
                  <option key={org} value={org}>{org}</option>
                ))}
              </select>
            </div>

            {/* Filtro por Situação */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#003366]" />
                <span>Situação / Status</span>
              </label>
              <select
                id="select-filtro-situacao"
                value={filtroSituacao}
                onChange={(e) => setFiltroSituacao(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#003366] cursor-pointer"
              >
                <option value="TODOS">Todas as Situações</option>
                {opcoesSituacoes.map((sit) => (
                  <option key={sit} value={sit}>{sit}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Abas Categorizadas por Módulo com Contadores */}
      <div className="border-b border-slate-200 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          id="tab-busca-todas"
          onClick={() => setAbaAtiva("TODAS")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shrink-0 border ${
            abaAtiva === "TODAS"
              ? "bg-[#003366] text-white border-[#003366] shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Todas</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            abaAtiva === "TODAS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
          }`}>
            {contadores.total}
          </span>
        </button>

        <button
          type="button"
          id="tab-busca-mps"
          onClick={() => setAbaAtiva("MPS")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shrink-0 border ${
            abaAtiva === "MPS"
              ? "bg-[#003366] text-white border-[#003366] shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Medidas Provisórias</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            abaAtiva === "MPS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
          }`}>
            {contadores.mps}
          </span>
        </button>

        <button
          type="button"
          id="tab-busca-emendas"
          onClick={() => setAbaAtiva("EMENDAS")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shrink-0 border ${
            abaAtiva === "EMENDAS"
              ? "bg-[#003366] text-white border-[#003366] shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Emendas Parlamentares</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            abaAtiva === "EMENDAS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
          }`}>
            {contadores.emendas}
          </span>
        </button>

        <button
          type="button"
          id="tab-busca-proposicoes"
          onClick={() => setAbaAtiva("PROPOSICOES")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shrink-0 border ${
            abaAtiva === "PROPOSICOES"
              ? "bg-[#003366] text-white border-[#003366] shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Proposições & Outros</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            abaAtiva === "PROPOSICOES" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
          }`}>
            {contadores.proposicoes}
          </span>
        </button>
      </div>

      {/* Lista de Resultados Encontrados */}
      <div className="space-y-3">
        {resultadosExibidos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              Nenhum resultado encontrado
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Não encontramos itens correspondentes à busca &quot;{termoBusca}&quot;. Tente utilizar outros termos, número de MP ou limpe os filtros.
            </p>
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="px-4 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Redefinir Pesquisa</span>
            </button>
          </div>
        ) : (
          resultadosExibidos.map((res) => (
            <div
              key={res.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-[#003366]"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Badge de Tipo */}
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                    res.tipo === "MP"
                      ? "bg-blue-100 text-[#003366] border border-blue-200"
                      : res.tipo === "EMENDA"
                      ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                      : "bg-purple-100 text-purple-900 border border-purple-200"
                  }`}>
                    {res.tipo === "MP" ? "Medida Provisória" : res.tipo === "EMENDA" ? "Emenda Orçamentária" : "Proposição"}
                  </span>

                  {/* Número/Identificação */}
                  <span className="text-sm font-extrabold text-slate-900">
                    {res.identificacao}
                  </span>

                  {/* Status */}
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {res.situacao}
                  </span>
                </div>

                {/* Ementa / Descrição */}
                <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {res.ementa}
                </p>

                {/* Metadados: Autor, Relator, Órgão */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <strong>Autor:</strong> {res.autor}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-slate-400" />
                    <strong>Órgão:</strong> {res.orgao}
                  </span>
                  {res.relator && (
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3 h-3 text-slate-400" />
                      <strong>Relator/Bancada:</strong> {res.relator}
                    </span>
                  )}
                </div>
              </div>

              {/* Lado Direito: Dotação & Ações */}
              <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 shrink-0">
                {res.dotacao > 0 && (
                  <div className="text-left md:text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Dotação / Valor
                    </span>
                    <span className="text-sm font-black text-[#003366]">
                      {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(res.dotacao)}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (res.tipo === "MP" && onVerDetalhesMp) {
                      onVerDetalhesMp(res.itemOriginal);
                    } else if (res.tipo === "EMENDA" && onVerDetalhesEmenda) {
                      onVerDetalhesEmenda(res.itemOriginal);
                    } else if (onNavegarParaModulo) {
                      onNavegarParaModulo(res.tipo === "MP" ? "MPS" : "EMENDAS");
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Ver Detalhes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
