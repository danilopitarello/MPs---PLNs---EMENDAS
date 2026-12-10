import React, { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { 
  X, 
  Building2, 
  Landmark, 
  Building, 
  HeartHandshake, 
  FileText, 
  FileSpreadsheet, 
  FileCode,
  ChevronDown, 
  Search, 
  Filter,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  Layers,
  MapPin,
  ExternalLink,
  ShieldCheck,
  PieChart,
  HelpCircle
} from "lucide-react";
import { SenadorPtEmendas, DestinoEmendaItem } from "../types";
import { obterSiglaOrgao } from "../utils/siglaOrgaoUtils";
import { 
  classificarEnteFederativo, 
  calcularResumoPorEntes, 
  CategoriaEnteFederativo, 
  TotaisEnteItem,
  formatarMunicipioEnte,
  formatarFavorecidoDestino
} from "../utils/classificacaoEntesUtils";
import { 
  ParametrosExportacaoEntes, 
  exportarEntesExcel, 
  exportarEntesWord,
  exportarEntesHtml
} from "../utils/exportEntesFederativos";

interface EntesFederativosModalProps {
  dados: ParametrosExportacaoEntes | null;
  onFechar: () => void;
}

function AvatarAutor({ foto, nome, casa }: { foto?: string; nome: string; casa?: string }) {
  const [srcAtual, setSrcAtual] = useState<string | undefined>(() => {
    if (!foto) return undefined;
    let f = foto.trim().replace(/^http:\/\//, "https://");
    if (f.includes("www.senado.leg.br/senadores/img/fotos-oficiais/senador")) {
      const match = f.match(/senador(\d+)\.jpg/);
      if (match && match[1]) {
        f = `https://legis.senado.leg.br/senadores/fotos-oficiais/${match[1]}`;
      }
    }
    return f;
  });
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
    if (!foto) {
      setSrcAtual(undefined);
      return;
    }
    let f = foto.trim().replace(/^http:\/\//, "https://");
    if (f.includes("www.senado.leg.br/senadores/img/fotos-oficiais/senador")) {
      const match = f.match(/senador(\d+)\.jpg/);
      if (match && match[1]) {
        f = `https://legis.senado.leg.br/senadores/fotos-oficiais/${match[1]}`;
      }
    }
    setSrcAtual(f);
  }, [foto]);

  const handleErro = () => {
    if (srcAtual && !srcAtual.startsWith("/api/parlamentares/foto") && (srcAtual.startsWith("http://") || srcAtual.startsWith("https://"))) {
      setSrcAtual(`/api/parlamentares/foto?url=${encodeURIComponent(srcAtual)}`);
    } else {
      setFalhou(true);
    }
  };

  const iniciais = nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-slate-200 border-2 border-white/30 shrink-0 flex items-center justify-center text-slate-700 font-bold text-base shadow-sm">
      {srcAtual && !falhou ? (
        <img
          src={srcAtual}
          alt={nome}
          className="w-full h-full object-cover object-top"
          onError={handleErro}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className={`w-full h-full flex items-center justify-center ${
          casa === "CAMARA" ? "bg-emerald-800 text-white" : "bg-[#003366] text-white"
        }`}>
          {iniciais || "PL"}
        </div>
      )}
    </div>
  );
}

function formatarMoeda(valor: number): string {
  return (valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatarMilhoes(valor: number): string {
  const mi = (valor || 0) / 1_000_000;
  return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const EntesFederativosModal: React.FC<EntesFederativosModalProps> = ({
  dados,
  onFechar
}) => {
  const [filtroCategoria, setFiltroCategoria] = useState<"TODOS" | CategoriaEnteFederativo>("TODOS");
  const [buscaTexto, setBuscaTexto] = useState("");
  const [modoEscala, setModoEscala] = useState<"MI" | "REAL">("MI");
  const [menuExportAberto, setMenuExportAberto] = useState(false);
  const [exportandoWord, setExportandoWord] = useState(false);
  const [exportandoHtml, setExportandoHtml] = useState(false);
  const menuExportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickFora(e: MouseEvent) {
      if (menuExportRef.current && !menuExportRef.current.contains(e.target as Node)) {
        setMenuExportAberto(false);
      }
    }
    if (menuExportAberto) {
      document.addEventListener("mousedown", handleClickFora);
      return () => document.removeEventListener("mousedown", handleClickFora);
    }
  }, [menuExportAberto]);

  // Tecla ESC fecha o modal
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onFechar();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onFechar]);

  if (!dados) return null;

  const { titulo, subtitulo, parlamentar, destinos, anoExercicio } = dados;

  const resumo = useMemo(() => {
    return calcularResumoPorEntes(destinos);
  }, [destinos]);

  // Destinos filtrados por categoria de ente e busca textual
  const destinosFiltrados = useMemo(() => {
    const termo = buscaTexto.trim().toLowerCase();

    return destinos.filter(d => {
      const classif = classificarEnteFederativo(d);

      // Filtro de Categoria
      if (filtroCategoria !== "TODOS" && classif.categoria !== filtroCategoria) {
        return false;
      }

      // Filtro de Busca
      if (termo) {
        const matchNome = (d.nomeFavorecido || "").toLowerCase().includes(termo);
        const matchCnpj = (d.cnpjFavorecido || "").includes(termo);
        const matchMun = (d.municipioFavorecido || "").toLowerCase().includes(termo);
        const matchUf = (d.ufFavorecido || "").toLowerCase().includes(termo);
        const matchOrgao = (d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "").toLowerCase().includes(termo);
        const matchEmenda = (d.nroEmenda || d.numeroEmenda || "").includes(termo);
        const matchAcao = (d.acao || d.acaoOrcamentaria || "").toLowerCase().includes(termo);

        if (!matchNome && !matchCnpj && !matchMun && !matchUf && !matchOrgao && !matchEmenda && !matchAcao) {
          return false;
        }
      }

      return true;
    });
  }, [destinos, filtroCategoria, buscaTexto]);

  // Totais da tabela visível filtrada
  const totaisFiltrados = useMemo(() => {
    return destinosFiltrados.reduce(
      (acc, d) => {
        const dot = d.dotacaoAtual ?? d.dotacaoTotal ?? d.dotacaoInicial ?? 0;
        const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
        const liq = d.liquidado ?? d.valorLiquidado ?? 0;
        const pag = d.pago ?? d.valorPago ?? 0;
        const sal = Math.max(0, emp - pag);

        acc.dotacao += dot;
        acc.empenhado += emp;
        acc.liquidado += liq;
        acc.pago += pag;
        acc.saldo += sal;
        return acc;
      },
      { dotacao: 0, empenhado: 0, liquidado: 0, pago: 0, saldo: 0 }
    );
  }, [destinosFiltrados]);

  const cargoRotulo = parlamentar
    ? parlamentar.tipoAutor === "BANCADA"
      ? "Bancada Estadual"
      : parlamentar.tipoAutor === "COMISSAO"
      ? "Comissão Permanente"
      : parlamentar.casa === "CAMARA"
      ? "Deputado(a) Federal"
      : "Senador(a) da República"
    : "Agrupamento";

  return createPortal(
    <div 
      id="modal-entes-federativos-overlay"
      className="fixed inset-0 z-[110] flex items-start justify-center p-2 sm:p-4 md:p-6 bg-slate-900/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={onFechar}
    >
      <div 
        id="modal-entes-federativos-content"
        className="bg-white rounded-2xl max-w-7xl w-full max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] overflow-hidden flex flex-col shadow-2xl border border-slate-200 my-auto animate-in zoom-in-95 duration-150 shrink-0"
        onClick={e => e.stopPropagation()}
      >
        {/* Topo / Cabeçalho do Modal no Estilo Institucional */}
        <div className="bg-[#003366] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0 border-b border-[#002244]">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {parlamentar ? (
              <AvatarAutor 
                foto={parlamentar.foto} 
                nome={parlamentar.nomeParlamentar} 
                casa={parlamentar.casa} 
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 border border-white/20 shrink-0 shadow-sm">
                <Landmark className="w-6 h-6" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-xl font-black tracking-tight truncate text-white">
                  {parlamentar ? parlamentar.nomeParlamentar : titulo}
                </h3>
                {parlamentar && (
                  <>
                    <span className="px-2.5 py-0.5 rounded text-xs font-black bg-white text-[#003366] border border-blue-200">
                      {parlamentar.partido || "S/PARTIDO"} - {parlamentar.uf}
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-white/10 text-white border border-white/20">
                      {cargoRotulo}
                    </span>
                  </>
                )}
                <span className="px-2.5 py-0.5 rounded text-xs font-black bg-emerald-700 text-white border border-emerald-600 shadow-2xs">
                  Exercício {anoExercicio}
                </span>
              </div>
              <p className="text-xs text-blue-100 font-medium mt-0.5 flex items-center gap-1.5 truncate">
                <span>Visão de Destinos por Ente da Federação (União, Estados, Municípios e Privadas/Fundações) • {destinos.length} destinações</span>
              </p>
            </div>
          </div>

          {/* Ações do Cabeçalho: Botão Exportar (Word/Excel/HTML) e Fechar */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Botão de Exportação com Ícone de Arquivo */}
            <div className="relative" ref={menuExportRef}>
              <button
                type="button"
                id="btn-exportar-entes-modal"
                onClick={() => setMenuExportAberto(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 shadow-xs transition cursor-pointer"
                title="Gerar arquivo Word (.doc A4 Paisagem), HTML ou Excel (.xlsx) por ente da federação"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Exportar</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </button>

              {menuExportAberto && (
                <div 
                  id="menu-exportar-entes-opcoes"
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-150"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="px-3.5 py-1.5 border-b border-slate-100 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Gerar Arquivo dos Entes
                  </div>

                  {/* Opção 1: Arquivo HTML Interativo */}
                  <button
                    type="button"
                    id="btn-exportar-entes-html"
                    disabled={exportandoHtml}
                    onClick={async () => {
                      setExportandoHtml(true);
                      try {
                        await exportarEntesHtml(dados);
                        setMenuExportAberto(false);
                      } catch (err) {
                        console.error("Erro ao gerar HTML:", err);
                      } finally {
                        setExportandoHtml(false);
                      }
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/80 transition flex items-start gap-3 cursor-pointer disabled:opacity-50 border-b border-slate-100"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {exportandoHtml ? (
                        <span className="w-4 h-4 border-2 border-amber-800 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileCode className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Arquivo HTML (.html)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">Word + Excel Embutidos</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Relatório autônomo idêntico ao app, com abas de entes e exportador embutido
                      </div>
                    </div>
                  </button>

                  {/* Opção 2: Documento Word */}
                  <button
                    type="button"
                    id="btn-exportar-entes-word"
                    disabled={exportandoWord}
                    onClick={async () => {
                      setExportandoWord(true);
                      try {
                        await exportarEntesWord(dados);
                        setMenuExportAberto(false);
                      } catch (err) {
                        console.error("Erro ao gerar Word:", err);
                      } finally {
                        setExportandoWord(false);
                      }
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/80 transition flex items-start gap-3 cursor-pointer disabled:opacity-50 border-b border-slate-100"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#003366] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {exportandoWord ? (
                        <span className="w-4 h-4 border-2 border-[#003366] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Arquivo Word (.doc)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-[#003366]">A4 Paisagem</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Relatório formatado com foto, resumo de esferas federativas e tabela analítica
                      </div>
                    </div>
                  </button>

                  {/* Opção 3: Planilha Excel */}
                  <button
                    type="button"
                    id="btn-exportar-entes-excel"
                    onClick={() => {
                      exportarEntesExcel(dados);
                      setMenuExportAberto(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/80 transition flex items-start gap-3 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Planilha Excel (.xlsx)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">2 Abas</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Planilha com aba de resumo por esfera e aba detalhada de destinações
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Botão Fechar */}
            <button
              type="button"
              onClick={onFechar}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              title="Fechar janela de entes"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo com Scroll Interno */}
        <div className="overflow-y-auto flex-1 p-3 sm:p-5 space-y-4 bg-slate-50/50">
          {/* CARDS DE RESUMO POR CATEGORIA / ESFERA IDÊNTICOS AO TEMPLATE HTML */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {resumo.listaCategorias.map(cat => {
              const eAtivo = filtroCategoria === cat.categoria;
              const Icone = cat.categoria === "MUNICIPIO"
                ? Building2
                : cat.categoria === "ESTADO"
                ? Landmark
                : cat.categoria === "UNIAO"
                ? Building
                : cat.categoria === "A_DEFINIR"
                ? HelpCircle
                : HeartHandshake;

              return (
                <div
                  key={cat.categoria}
                  onClick={() => setFiltroCategoria(prev => prev === cat.categoria ? "TODOS" : cat.categoria)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer select-none bg-white ${
                    eAtivo 
                      ? "ring-2 ring-[#003366] bg-blue-50/50 border-[#003366] shadow-sm" 
                      : `${cat.corFundo} ${cat.corBorda} hover:shadow-sm hover:border-slate-400`
                  }`}
                  title={`Clique para filtrar por ${cat.rotulo}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        cat.categoria === "MUNICIPIO"
                          ? "bg-emerald-100 text-emerald-800"
                          : cat.categoria === "ESTADO"
                          ? "bg-blue-100 text-blue-800"
                          : cat.categoria === "UNIAO"
                          ? "bg-amber-100 text-amber-800"
                          : cat.categoria === "A_DEFINIR"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-purple-100 text-purple-800"
                      }`}>
                        <Icone className="w-4 h-4" />
                      </div>
                      <span className="font-black text-xs text-slate-800 truncate">
                        {cat.rotuloCurto}
                      </span>
                    </div>

                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                      {cat.qtdDestinos} {cat.qtdDestinos === 1 ? "destino" : "destinos"}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Dotação Atual:</div>
                    <div className="text-lg font-black text-slate-900 tracking-tight leading-none">
                      R$ {formatarMilhoes(cat.dotacaoAtual)} mi
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {formatarMoeda(cat.dotacaoAtual)}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/70 grid grid-cols-2 gap-1.5 text-[11px]">
                    <div>
                      <span className="text-slate-500 block text-[10px] font-bold">Empenhado:</span>
                      <span className="font-black text-amber-800">
                        {cat.percentualEmpenhado.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block text-[10px] font-bold">Pago:</span>
                      <span className="font-black text-emerald-800">
                        {cat.percentualPago.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Barra de Proporção no Total */}
                  <div className="mt-2 w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className={`h-1.5 rounded-full ${
                        cat.categoria === "MUNICIPIO"
                          ? "bg-emerald-600"
                          : cat.categoria === "ESTADO"
                          ? "bg-blue-600"
                          : cat.categoria === "UNIAO"
                          ? "bg-amber-600"
                          : "bg-purple-600"
                      }`}
                      style={{ width: `${Math.min(cat.percentualDoTotal, 100)}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-500 text-right mt-0.5 font-bold">
                    {cat.percentualDoTotal.toFixed(1)}% do total
                  </div>
                </div>
              );
            })}
          </div>

          {/* BARRA UNIFICADA DE FILTROS, ESCALA E TOTAIS NO ESTILO DO TEMPLATE HTML */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shadow-2xs">
            {/* Abas Rápidas por Esfera */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFiltroCategoria("TODOS")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                  filtroCategoria === "TODOS"
                    ? "bg-[#003366] text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200"
                }`}
              >
                Todos ({destinos.length})
              </button>
              <button
                type="button"
                onClick={() => setFiltroCategoria("MUNICIPIO")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                  filtroCategoria === "MUNICIPIO"
                    ? "bg-emerald-800 text-white shadow-xs"
                    : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200"
                }`}
              >
                Municípios ({resumo.totaisPorCategoria.MUNICIPIO.qtdDestinos})
              </button>
              <button
                type="button"
                onClick={() => setFiltroCategoria("ESTADO")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                  filtroCategoria === "ESTADO"
                    ? "bg-blue-900 text-white shadow-xs"
                    : "bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200"
                }`}
              >
                Estados ({resumo.totaisPorCategoria.ESTADO.qtdDestinos})
              </button>
              <button
                type="button"
                onClick={() => setFiltroCategoria("UNIAO")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                  filtroCategoria === "UNIAO"
                    ? "bg-amber-800 text-white shadow-xs"
                    : "bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200"
                }`}
              >
                União ({resumo.totaisPorCategoria.UNIAO.qtdDestinos})
              </button>
              <button
                type="button"
                onClick={() => setFiltroCategoria("PRIVADA_FUNDACAO")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                  filtroCategoria === "PRIVADA_FUNDACAO"
                    ? "bg-purple-900 text-white shadow-xs"
                    : "bg-purple-50 text-purple-900 hover:bg-purple-100 border border-purple-200"
                }`}
              >
                Privadas/Fundações ({resumo.totaisPorCategoria.PRIVADA_FUNDACAO.qtdDestinos})
              </button>
              {resumo.totaisPorCategoria.A_DEFINIR?.qtdDestinos > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltroCategoria("A_DEFINIR")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer shrink-0 uppercase tracking-tight ${
                    filtroCategoria === "A_DEFINIR"
                      ? "bg-slate-800 text-white shadow-xs"
                      : "bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300"
                  }`}
                >
                  A Definir ({resumo.totaisPorCategoria.A_DEFINIR.qtdDestinos})
                </button>
              )}
            </div>

            {/* Alternador de Escala (Milhões vs Real) e Campo de Busca */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setModoEscala("MI")}
                  className={`px-2 py-1 text-[11px] font-extrabold rounded-md transition cursor-pointer ${
                    modoEscala === "MI" ? "bg-white text-[#003366] shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  R$ Milhões
                </button>
                <button
                  type="button"
                  onClick={() => setModoEscala("REAL")}
                  className={`px-2 py-1 text-[11px] font-extrabold rounded-md transition cursor-pointer ${
                    modoEscala === "REAL" ? "bg-white text-[#003366] shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  R$ Inteiro
                </button>
              </div>

              {/* Input de Busca Textual */}
              <div className="relative flex-1 sm:w-64 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={buscaTexto}
                  onChange={e => setBuscaTexto(e.target.value)}
                  placeholder="Buscar favorecido, cidade, CNPJ..."
                  className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#003366] focus:bg-white"
                />
                {buscaTexto && (
                  <button
                    type="button"
                    onClick={() => setBuscaTexto("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer text-xs font-bold"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* TABELA DETALHADA COM CABEÇALHO FIXO AZUL-MARINHO IDÊNTICO AO HTML */}
          {destinosFiltrados.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-200">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-600">Nenhum favorecido encontrado para o filtro selecionado.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Tente alterar a categoria ou limpar o termo de busca.</p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs bg-white">
              <div className="overflow-x-auto max-h-[460px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#003366] text-white font-extrabold sticky top-0 z-10 whitespace-nowrap">
                    <tr>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">Esfera / Ente</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Nº Emenda</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Beneficiário / Destino</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Município / UF</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">Órgão</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Dotação Atual</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Empenhado</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Liquidado</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Pago</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Saldo a Pagar</th>
                      <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 bg-white">
                    {destinosFiltrados.map((d, index) => {
                      const classif = classificarEnteFederativo(d);
                      const favorecidoInfo = formatarFavorecidoDestino(d);
                      const favorecidoNomeFormatado = favorecidoInfo.principal;
                      const municipioUfFormatado = formatarMunicipioEnte(d);
                      const dot = d.dotacaoAtual ?? d.dotacaoTotal ?? d.dotacaoInicial ?? 0;
                      const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
                      const liq = d.liquidado ?? d.valorLiquidado ?? 0;
                      const pag = d.pago ?? d.valorPago ?? 0;
                      const sal = Math.max(0, emp - pag);
                      const pctEmp = dot > 0 ? (emp / dot) * 100 : 0;
                      const pctPag = dot > 0 ? (pag / dot) * 100 : 0;
                      const ehPago = pag > 0 && pag >= dot * 0.9;
                      const ehEmpenhado = emp > 0;
                      const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");

                      // Formatação baseada no modoEscala
                      const formatarValorTabela = (val: number) => {
                        if (modoEscala === "MI") {
                          return `R$ ${formatarMilhoes(val)} mi`;
                        }
                        return formatarMoeda(val);
                      };

                      return (
                        <tr 
                          key={`${d.cnpjFavorecido || d.notaEmpenho}-${index}`} 
                          className="hover:bg-slate-50/80 transition"
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black border uppercase tracking-wide ${classif.corBadge}`}>
                              {classif.rotuloCurto}
                            </span>
                          </td>

                          <td className="py-2.5 px-3 font-mono font-extrabold text-[#003366] whitespace-nowrap">
                            {d.nroEmenda || d.numeroEmenda || `#${index + 1}`}
                          </td>

                          <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-xs">
                            <div className="truncate font-bold text-slate-900" title={favorecidoNomeFormatado}>
                              {favorecidoNomeFormatado}
                            </div>
                            {d.cnpjFavorecido && (
                              <div className="text-[10px] text-slate-500 font-mono">
                                CNPJ: {d.cnpjFavorecido}
                              </div>
                            )}
                            {d.ehSaldoPendente && (
                              <div className="text-[10px] text-amber-700 font-medium italic mt-0.5">
                                Aguardando emissão de nota de empenho
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {municipioUfFormatado}
                          </td>

                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span 
                              className="px-2 py-0.5 rounded-md bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe] text-xs font-bold inline-block"
                              title={d.orgao || d.nomeOrgaoUge || d.nomeOrgao}
                            >
                              {sigla}
                            </span>
                          </td>

                          {/* Dotação Atual */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            <div>{formatarValorTabela(dot)}</div>
                            {modoEscala === "MI" && (
                              <div className="text-[10px] text-slate-400 font-normal">{formatarMoeda(dot)}</div>
                            )}
                          </td>

                          {/* Empenhado com Barra e % */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800 whitespace-nowrap">
                            <div>{formatarValorTabela(emp)}</div>
                            <div className="flex items-center justify-end gap-1.5 mt-0.5">
                              <div className="w-12 bg-slate-200 rounded-full h-1 overflow-hidden">
                                <div className="bg-amber-500 h-1 rounded-full" style={{ width: `${Math.min(pctEmp, 100)}%` }} />
                              </div>
                              <span className="text-[10px] font-bold text-amber-700">{pctEmp.toFixed(0)}%</span>
                            </div>
                          </td>

                          {/* Liquidado */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 whitespace-nowrap">
                            <div>{formatarValorTabela(liq)}</div>
                            {modoEscala === "MI" && (
                              <div className="text-[10px] text-slate-400 font-normal">{formatarMoeda(liq)}</div>
                            )}
                          </td>

                          {/* Pago com Barra e % */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                            <div>{formatarValorTabela(pag)}</div>
                            <div className="flex items-center justify-end gap-1.5 mt-0.5">
                              <div className="w-12 bg-slate-200 rounded-full h-1 overflow-hidden">
                                <div className="bg-emerald-500 h-1 rounded-full" style={{ width: `${Math.min(pctPag, 100)}%` }} />
                              </div>
                              <span className="text-[10px] font-bold text-emerald-700">{pctPag.toFixed(0)}%</span>
                            </div>
                          </td>

                          {/* Saldo a Pagar */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800 whitespace-nowrap">
                            <div>{formatarValorTabela(sal)}</div>
                            {modoEscala === "MI" && (
                              <div className="text-[10px] text-slate-400 font-normal">{formatarMoeda(sal)}</div>
                            )}
                          </td>

                          {/* Situação */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span 
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                ehPago
                                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                  : ehEmpenhado
                                  ? "bg-amber-100 text-amber-800 border border-amber-300"
                                  : "bg-slate-100 text-slate-700 border border-slate-300"
                              }`}
                            >
                              {d.ehSaldoPendente ? "A Definir" : ehPago ? "Pago" : ehEmpenhado ? "Empenhado" : "Aguardando"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* Linha de Totais da Tabela */}
                  <tfoot className="bg-[#003366] text-white font-extrabold border-t-2 border-[#002244]">
                    <tr>
                      <td colSpan={5} className="py-3 px-3 uppercase text-xs tracking-wider">
                        Totais Exibidos ({destinosFiltrados.length} destinações)
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-white whitespace-nowrap">
                        {modoEscala === "MI" ? `R$ ${formatarMilhoes(totaisFiltrados.dotacao)} mi` : formatarMoeda(totaisFiltrados.dotacao)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-[#fde68a] whitespace-nowrap">
                        {modoEscala === "MI" ? `R$ ${formatarMilhoes(totaisFiltrados.empenhado)} mi` : formatarMoeda(totaisFiltrados.empenhado)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-white whitespace-nowrap">
                        {modoEscala === "MI" ? `R$ ${formatarMilhoes(totaisFiltrados.liquidado)} mi` : formatarMoeda(totaisFiltrados.liquidado)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-[#a7f3d0] whitespace-nowrap">
                        {modoEscala === "MI" ? `R$ ${formatarMilhoes(totaisFiltrados.pago)} mi` : formatarMoeda(totaisFiltrados.pago)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-[#fde68a] whitespace-nowrap">
                        {modoEscala === "MI" ? `R$ ${formatarMilhoes(totaisFiltrados.saldo)} mi` : formatarMoeda(totaisFiltrados.saldo)}
                      </td>
                      <td className="py-3 px-3"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé da Janela */}
        <div className="bg-[#003366] px-4 sm:px-6 py-2.5 border-t border-[#002244] flex items-center justify-between text-xs text-white shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-blue-100">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Exibindo <strong>{destinosFiltrados.length}</strong> de <strong>{destinos.length}</strong> destinações mapeadas no orçamento • Fonte: SIOP / Transferegov / CGU
            </span>
          </div>

          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition cursor-pointer"
          >
            Fechar Janela
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
