import React, { useState, useMemo } from "react";
import { 
  HelpCircle, 
  ChevronRight, 
  ChevronLeft, 
  Search, 
  DollarSign, 
  FileText, 
  Download, 
  Check, 
  ExternalLink, 
  Sparkles, 
  ArrowUpRight, 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  UserCheck, 
  Layers, 
  Filter, 
  RefreshCw, 
  MessageSquare, 
  Send, 
  Lightbulb, 
  Info, 
  MousePointerClick,
  FileSpreadsheet,
  Building2,
  Landmark,
  ShieldCheck,
  AlertCircle,
  X,
  FileCode,
  Smartphone,
  Eye,
  CheckCheck
} from "lucide-react";
import { CongressIcon } from "./icons/CongressIcon";

interface ManualAjudaViewProps {
  onNavegarParaModulo?: (modulo: "INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN") => void;
}

const WhatsappIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984 0 1.76.459 3.474 1.333 4.988L2 22l5.133-1.343a9.963 9.963 0 004.877 1.28h.005c5.505 0 9.988-4.477 9.99-9.983a9.93 9.93 0 00-2.923-7.06A9.927 9.927 0 0012.012 2zM12.017 20.334h-.004a8.31 8.31 0 01-4.24-1.16l-.304-.18-3.155.826.842-3.076-.198-.315A8.28 8.28 0 013.7 11.984c.002-4.582 3.73-8.309 8.316-8.309a8.27 8.27 0 015.882 2.438 8.267 8.267 0 012.435 5.88c-.002 4.583-3.73 8.31-8.316 8.341zm4.56-6.225c-.25-.125-1.478-.728-1.707-.812-.228-.083-.395-.125-.562.125-.166.25-.645.812-.79 1.00-.146.187-.292.208-.542.083a6.837 6.837 0 01-2.008-1.238c-1.503-1.34-2.518-2.996-2.81-3.496-.293-.5-.031-.77.218-1.02.224-.223.5-.583.75-.875.25-.291.333-.499.5-.833.166-.333.083-.625-.042-.875s-1.0-2.41-1.375-3.3c-.365-.867-.736-.75-.999-.763l-.854-.015c-.292 0-.77.109-1.17.545-.4.437-1.528 1.493-1.528 3.642 0 2.148 1.564 4.222 1.78 4.514.217.291 3.078 4.701 7.458 6.593 1.042.45 1.855.719 2.489.921 1.047.333 1.999.286 2.752.173.84-.126 2.583-1.057 2.946-2.078.363-1.021.363-1.896.254-2.078-.108-.182-.416-.291-.666-.416z" />
  </svg>
);

export const ManualAjudaView: React.FC<ManualAjudaViewProps> = ({ onNavegarParaModulo }) => {
  const [secaoAtiva, setSecaoAtiva] = useState<string>("GERAL");
  const [termoBusca, setTermoBusca] = useState<string>("");

  // Estados dos simuladores e testes práticos do manual
  const [simuladorModuloAtivo, setSimuladorModuloAtivo] = useState<"EMENDAS" | "MPS" | "PLN" | "BUSCA">("EMENDAS");
  const [simuladorEmendasAutor, setSimuladorEmendasAutor] = useState<string>("PT");
  const [simuladorEmendasFase, setSimuladorEmendasFase] = useState<"TODOS" | "EMPENHADO" | "LIQUIDADO" | "PAGO">("TODOS");
  const [simuladorPlnStatus, setSimuladorPlnStatus] = useState<"EMENDAS" | "AGUARDANDO_RELATOR" | "COM_RELATOR" | "PARECER_CMO" | "LEI">("EMENDAS");
  const [textoCopiadoDemo, setTextoCopiadoDemo] = useState<boolean>(false);
  const [simuladorBuscaInput, setSimuladorBuscaInput] = useState<string>("Saúde");

  const secoes = [
    {
      id: "GERAL",
      titulo: "1. Navegação & Telas",
      descricao: "Como transitar pelos módulos, entender a tela inicial e navegar no celular ou desktop.",
      icone: <MousePointerClick className="w-4 h-4" />,
      cor: "text-[#003366]"
    },
    {
      id: "EMENDAS",
      titulo: "2. Emendas Parlamentares",
      descricao: "Filtro padrão automático (Senado/PT), filtros em cascata, cards de totais e execução orçamentária.",
      icone: <DollarSign className="w-4 h-4" />,
      cor: "text-[#003366]"
    },
    {
      id: "MPS",
      titulo: "3. Medidas Provisórias (MPs)",
      descricao: "Crédito extraordinário, vigência de 60+60 dias e rito constitucional no Congresso.",
      icone: <FileText className="w-4 h-4" />,
      cor: "text-[#003366]"
    },
    {
      id: "PLN",
      titulo: "4. Projetos de Lei (PLNs)",
      descricao: "Créditos suplementares/especiais, status legislativos e pareceres da CMO.",
      icone: <CongressIcon className="w-4 h-4" />,
      cor: "text-[#003366]"
    },
    {
      id: "BUSCA",
      titulo: "5. Busca Unificada",
      descricao: "Pesquisa por número de matéria, palavra-chave, ementa, ministério ou autor parlamentar.",
      icone: <Search className="w-4 h-4" />,
      cor: "text-amber-600"
    },
    {
      id: "EXPORTACAO",
      titulo: "6. Exportação & WhatsApp",
      descricao: "Exportação para Excel (.xls), CSV e envio de resumo para WhatsApp com status fiel à tabela.",
      icone: <Download className="w-4 h-4" />,
      cor: "text-emerald-600"
    }
  ];

  // Filtra as seções com base na busca do usuário
  const secoesFiltradas = useMemo(() => {
    if (!termoBusca.trim()) return secoes;
    const t = termoBusca.toLowerCase().trim();
    return secoes.filter(s => 
      s.titulo.toLowerCase().includes(t) || 
      s.descricao.toLowerCase().includes(t) ||
      (t.includes("whatsapp") && s.id === "EXPORTACAO") ||
      (t.includes("tramita") && (s.id === "MPS" || s.id === "PLN")) ||
      (t.includes("relator") && s.id === "PLN") ||
      (t.includes("filtro") && (s.id === "EMENDAS" || s.id === "BUSCA" || s.id === "PLN"))
    );
  }, [termoBusca]);

  return (
    <div id="manual-ajuda-view-container" className="w-full min-h-screen bg-slate-100 pb-16 pt-2">
      {/* 1. CABEÇALHO DO MANUAL */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <div className="bg-[#003366] text-white rounded-2xl p-5 sm:p-6 border border-[#002244] shadow-md flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Ajuda
            </h1>
          </div>
        </div>

        {/* 2. BARRA DE BUSCA RÁPIDA NO MANUAL */}
        <div className="mt-4 bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Pesquise no manual... (ex: WhatsApp, Tramitação, Relator, Filtros, Excel, Emendas, Status...)"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                className="w-full text-xs font-medium pl-9 pr-8 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366] transition"
              />
              {termoBusca && (
                <button
                  type="button"
                  onClick={() => setTermoBusca("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 font-bold text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Tags de pesquisa rápida */}
            <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
              <span className="text-slate-400 font-bold text-[10px] uppercase">Atalhos:</span>
              {["WhatsApp", "Tramitação", "Relator", "Filtro PT", "Excel"].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTermoBusca(tag)}
                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold transition cursor-pointer text-[10.5px]"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Seletor de Abas em Grade */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1 border-t border-slate-100">
            {secoesFiltradas.map((s) => {
              const isAtiva = secaoAtiva === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSecaoAtiva(s.id);
                    window.scrollTo({ top: 120, behavior: "smooth" });
                  }}
                  className={`p-2 sm:p-2.5 rounded-xl text-left transition border cursor-pointer flex flex-col justify-between ${
                    isAtiva
                      ? "bg-[#003366] text-white border-[#002244] shadow-xs font-bold"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={isAtiva ? "text-amber-300" : s.cor}>
                      {s.icone}
                    </span>
                    {isAtiva && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                  </div>
                  <div className="text-[11px] font-bold leading-tight line-clamp-2">
                    {s.titulo}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. CONTEÚDO PRINCIPAL DA SEÇÃO ATIVA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* ========================================================================= */}
        {/* SEÇÃO 1: NAVEGAÇÃO & TELAS */}
        {/* ========================================================================= */}
        {secaoAtiva === "GERAL" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 01</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Navegação Geral e Estrutura do Aplicativo
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Conheça como o aplicativo está organizado e como alternar rapidamente entre as ferramentas de acompanhamento.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <MousePointerClick className="w-4 h-4 text-[#003366]" />
                    <span>Tela Inicial vs Módulos Específicos</span>
                  </h3>
                  <p>
                    O aplicativo é estruturado em 3 pilares centrais de acompanhamento orçamentário e legislativo:
                  </p>
                  <ul className="space-y-2 list-none font-medium text-slate-800">
                    <li className="flex items-start gap-2 p-2 bg-white rounded-lg border border-slate-200">
                      <span className="p-1 rounded bg-blue-100 text-[#003366] font-bold">1</span>
                      <div>
                        <strong className="text-[#003366]">Emendas Parlamentares:</strong> Recursos orçamentários (RP6, RP7, RP8) com dotação, empenho, liquidação e pagamento.
                      </div>
                    </li>
                    <li className="flex items-start gap-2 p-2 bg-white rounded-lg border border-slate-200">
                      <span className="p-1 rounded bg-blue-100 text-[#003366] font-bold">2</span>
                      <div>
                        <strong className="text-[#003366]">Medidas Provisórias (MPs):</strong> Créditos extraordinários editados pelo Poder Executivo (CF/88 Art. 167, § 3º) e prazos de vigência.
                      </div>
                    </li>
                    <li className="flex items-start gap-2 p-2 bg-white rounded-lg border border-slate-200">
                      <span className="p-1 rounded bg-blue-100 text-[#003366] font-bold">3</span>
                      <div>
                        <strong className="text-[#003366]">Projetos de Lei (PLNs):</strong> Créditos adicionais suplementares e especiais em análise no Congresso Nacional.
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="p-4 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2 text-blue-950">
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <Smartphone className="w-4 h-4 text-[#003366] shrink-0" />
                    <span>Diferença entre Versão Computador e Celular</span>
                  </div>
                  <p className="text-[11.5px] leading-relaxed">
                    <strong>No celular (Mobile):</strong> A barra superior horizontal exibe exclusivamente os 4 botões de ação essenciais: <strong className="text-[#003366]">Emendas</strong>, <strong className="text-[#003366]">MPs</strong>, <strong className="text-[#003366]">PLNs</strong> e <strong className="text-[#003366]">Busca</strong>. Itens complementares (Fontes, Ajuda, Cadastro de E-mails) ficam no menu sanduíche ☰ à direita.
                  </p>
                </div>
              </div>

              {/* SIMULADOR INTERATIVO */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Simulador de Alternância de Módulo</span>
                  </span>
                  <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full">
                    Interativo
                  </span>
                </div>

                <p className="text-[11.5px] text-slate-600">
                  Clique nos botões abaixo para ver o comportamento de cada módulo ao ser aberto:
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {(["EMENDAS", "MPS", "PLN", "BUSCA"] as const).map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setSimuladorModuloAtivo(mod)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        simuladorModuloAtivo === mod
                          ? "bg-[#003366] text-white shadow-xs"
                          : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {mod === "EMENDAS" && <DollarSign className="w-3.5 h-3.5" />}
                      {mod === "MPS" && <FileText className="w-3.5 h-3.5" />}
                      {mod === "PLN" && <CongressIcon className="w-3.5 h-3.5" />}
                      {mod === "BUSCA" && <Search className="w-3.5 h-3.5" />}
                      <span>{mod === "PLN" ? "PLNs" : mod}</span>
                    </button>
                  ))}
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                  <div className="font-black text-[#003366] flex items-center justify-between">
                    <span>Módulo Selecionado: {simuladorModuloAtivo}</span>
                    <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">
                      Filtros ativos automaticamente
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed text-[11.5px]">
                    {simuladorModuloAtivo === "EMENDAS" && "Carrega o filtro padrão: Senado · Senadores · Individuais · PT. Apresenta o painel de totais consolidados e a tabela completa de beneficiários."}
                    {simuladorModuloAtivo === "MPS" && "Apresenta a lista de Medidas Provisórias com dotação autorizada, execução orçamentária e detalhes da matéria."}
                    {simuladorModuloAtivo === "PLN" && "Abre os Projetos de Lei de Créditos Adicionais com status na CMO, relatórios de pareceres e opções de exportação."}
                    {simuladorModuloAtivo === "BUSCA" && "Abre a barra de pesquisa unificada para localizar qualquer termo em todas as bases simultaneamente."}
                  </p>

                  {onNavegarParaModulo && (
                    <button
                      type="button"
                      onClick={() => onNavegarParaModulo(simuladorModuloAtivo)}
                      className="mt-2 text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer pt-1"
                    >
                      <span>Abrir este módulo na tela real do aplicativo</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO 2: EMENDAS PARLAMENTARES */}
        {/* ========================================================================= */}
        {secaoAtiva === "EMENDAS" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 02</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Módulo de Emendas Parlamentares
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Como aplicar o filtro padrão, alterar seleções de parlamentares e analisar os estágios de execução.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <CheckCheck className="w-4 h-4 text-emerald-600" />
                    <span>Filtro Padrão Automático</span>
                  </h3>
                  <p>
                    Para otimizar a rotina de acompanhamento, o aplicativo inicia o módulo de Emendas com a combinação padrão:
                  </p>
                  <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-950 font-bold text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#003366] shrink-0" />
                    <span>Senado ➔ Senadores ➔ Individuais (RP6) ➔ PT</span>
                  </div>
                  <p className="text-slate-600 text-[11.5px]">
                    Caso deseje consultar outro partido, bancada estadual ou comissão, basta alterar as listas suspensas do grid de filtros.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#003366]" />
                    <span>Cards de Totais Interativos (Filtro por Fase)</span>
                  </h3>
                  <p>
                    No topo da tabela de emendas há quatro cards principais de valores:
                  </p>
                  <ul className="space-y-1 list-disc list-inside text-slate-700">
                    <li><strong>Dotação Atual:</strong> Valor total autorizado na Lei Orçamentária Anual.</li>
                    <li><strong>Empenhado:</strong> Montante reservado para atender os contratos e convênios.</li>
                    <li><strong>Liquidado:</strong> Valor com serviço ou bem atestado e conferido pelo órgão.</li>
                    <li><strong>Pago:</strong> Valor financeiro efetivamente transferido ao beneficiário.</li>
                  </ul>
                  <p className="text-[11px] text-amber-900 bg-amber-50 p-2 rounded border border-amber-200 font-medium">
                    💡 <strong>Dica Operacional:</strong> Clicar em qualquer um desses cards filtra a tabela para exibir somente as emendas que possuem valores na fase correspondente.
                  </p>
                </div>
              </div>

              {/* SIMULADOR INTERATIVO ETAPA 2 */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Simulador de Filtros de Emendas</span>
                  </span>
                  <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full">
                    Teste Prático
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      1. Partido Político:
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSimuladorEmendasAutor("PT")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          simuladorEmendasAutor === "PT" ? "bg-red-700 text-white" : "bg-white text-slate-700 border border-slate-300"
                        }`}
                      >
                        PT (Padrão)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimuladorEmendasAutor("TODOS")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          simuladorEmendasAutor === "TODOS" ? "bg-[#003366] text-white" : "bg-white text-slate-700 border border-slate-300"
                        }`}
                      >
                        Todos os Partidos
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      2. Filtrar por Card de Totais:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(["TODOS", "EMPENHADO", "LIQUIDADO", "PAGO"] as const).map(fase => (
                        <button
                          key={fase}
                          type="button"
                          onClick={() => setSimuladorEmendasFase(fase)}
                          className={`p-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer text-center ${
                            simuladorEmendasFase === fase
                              ? "bg-slate-900 text-white shadow-xs"
                              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {fase === "TODOS" ? "Todas as Fases" : fase}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Resultado do Teste */}
                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1.5 text-xs">
                    <div className="font-bold text-[#003366] flex items-center justify-between">
                      <span>Resultado da Simulação:</span>
                      <span className="text-[10px] bg-emerald-50 text-emerald-800 font-mono font-bold px-2 py-0.5 rounded border border-emerald-200">
                        {simuladorEmendasAutor === "PT" ? "142 Emendas do PT" : "1.850 Emendas Gerais"}
                      </span>
                    </div>
                    <p className="text-slate-600 text-[11px]">
                      {simuladorEmendasFase === "TODOS" 
                        ? "Exibindo todas as emendas selecionadas pelo filtro de partido e casa legislativa."
                        : `Filtrando rigorosamente apenas emendas que já possuem valor registrado na fase de ${simuladorEmendasFase}.`}
                    </p>
                  </div>

                  {onNavegarParaModulo && (
                    <button
                      type="button"
                      onClick={() => onNavegarParaModulo("EMENDAS")}
                      className="w-full py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <span>Abrir Módulo de Emendas</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO 3: MEDIDAS PROVISÓRIAS (MPS) */}
        {/* ========================================================================= */}
        {secaoAtiva === "MPS" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 03</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Módulo de Medidas Provisórias (MPs)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Acompanhe créditos extraordinários, prazos de vigência e o rito constitucional de deliberação.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#003366]" />
                    <span>Créditos Extraordinários e Rito Constitucional</span>
                  </h3>
                  <p>
                    As Medidas Provisórias orçamentárias abrem despesas urgentes e imprevisíveis (guerra, comoção interna ou calamidade pública — CF/88 Art. 167, § 3º).
                  </p>
                  <p>
                    Possuem eficácia imediata no momento de sua publicação e vigência padrão de <strong>60 dias</strong>, prorrogáveis uma única vez por mais <strong>60 dias</strong> pelo Congresso.
                  </p>
                </div>

                <div className="p-4 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2 text-slate-800">
                  <div className="flex items-center gap-2 font-bold text-xs text-[#003366]">
                    <CheckCircle2 className="w-4 h-4 text-[#003366] shrink-0" />
                    <span>As 6 Fases da Tramitação Legislativa</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 font-medium text-[11px] text-slate-700">
                    <li><strong>Publicação no DOU:</strong> Abertura do crédito extraordinário com eficácia jurídica imediata.</li>
                    <li><strong>Emendas Parlamentares:</strong> Prazo regimental para apresentação de emendas na CMO.</li>
                    <li><strong>Comissão Mista (CMO):</strong> Emissão do parecer de admissibilidade, conformidade orçamentária e mérito.</li>
                    <li><strong>Plenário da Câmara dos Deputados:</strong> Votação e aprovação do projeto de lei de conversão.</li>
                    <li><strong>Plenário do Senado Federal:</strong> Apreciação revisora conclusiva no Congresso.</li>
                    <li><strong>Resultado:</strong> Promulgação e conversão em lei, sanção de alterações ou perda de eficácia.</li>
                  </ol>
                </div>
              </div>

              {/* CARD DE VIGÊNCIA E REABERTURA */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span>Vigência & Reabertura de Créditos</span>
                  </span>
                  <span className="text-[10px] font-bold bg-blue-100 text-[#003366] px-2 py-0.5 rounded-full">
                    Regra CF/88
                  </span>
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-3 shadow-2xs text-xs">
                  <div className="space-y-1.5 text-slate-600 text-[11.5px]">
                    <p>
                      <strong>Regra dos 4 Últimos Meses (CF Art. 167, § 2º):</strong> Se a MP for editada nos últimos quatro meses do exercício financeiro (setembro a dezembro), os saldos orçamentários podem ser <em>reabertos</em> no exercício subsequente.
                    </p>
                    <p>
                      O aplicativo identifica e sinaliza automaticamente no painel e na tabela quais créditos são remanescentes de anos anteriores.
                    </p>
                  </div>
                </div>

                {onNavegarParaModulo && (
                  <button
                    type="button"
                    onClick={() => onNavegarParaModulo("MPS")}
                    className="w-full py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <span>Ir para o Módulo de MPs</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO 4: PROJETOS DE LEI DO CONGRESSO (PLNS) */}
        {/* ========================================================================= */}
        {secaoAtiva === "PLN" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 04</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Módulo de Projetos de Lei do Congresso (PLNs)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Créditos suplementares e especiais, decodificador de status legislativo e relatórios de pareceres.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <CongressIcon className="w-4 h-4 text-[#003366]" />
                    <span>O que são PLNs de Crédito Adicional?</span>
                  </h3>
                  <p>
                    Projetos enviados pelo Presidente da República ao Congresso Nacional para reforçar dotações existentes (<strong>Suplementar</strong>) ou criar novas dotações orçamentárias não previstas na LOA (<strong>Especial</strong>).
                  </p>
                  <p>
                    Seguem o rito orçamentário formal com tramitação prioritária pela Comissão Mista de Planos, Orçamentos Públicos e Fiscalização (CMO) e deliberação final em Sessão Conjunta do Congresso Nacional.
                  </p>
                </div>

                <div className="p-4 bg-purple-50/80 rounded-xl border border-purple-200 space-y-2 text-purple-950">
                  <h4 className="font-bold text-xs uppercase tracking-wide">
                    Tabela Decodificadora de Status do PLN
                  </h4>
                  <ul className="space-y-2 text-[11px] font-medium">
                    <li className="flex items-start gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-300 shrink-0">Emendas</span>
                      <span>O PLN está em período de apresentação de emendas pelos parlamentares na CMO. *(Tem prioridade de exibição mesmo se ainda não houver relator)*.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-bold border border-purple-300 shrink-0">Aguardando Relator</span>
                      <span>O período de emendas encerrou e o projeto aguarda designação oficial de relator pela Presidência da CMO.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold border border-indigo-300 shrink-0">Com Relator</span>
                      <span>O relator foi designado na CMO e seu parecer está em fase de redação ou análise.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold border border-emerald-300 shrink-0">Convertido em Lei</span>
                      <span>Aprovado em sessão conjunta do Congresso e sancionado pela Presidência (indica o número da Lei).</span>
                    </li>
                  </ul>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-slate-700">
                  <h4 className="font-bold text-xs text-[#003366]">
                    Acesso a Relatórios e Pareceres
                  </h4>
                  <p className="text-[11.5px]">
                    Na coluna <strong>Relatórios</strong>, ícones diretos permitem abrir o Parecer do Relator e a Nota Informativa da Consultoria Orçamentária. Abaixo do número do PLN, há links para as páginas oficiais no <strong>Planalto ↗</strong> e <strong>Congresso ↗</strong>.
                  </p>
                </div>
              </div>

              {/* SIMULADOR INTERATIVO ETAPA 4 */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Simulador de Status de PLNs na CMO</span>
                  </span>
                  <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full">
                    Teste Prático
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Simule o Status na Tabela:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(["EMENDAS", "AGUARDANDO_RELATOR", "COM_RELATOR", "PARECER_CMO", "LEI"] as const).map(st => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSimuladorPlnStatus(st)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                            simuladorPlnStatus === st
                              ? "bg-[#003366] text-white shadow-xs"
                              : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          {st === "EMENDAS" && "Emendas"}
                          {st === "AGUARDANDO_RELATOR" && "Aguardando Relator"}
                          {st === "COM_RELATOR" && "Com Relator"}
                          {st === "PARECER_CMO" && "Em Pauta na CMO"}
                          {st === "LEI" && "Convertido em Lei"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Card Exemplo Simulado */}
                  <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1.5 shadow-2xs text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900">PLN 27/2026</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-800 border border-slate-300">
                        {simuladorPlnStatus === "EMENDAS" && "Em Fase de Emendas"}
                        {simuladorPlnStatus === "AGUARDANDO_RELATOR" && "Aguardando Relator"}
                        {simuladorPlnStatus === "COM_RELATOR" && "Com Relator"}
                        {simuladorPlnStatus === "PARECER_CMO" && "Em Pauta na CMO"}
                        {simuladorPlnStatus === "LEI" && "Lei nº 15.012/2026"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      {simuladorPlnStatus === "EMENDAS" && "Período aberto para parlamentares protocolarem emendas ao projeto na Comissão Mista de Orçamento."}
                      {simuladorPlnStatus === "AGUARDANDO_RELATOR" && "O prazo de emendas expirou e o projeto aguarda a Presidência da CMO nomear o relator."}
                      {simuladorPlnStatus === "COM_RELATOR" && "Relator ativo na comissão. Acompanhe a publicação do relatório nos ícones da coluna Relatórios."}
                      {simuladorPlnStatus === "PARECER_CMO" && "Parecer emitido e protocolado, pronto para votação na pauta da Comissão Mista."}
                      {simuladorPlnStatus === "LEI" && "Matéria aprovada pelo Congresso Nacional e sancionada, transformando-se em Lei Orçamentária válida."}
                    </div>
                  </div>

                  {onNavegarParaModulo && (
                    <button
                      type="button"
                      onClick={() => onNavegarParaModulo("PLN")}
                      className="w-full py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <span>Abrir Módulo de PLNs</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO 5: BUSCA UNIFICADA */}
        {/* ========================================================================= */}
        {secaoAtiva === "BUSCA" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 05</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Módulo de Busca Unificada
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Como pesquisar simultaneamente em todas as bases orçamentárias e legislativas do aplicativo.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#003366]" />
                    <span>Pesquisa Transversal Rápida</span>
                  </h3>
                  <p>
                    O módulo de Busca Unificada pesquisa em tempo real em todas as três bases simultaneamente:
                  </p>
                  <ul className="space-y-1.5 list-disc list-inside font-medium text-slate-800">
                    <li><strong className="text-[#003366]">Por Número:</strong> Digite "27", "1215", "4000" para localizar a matéria.</li>
                    <li><strong className="text-[#003366]">Por Órgão ou Ministério:</strong> Digite "Saúde", "Educação", "Defesa", "Transportes".</li>
                    <li><strong className="text-[#003366]">Por Palavra-Chave da Ementa:</strong> Ex: "Calamidade", "Hospital", "Rodovias".</li>
                    <li><strong className="text-[#003366]">Por Nome de Parlamentar ou Relator:</strong> Encontre emendas e matérias vinculadas.</li>
                  </ul>
                </div>

                <div className="p-4 bg-amber-50/80 rounded-xl border border-amber-200 space-y-1.5 text-amber-950">
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <Filter className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Limpar Filtros com 1 Clique</span>
                  </div>
                  <p className="text-[11.5px] leading-relaxed">
                    Sempre que houver filtros ativos restringindo os resultados, a barra inferior exibe o contador de restrições e o botão <strong className="text-slate-900">Limpar Filtros</strong> para restaurar a listagem completa instantaneamente.
                  </p>
                </div>
              </div>

              {/* SIMULADOR INTERATIVO ETAPA 5 */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Simulador de Busca em Tempo Real</span>
                  </span>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                    Teste Prático
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Digite um termo para testar o filtro:
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={simuladorBuscaInput}
                        onChange={(e) => setSimuladorBuscaInput(e.target.value)}
                        placeholder="Ex: Saúde, 27, Educação..."
                        className="w-full text-xs font-medium pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                      />
                    </div>
                  </div>

                  {/* Resultados simulados */}
                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 shadow-2xs text-xs">
                    <div className="font-bold text-[#003366] border-b border-slate-100 pb-1">
                      Resultados para "{simuladorBuscaInput || "Tudo"}":
                    </div>
                    {simuladorBuscaInput.trim().length > 0 ? (
                      <div className="space-y-1 text-[11px] text-slate-700">
                        <div className="p-1.5 bg-blue-50/60 rounded border border-blue-100 flex items-center justify-between">
                          <span>PLN 27/2026 — Crédito para {simuladorBuscaInput}</span>
                          <span className="font-mono font-bold text-[#003366]">R$ 115 mi</span>
                        </div>
                        <div className="p-1.5 bg-amber-50/60 rounded border border-amber-100 flex items-center justify-between">
                          <span>MP 1210 — Atendimento Emergencial de {simuladorBuscaInput}</span>
                          <span className="font-mono font-bold text-amber-900">R$ 50 mi</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-slate-400 text-[11px]">Digite algo no campo acima para testar.</p>
                    )}
                  </div>

                  {onNavegarParaModulo && (
                    <button
                      type="button"
                      onClick={() => onNavegarParaModulo("BUSCA")}
                      className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <span>Abrir Módulo de Busca Unificada</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO 6: EXPORTAÇÃO & WHATSAPP */}
        {/* ========================================================================= */}
        {secaoAtiva === "EXPORTACAO" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 pb-4">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Capítulo 06</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                Exportação de Dados e Envio para WhatsApp
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Gere planilhas em Excel, arquivos CSV e mensagens estruturadas para WhatsApp com o botão Enviar.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-700" />
                    <span>Como Utilizar o Botão "Exportar"</span>
                  </h3>
                  <p>
                    Nos módulos de MPs e PLNs, o botão verde <strong>Exportar</strong> fica localizado ao lado do campo de busca e do botão Atualizar:
                  </p>
                  <ul className="space-y-2 font-medium text-slate-800">
                    <li className="p-2 bg-white rounded-lg border border-slate-200 flex items-start gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <strong>Planilha Excel (.xls):</strong> Gera documento formatado com cabeçalho institucional, cores oficiais e dados tabulares organizados.
                      </div>
                    </li>
                    <li className="p-2 bg-white rounded-lg border border-slate-200 flex items-start gap-2">
                      <FileCode className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>Arquivo CSV:</strong> Arquivo leve delimitado por ponto e vírgula, ideal para importar em softwares de estatística ou outros bancos de dados.
                      </div>
                    </li>
                    <li className="p-2 bg-white rounded-lg border border-slate-200 flex items-start gap-2">
                      <MessageSquare className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />
                      <div>
                        <strong>Resumo WhatsApp:</strong> Abre a tela de geração do texto resumo com título padronizado e botão de envio oficial.
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="p-4 bg-emerald-50/80 rounded-xl border border-emerald-200 space-y-2 text-emerald-950">
                  <h4 className="font-bold text-xs uppercase tracking-wide flex items-center gap-1.5">
                    <WhatsappIcon className="w-4 h-4 text-emerald-700" />
                    <span>Regras da Mensagem de WhatsApp</span>
                  </h4>
                  <ul className="space-y-1.5 text-[11.5px] list-disc list-inside">
                    <li><strong>Título Padrão:</strong> <code>*Medidas Provisórias - [Ano]*</code> ou <code>*Projetos de Lei do Congresso - [Ano]*</code>.</li>
                    <li><strong>Data de Atualização:</strong> Abaixo do título, exibe <code>_Dados atualizados em [DD/MM/AAAA]_</code> em vez do total de matérias.</li>
                    <li><strong>Status Fiel:</strong> O status de cada PLN ou MP reflete exatamente o que consta na tabela de resultados da tela.</li>
                    <li><strong>Botão "Enviar":</strong> Botão verde com o ícone do WhatsApp que abre diretamente o WhatsApp Web ou o app do celular com o texto pronto.</li>
                  </ul>
                </div>
              </div>

              {/* DEMO DA MENSAGEM DO WHATSAPP */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-[#003366] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Exemplo Real da Mensagem do WhatsApp</span>
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">
                    Padrão Oficial
                  </span>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 shadow-2xs text-xs font-mono">
                  <div className="text-[11px] text-slate-800 font-sans leading-relaxed bg-[#efeae2]/50 p-3 rounded-lg border border-[#dad3c8]">
                    <div className="font-bold text-[#003366]">*Projetos de Lei do Congresso - 2026*</div>
                    <div className="italic text-slate-500 text-[10.5px]">_Dados atualizados em 07/11/2026_</div>
                    <div className="my-2 border-t border-slate-200" />
                    <div className="font-bold text-slate-900">*PLN 27/2026*</div>
                    <div className="text-slate-700 text-[10.5px]">
                      Tipo: Suplementar | Valor: R$ 115,00 mi | Status: Em Fase de Emendas
                    </div>
                    <div className="mt-2 font-bold text-slate-900">*PLN 28/2026*</div>
                    <div className="text-slate-700 text-[10.5px]">
                      Tipo: Especial | Valor: R$ 42,50 mi | Status: Aguardando Relator
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTextoCopiadoDemo(true);
                        setTimeout(() => setTextoCopiadoDemo(false), 2000);
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-sans font-bold transition cursor-pointer"
                    >
                      {textoCopiadoDemo ? "Copiado!" : "Copiar Exemplo"}
                    </button>

                    <div className="px-3.5 py-1.5 bg-[#25D366] text-white rounded-lg text-xs font-sans font-bold flex items-center gap-1.5 shadow-xs">
                      <WhatsappIcon className="w-3.5 h-3.5 text-white" />
                      <span>Enviar</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
