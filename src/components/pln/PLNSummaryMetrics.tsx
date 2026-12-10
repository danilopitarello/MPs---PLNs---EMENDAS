import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Filter,
  DollarSign,
  X,
  Search,
  Calendar,
  Landmark,
  BookOpen,
  Scale,
  PlusCircle,
  Sparkles,
  UserCheck,
  FileText,
  Eraser,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Check
} from "lucide-react";
import { CongressIcon } from "../icons/CongressIcon";
import { PLNRegistro, PLNFiltrosState, PLNFiltroRelatorio } from "../../types/pln";
import { temRelatorDesignado, estaEmFaseEmendas } from "../../utils/plnStatusUtils";
import { obterSiglaOrgao } from "../../utils/siglaOrgaoUtils";
import {
  isPlnLdo,
  isPlnLoa,
  coincideOrgaoPln,
  coincideRelatorPln,
  coincideRelatorioPln,
  coincideBuscaTextoPln
} from "../../utils/filtroPlnUtils";

export interface FiltroTotaisPln {
  id: string;
  rotulo: string;
  filtroFn: (p: PLNRegistro) => boolean;
}

export interface PLNSummaryMetricsProps {
  plns: PLNRegistro[];
  plnsBaseTodos?: PLNRegistro[];
  ano: number;
  anoPadrao?: number;
  anosDisponiveis?: number[];
  onAnoChange?: (novoAno: number) => void;
  filtros: PLNFiltrosState;
  onFiltroChange: <K extends keyof PLNFiltrosState>(chave: K, valor: PLNFiltrosState[K]) => void;
  onLimparTodosFiltros?: () => void;
  filtroAtivo?: FiltroTotaisPln | null;
  onSelecionarFiltro?: (filtro: FiltroTotaisPln | null) => void;
  expandido?: boolean;
  onToggleExpandido?: () => void;
}

export const PLNSummaryMetrics: React.FC<PLNSummaryMetricsProps> = ({
  plns,
  plnsBaseTodos,
  ano,
  anoPadrao = 2026,
  anosDisponiveis = [2026, 2025, 2024, 2023],
  onAnoChange,
  filtros,
  onFiltroChange,
  onLimparTodosFiltros,
  filtroAtivo,
  onSelecionarFiltro,
  expandido = true,
  onToggleExpandido
}) => {
  const [filtroLocal, setFiltroLocal] = useState<FiltroTotaisPln | null>(null);
  const [statusSelecionados, setStatusSelecionados] = useState<string[]>([]);
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);

  // Estados da seção BUSCA (espelhando MpSummaryMetrics)
  const [dropdownAberto, setDropdownAberto] = useState<
    "ANO" | "ORGAO" | "RELATOR" | "RELATORIO" | "BUSCA" | null
  >(null);
  const [textoBuscaRascunho, setTextoBuscaRascunho] = useState<string>(filtros.busca || "");
  const [dialogoBusca, setDialogoBusca] = useState<{
    aberto: boolean;
    expressao: string;
    totalEncontrado: number;
  } | null>(null);

  const secaoBuscaRef = useRef<HTMLDivElement>(null);
  const inputBuscaRef = useRef<HTMLInputElement>(null);

  const filtroCorrente = filtroAtivo !== undefined ? filtroAtivo : filtroLocal;
  const dispararFiltro = (filtro: FiltroTotaisPln | null) => {
    if (onSelecionarFiltro) {
      onSelecionarFiltro(filtro);
    } else {
      setFiltroLocal(filtro);
    }
  };

  // Sincroniza quando o filtro externo do painel for resetado
  useEffect(() => {
    if (!filtroAtivo) {
      setStatusSelecionados([]);
      setTipoSelecionado(null);
    }
  }, [filtroAtivo]);

  // Mantém o texto de rascunho sincronizado quando limpo externamente
  useEffect(() => {
    setTextoBuscaRascunho(filtros.busca || "");
  }, [filtros.busca]);

  // Foca o campo de busca ao abrir o popover
  useEffect(() => {
    if (dropdownAberto === "BUSCA") {
      const t = setTimeout(() => inputBuscaRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [dropdownAberto]);

  // Fecha dropdowns/popovers ao clicar fora ou pressionar ESC
  useEffect(() => {
    if (!dropdownAberto) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (secaoBuscaRef.current && !secaoBuscaRef.current.contains(event.target as Node)) {
        setDropdownAberto(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownAberto(null);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownAberto]);

  // Cálculos financeiros (EM BILHÕES) e contagens por tipo/status
  const metrics = useMemo(() => {
    let totalCentavos = 0n;
    let suplementarCentavos = 0n;
    let especialCentavos = 0n;
    let outrosCentavos = 0n;

    let countSuplementar = 0;
    let countEspecial = 0;
    let countOutros = 0;
    let countLdo = 0;
    let countLoa = 0;

    let countConvertidos = 0;
    let countOrdemDia = 0;
    let countAprovadoCMO = 0;
    let countComRelatorio = 0;
    let countEmendas = 0;
    let countComRelator = 0;
    let countAguardandoRelator = 0;
    let countEmPauta = 0;

    for (const p of plns) {
      const cent = BigInt(p.valorLeiCentavos || p.valorVigenteCentavos || p.valorOriginalCentavos || "0");
      totalCentavos += cent;

      if (p.tipoCredito === "Suplementar") {
        suplementarCentavos += cent;
        countSuplementar++;
      } else if (p.tipoCredito === "Especial") {
        especialCentavos += cent;
        countEspecial++;
      } else {
        outrosCentavos += cent;
        countOutros++;
      }

      if (isPlnLdo(p)) countLdo++;
      if (isPlnLoa(p)) countLoa++;

      const stUpper = (p.statusOficial || "").toLowerCase();
      const possuiRelator = temRelatorDesignado(p);
      const emFaseEmendas = estaEmFaseEmendas(p) || stUpper.includes("aguardando recebimento de emendas");

      if (p.convertidoLei) {
        countConvertidos++;
      } else if (stUpper.includes("ordem do dia") || stUpper.includes("ordem_dia") || stUpper.includes("inclod")) {
        countOrdemDia++;
      } else if (
        p.aprovadoCongresso ||
        p.statusNormalizado === "PRONTO_PLENARIO" ||
        stUpper.includes("deliberação do plenário") ||
        stUpper.includes("deliberacao do plenario")
      ) {
        countComRelatorio++;
      } else if (
        p.aprovadoCMO ||
        p.statusNormalizado === "PARECER_APROVADO_CMO" ||
        stUpper.includes("aprovado parecer") ||
        stUpper.includes("parecer aprovado") ||
        stUpper.includes("aprvpar")
      ) {
        countAprovadoCMO++;
      } else if (stUpper.includes("pauta") || stUpper.includes("votacao") || stUpper.includes("votação")) {
        countEmPauta++;
      } else if (emFaseEmendas) {
        countEmendas++;
      } else if (
        possuiRelator ||
        stUpper.includes("matéria com a relatoria") ||
        stUpper.includes("materia com a relatoria")
      ) {
        countComRelator++;
      } else if (stUpper.includes("relat") || stUpper.includes("desig") || stUpper.includes("aguardando") || !p.relatorNome) {
        countAguardandoRelator++;
      } else {
        countEmendas++;
      }
    }

    const formatarBilhoesBigInt = (centavos: bigint): string => {
      const reais = Number(centavos) / 100;
      const bilhoes = reais / 1_000_000_000;
      return `R$ ${bilhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const pctSuplementar = totalCentavos > 0n ? (Number(suplementarCentavos) / Number(totalCentavos)) * 100 : 0;
    const pctEspecial = totalCentavos > 0n ? (Number(especialCentavos) / Number(totalCentavos)) * 100 : 0;
    const pctOutros = totalCentavos > 0n ? (Number(outrosCentavos) / Number(totalCentavos)) * 100 : 0;

    return {
      totalPlns: plns.length,
      totalCentavos,
      suplementarCentavos,
      especialCentavos,
      outrosCentavos,
      countSuplementar,
      countEspecial,
      countOutros,
      countLdo,
      countLoa,
      countConvertidos,
      countOrdemDia,
      countAprovadoCMO,
      countComRelatorio,
      countEmendas,
      countComRelator,
      countAguardandoRelator,
      countEmPauta,
      valorTotalStr: formatarBilhoesBigInt(totalCentavos),
      valorSuplementarStr: formatarBilhoesBigInt(suplementarCentavos),
      valorEspecialStr: formatarBilhoesBigInt(especialCentavos),
      valorOutrosStr: formatarBilhoesBigInt(outrosCentavos),
      pctSuplementar,
      pctEspecial,
      pctOutros
    };
  }, [plns]);

  // Lista dinâmica de status baseada nos PLNs ativos
  const statusItems = useMemo(() => {
    const mapCount = new Map<string, { rotulo: string; count: number; plns: PLNRegistro[] }>();
    for (const p of plns) {
      const st = (p.statusOficial || "Em tramitação na Comissão Mista de Orçamento (CMO)").trim();
      const existing = mapCount.get(st) || { rotulo: st, count: 0, plns: [] };
      existing.count++;
      existing.plns.push(p);
      mapCount.set(st, existing);
    }

    const list = Array.from(mapCount.entries()).map(([st, data], idx) => {
      const colors = [
        { corBg: "bg-blue-50", corBorder: "border-blue-300", corText: "text-blue-950", corRing: "ring-blue-400" },
        { corBg: "bg-emerald-50", corBorder: "border-emerald-300", corText: "text-emerald-950", corRing: "ring-emerald-400" },
        { corBg: "bg-purple-50", corBorder: "border-purple-300", corText: "text-purple-950", corRing: "ring-purple-400" },
        { corBg: "bg-amber-50", corBorder: "border-amber-300", corText: "text-amber-950", corRing: "ring-amber-400" },
        { corBg: "bg-teal-50", corBorder: "border-teal-300", corText: "text-teal-950", corRing: "ring-teal-400" },
        { corBg: "bg-sky-50", corBorder: "border-sky-300", corText: "text-sky-950", corRing: "ring-sky-400" }
      ];
      const colorScheme = colors[idx % colors.length];

      return {
        id: `status_dyn_${idx}_${st.replace(/\s+/g, "_").toLowerCase()}`,
        rotulo: data.rotulo,
        rotuloCurto: data.rotulo,
        count: data.count,
        corBg: colorScheme.corBg,
        corBorder: colorScheme.corBorder,
        corText: colorScheme.corText,
        corRing: colorScheme.corRing,
        filtroFn: (p: PLNRegistro) =>
          (p.statusOficial || "Em tramitação na Comissão Mista de Orçamento (CMO)").trim() === data.rotulo
      };
    });

    list.sort((a, b) => b.count - a.count);
    return list;
  }, [plns]);

  const totalPlnsStatus = useMemo(() => {
    return statusItems.reduce((acc, item) => acc + item.count, 0);
  }, [statusItems]);

  // Base completa para opções dinâmicas da seção BUSCA (órgãos, relatores e contagens de relatório)
  const baseOpcoes = useMemo(() => {
    const origem = plnsBaseTodos && plnsBaseTodos.length > 0 ? plnsBaseTodos : plns;
    return origem.filter(p => {
      if (filtroCorrente && filtroCorrente.filtroFn && !filtroCorrente.filtroFn(p)) return false;
      if (filtros.busca && filtros.busca.trim() !== "") {
        if (!coincideBuscaTextoPln(p, filtros.busca)) return false;
      }
      return true;
    });
  }, [plnsBaseTodos, plns, filtroCorrente, filtros.busca]);

  const opcoesBusca = useMemo(() => {
    // Órgãos disponíveis considerando relator e relatório ativos (ignorando filtro de órgão para permitir alternar)
    const orgaosSet = new Set<string>();
    baseOpcoes.forEach(p => {
      if (!coincideRelatorPln(p, filtros.relator)) return;
      if (!coincideRelatorioPln(p, filtros.relatorio)) return;
      if (Array.isArray(p.orgaosNomes)) {
        p.orgaosNomes.forEach(o => {
          if (o && o.trim()) orgaosSet.add(o.trim());
        });
      }
      if (Array.isArray(p.destinacoes)) {
        p.destinacoes.forEach(d => {
          if (d.orgaoNome && d.orgaoNome.trim()) orgaosSet.add(d.orgaoNome.trim());
        });
      }
    });
    const orgaos = Array.from(orgaosSet).sort((a, b) => a.localeCompare(b, "pt-BR"));

    // Relatores disponíveis considerando órgão e relatório ativos (ignorando filtro de relator para permitir alternar)
    const relatoresMap = new Map<string, { nome: string; partidoUf?: string }>();
    baseOpcoes.forEach(p => {
      if (!coincideOrgaoPln(p, filtros.orgao)) return;
      if (!coincideRelatorioPln(p, filtros.relatorio)) return;
      if (temRelatorDesignado(p) && p.relatorNome) {
        const nomeLimpo = p.relatorNome.trim();
        const chave = nomeLimpo.toLowerCase();
        const existente = relatoresMap.get(chave);
        if (!existente || (!existente.partidoUf && p.relatorPartidoUf)) {
          relatoresMap.set(chave, {
            nome: nomeLimpo,
            partidoUf: p.relatorPartidoUf
          });
        }
      }
    });
    const relatores = Array.from(relatoresMap.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );

    // Contagens para o filtro RELATÓRIO considerando órgão e relator ativos
    let countEntregue = 0;
    let countPendente = 0;
    let countSemRelator = 0;
    baseOpcoes.forEach(p => {
      if (!coincideOrgaoPln(p, filtros.orgao)) return;
      if (!coincideRelatorPln(p, filtros.relator)) return;
      if (coincideRelatorioPln(p, "COM_RELATOR_ENTREGUE")) countEntregue++;
      else if (coincideRelatorioPln(p, "COM_RELATOR_PENDENTE")) countPendente++;
      else if (coincideRelatorioPln(p, "SEM_RELATOR")) countSemRelator++;
    });

    return {
      orgaos,
      relatores,
      countEntregue,
      countPendente,
      countSemRelator
    };
  }, [baseOpcoes, filtros.orgao, filtros.relator, filtros.relatorio]);

  const anoAlterado = ano !== anoPadrao;
  const orgaoSelecionado = Boolean(filtros.orgao && filtros.orgao !== "TODOS");
  const relatorSelecionado = Boolean(filtros.relator && filtros.relator !== "TODOS");
  const relatorioSelecionado = Boolean(filtros.relatorio && filtros.relatorio !== "TODOS");
  const buscaAtiva = Boolean(filtros.busca && filtros.busca.trim() !== "");
  const temExpressaoBusca = Boolean(buscaAtiva || textoBuscaRascunho.trim() !== "");
  const temFiltroOuConsultaAtiva = Boolean(
    anoAlterado ||
      orgaoSelecionado ||
      relatorSelecionado ||
      relatorioSelecionado ||
      temExpressaoBusca ||
      filtroCorrente
  );
  const siglaOrgaoSelecionado = orgaoSelecionado ? obterSiglaOrgao(filtros.orgao) : "";
  const rotuloRelatorioSelecionado =
    filtros.relatorio === "COM_RELATOR_ENTREGUE"
      ? "Entregue"
      : filtros.relatorio === "COM_RELATOR_PENDENTE"
      ? "Pendente"
      : filtros.relatorio === "SEM_RELATOR"
      ? "Sem Relator"
      : "";
  const tituloRelatorioSelecionado =
    filtros.relatorio === "COM_RELATOR_ENTREGUE"
      ? "Com relator - Entregue"
      : filtros.relatorio === "COM_RELATOR_PENDENTE"
      ? "Com Relator - Pendente"
      : filtros.relatorio === "SEM_RELATOR"
      ? "Sem Relator"
      : "";

  const aplicarFiltroCombinado = (novosStatus: string[], novoTipo: string | null) => {
    if (novosStatus.length === 0 && !novoTipo) {
      dispararFiltro(null);
      return;
    }

    const itemsSelecionados = statusItems.filter(item => novosStatus.includes(item.id));

    const rotuloTipoCurto = (tipo: string) =>
      tipo === "tipo_suplementar"
        ? "Suplementar"
        : tipo === "tipo_especial"
        ? "Especial"
        : tipo === "tipo_ldo"
        ? "LDO"
        : "LOA";

    const rotuloTipoCompleto = (tipo: string) =>
      tipo === "tipo_suplementar"
        ? "Crédito Suplementar"
        : tipo === "tipo_especial"
        ? "Crédito Especial"
        : tipo === "tipo_ldo"
        ? "LDO e alterações"
        : "LOA e alterações";

    let rotulo = "";
    if (novosStatus.length > 0 && novoTipo) {
      const statusTxt = itemsSelecionados.map(i => i.rotuloCurto).join(", ");
      rotulo = `Tipo: ${rotuloTipoCurto(novoTipo)} + Status (${novosStatus.length}): ${statusTxt}`;
    } else if (novosStatus.length > 0) {
      const countTotal = itemsSelecionados.reduce((acc, i) => acc + i.count, 0);
      const statusTxt = itemsSelecionados.map(i => i.rotuloCurto).join(", ");
      rotulo =
        novosStatus.length === 1
          ? `${itemsSelecionados[0].rotuloCurto} (${itemsSelecionados[0].count} PLNs)`
          : `${novosStatus.length} Status: ${statusTxt} (${countTotal} PLNs)`;
    } else if (novoTipo) {
      const countTipo =
        novoTipo === "tipo_suplementar"
          ? metrics.countSuplementar
          : novoTipo === "tipo_especial"
          ? metrics.countEspecial
          : novoTipo === "tipo_ldo"
          ? metrics.countLdo
          : metrics.countLoa;
      rotulo = `${rotuloTipoCompleto(novoTipo)} (${countTipo} PLNs)`;
    }

    const filtroFn = (p: PLNRegistro) => {
      let passaTipo = true;
      if (novoTipo === "tipo_suplementar") passaTipo = p.tipoCredito === "Suplementar";
      else if (novoTipo === "tipo_especial") passaTipo = p.tipoCredito === "Especial";
      else if (novoTipo === "tipo_ldo") passaTipo = isPlnLdo(p);
      else if (novoTipo === "tipo_loa") passaTipo = isPlnLoa(p);

      if (!passaTipo) return false;

      if (novosStatus.length > 0) {
        return itemsSelecionados.some(item => item.filtroFn(p));
      }

      return true;
    };

    const id = `filtro_${novoTipo || "todos"}_${novosStatus.sort().join("_") || "todos"}`;
    dispararFiltro({ id, rotulo, filtroFn });
  };

  const handleToggleStatus = (id: string) => {
    const existe = statusSelecionados.includes(id);
    const novos = existe ? statusSelecionados.filter(s => s !== id) : [...statusSelecionados, id];
    setStatusSelecionados(novos);
    aplicarFiltroCombinado(novos, tipoSelecionado);
  };

  const handleCliqueTipo = (id: string) => {
    const novoTipo = tipoSelecionado === id ? null : id;
    setTipoSelecionado(novoTipo);
    aplicarFiltroCombinado(statusSelecionados, novoTipo);
  };

  const handleLimparPainel = () => {
    setStatusSelecionados([]);
    setTipoSelecionado(null);
    dispararFiltro(null);
  };

  const handleCliqueHeaderStatus = () => {
    if (statusSelecionados.length > 0) {
      setStatusSelecionados([]);
      aplicarFiltroCombinado([], tipoSelecionado);
    } else {
      const todos = statusItems.map(i => i.id);
      setStatusSelecionados(todos);
      aplicarFiltroCombinado(todos, tipoSelecionado);
    }
  };

  const executarBuscaTexto = () => {
    const termo = textoBuscaRascunho.trim();
    onFiltroChange("busca", termo);
    setDropdownAberto(null);

    if (!termo) {
      return;
    }

    const origem = plnsBaseTodos && plnsBaseTodos.length > 0 ? plnsBaseTodos : plns;
    const encontrados = origem.filter(p => {
      if (!coincideOrgaoPln(p, filtros.orgao)) return false;
      if (!coincideRelatorPln(p, filtros.relator)) return false;
      if (!coincideRelatorioPln(p, filtros.relatorio)) return false;
      if (filtroCorrente && filtroCorrente.filtroFn && !filtroCorrente.filtroFn(p)) return false;
      return coincideBuscaTextoPln(p, termo);
    });

    setDialogoBusca({
      aberto: true,
      expressao: termo,
      totalEncontrado: encontrados.length
    });
  };

  const handleLimparTodosFiltrosBusca = () => {
    setTextoBuscaRascunho("");
    setStatusSelecionados([]);
    setTipoSelecionado(null);
    dispararFiltro(null);
    onLimparTodosFiltros?.();
    setDropdownAberto(null);
  };

  return (
    <div id="painel-totais-pln-container" className="relative mb-3 w-full font-sans z-30">
      <div className="bg-white border border-slate-200 rounded-xl shadow-omni-md transition-all">
        {/* Barra Superior Compacta (mesmo padrão e altura da barra da tabela e do painel de MPs) */}
        <div
          className={`bg-slate-50 ${
            expandido ? "border-b border-slate-200 rounded-t-xl" : "rounded-xl"
          } px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700`}
        >
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <CongressIcon className="w-3.5 h-3.5 text-[#003366] shrink-0" />
              <span className="font-bold text-slate-800 whitespace-nowrap">Painel</span>
            </div>
            <span className="w-px h-3.5 bg-slate-300 shrink-0" aria-hidden="true" />
            <div className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
              Filtre os resultados
            </div>

            {/* Chips de Filtro Ativo do Painel com Remoção Individual */}
            {(statusSelecionados.length > 0 || tipoSelecionado) && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                  <Filter className="w-3 h-3 text-[#003366]" />
                </div>

                {tipoSelecionado && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#003366] border border-blue-200 text-[10.5px] font-bold shadow-2xs">
                    <span>
                      {tipoSelecionado === "tipo_suplementar"
                        ? "Suplementar"
                        : tipoSelecionado === "tipo_especial"
                        ? "Especial"
                        : tipoSelecionado === "tipo_ldo"
                        ? "LDO"
                        : "LOA"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCliqueTipo(tipoSelecionado)}
                      className="p-0.5 hover:bg-blue-200 rounded text-blue-800 cursor-pointer"
                      title="Remover filtro de tipo"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {statusSelecionados.map(id => {
                  const item = statusItems.find(i => i.id === id);
                  if (!item) return null;
                  return (
                    <div
                      key={id}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md ${item.corBg} ${item.corText} border ${item.corBorder} text-[10.5px] font-bold shadow-2xs`}
                    >
                      <span className="truncate max-w-[160px]">
                        {item.rotuloCurto} ({item.count})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(id)}
                        className="p-0.5 hover:opacity-75 rounded cursor-pointer"
                        title={`Remover filtro de ${item.rotuloCurto}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={handleLimparPainel}
                  className="text-[10.5px] font-bold text-rose-700 hover:text-rose-900 hover:underline px-1 py-0.5 cursor-pointer"
                  title="Limpar seleções de tipo e status do painel"
                >
                  Limpar
                </button>
              </div>
            )}
          </div>

          {/* Canto Direito Superior: Seta de Retração / Expansão do Grid do Painel */}
          {onToggleExpandido && (
            <button
              id="btn-seta-expandir-retrair-painel-plns"
              type="button"
              onClick={onToggleExpandido}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md bg-white hover:bg-slate-100 border border-slate-300 hover:border-[#003366] text-slate-600 hover:text-[#003366] transition cursor-pointer shadow-2xs active:scale-95 shrink-0 ml-auto"
              title={expandido ? "Retrair Painel" : "Expandir Painel"}
              aria-label={expandido ? "Retrair Painel" : "Expandir Painel"}
              aria-expanded={expandido}
            >
              {expandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* GRID DO SUMÁRIO DIVIDIDO EM 4 COLUNAS: PROPOSIÇÕES, STATUS, TOTAIS (EM BILHÕES) E BUSCA */}
        {expandido && (
          <div className="p-2.5 sm:p-3">
            <div
              id="grid-totais-colunas-pln"
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,2.55fr)_minmax(0,3.85fr)_minmax(0,2.65fr)_minmax(0,2.45fr)] gap-3 w-full select-none"
            >
              {/* COLUNA 1: PROPOSIÇÕES POR TIPO DE CRÉDITO */}
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                <button
                  type="button"
                  onClick={handleLimparPainel}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#003366] text-white hover:brightness-105 ${
                    !tipoSelecionado && statusSelecionados.length === 0 ? "ring-2 ring-sky-400 ring-offset-1" : ""
                  }`}
                  title="Exibir todas as proposições de PLN (limpar seleções de tipo e status)"
                >
                  <span className="whitespace-nowrap">PROPOSIÇÕES:</span>
                  <span className="text-xs font-black text-[#003366] bg-white px-2 py-0.5 rounded shadow-xs leading-none tabular-nums">
                    {metrics.totalPlns}
                  </span>
                </button>

                <div className="pt-2 flex-1 grid grid-cols-2 gap-2">
                  {/* 1. Crédito Suplementar */}
                  <button
                    id="btn-painel-pln-prop-suplementar"
                    type="button"
                    onClick={() => handleCliqueTipo("tipo_suplementar")}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition-all duration-150 cursor-pointer select-none relative ${
                      tipoSelecionado === "tipo_suplementar"
                        ? "bg-blue-50/90 border-2 border-[#003366] text-[#003366] shadow-xs ring-1 ring-[#003366]/20 font-black z-10"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold shadow-2xs hover:shadow-xs"
                    }`}
                    title="Filtrar por Crédito Suplementar"
                  >
                    {tipoSelecionado === "tipo_suplementar" && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#003366] text-white rounded-full flex items-center justify-center text-[10px] font-black shadow-xs ring-1 ring-white">
                        ✓
                      </span>
                    )}
                    <div className="flex items-center gap-1 leading-none">
                      <PlusCircle className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      <strong className="text-sm font-black text-[#003366] leading-none tabular-nums">
                        {metrics.countSuplementar}
                      </strong>
                    </div>
                    <span
                      className={`text-[9.5px] mt-1 whitespace-nowrap ${
                        tipoSelecionado === "tipo_suplementar" ? "font-black text-slate-900" : "font-bold text-slate-600"
                      }`}
                    >
                      Suplementar
                    </span>
                  </button>

                  {/* 2. Crédito Especial */}
                  <button
                    id="btn-painel-pln-prop-especial"
                    type="button"
                    onClick={() => handleCliqueTipo("tipo_especial")}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition-all duration-150 cursor-pointer select-none relative ${
                      tipoSelecionado === "tipo_especial"
                        ? "bg-blue-50/90 border-2 border-[#003366] text-[#003366] shadow-xs ring-1 ring-[#003366]/20 font-black z-10"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold shadow-2xs hover:shadow-xs"
                    }`}
                    title="Filtrar por Crédito Especial"
                  >
                    {tipoSelecionado === "tipo_especial" && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#003366] text-white rounded-full flex items-center justify-center text-[10px] font-black shadow-xs ring-1 ring-white">
                        ✓
                      </span>
                    )}
                    <div className="flex items-center gap-1 leading-none">
                      <Sparkles className="w-3.5 h-3.5 text-[#064E3B] shrink-0" />
                      <strong className="text-sm font-black text-[#003366] leading-none tabular-nums">
                        {metrics.countEspecial}
                      </strong>
                    </div>
                    <span
                      className={`text-[9.5px] mt-1 whitespace-nowrap ${
                        tipoSelecionado === "tipo_especial" ? "font-black text-slate-900" : "font-bold text-slate-600"
                      }`}
                    >
                      Especial
                    </span>
                  </button>

                  {/* 3. LDO (e alterações da LDO) */}
                  <button
                    id="btn-painel-pln-prop-ldo"
                    type="button"
                    onClick={() => handleCliqueTipo("tipo_ldo")}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition-all duration-150 cursor-pointer select-none relative ${
                      tipoSelecionado === "tipo_ldo"
                        ? "bg-amber-100 border-2 border-amber-700 text-amber-950 shadow-xs ring-1 ring-amber-700/30 font-black z-10"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold shadow-2xs hover:shadow-xs"
                    }`}
                    title={`Filtrar por LDO e alterações da LDO (${metrics.countLdo} proposição(ões))`}
                  >
                    {tipoSelecionado === "tipo_ldo" && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#003366] text-white rounded-full flex items-center justify-center text-[10px] font-black shadow-xs ring-1 ring-white">
                        ✓
                      </span>
                    )}
                    <div className="flex items-center gap-1 leading-none">
                      <BookOpen className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <strong className="text-sm font-black text-[#003366] leading-none tabular-nums">
                        {metrics.countLdo}
                      </strong>
                    </div>
                    <span
                      className={`text-[9.5px] mt-1 whitespace-nowrap ${
                        tipoSelecionado === "tipo_ldo" ? "font-black text-amber-950" : "font-bold text-slate-600"
                      }`}
                    >
                      LDO
                    </span>
                  </button>

                  {/* 4. LOA (e alterações da LOA) */}
                  <button
                    id="btn-painel-pln-prop-loa"
                    type="button"
                    onClick={() => handleCliqueTipo("tipo_loa")}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition-all duration-150 cursor-pointer select-none relative ${
                      tipoSelecionado === "tipo_loa"
                        ? "bg-purple-100 border-2 border-purple-800 text-purple-950 shadow-xs ring-1 ring-purple-800/30 font-black z-10"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold shadow-2xs hover:shadow-xs"
                    }`}
                    title={`Filtrar por LOA e alterações da LOA (${metrics.countLoa} proposição(ões))`}
                  >
                    {tipoSelecionado === "tipo_loa" && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#003366] text-white rounded-full flex items-center justify-center text-[10px] font-black shadow-xs ring-1 ring-white">
                        ✓
                      </span>
                    )}
                    <div className="flex items-center gap-1 leading-none">
                      <Scale className="w-3.5 h-3.5 text-purple-800 shrink-0" />
                      <strong className="text-sm font-black text-[#003366] leading-none tabular-nums">
                        {metrics.countLoa}
                      </strong>
                    </div>
                    <span
                      className={`text-[9.5px] mt-1 whitespace-nowrap ${
                        tipoSelecionado === "tipo_loa" ? "font-black text-purple-950" : "font-bold text-slate-600"
                      }`}
                    >
                      LOA
                    </span>
                  </button>
                </div>
              </div>

              {/* COLUNA 2: STATUS (MULTI-SELEÇÃO) */}
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                <button
                  type="button"
                  onClick={handleCliqueHeaderStatus}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#064E3B] text-white hover:brightness-105 ${
                    statusSelecionados.length > 0 ? "ring-2 ring-emerald-300/70 shadow-xs" : ""
                  }`}
                  title={
                    statusSelecionados.length > 0
                      ? "Clique para desmarcar todos os status"
                      : "Clique para selecionar todos os status"
                  }
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="whitespace-nowrap">STATUS:</span>
                    {statusSelecionados.length > 0 && statusSelecionados.length < statusItems.length && (
                      <span className="text-[10px] font-bold text-emerald-200 lowercase truncate">
                        ({statusSelecionados.length} selecionado{statusSelecionados.length > 1 ? "s" : ""})
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-black text-[#064E3B] bg-white px-2 py-0.5 rounded shadow-xs leading-none tabular-nums shrink-0">
                    {totalPlnsStatus}
                  </span>
                </button>

                <div className="pt-2.5 flex-1 flex flex-col justify-center">
                  {statusItems.length === 0 ? (
                    <div className="text-[11px] text-slate-400 text-center py-3 font-medium">
                      Nenhum status para o filtro aplicado
                    </div>
                  ) : (
                    <div
                      className="grid gap-1.5 p-0.5 w-full items-stretch"
                      style={{
                        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${
                          statusItems.length <= 4 ? "115px" : statusItems.length <= 6 ? "98px" : "88px"
                        }), 1fr))`
                      }}
                    >
                      {statusItems.map(item => {
                        const isAtivo = statusSelecionados.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleStatus(item.id)}
                            className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition-all duration-150 cursor-pointer select-none relative ${
                              isAtivo
                                ? `${item.corBg} border-2 ${item.corBorder} shadow-xs ring-1 ${item.corRing}/30 z-10`
                                : "bg-slate-50 hover:bg-slate-100/90 border border-slate-200 text-slate-700 hover:border-slate-300 shadow-2xs hover:shadow-xs"
                            }`}
                            title={`${item.rotulo} (${item.count} PLNs) — Clique para alternar seleção`}
                          >
                            {isAtivo && (
                              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#003366] text-white rounded-full flex items-center justify-center text-[10px] font-normal shadow-xs ring-1 ring-white">
                                ✓
                              </span>
                            )}
                            <div className="flex items-center justify-center leading-none">
                              <span className="text-sm font-black text-[#065F46] leading-none tabular-nums">
                                {item.count}
                              </span>
                            </div>
                            <span
                              className={`text-[9px] leading-tight mt-1 truncate max-w-full px-0.5 font-medium ${
                                isAtivo ? "text-slate-900 font-bold" : "text-slate-700"
                              }`}
                            >
                              {item.rotuloCurto}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* COLUNA 3: TOTAIS CONSOLIDADOS (EM BILHÕES) */}
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
                <div className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs bg-[#0F2942] text-white select-none">
                  <span className="whitespace-nowrap">TOTAIS (EM BILHÕES):</span>
                  <span className="flex items-center gap-0.5 px-2 py-0.5 rounded bg-white text-[#0F2942] font-black shadow-xs shrink-0">
                    <span className="font-black text-xs leading-none">R</span>
                    <DollarSign className="w-3.5 h-3.5 text-[#0F2942] -ml-0.5" />
                  </span>
                </div>

                <div className="pt-2 flex-1 flex flex-col justify-between gap-1.5">
                  {/* Valor Total Proposto */}
                  <div className="grid grid-cols-[68px_1fr_auto] items-center p-1.5 px-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-[#003366]">Total</span>
                    <strong className="text-xs sm:text-[13px] font-black text-[#003366] text-right pr-2 leading-none whitespace-nowrap tabular-nums">
                      {metrics.valorTotalStr}
                    </strong>
                    <span className="text-[10px] font-bold text-white bg-[#003366] px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px] tabular-nums">
                      100%
                    </span>
                  </div>

                  {/* Suplementar */}
                  <div className="grid grid-cols-[68px_1fr_auto] items-center p-1.5 px-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-amber-900">Suplementar</span>
                    <strong className="text-xs sm:text-[13px] font-black text-amber-900 text-right pr-2 leading-none whitespace-nowrap tabular-nums">
                      {metrics.valorSuplementarStr}
                    </strong>
                    <span className="text-[10px] font-bold text-white bg-amber-800 px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px] tabular-nums">
                      {metrics.pctSuplementar.toFixed(1)}%
                    </span>
                  </div>

                  {/* Especial */}
                  <div className="grid grid-cols-[68px_1fr_auto] items-center p-1.5 px-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-[#064E3B]">Especial</span>
                    <strong className="text-xs sm:text-[13px] font-black text-[#064E3B] text-right pr-2 leading-none whitespace-nowrap tabular-nums">
                      {metrics.valorEspecialStr}
                    </strong>
                    <span className="text-[10px] font-bold text-white bg-[#064E3B] px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px] tabular-nums">
                      {metrics.pctEspecial.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* COLUNA 4: BUSCA (POSICIONADA APÓS TOTAIS — ANO, ÓRGÃO, LDO E LOA) */}
              <div
                ref={secaoBuscaRef}
                id="secao-busca-painel-plns"
                className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 shadow-sm hover:shadow transition-shadow flex flex-col justify-between relative"
              >
                {/* Barra superior BUSCA: aviso âmbar piscando se ativo + lupa/borracha */}
                <div className="relative">
                  <div
                    className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition select-none shadow-xs bg-[#003366] text-white ${
                      temExpressaoBusca || dropdownAberto === "BUSCA" ? "ring-2 ring-sky-400 ring-offset-1" : ""
                    }`}
                  >
                    <button
                      id="btn-painel-pln-titulo-busca"
                      type="button"
                      onClick={() => setDropdownAberto(prev => (prev === "BUSCA" ? null : "BUSCA"))}
                      className="flex-1 min-w-0 text-left whitespace-nowrap truncate cursor-pointer hover:opacity-90 transition"
                      title={
                        buscaAtiva
                          ? `Expressão ativa: "${filtros.busca}" (clique para editar)`
                          : "Clique para abrir o campo de busca por palavras"
                      }
                    >
                      {buscaAtiva ? `BUSCA: "${filtros.busca}"` : "BUSCA"}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {temFiltroOuConsultaAtiva && (
                        <span
                          id="icone-aviso-filtro-ativo-busca-pln"
                          className="inline-flex items-center justify-center shrink-0"
                          title="Há busca ou filtro ativo nos resultados"
                          aria-label="Há busca ou filtro ativo nos resultados"
                        >
                          <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse stroke-[2.5]" />
                        </span>
                      )}

                      {temExpressaoBusca ? (
                        <button
                          id="btn-painel-pln-limpar-busca-filtros"
                          type="button"
                          onClick={handleLimparTodosFiltrosBusca}
                          className="flex items-center justify-center px-1.5 py-0.5 rounded bg-white hover:bg-red-50 text-[#7F1D1D] shadow-xs shrink-0 cursor-pointer transition active:scale-90"
                          title="Limpar todos os filtros e o campo de busca"
                          aria-label="Limpar todos os filtros e o campo de busca"
                        >
                          <Eraser className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      ) : (
                        <button
                          id="btn-painel-pln-abrir-busca"
                          type="button"
                          onClick={() => setDropdownAberto(prev => (prev === "BUSCA" ? null : "BUSCA"))}
                          className="flex items-center justify-center px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 text-[#003366] shadow-xs shrink-0 cursor-pointer transition active:scale-90"
                          title="Clique para abrir o campo de busca por palavras"
                          aria-label="Abrir busca por palavras"
                        >
                          <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Popover flutuante de busca textual */}
                  {dropdownAberto === "BUSCA" && (
                    <div
                      id="popover-busca-texto-painel-pln"
                      className="absolute right-0 top-full mt-1.5 z-[90] bg-white border border-slate-300 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.22)] p-2.5 w-[240px] max-w-[85vw]"
                    >
                      <div className="text-[10px] font-black text-[#003366] uppercase tracking-wider mb-1.5 flex items-center justify-between">
                        <span>Buscar por palavras</span>
                        <button
                          type="button"
                          onClick={() => setDropdownAberto(null)}
                          className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                          title="Fechar campo de busca"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div
                        id="campo-busca-painel-pln-container"
                        className="w-full h-[34px] flex items-center gap-1.5 pl-2.5 pr-1 border rounded-lg bg-white border-[#003366] ring-2 ring-[#003366]/15 transition"
                      >
                        <input
                          ref={inputBuscaRef}
                          id="input-busca-painel-plns"
                          type="text"
                          placeholder="Número, ementa, UO..."
                          value={textoBuscaRascunho}
                          onChange={e => setTextoBuscaRascunho(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              executarBuscaTexto();
                            }
                          }}
                          className="w-full min-w-0 bg-transparent border-0 outline-none text-[#003366] font-bold text-xs placeholder:text-slate-400 placeholder:font-normal leading-none"
                        />
                        {textoBuscaRascunho && (
                          <button
                            type="button"
                            onClick={() => {
                              setTextoBuscaRascunho("");
                              onFiltroChange("busca", "");
                              inputBuscaRef.current?.focus();
                            }}
                            className="text-slate-400 hover:text-red-900 p-1 rounded cursor-pointer shrink-0 transition"
                            title="Limpar texto"
                            aria-label="Limpar texto"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          id="btn-executar-busca-painel-plns"
                          type="button"
                          onClick={executarBuscaTexto}
                          className="text-[#003366] hover:text-blue-700 p-1 rounded cursor-pointer shrink-0 transition active:scale-90"
                          title="Buscar nos PLNs"
                          aria-label="Buscar nos PLNs"
                        >
                          <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Grade 2x2 de filtros: ANO, ÓRGÃO, LDO e LOA */}
                <div className="pt-2 flex-1 grid grid-cols-2 gap-2">
                  {/* 1. Botão ANO (Ano do Exercício) */}
                  <div className="relative flex">
                    <button
                      id="btn-painel-pln-filtro-ano"
                      type="button"
                      onClick={() => setDropdownAberto(prev => (prev === "ANO" ? null : "ANO"))}
                      className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                        anoAlterado
                          ? "bg-blue-100 border-[#003366] text-[#003366] font-black ring-1 ring-[#003366]"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                      }`}
                      title={`Ano de Exercício selecionado: ${ano}`}
                    >
                      <div className="flex items-center gap-1 leading-none">
                        <Calendar className="w-3 h-3 text-[#003366] shrink-0" />
                        <strong className="text-sm font-black text-[#003366] leading-none tabular-nums">
                          {ano}
                        </strong>
                      </div>
                      <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5 whitespace-nowrap">
                        ANO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                      </span>
                    </button>

                    {anoAlterado && (
                      <button
                        id="btn-limpar-balao-pln-ano"
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onAnoChange?.(anoPadrao);
                          setDropdownAberto(null);
                        }}
                        className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                        title={`Voltar para o exercício corrente (${anoPadrao})`}
                        aria-label={`Voltar para o exercício corrente (${anoPadrao})`}
                      >
                        <X className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                    )}

                    {dropdownAberto === "ANO" && (
                      <div
                        id="dropdown-painel-pln-filtro-ano"
                        className="absolute right-0 top-full mt-1 z-[90] w-44 bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-56 overflow-y-auto"
                      >
                        {anosDisponiveis.map(anoOpcao => {
                          const ativo = ano === anoOpcao;
                          return (
                            <button
                              key={anoOpcao}
                              type="button"
                              onClick={() => {
                                onAnoChange?.(anoOpcao);
                                setDropdownAberto(null);
                              }}
                              className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-blue-50 transition cursor-pointer ${
                                ativo ? "font-black text-[#003366] bg-blue-50" : "font-semibold text-slate-800"
                              }`}
                            >
                              <span className="tabular-nums">
                                {anoOpcao} {anoOpcao === anoPadrao ? "(Corrente)" : ""}
                              </span>
                              {ativo && <Check className="w-3.5 h-3.5 text-[#003366]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Botão ÓRGÃO (Órgão Beneficiado) */}
                  <div className="relative flex">
                    <button
                      id="btn-painel-pln-filtro-orgao"
                      type="button"
                      onClick={() => setDropdownAberto(prev => (prev === "ORGAO" ? null : "ORGAO"))}
                      className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm min-w-0 ${
                        orgaoSelecionado
                          ? "bg-emerald-100 border-emerald-700 text-emerald-950 font-black ring-1 ring-emerald-700"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                      }`}
                      title={
                        orgaoSelecionado
                          ? `Órgão selecionado: ${filtros.orgao}`
                          : "Filtrar por Órgão Beneficiado"
                      }
                    >
                      {orgaoSelecionado ? (
                        <>
                          <div className="flex items-center gap-1 leading-none max-w-full px-0.5 min-w-0">
                            <Landmark className="w-3 h-3 text-emerald-700 shrink-0" />
                            <strong className="text-sm font-black text-emerald-800 leading-none truncate">
                              {siglaOrgaoSelecionado}
                            </strong>
                          </div>
                          <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5 whitespace-nowrap">
                            ÓRGÃO
                            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                          </span>
                        </>
                      ) : (
                        <>
                          <Landmark className="w-3.5 h-3.5 text-emerald-700" />
                          <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5 whitespace-nowrap">
                            ÓRGÃO
                            <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                        </>
                      )}
                    </button>

                    {orgaoSelecionado && (
                      <button
                        id="btn-limpar-balao-pln-orgao"
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onFiltroChange("orgao", "TODOS");
                          setDropdownAberto(null);
                        }}
                        className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                        title="Limpar filtro de Órgão"
                        aria-label="Limpar filtro de Órgão"
                      >
                        <X className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                    )}

                    {dropdownAberto === "ORGAO" && (
                      <div
                        id="dropdown-painel-pln-filtro-orgao"
                        className="absolute right-0 top-full mt-1 z-[90] w-72 max-w-[85vw] bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-60 overflow-y-auto"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onFiltroChange("orgao", "TODOS");
                            setDropdownAberto(null);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                            !orgaoSelecionado ? "font-black text-emerald-800 bg-emerald-50/70" : "text-slate-600"
                          }`}
                        >
                          <span>Todos os Órgãos ({opcoesBusca.orgaos.length})</span>
                          {!orgaoSelecionado && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                        </button>
                        {opcoesBusca.orgaos.length === 0 ? (
                          <div className="px-3 py-2 text-[11px] text-slate-400 text-center">
                            Nenhum órgão disponível no recorte atual
                          </div>
                        ) : (
                          opcoesBusca.orgaos.map(org => {
                            const ativo = filtros.orgao === org;
                            const sigla = obterSiglaOrgao(org);
                            return (
                              <button
                                key={org}
                                type="button"
                                onClick={() => {
                                  onFiltroChange("orgao", org);
                                  setDropdownAberto(null);
                                }}
                                className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-emerald-50 transition cursor-pointer ${
                                  ativo ? "font-black text-emerald-900 bg-emerald-50" : "font-medium text-slate-800"
                                }`}
                                title={org}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-black shrink-0">
                                    {sigla}
                                  </span>
                                  <span className="truncate">{org}</span>
                                </div>
                                {ativo && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* 3. Botão RELATOR (Lista suspensa de relatores) */}
                  <div className="relative flex">
                    <button
                      id="btn-painel-pln-filtro-relator"
                      type="button"
                      onClick={() => setDropdownAberto(prev => (prev === "RELATOR" ? null : "RELATOR"))}
                      className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm min-w-0 ${
                        relatorSelecionado
                          ? "bg-purple-100 border-purple-800 text-purple-950 font-black ring-1 ring-purple-800"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                      }`}
                      title={
                        relatorSelecionado
                          ? `Relator selecionado: ${filtros.relator}`
                          : "Filtrar por Relator do PLN"
                      }
                    >
                      {relatorSelecionado ? (
                        <>
                          <div className="flex items-center gap-1 leading-none max-w-full px-0.5 min-w-0">
                            <UserCheck className="w-3 h-3 text-purple-800 shrink-0" />
                            <strong className="text-[11px] font-black text-purple-900 leading-none truncate">
                              {filtros.relator}
                            </strong>
                          </div>
                          <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5 whitespace-nowrap">
                            RELATOR
                            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                          </span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5 text-purple-800" />
                          <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5 whitespace-nowrap">
                            RELATOR
                            <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                        </>
                      )}
                    </button>

                    {relatorSelecionado && (
                      <button
                        id="btn-limpar-balao-pln-relator"
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onFiltroChange("relator", "TODOS");
                          setDropdownAberto(null);
                        }}
                        className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                        title="Limpar filtro de Relator"
                        aria-label="Limpar filtro de Relator"
                      >
                        <X className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                    )}

                    {dropdownAberto === "RELATOR" && (
                      <div
                        id="dropdown-painel-pln-filtro-relator"
                        className="absolute right-0 top-full mt-1 z-[90] w-72 max-w-[88vw] bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-60 overflow-y-auto"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onFiltroChange("relator", "TODOS");
                            setDropdownAberto(null);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                            !relatorSelecionado ? "font-black text-purple-900 bg-purple-50/70" : "text-slate-600"
                          }`}
                        >
                          <span>Todos os Relatores ({opcoesBusca.relatores.length})</span>
                          {!relatorSelecionado && <Check className="w-3.5 h-3.5 text-purple-800" />}
                        </button>

                        {opcoesBusca.relatores.length === 0 ? (
                          <div className="px-3 py-2 text-[11px] text-slate-400 text-center">
                            Nenhum relator designado no recorte atual
                          </div>
                        ) : (
                          opcoesBusca.relatores.map(relItem => {
                            const ativo = filtros.relator === relItem.nome;
                            return (
                              <button
                                key={relItem.nome}
                                type="button"
                                onClick={() => {
                                  onFiltroChange("relator", relItem.nome);
                                  setDropdownAberto(null);
                                }}
                                className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-purple-50 transition cursor-pointer ${
                                  ativo ? "font-black text-purple-950 bg-purple-50" : "font-medium text-slate-800"
                                }`}
                                title={`${relItem.nome}${relItem.partidoUf ? ` (${relItem.partidoUf})` : ""}`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{relItem.nome}</span>
                                  {relItem.partidoUf && (
                                    <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold shrink-0">
                                      {relItem.partidoUf}
                                    </span>
                                  )}
                                </div>
                                {ativo && <Check className="w-3.5 h-3.5 text-purple-800 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* 4. Botão RELATÓRIO (Situação de entrega do relatório) */}
                  <div className="relative flex">
                    <button
                      id="btn-painel-pln-filtro-relatorio"
                      type="button"
                      onClick={() => setDropdownAberto(prev => (prev === "RELATORIO" ? null : "RELATORIO"))}
                      className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm min-w-0 ${
                        relatorioSelecionado
                          ? "bg-amber-100 border-amber-700 text-amber-950 font-black ring-1 ring-amber-700"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                      }`}
                      title={
                        relatorioSelecionado
                          ? `Relatório selecionado: ${tituloRelatorioSelecionado}`
                          : "Filtrar por situação do Relatório"
                      }
                    >
                      {relatorioSelecionado ? (
                        <>
                          <div className="flex items-center gap-1 leading-none max-w-full px-0.5 min-w-0">
                            <FileText className="w-3 h-3 text-amber-800 shrink-0" />
                            <strong className="text-[11px] font-black text-amber-900 leading-none truncate">
                              {rotuloRelatorioSelecionado}
                            </strong>
                          </div>
                          <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5 whitespace-nowrap">
                            RELATÓRIO
                            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                          </span>
                        </>
                      ) : (
                        <>
                          <FileText className="w-3.5 h-3.5 text-amber-700" />
                          <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5 whitespace-nowrap">
                            RELATÓRIO
                            <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                        </>
                      )}
                    </button>

                    {relatorioSelecionado && (
                      <button
                        id="btn-limpar-balao-pln-relatorio"
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onFiltroChange("relatorio", "TODOS");
                          setDropdownAberto(null);
                        }}
                        className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                        title="Limpar filtro de Relatório"
                        aria-label="Limpar filtro de Relatório"
                      >
                        <X className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                    )}

                    {dropdownAberto === "RELATORIO" && (
                      <div
                        id="dropdown-painel-pln-filtro-relatorio"
                        className="absolute right-0 top-full mt-1 z-[90] w-60 max-w-[88vw] bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1"
                      >
                        {(
                          [
                            {
                              valor: "TODOS" as PLNFiltroRelatorio,
                              rotulo: "Todos",
                              count:
                                opcoesBusca.countEntregue +
                                opcoesBusca.countPendente +
                                opcoesBusca.countSemRelator
                            },
                            {
                              valor: "COM_RELATOR_ENTREGUE" as PLNFiltroRelatorio,
                              rotulo: "Com relator - Entregue",
                              count: opcoesBusca.countEntregue
                            },
                            {
                              valor: "COM_RELATOR_PENDENTE" as PLNFiltroRelatorio,
                              rotulo: "Com Relator - Pendente",
                              count: opcoesBusca.countPendente
                            },
                            {
                              valor: "SEM_RELATOR" as PLNFiltroRelatorio,
                              rotulo: "Sem Relator",
                              count: opcoesBusca.countSemRelator
                            }
                          ]
                        ).map(opcao => {
                          const ativo = (filtros.relatorio || "TODOS") === opcao.valor;
                          return (
                            <button
                              key={opcao.valor}
                              type="button"
                              onClick={() => {
                                onFiltroChange("relatorio", opcao.valor);
                                setDropdownAberto(null);
                              }}
                              className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-amber-50 transition cursor-pointer ${
                                ativo
                                  ? "font-black text-amber-950 bg-amber-50"
                                  : opcao.valor === "TODOS"
                                  ? "font-semibold text-slate-600"
                                  : "font-medium text-slate-800"
                              }`}
                            >
                              <span className="truncate">{opcao.rotulo}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold tabular-nums">
                                  {opcao.count}
                                </span>
                                {ativo && <Check className="w-3.5 h-3.5 text-amber-800 shrink-0" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Caixa de Diálogo de Resultado da Busca por Expressão */}
      {dialogoBusca?.aberto && (
        <div
          id="modal-resultado-busca-plns"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setDialogoBusca(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between ${
                dialogoBusca.totalEncontrado > 0 ? "bg-[#003366]" : "bg-[#7F1D1D]"
              } text-white`}
            >
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black uppercase tracking-wide">Resultado da Busca</h3>
              </div>
              <button
                type="button"
                onClick={() => setDialogoBusca(null)}
                className="text-white/80 hover:text-white p-1 rounded cursor-pointer transition"
                aria-label="Fechar diálogo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  dialogoBusca.totalEncontrado > 0
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {dialogoBusca.totalEncontrado > 0 ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800 leading-relaxed">
                  {dialogoBusca.totalEncontrado > 0
                    ? `Sua busca encontrou ${dialogoBusca.totalEncontrado} ${
                        dialogoBusca.totalEncontrado === 1 ? "PLN" : "PLNs"
                      } com a expressão procurada.`
                    : "Sua busca não encontrou resultados para a expressão procurada."}
                </p>
                <p className="text-xs text-slate-500 mt-1.5">
                  Expressão procurada: <strong className="text-[#003366]">"{dialogoBusca.expressao}"</strong>
                </p>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setDialogoBusca(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wide bg-[#003366] hover:bg-[#002244] text-white shadow-xs transition cursor-pointer active:scale-95"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
