import React, { useState, useMemo } from "react";
import { PLNRegistro } from "../../types/pln";
import { obterStatusPln } from "../../utils/plnStatusUtils";
import { gerarLinkPlanaltoPln, gerarLinkCongressoPln, gerarLinkLeiPromulgada } from "../../utils/senadoUtils";
import { EdgeScrollTableContainer } from "../EdgeScrollTableContainer";
import { Tooltip } from "../Tooltip";
import { CongressIcon } from "../icons/CongressIcon";
import { ConfirmDownloadModal } from "./ConfirmDownloadModal";
import { 
  ArrowUpDown, 
  CheckCircle2, 
  ExternalLink, 
  Building2, 
  FileText, 
  FileEdit,
  AlertTriangle, 
  Clock, 
  UserCheck,
  BarChart3,
  FileSpreadsheet,
  FileCode,
  MessageSquare,
  Eraser,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  X
} from "lucide-react";
import { exportarPlnsParaExcel, exportarPlnsParaHtmlReport, exportarPlnsParaCsv } from "../../utils/exportPlnUtils";

interface PLNTableProps {
  plns: PLNRegistro[];
  totalBasePlns?: number;
  temFiltroAtivo?: boolean;
  onLimparFiltros?: () => void;
  onAtualizarBase?: () => void;
  atualizandoBase?: boolean;
  onExportarWhatsapp?: (plnsSelecionados: PLNRegistro[]) => void;
  onSelecionar: (pln: PLNRegistro) => void;
  anoCorrente?: number;
  expandida?: boolean;
  onToggleExpandida?: () => void;
}

type SortField = "numero" | "tipoCredito" | "data" | "valor" | "status" | "orgao" | "relator";
type SortDirection = "asc" | "desc";

export const PLNTable: React.FC<PLNTableProps> = ({
  plns,
  totalBasePlns,
  temFiltroAtivo = false,
  onLimparFiltros,
  onAtualizarBase,
  atualizandoBase = false,
  onExportarWhatsapp,
  onSelecionar,
  anoCorrente,
  expandida = true,
  onToggleExpandida
}) => {
  const [sortField, setSortField] = useState<SortField>("numero");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  // Estado de seleção de PLNs (padrão: todos selecionados)
  const [selecionados, setSelecionados] = useState<Set<number>>(() => new Set(plns.map(p => p.numero)));
  const [avisoNenhumaSelecionada, setAvisoNenhumaSelecionada] = useState<string | null>(null);

  // Sincroniza seleção padrão caso a lista de plns seja alterada
  React.useEffect(() => {
    setSelecionados(new Set(plns.map(p => p.numero)));
  }, [plns]);

  const [downloadState, setDownloadState] = useState<{
    aberto: boolean;
    tipoDocumento: string;
    numeroPln: string;
    url: string;
  }>({
    aberto: false,
    tipoDocumento: "",
    numeroPln: "",
    url: ""
  });

  const solicitarDownload = (
    e: React.MouseEvent,
    tipoDocumento: string,
    numeroPln: string,
    url: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDownloadState({
      aberto: true,
      tipoDocumento,
      numeroPln,
      url
    });
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const plnsOrdenados = useMemo(() => {
    const list = [...plns];
    list.sort((a, b) => {
      let comp = 0;
      if (sortField === "numero") {
        comp = a.numero - b.numero;
      } else if (sortField === "valor") {
        const valA = BigInt(a.valorLeiCentavos || a.valorVigenteCentavos || a.valorOriginalCentavos || "0");
        const valB = BigInt(b.valorLeiCentavos || b.valorVigenteCentavos || b.valorOriginalCentavos || "0");
        comp = valA > valB ? 1 : valA < valB ? -1 : 0;
      } else if (sortField === "data") {
        comp = (a.dataApresentacao || "").localeCompare(b.dataApresentacao || "");
      } else if (sortField === "status") {
        comp = (a.statusNormalizado || "").localeCompare(b.statusNormalizado || "");
      } else if (sortField === "relator") {
        const relA = a.relatorNome || "";
        const relB = b.relatorNome || "";
        comp = relA.localeCompare(relB);
      } else if (sortField === "tipoCredito") {
        comp = (a.tipoCredito || "").localeCompare(b.tipoCredito || "");
      } else if (sortField === "orgao") {
        const orgaoA = (a.orgaosNomes || [])[0] || "";
        const orgaoB = (b.orgaosNomes || [])[0] || "";
        comp = orgaoA.localeCompare(orgaoB);
      }
      return sortDir === "asc" ? comp : -comp;
    });
    return list;
  }, [plns, sortField, sortDir]);

  const plnsAtuaisNumeros = useMemo(() => plnsOrdenados.map(p => p.numero), [plnsOrdenados]);
  const todosSelecionados = plnsAtuaisNumeros.length > 0 && plnsAtuaisNumeros.every(num => selecionados.has(num));
  const algunsSelecionados = plnsAtuaisNumeros.some(num => selecionados.has(num));

  const toggleSelecionado = (num: number) => {
    setSelecionados(prev => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else {
        next.add(num);
      }
      return next;
    });
  };

  const toggleTodos = () => {
    if (todosSelecionados) {
      setSelecionados(prev => {
        const next = new Set(prev);
        plnsAtuaisNumeros.forEach(num => next.delete(num));
        return next;
      });
    } else {
      setSelecionados(prev => {
        const next = new Set(prev);
        plnsAtuaisNumeros.forEach(num => next.add(num));
        return next;
      });
    }
  };

  const plnsSelecionadosLista = useMemo(
    () => plnsOrdenados.filter(p => selecionados.has(p.numero)),
    [plnsOrdenados, selecionados]
  );

  const totalBaseReferencia = Math.max(totalBasePlns || 0, plnsOrdenados.length);

  const executarExportacaoComSelecionados = (
    nomeRelatorio: string,
    acao: (lista: PLNRegistro[]) => void
  ) => {
    if (plnsSelecionadosLista.length === 0) {
      setAvisoNenhumaSelecionada(
        `Nenhum Projeto de Lei (PLN) selecionado para gerar "${nomeRelatorio}". Marque pelo menos uma caixa de seleção à direita da tabela.`
      );
      return;
    }
    acao(plnsSelecionadosLista);
  };

  const handleExportarHtml = () => {
    executarExportacaoComSelecionados("Relatório HTML", (lista) => {
      exportarPlnsParaHtmlReport(lista, anoCorrente || new Date().getFullYear(), {
        incluirPainel: true,
        incluirFiltros: false
      });
    });
  };

  const handleExportarExcel = () => {
    executarExportacaoComSelecionados("Planilha Excel (.xls)", (lista) => {
      exportarPlnsParaExcel(lista, anoCorrente || new Date().getFullYear());
    });
  };

  const handleExportarCsv = () => {
    executarExportacaoComSelecionados("Arquivo CSV", (lista) => {
      exportarPlnsParaCsv(lista, anoCorrente || new Date().getFullYear());
    });
  };

  const handleExportarWhatsapp = () => {
    if (!onExportarWhatsapp) return;
    executarExportacaoComSelecionados("Resumo WhatsApp", (lista) => {
      onExportarWhatsapp(lista);
    });
  };

  const formatarData = (dataIso?: string) => {
    if (!dataIso) return "—";
    const partes = dataIso.split("T")[0].split("-");
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataIso;
  };

  /**
   * Converte o valor em centavos para milhões formatado em pt-BR (ex: "115,00")
   */
  const formatMilhoesCentavos = (centavosStr: string | null | undefined): string | null => {
    if (!centavosStr || centavosStr === "0" || centavosStr === "null") return null;
    try {
      const centavos = BigInt(centavosStr.replace(/\D/g, "") || "0");
      if (centavos === BigInt(0)) return null;
      const reais = Number(centavos) / 100;
      const milhoes = reais / 1_000_000;
      return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch {
      return null;
    }
  };

  /**
   * Formata o valor integral de centavos em moeda pt-BR (ex: "R$ 115.000.000,00")
   */
  const formatarCentavosParaReais = (centavosStr: string | null | undefined): string => {
    if (!centavosStr || centavosStr === "0") return "—";
    try {
      const limpo = centavosStr.replace(/\D/g, "") || "0";
      if (limpo === "0") return "—";
      const pad = limpo.padStart(3, "0");
      const inteira = pad.slice(0, -2);
      const centavos = pad.slice(-2);
      const comPontos = inteira.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      return `R$ ${comPontos},${centavos}`;
    } catch {
      return "—";
    }
  };

  const obterLinksPln = (pln: PLNRegistro) => {
    const linkPlanalto = gerarLinkPlanaltoPln(pln);
    const linkCongresso = gerarLinkCongressoPln(pln.codigoMateria, pln.numero, pln.anoApresentacao);
    return { linkPlanalto, linkCongresso };
  };

  /**
   * Determina o status temporal e a cor dos ícones do período de apresentação de emendas:
   * - Verde no início do período e durante vigência regular (>= 3 dias)
   * - Vermelho quando faltar menos de 3 dias para o término do prazo
   * - Cinza claro quando o prazo tiver se esgotado
   */
  const obterCoresPrazoEmendas = (dataInicio?: string, dataFim?: string, fase?: string) => {
    if (!dataInicio && !dataFim) {
      return {
        corIcone: "text-slate-300",
        corTexto: "text-slate-400",
        diasRestantes: null,
        expirado: true,
        ativo: false
      };
    }

    const hojeStr = new Date().toISOString().split("T")[0];
    const hoje = new Date(hojeStr + "T00:00:00");
    const fim = dataFim ? new Date(dataFim + "T23:59:59") : null;

    // Se a fase for "E" (Encerrado) ou a data atual for posterior à data final
    if (fase === "E" || (fim && hoje.getTime() > fim.getTime())) {
      return {
        corIcone: "text-slate-400",
        corTexto: "text-slate-400",
        diasRestantes: 0,
        expirado: true,
        ativo: false
      };
    }

    // Prazo em curso / vigente
    if (fim) {
      const diffMs = fim.getTime() - hoje.getTime();
      const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      if (diasRestantes < 3) {
        return {
          corIcone: "text-rose-600 font-bold",
          corTexto: "text-rose-700 font-bold",
          diasRestantes,
          expirado: false,
          ativo: true
        };
      }
      return {
        corIcone: "text-emerald-600",
        corTexto: "text-slate-700 font-medium",
        diasRestantes,
        expirado: false,
        ativo: true
      };
    }

    return {
      corIcone: "text-emerald-600",
      corTexto: "text-slate-700 font-medium",
      diasRestantes: 99,
      expirado: false,
      ativo: true
    };
  };

  const renderStatusBadge = (pln: PLNRegistro) => {
    const status = obterStatusPln(pln);
    const linkLei = (pln.convertidoLei || pln.normaResultante) 
      ? gerarLinkLeiPromulgada(pln) 
      : null;
    
    let config = {
      borda: "border-slate-400",
      brilho: "shadow-[0_0_8px_rgba(100,116,139,0.22)]",
      corTexto: "text-slate-900",
      corSub: "text-slate-800",
      icone: <Clock className="w-2.5 h-2.5 text-slate-800 shrink-0" />
    };

    if (status.tipo === "sucesso") {
      config = {
        borda: "border-emerald-600",
        brilho: "shadow-[0_0_8px_rgba(5,150,105,0.22)]",
        corTexto: "text-emerald-950",
        corSub: "text-emerald-900",
        icone: <CheckCircle2 className="w-2.5 h-2.5 text-emerald-800 shrink-0" />
      };
    } else if (status.tipo === "destaque") {
      config = {
        borda: "border-blue-600",
        brilho: "shadow-[0_0_8px_rgba(37,99,235,0.22)]",
        corTexto: "text-[#002244]",
        corSub: "text-[#002244]",
        icone: <CheckCircle2 className="w-2.5 h-2.5 text-[#002244] shrink-0" />
      };
    }

    const badgeContent = (
      <div className="flex flex-col items-center justify-center gap-0.5">
        <span className={`inline-flex flex-col items-center justify-center text-center px-2 py-1 rounded-md text-[9px] leading-tight bg-white border ${config.borda} ${config.brilho} min-w-[140px] max-w-[190px]`}>
          <div className={`flex items-center justify-center gap-1 text-[8.5px] uppercase tracking-wider text-center ${config.corTexto}`}>
            {config.icone}
            <span>{status.linha1}</span>
          </div>
          {linkLei ? (
            <a 
              href={linkLei}
              target="_blank"
              rel="noreferrer noopener"
              className="truncate max-w-[180px] font-mono text-[9px] text-center mt-0.5 text-emerald-700 hover:underline font-bold inline-flex items-center justify-center gap-0.5 cursor-pointer"
              title={`Abrir página da lei resultante (${pln.normaResultante || "Lei"}) no Congresso Nacional ↗`}
              onClick={(e) => e.stopPropagation()}
            >
              <span>{status.linha2 || pln.normaResultante || "Lei"} ↗</span>
            </a>
          ) : (
            <span className={`truncate max-w-[180px] font-mono text-[9px] text-center mt-0.5 ${config.corSub}`}>
              {status.linha2}
            </span>
          )}
        </span>
        {status.fase && (
          <span className="text-[8.5px] text-slate-500 tracking-tight max-w-[180px] truncate" title={`Fase: ${status.fase}`}>
            {status.fase}
          </span>
        )}
      </div>
    );

    return (
      <Tooltip
        content={
          <div className="w-full min-w-0 box-border text-left space-y-1.5 text-slate-700">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#003366] border-b border-slate-200 pb-1">
              <CongressIcon className="w-3.5 h-3.5 text-[#003366] shrink-0" />
              <span>Situação no Congresso Nacional</span>
            </div>
            <div className="text-[11px] text-slate-800 font-semibold">
              {pln.statusOficial || "Em tramitação na Comissão Mista de Orçamento (CMO)"}
            </div>
            <div className="text-[10px] text-slate-500 pt-0.5 flex flex-col gap-0.5">
              <div>• Parecer CMO: <strong className="text-slate-800">{pln.aprovadoCMO ? "Aprovado" : "Pendente"}</strong></div>
              <div>• Plenário CN: <strong className="text-slate-800">{pln.aprovadoCongresso ? "Aprovado" : "Pendente"}</strong></div>
              <div>• Conversão em Lei: <strong className="text-slate-800">{pln.convertidoLei ? (pln.normaResultante || "Sim") : "Não"}</strong></div>
            </div>
          </div>
        }
        position="top"
        widthClass="w-72"
        variant="light"
      >
        {badgeContent}
      </Tooltip>
    );
  };

  return (
    <div id="secao-tabela-pln" className="w-full bg-white border border-slate-200 rounded-xl shadow-omni-md overflow-hidden mb-6">
      {/* Barra Superior Compacta (padronizada com o módulo de MPs): Resultado da Consulta + Contagem + Ícones de Ação/Exportação + Seta */}
      <div className={`bg-slate-50 ${expandida ? "border-b border-slate-200" : ""} px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700`}>
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <CongressIcon className="w-4 h-4 text-[#003366] shrink-0" />
            <span className="font-bold text-slate-800 whitespace-nowrap">Resultado da Consulta</span>
          </div>
          <span className="w-px h-3.5 bg-slate-300 shrink-0" aria-hidden="true" />
          <div className="text-[11px] font-bold text-slate-600 whitespace-nowrap tabular-nums">
            {temFiltroAtivo ? (
              <span>
                <span>{plnsOrdenados.length}</span> de <span>{totalBaseReferencia}</span> PLNs
              </span>
            ) : (
              <span>
                <span>{plnsOrdenados.length}</span> proposição(ões)
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <div
            id="botoes-exportacao-tabela-plns"
            className="flex items-center gap-1"
            role="group"
            aria-label="Ações e exportação da tabela de Projetos de Lei (PLN)"
          >
            {/* Botão Limpar Filtros */}
            {onLimparFiltros && (
              <button
                id="btn-tabela-pln-limpar-filtros"
                type="button"
                onClick={onLimparFiltros}
                disabled={!temFiltroAtivo}
                className={`h-[26px] w-[26px] flex items-center justify-center rounded-md transition select-none shrink-0 border ${
                  temFiltroAtivo
                    ? "bg-white hover:bg-slate-100 text-[#003366] border-[#003366] shadow-2xs hover:shadow-xs cursor-pointer active:scale-95"
                    : "bg-white text-slate-300 border-slate-200 cursor-not-allowed opacity-60"
                }`}
                title={temFiltroAtivo ? "Limpar todos os filtros e busca" : "Nenhum filtro ativo"}
                aria-label="Limpar todos os filtros e busca"
              >
                <Eraser className="w-3 h-3 shrink-0" />
              </button>
            )}

            {/* Botão Atualizar Base */}
            {onAtualizarBase && (
              <button
                id="btn-tabela-pln-atualizar-base"
                type="button"
                onClick={onAtualizarBase}
                disabled={atualizandoBase}
                className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50 shrink-0"
                title="Atualizar base de dados oficial de Projetos de Lei do Congresso Nacional (Senado Federal e Câmara dos Deputados)"
                aria-label="Atualizar Base PLN"
              >
                <RefreshCw className={`w-3 h-3 text-amber-400 shrink-0 ${atualizandoBase ? "animate-spin" : ""}`} />
              </button>
            )}

            {/* Traço vertical separando ações utilitárias dos botões de download */}
            <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />

            {/* Grupo Dados Estruturados: Excel (.xls) e CSV */}
            <button
              type="button"
              id="btn-tabela-exportar-excel"
              onClick={handleExportarExcel}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#065F46] hover:bg-[#044e38] text-white border border-[#044e38] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
              title={`Planilha Excel (.xls) (${plnsSelecionadosLista.length} selecionado${plnsSelecionadosLista.length === 1 ? "" : "s"})`}
              aria-label="Planilha Excel (.xls)"
            >
              <FileSpreadsheet className="w-3 h-3 shrink-0" />
            </button>

            <button
              type="button"
              id="btn-tabela-exportar-csv"
              onClick={handleExportarCsv}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#0F2942] hover:bg-[#0a1d30] text-white border border-[#0a1d30] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
              title={`Arquivo CSV (${plnsSelecionadosLista.length} selecionado${plnsSelecionadosLista.length === 1 ? "" : "s"})`}
              aria-label="Arquivo CSV"
            >
              <FileText className="w-3 h-3 shrink-0" />
            </button>

            {/* Traço vertical separando dados estruturados do Relatório HTML */}
            <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />

            {/* Grupo Relatório: HTML */}
            <button
              type="button"
              id="btn-tabela-exportar-html"
              onClick={handleExportarHtml}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
              title={`Relatório HTML (${plnsSelecionadosLista.length} selecionado${plnsSelecionadosLista.length === 1 ? "" : "s"})`}
              aria-label="Relatório HTML"
            >
              <FileCode className="w-3 h-3 shrink-0" />
            </button>

            {/* Traço vertical separando Mensagem WhatsApp */}
            {onExportarWhatsapp && (
              <>
                <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  id="btn-tabela-exportar-whatsapp"
                  onClick={handleExportarWhatsapp}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#064E3B] hover:bg-[#043a2c] text-white border border-[#043a2c] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title={`Resumo WhatsApp (${plnsSelecionadosLista.length} selecionado${plnsSelecionadosLista.length === 1 ? "" : "s"})`}
                  aria-label="Resumo WhatsApp"
                >
                  <MessageSquare className="w-3 h-3 shrink-0" />
                </button>
              </>
            )}
          </div>

          {/* Seta de Retração / Expansão do Grid da Tabela à direita do botão WhatsApp */}
          {onToggleExpandida && (
            <button
              id="btn-seta-expandir-retrair-tabela-plns"
              type="button"
              onClick={onToggleExpandida}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md bg-white hover:bg-slate-100 border border-slate-300 hover:border-[#003366] text-slate-600 hover:text-[#003366] transition cursor-pointer shadow-2xs active:scale-95 shrink-0 ml-0.5"
              title={expandida ? "Retrair Tabela de Resultados" : "Expandir Tabela de Resultados"}
              aria-label={expandida ? "Retrair Tabela de Resultados" : "Expandir Tabela de Resultados"}
              aria-expanded={expandida}
            >
              {expandida ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {expandida && (
      <EdgeScrollTableContainer id="grid-scroll-pln-tabela">
        <table id="tabela-consolidada-pln" className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244] select-none">
              {/* 1. Alerta / Divergência Contábil */}
              <th className="py-2.5 px-1 text-center whitespace-nowrap w-8 min-w-[32px] max-w-[36px]" title="Aviso de divergência contábil ou situação técnica">
                ⚠️
              </th>

              {/* 2. PLN de Crédito (Proposição + Links) */}
              <th 
                onClick={() => handleSort("numero")}
                className="py-2.5 px-2 text-left cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[115px] max-w-[155px]"
                title="Ordenar por número do PLN"
              >
                <div className="flex items-center gap-1.5">
                  <span>PLN de Crédito</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 3. Datas */}
              <th 
                onClick={() => handleSort("data")}
                className="py-2.5 px-1 text-center cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[115px] max-w-[135px]"
                title="Datas de publicação, prazos regimentais de emendas na CMO e promulgação"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Datas</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 4. Status / Situação */}
              <th 
                onClick={() => handleSort("status")}
                className="py-2.5 px-1 text-center cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[160px] max-w-[210px]"
                title="Situação na Comissão Mista de Orçamento (CMO) e Plenário do Congresso"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Status</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 5. Relatórios (Unificado: Relator + Ícones de Parecer e Nota Informativa) */}
              <th 
                onClick={() => handleSort("relator")}
                className="py-2.5 px-2 text-center cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[130px] max-w-[160px]"
                title="Relatório do relator na CMO e Nota Informativa da Consultoria"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Relatórios</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 6. Valor */}
              <th 
                onClick={() => handleSort("valor")}
                className="py-2.5 px-1.5 text-center cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[130px] max-w-[160px]"
                title="Valor global do crédito proposto pelo Executivo em milhões de reais"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Valor</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 7. Finalidade / Objeto (Largura reduzida) */}
              <th className="py-2.5 px-2 text-left min-w-[130px] max-w-[180px]">
                <span>Finalidade</span>
              </th>

              {/* 8. Por Órgão */}
              <th 
                onClick={() => handleSort("orgao")}
                className="py-2.5 px-2 text-left cursor-pointer hover:bg-[#002244] transition whitespace-nowrap min-w-[85px] max-w-[110px]"
                title="Ministérios e órgãos contemplados"
              >
                <div className="flex items-center gap-1.5">
                  <span>Por Órgão</span>
                  <ArrowUpDown className="w-3 h-3 text-cyan-300" />
                </div>
              </th>

              {/* 9. Seleção de PLNs (Checkbox) */}
              <th className="py-2.5 px-3 text-center whitespace-nowrap w-12 min-w-[48px] max-w-[60px]">
                <label className="flex items-center justify-center cursor-pointer select-none" title="Selecionar / Desmarcar todos os PLNs">
                  <input
                    type="checkbox"
                    checked={todosSelecionados}
                    ref={input => {
                      if (input) input.indeterminate = algunsSelecionados && !todosSelecionados;
                    }}
                    onChange={toggleTodos}
                    className="w-4 h-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366] cursor-pointer accent-[#003366] shadow-[0_0_6px_rgba(255,255,255,0.9)]"
                  />
                </label>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {plnsOrdenados.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  <CongressIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">Nenhum Projeto de Lei (PLN) encontrado</p>
                  <p className="text-xs text-slate-400 mt-0.5">Ajuste os filtros de pesquisa ou selecione outro exercício orçamentário.</p>
                </td>
              </tr>
            ) : (
              plnsOrdenados.map((pln, idx) => {
                const isEven = idx % 2 === 0;
                const isDivergencia = pln.validationStatus === "DIVERGENCIA_VALORES";
                const { linkPlanalto, linkCongresso } = obterLinksPln(pln);
                const tipoPalavra = pln.tipoCredito !== "Não Aplicável" ? `CRÉDITO ${pln.tipoCredito.toUpperCase()}` : pln.tipoProposicao.toUpperCase();
                const valorEfetivoCentavos = pln.valorLeiCentavos || pln.valorVigenteCentavos || pln.valorOriginalCentavos;
                const valorMilhoes = formatMilhoesCentavos(valorEfetivoCentavos);
                const valorExtenso = pln.valorFormatado !== "Não aplicável" ? pln.valorFormatado : formatarCentavosParaReais(valorEfetivoCentavos);

                // Verificação de período de recepção de emendas aberto na CMO
                const isEmRecebimentoEmendas = Boolean(
                  pln.emendasFase === "V" ||
                  (pln.statusOficial && pln.statusOficial.toUpperCase().includes("RECEBIMENTO DE EMENDAS")) ||
                  (pln.dataInicioEmendas && pln.dataFimEmendas && (() => {
                    const hojeStr = new Date().toISOString().split("T")[0];
                    return hojeStr >= pln.dataInicioEmendas && hojeStr <= pln.dataFimEmendas;
                  })())
                );
                const statusPrazo = obterCoresPrazoEmendas(pln.dataInicioEmendas, pln.dataFimEmendas, pln.emendasFase);

                return (
                  <React.Fragment key={pln.id}>
                    <tr 
                      className={`transition-colors border-b border-slate-200 ${
                        isEven 
                          ? "bg-white hover:bg-slate-50/80" 
                          : "bg-slate-50/50 hover:bg-slate-100/70"
                      }`}
                    >
                      {/* 1. Alerta / Recepção de Emendas / Divergência Contábil */}
                      <td className="py-2 px-1 text-center align-top pt-2.5 w-8 min-w-[32px] max-w-[36px]">
                        {isEmRecebimentoEmendas ? (
                          <Tooltip
                            content={
                              <div className="text-xs space-y-1 text-slate-800 text-left">
                                <div className="font-bold border-b border-slate-200 pb-1 text-amber-900 flex items-center gap-1.5">
                                  <FileEdit className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>Período de Recepção de Emendas Aberto</span>
                                </div>
                                <p className="text-[11px] leading-snug font-normal text-slate-600">
                                  Este PLN está atualmente em período de apresentação de emendas por deputados e senadores na CMO.
                                </p>
                                {pln.dataFimEmendas && (
                                  <div className="text-[10px] text-amber-800 font-semibold pt-0.5">
                                    • Término do prazo: {formatarData(pln.dataFimEmendas)} {statusPrazo.ativo ? `(${statusPrazo.diasRestantes} dias)` : ""}
                                  </div>
                                )}
                                {isDivergencia && (
                                  <div className="text-[10px] text-rose-700 font-semibold pt-1 border-t border-slate-200 mt-1">
                                    ⚠️ Aviso: Divergência contábil entre a proposta e alocações por UO.
                                  </div>
                                )}
                              </div>
                            }
                            position="right"
                            widthClass="w-64"
                          >
                            <span 
                              className="inline-flex items-center justify-center text-amber-600 hover:text-amber-700 cursor-help p-0.5 animate-pulse"
                              title="PLN em período aberto de apresentação de emendas na CMO"
                            >
                              <FileEdit className="w-4 h-4 text-amber-600 shrink-0" />
                            </span>
                          </Tooltip>
                        ) : isDivergencia ? (
                          <Tooltip
                            content={
                              <div className="text-xs text-slate-800 text-left">
                                <span className="font-bold font-mono">Valor Original: {formatarCentavosParaReais(pln.valorOriginalCentavos)}</span>
                              </div>
                            }
                            position="right"
                            widthClass="w-56"
                          >
                            <span 
                              className="inline-flex items-center justify-center text-amber-600 hover:text-amber-700 cursor-help p-0.5"
                              title={`Valor Original: ${formatarCentavosParaReais(pln.valorOriginalCentavos)}`}
                            >
                              <FileEdit className="w-4 h-4 text-amber-600 shrink-0" />
                            </span>
                          </Tooltip>
                        ) : (
                          <span className="text-slate-300 text-xs select-none">-</span>
                        )}
                      </td>

                      {/* 2. PLN de Crédito (Título com link para a matéria oficial do Congresso + Links Planalto/Congresso + Tipo Crédito) */}
                      <td className="py-2 px-2 font-semibold text-slate-900 align-top text-left whitespace-nowrap min-w-[115px] max-w-[160px]">
                        <div className="flex flex-col items-start justify-start gap-1.5 pt-0.5">
                          <div className="flex items-center justify-start gap-1 flex-wrap">
                            <Tooltip
                              content={
                                <div className="w-full min-w-0 box-border text-left space-y-2 text-slate-700">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#003366] border-b border-slate-200 pb-1.5">
                                    <FileText className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                                    <span>PLN {pln.numero}/{pln.anoApresentacao} — Ementa Oficial</span>
                                  </div>
                                  <div className="text-xs text-slate-800 leading-relaxed font-normal break-words bg-slate-50 p-2.5 rounded-md border border-slate-200 shadow-2xs">
                                    {pln.ementa || "Ementa oficial não disponível."}
                                  </div>
                                  {pln.autor && (
                                    <div className="text-[10px] text-slate-500 font-medium pt-0.5">
                                      Autor: <span className="text-slate-800 font-semibold">{pln.autor}</span>
                                    </div>
                                  )}
                                  <div className="text-[10px] text-blue-700 font-bold pt-1 border-t border-slate-200">
                                    Clique para abrir o arquivo da matéria no Congresso Nacional ↗
                                  </div>
                                </div>
                              }
                              position="top"
                              widthClass="w-80 sm:w-[380px]"
                              variant="light"
                            >
                              <a 
                                href={linkCongresso}
                                target="_blank"
                                rel="noreferrer noopener"
                                onClick={(e) => solicitarDownload(e, "avulso inicial da matéria", `${pln.numero}/${pln.anoApresentacao}`, linkCongresso)}
                                className="text-[13.5px] sm:text-sm font-black text-slate-900 hover:text-[#003366] transition-colors underline decoration-dotted decoration-slate-400 hover:decoration-[#003366] underline-offset-4 tracking-tight leading-none inline-flex items-center gap-1 cursor-pointer"
                                title={`Abrir arquivo oficial da matéria PLN ${pln.numero}/${pln.anoApresentacao} no Congresso Nacional`}
                              >
                                <span>PLN {pln.numero}/{pln.anoApresentacao}</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-60 text-slate-500" />
                              </a>
                            </Tooltip>
                          </div>

                          {/* Links oficiais Planalto e Congresso abaixo do número do PLN com espaçamento */}
                          <div className="flex items-center justify-start gap-1.5 text-[9.5px] font-semibold mt-1">
                            <a 
                              href={linkPlanalto} 
                              target="_blank" 
                              rel="noreferrer noopener" 
                              className="text-blue-700 hover:underline cursor-pointer"
                              title="Abrir projeto / mensagem no portal do Planalto"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Planalto ↗
                            </a>
                            <span className="text-slate-300">•</span>
                            <a 
                              href={linkCongresso} 
                              target="_blank" 
                              rel="noreferrer noopener" 
                              className="text-emerald-700 hover:underline cursor-pointer"
                              title="Abrir matéria oficial no portal do Congresso Nacional"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Congresso ↗
                            </a>
                          </div>

                          {/* Tipo de Crédito Pill com espaçamento */}
                          <div className="flex items-center justify-start mt-1">
                            <span 
                              className="font-black px-1.5 py-[1px] rounded border uppercase tracking-tight bg-white text-[#14532D] border-[#14532D] shadow-2xs text-[7px] leading-tight" 
                              title={`Tipo de Crédito: ${tipoPalavra}`}
                            >
                              {tipoPalavra}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 3. Datas (4 linhas fixas padronizadas: Publicação, Início Emendas, Fim Emendas, Promulgação/Sanção) */}
                      <td className="py-2 px-1 text-center align-middle whitespace-nowrap min-w-[115px] max-w-[140px]">
                        <div className="flex flex-col items-center justify-center w-full text-center py-0.5">
                          {/* Linha 1: Publicação / Apresentação */}
                          <div 
                            className="h-4 flex items-center justify-center leading-none text-[9.5px] text-slate-600 font-medium whitespace-nowrap" 
                            title={`Data de envio pelo Executivo ao Congresso: ${formatarData(pln.dataApresentacao)}`}
                          >
                            <span className="text-slate-400 mr-1 text-[10px]">🗓</span> {formatarData(pln.dataApresentacao)}
                          </div>

                          {/* Linha 2: Início do período de apresentação de emendas */}
                          {pln.dataInicioEmendas ? (
                            <div 
                              className={`h-4 flex items-center justify-center gap-1 leading-none text-[9px] ${statusPrazo.corTexto} whitespace-nowrap`} 
                              title={`Início do período de apresentação de emendas na CMO: ${formatarData(pln.dataInicioEmendas)}`}
                            >
                              <FileEdit className={`w-2.5 h-2.5 shrink-0 ${statusPrazo.corIcone}`} />
                              <span>Início: {formatarData(pln.dataInicioEmendas)}</span>
                            </div>
                          ) : (
                            <div className="h-4 flex items-center justify-center leading-none text-[9px] text-transparent select-none">&nbsp;</div>
                          )}

                          {/* Linha 3: Fim do período de apresentação de emendas */}
                          {pln.dataFimEmendas ? (
                            <div 
                              className={`h-4 flex items-center justify-center gap-1 leading-none text-[9px] ${statusPrazo.corTexto} whitespace-nowrap`} 
                              title={`Término do período de emendas na CMO: ${formatarData(pln.dataFimEmendas)}${statusPrazo.ativo ? ` (${statusPrazo.diasRestantes} dias restantes)` : ' (prazo encerrado)'}`}
                            >
                              <Clock className={`w-2.5 h-2.5 shrink-0 ${statusPrazo.corIcone}`} />
                              <span>Fim: {formatarData(pln.dataFimEmendas)}</span>
                            </div>
                          ) : (
                            <div className="h-4 flex items-center justify-center leading-none text-[9px] text-transparent select-none">&nbsp;</div>
                          )}

                          {/* Linha 4: Promulgação / Sanção / Lei */}
                          {pln.convertidoLei || pln.dataPromulgacao ? (
                            <div 
                              className="h-4 flex items-center justify-center gap-1 leading-none text-[9px] font-bold text-emerald-700 whitespace-nowrap" 
                              title={`Transformado em Lei: ${pln.normaResultante || "Convertido em Lei"}`}
                            >
                              <span>✓ {pln.dataPromulgacao ? formatarData(pln.dataPromulgacao) : (pln.normaResultante || "Lei")}</span>
                            </div>
                          ) : (
                            <div className="h-4 flex items-center justify-center leading-none text-[9px] text-transparent select-none">&nbsp;</div>
                          )}
                        </div>
                      </td>

                      {/* 4. Status (Centralizado com Tooltip) */}
                      <td className="py-2 px-1 text-center align-middle min-w-[160px] max-w-[210px]">
                        <div className="flex items-center justify-center w-full">
                          {renderStatusBadge(pln)}
                        </div>
                      </td>

                      {/* 5. Relatórios (Parecer do Relator + Nota Informativa em ícones, com Nome do Relator abaixo) */}
                      <td className="py-2 px-2 text-center align-middle whitespace-nowrap min-w-[130px] max-w-[160px]">
                        <div className="flex flex-col items-center justify-center gap-1">
                          {/* Linha de Ícones: Parecer do Relator e Nota Informativa */}
                          <div className="flex items-center justify-center gap-2">
                            {/* Ícone 1: Relatório / Parecer do Relator */}
                            {pln.linkRelatorio ? (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left space-y-1">
                                    <div className="font-bold text-purple-900 border-b border-slate-200 pb-0.5">
                                      Relatório / Parecer na CMO
                                    </div>
                                    <p className="text-[11px] text-slate-600">
                                      {pln.relatorNome ? `Relator: ${pln.relatorNome}. ` : ""}Clique para abrir o Parecer oficial da matéria.
                                    </p>
                                  </div>
                                }
                                position="top"
                                widthClass="w-56"
                                variant="light"
                              >
                                <a
                                  href={pln.linkRelatorio}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  onClick={(e) => solicitarDownload(e, "relatório legislativo", `${pln.numero}/${pln.anoApresentacao}`, pln.linkRelatorio!)}
                                  className="p-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 shadow-2xs hover:shadow-xs transition inline-flex items-center justify-center cursor-pointer"
                                  title="Abrir Relatório / Parecer do Relator"
                                >
                                  <FileEdit className="w-3.5 h-3.5 text-purple-700" />
                                </a>
                              </Tooltip>
                            ) : (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left text-slate-600">
                                    Relatório ou parecer do relator ainda não protocolado.
                                  </div>
                                }
                                position="top"
                                widthClass="w-48"
                                variant="light"
                              >
                                <span className="p-1 rounded text-slate-300 bg-slate-50 border border-slate-200 cursor-not-allowed inline-flex items-center justify-center">
                                  <FileEdit className="w-3.5 h-3.5 text-slate-300" />
                                </span>
                              </Tooltip>
                            )}

                            {/* Ícone 2: Nota Informativa */}
                            {pln.linkNotaInformativa ? (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left space-y-1">
                                    <div className="font-bold text-[#003366] border-b border-slate-200 pb-0.5">
                                      Nota Informativa (Consultoria)
                                    </div>
                                    <p className="text-[11px] text-slate-600">
                                      Clique para abrir a Nota Informativa oficial publicada no Senado.
                                    </p>
                                  </div>
                                }
                                position="top"
                                widthClass="w-56"
                                variant="light"
                              >
                                <a
                                  href={pln.linkNotaInformativa}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  onClick={(e) => solicitarDownload(e, "nota informativa", `${pln.numero}/${pln.anoApresentacao}`, pln.linkNotaInformativa!)}
                                  className="p-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs hover:shadow-xs transition inline-flex items-center justify-center cursor-pointer"
                                  title="Abrir Nota Informativa"
                                >
                                  <FileText className="w-3.5 h-3.5 text-blue-700" />
                                </a>
                              </Tooltip>
                            ) : (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left text-slate-600">
                                    Nota Informativa não publicada para este PLN.
                                  </div>
                                }
                                position="top"
                                widthClass="w-48"
                                variant="light"
                              >
                                <span className="p-1 rounded text-slate-300 bg-slate-50 border border-slate-200 cursor-not-allowed inline-flex items-center justify-center">
                                  <FileText className="w-3.5 h-3.5 text-slate-300" />
                                </span>
                              </Tooltip>
                            )}
                          </div>

                          {/* Nome do Relator abaixo dos ícones */}
                          {pln.relatorNome ? (
                            <div className="flex flex-col items-center justify-center max-w-[145px]">
                              <span 
                                className="text-[10px] font-bold text-slate-800 truncate max-w-[140px] leading-tight" 
                                title={`Relator na CMO: ${pln.relatorNome}${pln.relatorPartidoUf ? ` (${pln.relatorPartidoUf})` : ""}`}
                              >
                                {pln.relatorNome}
                              </span>
                              {pln.relatorPartidoUf && (
                                <span className="text-[9px] font-medium text-slate-500 font-mono leading-tight">
                                  {pln.relatorPartidoUf}
                                </span>
                              )}
                            </div>
                          ) : pln.linkRelatorio ? (
                            <div className="flex flex-col items-center justify-center max-w-[145px]">
                              <span className="text-[10px] font-bold text-slate-800 leading-tight">
                                Relator Designado
                              </span>
                              <span className="text-[9px] font-medium text-slate-500 font-mono leading-tight">
                                CMO
                              </span>
                            </div>
                          ) : (
                            <span className="text-[9.5px] text-slate-400 italic leading-tight">
                              Sem relator
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 6. Valor */}
                      <td className="py-2 px-1.5 text-center tracking-tight min-w-[90px] max-w-[110px] align-middle">
                        <div className="flex flex-col items-center justify-center">
                          {valorMilhoes ? (
                            isDivergencia && pln.valorOriginalCentavos ? (
                              <Tooltip
                                content={
                                  <div className="text-xs text-slate-800 text-left font-mono font-bold">
                                    Valor Original: {formatarCentavosParaReais(pln.valorOriginalCentavos)}
                                  </div>
                                }
                                position="top"
                                widthClass="w-60"
                              >
                                <div className="text-[13.5px] sm:text-sm font-black text-slate-900 tracking-tight leading-none whitespace-nowrap cursor-help underline decoration-dotted decoration-amber-500 underline-offset-2">
                                  R$ {valorMilhoes} mi
                                </div>
                              </Tooltip>
                            ) : (
                              <div className="text-[13.5px] sm:text-sm font-black text-slate-900 tracking-tight leading-none whitespace-nowrap">
                                R$ {valorMilhoes} mi
                              </div>
                            )
                          ) : (
                            <span className="text-slate-400 font-normal italic text-xs">—</span>
                          )}
                        </div>
                      </td>

                      {/* 8. Finalidade / Objeto (Largura reduzida) */}
                      <td className="py-2 px-2 align-middle text-left min-w-[130px] max-w-[180px]">
                        <Tooltip
                          content={
                            <div className="w-full min-w-0 box-border text-left space-y-1.5 text-slate-700">
                              <div className="font-bold text-xs text-[#003366] border-b border-slate-200 pb-1">
                                Objeto e Ementa Completa
                              </div>
                              <div className="text-xs leading-relaxed font-normal text-slate-800">
                                {pln.ementa}
                              </div>
                            </div>
                          }
                          position="top"
                          widthClass="w-80"
                          variant="light"
                        >
                          <div 
                            className="text-[10.5px] font-medium text-slate-800 leading-[1.25] break-words text-left cursor-help line-clamp-2"
                          >
                            {pln.resumoCurto || pln.ementa}
                          </div>
                        </Tooltip>
                      </td>

                      {/* 8. Por Órgão */}
                      <td className="py-1.5 px-2 align-middle text-left min-w-[85px] max-w-[110px]">
                        <Tooltip
                          content={
                            <div className="w-full min-w-0 box-border text-left space-y-1.5 text-slate-700">
                              <div className="font-bold text-xs text-[#003366] border-b border-slate-200 pb-1">
                                Órgãos e UOs Beneficiados
                              </div>
                              {pln.orgaosNomes && pln.orgaosNomes.length > 0 ? (
                                <ul className="list-disc pl-4 text-xs space-y-0.5 text-slate-800 font-medium">
                                  {pln.orgaosNomes.map((org, i) => (
                                    <li key={i}>{org}</li>
                                  ))}
                                </ul>
                              ) : (
                                <div className="text-xs text-slate-500 italic">Órgãos não discriminados na proposta geral.</div>
                              )}
                            </div>
                          }
                          position="top"
                          widthClass="w-72"
                          variant="light"
                        >
                          <div className="flex flex-wrap gap-1 items-center cursor-help">
                            {pln.orgaosNomes && pln.orgaosNomes.length > 0 ? (
                              pln.orgaosNomes.slice(0, 2).map((org, i) => (
                                <span 
                                  key={i} 
                                  className="text-[9px] font-bold bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded truncate max-w-[120px]"
                                  title={org}
                                >
                                  {org}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">Diversos</span>
                            )}
                            {pln.orgaosNomes && pln.orgaosNomes.length > 2 && (
                              <span className="text-[9px] font-bold text-slate-500">+{pln.orgaosNomes.length - 2}</span>
                            )}
                          </div>
                        </Tooltip>
                      </td>

                      {/* 9. Caixa de seleção do PLN */}
                      <td className="py-2 px-3 text-center w-20 min-w-[72px] max-w-[84px] align-middle">
                        <div className="flex items-center justify-center w-full">
                          <input
                            type="checkbox"
                            checked={selecionados.has(pln.numero)}
                            onChange={() => toggleSelecionado(pln.numero)}
                            className="w-4 h-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366] cursor-pointer accent-[#003366]"
                            title={`Selecionar PLN ${pln.numero}/${pln.anoApresentacao}`}
                          />
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </EdgeScrollTableContainer>
      )}

      {/* Modal de aviso quando nenhum PLN estiver selecionado para exportação */}
      {avisoNenhumaSelecionada && (
        <div
          id="modal-aviso-selecao-plns"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setAvisoNenhumaSelecionada(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 flex items-center justify-between bg-[#7F1D1D] text-white">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black uppercase tracking-wide">Seleção Obrigatória</h3>
              </div>
              <button
                type="button"
                onClick={() => setAvisoNenhumaSelecionada(null)}
                className="text-white/80 hover:text-white p-1 rounded cursor-pointer transition"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-sm font-semibold text-slate-700 leading-relaxed">
              {avisoNenhumaSelecionada}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setAvisoNenhumaSelecionada(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wide bg-[#003366] hover:bg-[#002244] text-white shadow-xs transition cursor-pointer active:scale-95"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação de download de documentos do PLN */}
      <ConfirmDownloadModal
        aberto={downloadState.aberto}
        tipoDocumento={downloadState.tipoDocumento}
        numeroPln={downloadState.numeroPln}
        url={downloadState.url}
        onFechar={() => setDownloadState(prev => ({ ...prev, aberto: false }))}
      />
    </div>
  );
};

