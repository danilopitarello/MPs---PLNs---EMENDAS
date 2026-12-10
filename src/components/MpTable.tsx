import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { MedidaProvisoria, SiopItem, MpRelatorioLegislativoInfo } from "../types";
import { StatusBadgeWithTooltip, obterDescricaoStatusBadge } from "./StatusBadgeWithTooltip";
import { ModalMarcadoresStatus } from "./ModalMarcadoresStatus";
import { GridNotasRodapeTabela } from "./GridNotasRodapeTabela";
import { gerarLinkLeiPromulgada, obterInfoMateriaSenado, obterDataPublicacao, obterLinkCongressoOficial, obterDescricaoSituacaoSenado } from "../utils/senadoUtils";
import { isMpTramitando, deveOcultarMp, obterDotacaoMp } from "../utils/filtroMpUtils";
import { localizarTermoNaMp } from "../utils/searchUtils";
import { useStatusMapping } from "../utils/statusMappingUtils";
import { formatarDataHoraExibicao } from "../utils/dateUtils";
import { obterSiglaOrgao, normalizarTipoCreditoPalavra } from "../utils/siglaOrgaoUtils";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { Tooltip } from "./Tooltip";
import { CongressIcon } from "./icons/CongressIcon";
import { 
  ChevronDown, 
  ChevronUp, 
  ExternalLink, 
  Building2, 
  Scale, 
  Search, 
  Filter, 
  CheckCircle, 
  AlertCircle, 
  AlertTriangle,
  Layers, 
  Info,
  Calendar,
  Hourglass,
  Sparkles,
  RefreshCw,
  Check,
  Table,
  X,
  BarChart3,
  FileText,
  FileSpreadsheet,
  ArrowUp,
  Equal,
  FileEdit,
  Clock,
  Percent,
  FileCode,
  MessageSquare,
  Eraser
} from "lucide-react";

interface MpTableProps {
  medidas: MedidaProvisoria[];
  onSelecionarMp: (mp: MedidaProvisoria) => void;
  valorTotal?: boolean;
  anoCorrente?: number;
  todosExpandidos?: boolean;
  busca?: string;
  setBusca?: (b: string) => void;
  filtroAtributo?: string;
  setFiltroAtributo?: (a: string) => void;
  filtroValorAtributo?: string;
  setFiltroValorAtributo?: (v: string) => void;
  filtroTotaisMp?: {
    id: string;
    rotulo: string;
    filtroFn: (m: MedidaProvisoria) => boolean;
  } | null;
  onLimparFiltroTotaisMp?: () => void;
  // Compatibilidade legada opcional
  filtroTipoCredito?: string;
  setFiltroTipoCredito?: (t: string) => void;
  filtroStatus?: string;
  setFiltroStatus?: (s: string) => void;
  filtroReabertura?: string;
  setFiltroReabertura?: (r: string) => void;
  onAbrirFontesConsultadas?: () => void;
  onAbrirDadosBrutos?: () => void;
  dataHoraConsulta?: string;
  dataArquivoBase?: string | Date | number | null;
  nomeUsuario?: string | null;
  onExportarHtmlReport?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onExportarExcel?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onExportarStatusPrazos?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onExportarWord?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onExportarCsv?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onExportarWhatsapp?: (medidasSelecionadas?: MedidaProvisoria[]) => void;
  onSelecionadasChange?: (medidasSelecionadas: MedidaProvisoria[]) => void;
  carregandoRelatoriosExterno?: boolean;
  onAtualizarBaseDados?: () => void;
  atualizandoBase?: boolean;
  onLimparTodosFiltros?: () => void;
  temFiltroExterno?: boolean;
  totalBaseMps?: number;
  expandida?: boolean;
  onToggleExpandida?: () => void;
}

export const MpTable: React.FC<MpTableProps> = ({ 
  medidas, 
  onSelecionarMp,
  valorTotal = false,
  anoCorrente,
  todosExpandidos,
  busca: buscaProp,
  setBusca: setBuscaProp,
  filtroAtributo: filtroAtributoProp,
  setFiltroAtributo: setFiltroAtributoProp,
  filtroValorAtributo: filtroValorAtributoProp,
  setFiltroValorAtributo: setFiltroValorAtributoProp,
  filtroTotaisMp,
  onLimparFiltroTotaisMp,
  filtroTipoCredito: filtroTipoCreditoProp,
  setFiltroTipoCredito: setFiltroTipoCreditoProp,
  filtroStatus: filtroStatusProp,
  setFiltroStatus: setFiltroStatusProp,
  filtroReabertura: filtroReaberturaProp,
  setFiltroReabertura: setFiltroReaberturaProp,
  onAbrirFontesConsultadas,
  onAbrirDadosBrutos,
  dataHoraConsulta,
  dataArquivoBase,
  nomeUsuario,
  onExportarHtmlReport,
  onExportarExcel,
  onExportarStatusPrazos,
  onExportarWord,
  onExportarCsv,
  onExportarWhatsapp,
  onSelecionadasChange,
  carregandoRelatoriosExterno = false,
  onAtualizarBaseDados,
  atualizandoBase = false,
  onLimparTodosFiltros,
  temFiltroExterno = false,
  totalBaseMps,
  expandida = true,
  onToggleExpandida,
}) => {
  const { obterCurto } = useStatusMapping();
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [expandidosSet, setExpandidosSet] = useState<Set<string>>(new Set());
  const [modalMarcadoresAberto, setModalMarcadoresAberto] = useState(false);
  const [avisoNenhumaSelecionada, setAvisoNenhumaSelecionada] = useState<string | null>(null);
  const [relatoriosSenadoMap, setRelatoriosSenadoMap] = useState<Record<string, MpRelatorioLegislativoInfo>>({});
  const [carregandoRelatoriosLocal, setCarregandoRelatoriosLocal] = useState(false);
  const carregandoRelatorios = carregandoRelatoriosExterno || carregandoRelatoriosLocal;
  const chavesConsultadasRef = useRef<Set<string>>(new Set());

  const dataHoraFormatada = useMemo(() => {
    return formatarDataHoraExibicao(dataHoraConsulta);
  }, [dataHoraConsulta]);

  useEffect(() => {
    if (todosExpandidos !== undefined) {
      if (todosExpandidos) {
        setExpandidosSet(new Set(medidas.map(m => m.id)));
      } else {
        setExpandidosSet(new Set());
        setExpandidoId(null);
      }
    }
  }, [todosExpandidos, medidas]);

  // Hidratação automática via API oficial do Senado Federal (último relatório legislativo, nota técnica e relator)
  useEffect(() => {
    if (!Array.isArray(medidas) || medidas.length === 0) return;

    const pendentesMap = new Map<string, { chave: string; numero: string; ano: number; codigoMateria?: string | number }>();
    for (const mp of medidas) {
      const anoMp = mp.anoOriginal || mp.ano;
      const numLimpo = String(mp.numero || "").replace(/\D/g, "");
      if (!numLimpo || !anoMp) continue;
      const chave = `${numLimpo}/${anoMp}`;
      if (chavesConsultadasRef.current.has(chave)) continue;
      if (mp.linkRelatorio && mp.linkNotaTecnica && mp.relator) {
        chavesConsultadasRef.current.add(chave);
        continue;
      }
      if (!pendentesMap.has(chave)) {
        const infoMat = obterInfoMateriaSenado(mp.numero, mp.ano);
        pendentesMap.set(chave, {
          chave,
          numero: numLimpo,
          ano: anoMp,
          codigoMateria: mp.codigoMateria || infoMat?.codigo
        });
      }
    }

    const pendentes = Array.from(pendentesMap.values());
    if (pendentes.length === 0) return;

    const controller = new AbortController();
    let ativo = true;
    setCarregandoRelatoriosLocal(true);

    (async () => {
      try {
        const resp = await fetch("/api/senado/mps-relatorios", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ materias: pendentes }),
          signal: controller.signal
        });
        if (!resp.ok) return;
        const json = await resp.json();
        if (ativo && json?.sucesso && json?.dados && typeof json.dados === "object") {
          for (const item of pendentes) {
            chavesConsultadasRef.current.add(item.chave);
          }
          setRelatoriosSenadoMap((prev) => ({ ...prev, ...json.dados }));
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          console.warn("[MpTable] Aviso ao consultar relatórios das MPs no Senado:", err);
        }
      } finally {
        if (ativo) setCarregandoRelatoriosLocal(false);
      }
    })();

    return () => {
      ativo = false;
      controller.abort();
    };
  }, [medidas]);

  const [buscaLocal, setBuscaLocal] = useState("");
  const [filtroAtributoLocal, setFiltroAtributoLocal] = useState("TODOS");
  const [filtroValorAtributoLocal, setFiltroValorAtributoLocal] = useState("TODOS");
  const [filtroTipoCreditoLocal, setFiltroTipoCreditoLocal] = useState("TODOS");
  const [filtroStatusLocal, setFiltroStatusLocal] = useState("TODOS");
  const [filtroReaberturaLocal, setFiltroReaberturaLocal] = useState("TODOS");

  const busca = buscaProp !== undefined ? buscaProp : buscaLocal;
  const setBusca = setBuscaProp !== undefined ? setBuscaProp : setBuscaLocal;

  const filtroAtributo = filtroAtributoProp !== undefined ? filtroAtributoProp : filtroAtributoLocal;
  const setFiltroAtributo = setFiltroAtributoProp !== undefined ? setFiltroAtributoProp : setFiltroAtributoLocal;

  const filtroValorAtributo = filtroValorAtributoProp !== undefined ? filtroValorAtributoProp : filtroValorAtributoLocal;
  const setFiltroValorAtributo = setFiltroValorAtributoProp !== undefined ? setFiltroValorAtributoProp : setFiltroValorAtributoLocal;
  
  const filtroTipoCredito = filtroTipoCreditoProp !== undefined ? filtroTipoCreditoProp : filtroTipoCreditoLocal;
  const setFiltroTipoCredito = setFiltroTipoCreditoProp !== undefined ? setFiltroTipoCreditoProp : setFiltroTipoCreditoLocal;

  const filtroStatus = filtroStatusProp !== undefined ? filtroStatusProp : filtroStatusLocal;
  const setFiltroStatus = setFiltroStatusProp !== undefined ? setFiltroStatusProp : setFiltroStatusLocal;

  const filtroReabertura = filtroReaberturaProp !== undefined ? filtroReaberturaProp : filtroReaberturaLocal;
  const setFiltroReabertura = setFiltroReaberturaProp !== undefined ? setFiltroReaberturaProp : setFiltroReaberturaLocal;

  const formatMilhoes = (valor: number) => {
    const milhoes = (valor || 0) / 1_000_000;
    return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatarMoeda = (valor: number) => {
    return (valor || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const calcularVencimentoInfo = (mp: MedidaProvisoria) => {
    let dataPubFormatada = mp.dataPublicacao && mp.dataPublicacao !== "DOU" && mp.dataPublicacao !== "N/D" ? mp.dataPublicacao : "";
    if (!dataPubFormatada) {
      dataPubFormatada = obterDataPublicacao(mp.numero, mp.ano) || "";
    }

    let dataVencFormatada = mp.dataVencimento && mp.dataVencimento !== "N/D" && !mp.dataVencimento.includes("120 dias") && mp.dataVencimento !== "A definir" ? mp.dataVencimento : "";
    let dataVencDate: Date | null = null;

    if (dataVencFormatada) {
      const p = dataVencFormatada.split("/");
      if (p.length === 3) {
        dataVencDate = new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
      }
    }

    if (!dataVencDate && dataPubFormatada && dataPubFormatada !== "N/D") {
      const p = dataPubFormatada.split("/");
      if (p.length === 3) {
        const d = new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
        if (!isNaN(d.getTime())) {
          d.setDate(d.getDate() + (mp.prazoProrrogado ? 120 : 60));
          dataVencDate = d;
          const dStr = String(d.getDate()).padStart(2, "0");
          const mStr = String(d.getMonth() + 1).padStart(2, "0");
          dataVencFormatada = `${dStr}/${mStr}/${d.getFullYear()}`;
        }
      }
    }

    let statusPrazo: "correndo" | "alerta" | "vencido" = "correndo";
    let diasRestantes: number | null = null;

    if (dataVencDate && !isNaN(dataVencDate.getTime())) {
      const hoje = new Date();
      const d1 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
      const d2 = new Date(dataVencDate.getFullYear(), dataVencDate.getMonth(), dataVencDate.getDate());
      const diffMs = d2.getTime() - d1.getTime();
      diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      
      if (diasRestantes < 0 || mp.fasePrazo === "Encerrado") {
        statusPrazo = "vencido";
      } else if (diasRestantes <= 15) {
        statusPrazo = "alerta";
      } else {
        statusPrazo = "correndo";
      }
    }

    const isPromulgada = Boolean(
      mp.isPromulgada || 
      mp.dataPromulgacao || 
      mp.normaPromulgada || 
      (mp.situacaoAtual && mp.situacaoAtual.toUpperCase().includes("TRANSFORMADA"))
    );

    let corAmpulheta = "text-blue-600";
    let corReciclagem = "text-blue-600";

    if (isPromulgada) {
      corAmpulheta = "text-slate-400";
      corReciclagem = "text-slate-400";
    } else if (statusPrazo === "vencido") {
      corAmpulheta = "text-slate-400";
      corReciclagem = "text-slate-400";
    } else if (statusPrazo === "alerta") {
      corAmpulheta = "text-red-900";
      corReciclagem = "text-red-900";
    } else {
      corAmpulheta = "text-blue-600";
      corReciclagem = "text-blue-600";
    }

    return {
      dataPubFormatada: dataPubFormatada || "N/D",
      dataVencFormatada: dataVencFormatada || "N/D",
      statusPrazo,
      diasRestantes,
      corAmpulheta,
      corReciclagem,
      isProrrogado: Boolean(mp.prazoProrrogado),
      isPromulgada
    };
  };

  const obterAvisoAcaoParlamentar = (mp: MedidaProvisoria, infoVenc: ReturnType<typeof calcularVencimentoInfo>) => {
    const sit = (mp.situacaoAtual || "").toUpperCase();
    const tramitando = isMpTramitando(mp);

    // 1. Período de apresentação de emendas (Ação: parlamentar pode propor emendas)
    const ehPeriodoEmendas = tramitando && (
      sit.includes("RECEBIMENTO DE EMENDAS") ||
      sit.includes("PRAZO PARA EMENDAS") ||
      sit.includes("APRESENTAÇÃO DE EMENDAS") ||
      sit.includes("ABERTO PRAZO") ||
      (sit.includes("EMENDA") && (sit.includes("PRAZO") || sit.includes("RECEBIMENTO")))
    );
    if (ehPeriodoEmendas) {
      return {
        tipo: "EMENDAS" as const,
        titulo: "Período de Apresentação de Emendas",
        descricao: "Prazo aberto para deputados e senadores apresentarem emendas à Medida Provisória.",
        icone: FileEdit,
        corTexto: "text-blue-600 hover:text-blue-700 bg-blue-50 border border-blue-200"
      };
    }

    // 2. Prestes a vencer (Ação: urgência de votação e risco de caducidade constitucional)
    const ehPrestesVencer = tramitando && (
      infoVenc.statusPrazo === "alerta" || 
      (infoVenc.diasRestantes !== null && infoVenc.diasRestantes > 0 && infoVenc.diasRestantes <= 20)
    );
    if (ehPrestesVencer) {
      const dias = infoVenc.diasRestantes !== null ? `${infoVenc.diasRestantes} dia(s)` : "poucos dias";
      return {
        tipo: "VENCENDO" as const,
        titulo: "Prestes a Vencer (Urgência Constitucional)",
        descricao: `Restam ${dias} para o término do prazo de vigência constitucional da MP no Congresso Nacional.`,
        icone: Clock,
        corTexto: "text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200"
      };
    }

    return null;
  };

  // Limpar texto tema para exibição concisa na coluna Finalidade
  const limparTextoTema = (texto?: string | null): string => {
    if (!texto) return "Não informado";
    let limpo = texto.trim();
    limpo = limpo.replace(/^(abre\s+)?cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");
    limpo = limpo.replace(/^abertura\s+de\s+cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");
    limpo = limpo.replace(/^(autoriza\s+a\s+abertura\s+de\s+)?cr[eé]ditos?\s+(extraordin[aá]rios?|suplementares|especiais)[\s\-\:\,]*/i, "");
    return limpo.trim() || texto.trim();
  };

  const getDotacaoExibir = (mp: MedidaProvisoria) => {
    return obterDotacaoMp(mp, valorTotal);
  };

  const getEmpenhadoExibir = (mp: MedidaProvisoria) => {
    if (valorTotal) {
      return mp.empenhadoAcumuladoTotal !== undefined ? mp.empenhadoAcumuladoTotal : (mp.empenhado || 0);
    }
    const dotacao = getDotacaoExibir(mp);
    const empBruto = mp.empenhado !== undefined ? mp.empenhado : 0;
    return Math.min(empBruto, dotacao);
  };

  const getPagoExibir = (mp: MedidaProvisoria) => {
    if (valorTotal) {
      return mp.pagoAcumuladoTotal !== undefined ? mp.pagoAcumuladoTotal : (mp.pago || 0);
    }
    return mp.pago !== undefined ? mp.pago : 0;
  };

  const alternarExpansao = (id: string) => {
    setExpandidosSet(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setExpandidoId(prev => (prev === id ? null : id));
  };

  // Filtragem dinâmica por palavra-chave e atributos
  const medidasFiltradas = useMemo(() => {
    return medidas.filter((m) => {
      // 0. As MPs que têm DOTAÇÃO menor que R$ 5,00 ou que venceram sem empenho não devem aparecer no resultado das consultas
      const dot = getDotacaoExibir(m);
      if (deveOcultarMp(m, dot) || dot < 5) {
        return false;
      }

      // 1. Busca por Palavra-Chave em todas as colunas
      if (busca && busca.trim() !== "") {
        const ocorrencias = localizarTermoNaMp(m, busca);
        if (ocorrencias.length === 0) {
          return false;
        }
      }

      // 2. Filtro por Atributo Dinâmico
      if (filtroAtributo && filtroAtributo !== "TODOS" && filtroValorAtributo && filtroValorAtributo !== "TODOS") {
        if (filtroAtributo === "tipoCredito") {
          if (m.tipoCredito !== filtroValorAtributo) return false;
        } else if (filtroAtributo === "situacaoAtual") {
          const status = (m.situacaoAtual || m.status || m.statusLegislativo || "Vigente").trim();
          if (status !== filtroValorAtributo.trim()) return false;
        } else if (filtroAtributo === "orgaosBeneficiados") {
          if (!(m.orgaosBeneficiados || []).includes(filtroValorAtributo)) return false;
        } else if (filtroAtributo === "anoOriginal") {
          const anoMp = String(m.anoOriginal || m.ano || anoCorrente);
          if (anoMp !== filtroValorAtributo) return false;
        } else if (filtroAtributo === "origemCredito") {
          if (m.origemCredito !== filtroValorAtributo) return false;
        } else if (filtroAtributo === "prazoProrrogado") {
          const querProrrogado = filtroValorAtributo.startsWith("Prorrogado");
          if (Boolean(m.prazoProrrogado) !== querProrrogado) return false;
        }
      }

      // 3. Filtros legados caso configurados
      if (filtroTipoCredito && filtroTipoCredito !== "TODOS") {
        const coincideTipo = 
          (filtroTipoCredito === "EXTRAORDINARIO" && (m.tipoCredito === "Extraordinário" || m.origemCredito.includes("Extraordinário"))) ||
          (filtroTipoCredito === "SUPLEMENTAR" && (m.tipoCredito === "Suplementar" || m.origemCredito.includes("Suplementar"))) ||
          (filtroTipoCredito === "ESPECIAL" && (m.tipoCredito === "Especial" || m.origemCredito.includes("Especial"))) ||
          (filtroTipoCredito === "REABERTURA" && (m.isReaberta || m.tipoCredito === "Reabertura Extraordinário"));
        if (!coincideTipo) return false;
      }

      if (filtroStatus && filtroStatus !== "TODOS") {
        const statusMp = (m.situacaoAtual || m.status || m.statusLegislativo || "").trim();
        if (statusMp !== filtroStatus.trim()) return false;
      }

      if (filtroTotaisMp && filtroTotaisMp.filtroFn) {
        if (!filtroTotaisMp.filtroFn(m)) return false;
      }

      return true;
    });
  }, [medidas, busca, filtroAtributo, filtroValorAtributo, filtroTipoCredito, filtroStatus, anoCorrente, filtroTotaisMp]);

  const temFiltroAtivo = Boolean(
    busca || 
    (filtroAtributo && filtroAtributo !== "TODOS" && filtroValorAtributo && filtroValorAtributo !== "TODOS") || 
    (filtroTipoCredito && filtroTipoCredito !== "TODOS") || 
    (filtroStatus && filtroStatus !== "TODOS") ||
    filtroTotaisMp
  );

  const temFiltroOuBusca = Boolean(temFiltroAtivo || temFiltroExterno);
  const totalBaseReferencia = Math.max(totalBaseMps || 0, medidas.length, medidasFiltradas.length);

  // Estado das caixas de seleção para relatórios (padrão: todas as MPs exibidas selecionadas)
  const [selecionadasIds, setSelecionadasIds] = useState<Set<string>>(() => new Set(medidasFiltradas.map(m => m.id)));
  const assinaturaIdsFiltradas = useMemo(
    () => medidasFiltradas.map(m => m.id).join("|"),
    [medidasFiltradas]
  );

  useEffect(() => {
    setSelecionadasIds(new Set(medidasFiltradas.map(m => m.id)));
  }, [assinaturaIdsFiltradas]);

  const medidasSelecionadas = useMemo(
    () => medidasFiltradas.filter(m => selecionadasIds.has(m.id)),
    [medidasFiltradas, selecionadasIds]
  );

  useEffect(() => {
    onSelecionadasChange?.(medidasSelecionadas);
  }, [medidasSelecionadas, onSelecionadasChange]);

  const todasSelecionadas = medidasFiltradas.length > 0 && medidasFiltradas.every(m => selecionadasIds.has(m.id));
  const algumasSelecionadas = medidasFiltradas.some(m => selecionadasIds.has(m.id));

  const toggleSelecionada = (id: string) => {
    setSelecionadasIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleTodasSelecionadas = () => {
    if (todasSelecionadas) {
      setSelecionadasIds(new Set());
    } else {
      setSelecionadasIds(new Set(medidasFiltradas.map(m => m.id)));
    }
  };

  const executarRelatorioComSelecionadas = (
    nomeRelatorio: string,
    callback?: (medidasSelecionadas: MedidaProvisoria[]) => void
  ) => {
    if (!callback) return;
    if (medidasSelecionadas.length === 0) {
      setAvisoNenhumaSelecionada(
        `Nenhuma Medida Provisória selecionada para gerar "${nomeRelatorio}". Marque pelo menos uma caixa de seleção à direita da tabela.`
      );
      return;
    }
    callback(medidasSelecionadas);
  };

  const handleLimparFiltrosTabela = () => {
    setBusca("");
    if (setFiltroAtributo) setFiltroAtributo("TODOS");
    if (setFiltroValorAtributo) setFiltroValorAtributo("TODOS");
    if (setFiltroTipoCredito) setFiltroTipoCredito("TODOS");
    if (setFiltroStatus) setFiltroStatus("TODOS");
    if (setFiltroReabertura) setFiltroReabertura("TODOS");
    if (onLimparFiltroTotaisMp) onLimparFiltroTotaisMp();
    if (onLimparTodosFiltros) onLimparTodosFiltros();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="w-full"
    >
      <div id="mp-table-container" className="bg-white border border-slate-200 rounded-xl shadow-omni-md overflow-hidden">
        {/* Barra Superior Compacta: Resultado da Consulta alinhado à contagem + Botões de ação/download + Seta de Retração/Expansão */}
        <div className={`bg-slate-50 ${expandida ? "border-b border-slate-200" : ""} px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700`}>
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <CongressIcon className="w-4 h-4 text-[#003366] shrink-0" />
              <span className="font-bold text-slate-800 whitespace-nowrap">Resultado da Consulta</span>
            </div>
            <span className="w-px h-3.5 bg-slate-300 shrink-0" aria-hidden="true" />
            <div className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
              {temFiltroOuBusca ? (
                <span>
                  <span>{medidasFiltradas.length}</span> de <span>{totalBaseReferencia}</span> MPs
                </span>
              ) : (
                <span>
                  <span>{medidasFiltradas.length}</span> medida(s) provisória(s)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            <div
              id="botoes-exportacao-tabela-mps"
              className="flex items-center gap-1"
              role="group"
              aria-label="Ações e exportação da tabela de Medidas Provisórias"
            >
              {/* Botão Limpar Filtros (replicado junto aos botões de download) */}
              <button
                id="btn-tabela-mp-limpar-filtros"
                type="button"
                onClick={handleLimparFiltrosTabela}
                disabled={!temFiltroOuBusca}
                className={`h-[26px] w-[26px] flex items-center justify-center rounded-md transition select-none shrink-0 border ${
                  temFiltroOuBusca
                    ? "bg-white hover:bg-slate-100 text-[#003366] border-[#003366] shadow-2xs hover:shadow-xs cursor-pointer active:scale-95"
                    : "bg-white text-slate-300 border-slate-200 cursor-not-allowed opacity-60"
                }`}
                title={temFiltroOuBusca ? "Limpar todos os filtros e busca" : "Nenhum filtro ativo"}
                aria-label="Limpar todos os filtros e busca"
              >
                <Eraser className="w-3 h-3 shrink-0" />
              </button>

              {/* Botão Atualizar Base (movido da área abaixo da tabela, apenas ícone) */}
              {onAtualizarBaseDados && (
                <button
                  id="btn-tabela-mp-atualizar-base"
                  type="button"
                  onClick={onAtualizarBaseDados}
                  disabled={atualizandoBase}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50 shrink-0"
                  title="Atualizar base de dados oficial de Medidas Provisórias (Senado Federal e SIOP)"
                  aria-label="Atualizar Base de Dados"
                >
                  <RefreshCw className={`w-3 h-3 text-amber-400 shrink-0 ${atualizandoBase ? "animate-spin" : ""}`} />
                </button>
              )}

              {/* Traço vertical separando Limpar/Atualizar dos botões de download */}
              {(onExportarCsv || onExportarExcel || onExportarHtmlReport || onExportarWhatsapp) && (
                <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />
              )}

              {/* Grupo 1: Dados Consolidados */}
              {onExportarCsv && (
                <button
                  id="btn-tabela-mp-dados-consolidados"
                  type="button"
                  onClick={() => executarRelatorioComSelecionadas("Dados Consolidados", onExportarCsv)}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#0F2942] hover:bg-[#0a1d30] text-white border border-[#0a1d30] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title={`Dados Consolidados (${medidasSelecionadas.length} selecionada${medidasSelecionadas.length === 1 ? "" : "s"})`}
                  aria-label="Dados Consolidados"
                >
                  <Layers className="w-3 h-3 shrink-0" />
                </button>
              )}

              {/* Traço vertical pequeno separando Dados Consolidados de % Empenhado + Relatório HTML */}
              {onExportarCsv && (onExportarExcel || onExportarHtmlReport) && (
                <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />
              )}

              {/* Grupo 2: % Empenhado (unificado 2 abas, vermelho escuro) e Relatório HTML */}
              {onExportarExcel && (
                <button
                  id="btn-tabela-mp-percentual-empenhado"
                  type="button"
                  onClick={() => executarRelatorioComSelecionadas("% Empenhado", onExportarExcel)}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#7F1D1D] hover:bg-[#631515] text-white border border-[#5c1414] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title={`% Empenhado (${medidasSelecionadas.length} selecionada${medidasSelecionadas.length === 1 ? "" : "s"})`}
                  aria-label="% Empenhado"
                >
                  <Percent className="w-3 h-3 shrink-0" />
                </button>
              )}

              {onExportarHtmlReport && (
                <button
                  id="btn-tabela-mp-relatorio-html"
                  type="button"
                  onClick={() => executarRelatorioComSelecionadas("Relatório HTML", onExportarHtmlReport)}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title={`Relatório HTML (${medidasSelecionadas.length} selecionada${medidasSelecionadas.length === 1 ? "" : "s"})`}
                  aria-label="Relatório HTML"
                >
                  <FileCode className="w-3 h-3 shrink-0" />
                </button>
              )}

              {/* Traço vertical pequeno separando Mensagem WhatsApp */}
              {onExportarWhatsapp && (onExportarCsv || onExportarExcel || onExportarHtmlReport) && (
                <span className="w-px h-3.5 bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />
              )}

              {/* Grupo 3: Mensagem WhatsApp */}
              {onExportarWhatsapp && (
                <button
                  id="btn-tabela-mp-mensagem-whatsapp"
                  type="button"
                  onClick={() => executarRelatorioComSelecionadas("Mensagem WhatsApp", onExportarWhatsapp)}
                  className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition cursor-pointer select-none bg-[#064E3B] hover:bg-[#043a2c] text-white border border-[#043a2c] shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title={`Mensagem WhatsApp (${medidasSelecionadas.length} selecionada${medidasSelecionadas.length === 1 ? "" : "s"})`}
                  aria-label="Mensagem WhatsApp"
                >
                  <MessageSquare className="w-3 h-3 shrink-0" />
                </button>
              )}
            </div>

            {/* Seta de Retração / Expansão do Grid da Tabela à direita do botão WhatsApp */}
            {onToggleExpandida && (
              <button
                id="btn-seta-expandir-retrair-tabela-mps"
                type="button"
                onClick={onToggleExpandida}
                className="h-[26px] w-[26px] flex items-center justify-center rounded-md bg-white hover:bg-slate-100 border border-slate-300 hover:border-[#003366] text-slate-600 hover:text-[#003366] transition cursor-pointer shadow-2xs active:scale-95 shrink-0 ml-0.5"
                title={expandida ? "Retrair Tabela de Resultados" : "Expandir Tabela de Resultados"}
                aria-label={expandida ? "Retrair Tabela de Resultados" : "Expandir Tabela de Resultados"}
                aria-expanded={expandida}
              >
                {expandida ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
        
        {expandida && (
        <>
        {/* Tabela Principal Consolidada - Geometric Grid com Navegação por Proximidade das Bordas */}
        <EdgeScrollTableContainer
          id="grid-scroll-container"
          className="no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          hideOverflowHint
        >
        <table id="tabela-consolidada-mps" className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244]">
              <th className="py-2.5 px-1 text-center whitespace-nowrap w-8 min-w-[32px] max-w-[36px]" title="Atenção: Prazo de vencimento constitucional a menos de 2 semanas">⚠️</th>
              <th className="py-2.5 px-2 text-left whitespace-nowrap min-w-[105px] max-w-[140px]">MP de Crédito</th>
              <th className="py-2.5 px-1 text-center whitespace-nowrap min-w-[80px] max-w-[95px]">Datas</th>
              <th className="py-2.5 px-1 text-center whitespace-nowrap w-[138px] min-w-[136px] max-w-[144px]">
                <button
                  type="button"
                  onClick={() => setModalMarcadoresAberto(true)}
                  className="inline-flex items-center justify-center gap-1 hover:text-cyan-200 transition cursor-pointer text-white font-bold mx-auto group"
                  title="Clique para ver a lista gravada de marcadores, cores e ícones das situações no processo legislativo"
                >
                  <span>Status</span>
                  <Info className="w-3 h-3 text-cyan-300 group-hover:text-white shrink-0" />
                </button>
              </th>
              <th className="py-2.5 px-1.5 text-center whitespace-nowrap min-w-[118px] max-w-[146px]">Relatórios</th>
              <th className="py-2.5 px-1.5 text-center whitespace-nowrap min-w-[90px] max-w-[105px]">Dotação</th>
              <th className="py-2.5 px-1.5 text-center whitespace-nowrap min-w-[125px] max-w-[142px]">Empenhado</th>
              <th className="py-2.5 px-1.5 text-left whitespace-nowrap min-w-[135px] max-w-[155px]">Por órgão</th>
              <th className="py-2.5 px-1 text-center whitespace-nowrap min-w-[36px] w-9">Card</th>
              <th className="py-2.5 px-1 text-center whitespace-nowrap w-7">#</th>
              <th className="py-2.5 px-2 text-center whitespace-nowrap w-9 min-w-[36px] max-w-[44px]">
                <label
                  className="flex items-center justify-center cursor-pointer select-none"
                  title={todasSelecionadas ? "Desmarcar todas as MPs" : "Selecionar todas as MPs"}
                >
                  <input
                    id="checkbox-selecionar-todas-mps"
                    type="checkbox"
                    checked={todasSelecionadas}
                    ref={(input) => {
                      if (input) input.indeterminate = algumasSelecionadas && !todasSelecionadas;
                    }}
                    onChange={toggleTodasSelecionadas}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-sky-400 focus:ring-sky-400 cursor-pointer accent-sky-500"
                    aria-label="Selecionar ou desmarcar todas as MPs"
                  />
                </label>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {medidasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-slate-500">
                  Nenhuma Medida Provisória de crédito encontrada para os critérios selecionados.
                </td>
              </tr>
            ) : (
              medidasFiltradas.map((mp, index) => {
                const isExpandido = expandidosSet.has(mp.id) || expandidoId === mp.id;
                const isEven = index % 2 === 0;
                const infoVenc = calcularVencimentoInfo(mp);
                const infoMat = obterInfoMateriaSenado(mp.numero, mp.ano);
                const anoMp = mp.anoOriginal || mp.ano;
                const tipoPalavra = normalizarTipoCreditoPalavra(mp.tipoCredito, mp.origemCredito);
                const dotacao = getDotacaoExibir(mp);
                const empenhado = getEmpenhadoExibir(mp);
                const pago = getPagoExibir(mp);
                const perc = dotacao > 0 ? Math.min(100, (empenhado / dotacao) * 100) : 0;
                const percReal = dotacao > 0 ? (empenhado / dotacao) * 100 : 0;
                const percPagoReal = dotacao > 0 ? (pago / dotacao) * 100 : 0;

                // Dados oficiais de Relatório Legislativo, Nota Técnica e Relatoria no Senado
                const chaveMpSenado = `${String(mp.numero || "").replace(/\D/g, "")}/${anoMp}`;
                const relInfo = relatoriosSenadoMap[chaveMpSenado];
                const linkRelatorio = mp.linkRelatorio || relInfo?.linkRelatorio;
                const descricaoRelatorio = mp.descricaoRelatorio || relInfo?.descricaoRelatorio || "Último Relatório Legislativo";
                const dataRelatorio = mp.dataRelatorio || relInfo?.dataRelatorio;
                const linkNotaTecnica = mp.linkNotaTecnica || relInfo?.linkNotaTecnica;
                const descricaoNotaTecnica = mp.descricaoNotaTecnica || relInfo?.descricaoNotaTecnica || "Nota Técnica da Consultoria Legislativa";
                const dataNotaTecnica = mp.dataNotaTecnica || relInfo?.dataNotaTecnica;
                const autoriaNotaTecnica = mp.autoriaNotaTecnica || relInfo?.autoriaNotaTecnica;
                const relatorNome = relInfo?.relator || mp.relator || mp.relatoriaAtual?.nomeParlamentar || infoMat?.relator;
                const relatorPartidoUf = relInfo?.relatorPartidoUf || mp.relatorPartidoUf;

                // Datas
                const dataPub = infoVenc.dataPubFormatada || mp.dataPublicacao || "";
                const foiPromulgada = Boolean(
                  mp.isPromulgada || 
                  infoMat?.promulgada || 
                  (mp.situacaoAtual && mp.situacaoAtual.toUpperCase().includes("TRANSFORMADA")) ||
                  (infoMat?.situacaoAtual && infoMat.situacaoAtual.toUpperCase().includes("TRANSFORMADA")) ||
                  (mp.normaPromulgada && mp.normaPromulgada.trim().length > 0) ||
                  (infoMat?.normaPromulgada && infoMat.normaPromulgada.trim().length > 0)
                );
                const nomeNorma = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || infoMat?.normaPromulgada || infoMat?.normaGerada || "Lei Ordinária";
                const dataProm = mp.dataPromulgacao || infoMat?.dataPromulgacao;
                const linkLei = foiPromulgada ? gerarLinkLeiPromulgada(nomeNorma, dataProm, mp.ano, mp.numero) : null;
                
                const pEmendas = mp.prazoEmendas || 
                  (infoMat as any)?.prazoEmendas ||
                  ((mp.prazos || (infoMat as any)?.prazos || []).find((p: any) => /emenda/i.test(p.descricaoTipoPrazo || p.tipoPrazo || '')));
                const prazoEmendas = pEmendas?.dataFimPrazo;

                // Status para regra de exibição de emendas
                const descStatusNorm = (obterDescricaoStatusBadge(mp) || mp.situacaoAtual || mp.status_descricao || "")
                  .toUpperCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '');
                const isAguardandoEmendas = descStatusNorm.includes("RECEBIMENTO DE EMENDAS");

                // Detalhamento de órgãos beneficiados com mini barras
                const orgaos = (mp.orgaosBeneficiados && mp.orgaosBeneficiados.length > 0)
                  ? mp.orgaosBeneficiados
                  : ((mp.linhasSiop || []).map(l => l.descricaoorgao).filter(Boolean) as string[]);
                const orgaosUnicos: string[] = Array.from(new Set(orgaos));

                const mapaOrgaosDet: Record<string, { nome: string; dotacao: number; empenhado: number }> = {};
                if (Array.isArray(mp.linhasSiop) && mp.linhasSiop.length > 0) {
                  mp.linhasSiop.forEach(l => {
                    const nome = l.descricaoorgao || (l.orgao ? `Órgão ${l.orgao}` : "Órgão Não Identificado");
                    if (!mapaOrgaosDet[nome]) {
                      mapaOrgaosDet[nome] = { nome, dotacao: 0, empenhado: 0 };
                    }
                    mapaOrgaosDet[nome].dotacao += (l.dotacaoatual || 0);
                    mapaOrgaosDet[nome].empenhado += (l.empenhado || 0);
                  });
                } else if (orgaosUnicos.length > 0) {
                  const qtd = orgaosUnicos.length;
                  orgaosUnicos.forEach((org: string) => {
                    mapaOrgaosDet[org] = {
                      nome: org,
                      dotacao: dotacao / qtd,
                      empenhado: empenhado / qtd,
                    };
                  });
                } else {
                  mapaOrgaosDet["UNIÃO"] = { nome: "Governo Federal / União", dotacao, empenhado };
                }

                const orgaosListados = Object.values(mapaOrgaosDet)
                  .sort((a, b) => b.empenhado - a.empenhado || b.dotacao - a.dotacao)
                  .slice(0, 4)
                  .map(item => {
                    const percOrg = item.dotacao > 0 ? (item.empenhado / item.dotacao) * 100 : 0;
                    return {
                      nome: item.nome,
                      sigla: obterSiglaOrgao(item.nome),
                      dotacao: item.dotacao,
                      empenhado: item.empenhado,
                      perc: percOrg,
                    };
                  });

                const avisoAcao = obterAvisoAcaoParlamentar(mp, infoVenc);
                const emAlertaVencimento = infoVenc.statusPrazo === "alerta" || (infoVenc.diasRestantes !== null && infoVenc.diasRestantes <= 15 && infoVenc.diasRestantes >= 0 && !infoVenc.isPromulgada);

                return (
                  <React.Fragment key={mp.id}>
                    {/* Linha Principal da MP - Layout replicado do relatório HTML */}
                    <tr 
                      id={`tr-mp-${mp.numero.replace('.', '-')}-${mp.ano}`}
                      className={`transition-colors border-b border-slate-200 ${
                        isExpandido ? "bg-blue-50/60" : isEven ? "bg-white hover:bg-blue-50/40" : "bg-slate-50/50 hover:bg-blue-50/40"
                      }`}
                    >
                      {/* 1. Alerta / Atenção */}
                      <td className="py-2 px-1 text-center align-middle w-8 min-w-[32px] max-w-[36px]">
                        {avisoAcao || emAlertaVencimento ? (
                          <Tooltip
                            content={
                              <div className="text-xs space-y-1 text-slate-800">
                                <div className="font-bold border-b border-slate-200 pb-1 text-slate-900">
                                  {avisoAcao ? avisoAcao.titulo : `Atenção: Vencimento Constitucional Próximo`}
                                </div>
                                <p className="text-[11px] leading-snug font-normal text-slate-600">
                                  {avisoAcao ? avisoAcao.descricao : `Restam ${infoVenc.diasRestantes} dias para o término do prazo constitucional (${infoVenc.dataVencFormatada}).`}
                                </p>
                              </div>
                            }
                            position="right"
                            widthClass="w-64"
                          >
                            <span 
                              className="inline-flex items-center justify-center text-amber-500 hover:text-amber-600 cursor-help p-0.5"
                              title={avisoAcao ? avisoAcao.titulo : "Prazo constitucional a menos de 15 dias"}
                            >
                              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                            </span>
                          </Tooltip>
                        ) : (
                          <span className="text-slate-300 text-xs select-none">-</span>
                        )}
                      </td>

                      {/* 2. MP de Crédito */}
                      <td className="py-2 px-2 font-semibold text-slate-900 align-middle text-left whitespace-nowrap min-w-[105px] max-w-[140px]">
                        <div className="flex flex-col items-start justify-center gap-0.5">
                          <div className="flex items-center justify-start gap-1 flex-wrap">
                            <Tooltip
                              content={
                                <div className="w-full min-w-0 box-border text-left space-y-2 text-slate-700">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#003366] border-b border-slate-200 pb-1.5">
                                    <FileText className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                                    <span>MP {mp.numero}/{anoMp} — Ementa Oficial</span>
                                  </div>
                                  <div className="text-xs text-slate-800 leading-relaxed font-normal break-words bg-slate-50 p-2.5 rounded-md border border-slate-200 shadow-2xs">
                                    {mp.ementa || infoMat?.ementa || "Ementa oficial não disponível."}
                                  </div>
                                  {mp.apelido && (
                                    <div className="text-[10px] text-slate-500 font-medium pt-0.5">
                                      Tema: <span className="text-slate-800 font-semibold">{mp.apelido}</span>
                                    </div>
                                  )}
                                </div>
                              }
                              position="top"
                              widthClass="w-80 sm:w-[380px]"
                              variant="light"
                            >
                              <span 
                                className="text-[13.5px] sm:text-sm font-black text-slate-900 cursor-help hover:text-[#003366] transition-colors underline decoration-dotted decoration-slate-400 hover:decoration-[#003366] underline-offset-4 tracking-tight leading-none"
                              >
                                MP {mp.numero}/{anoMp}
                              </span>
                            </Tooltip>
                            {mp.isReaberta && (
                              <span className="text-[8px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-1 py-[0.5px] rounded shadow-2xs" title="Saldo reaberto no exercício">
                                Reaberta
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center justify-start gap-1 text-[9px] font-semibold">
                            <a 
                              href={mp.linkPlanalto} 
                              target="_blank" 
                              rel="noreferrer noopener" 
                              className="text-blue-700 hover:underline"
                            >
                              Planalto ↗
                            </a>
                            <span className="text-slate-300">•</span>
                            <a 
                              href={obterLinkCongressoOficial(mp.linkCongresso, mp.numero, mp.ano)} 
                              target="_blank" 
                              rel="noreferrer noopener" 
                              className="text-emerald-700 hover:underline"
                            >
                              Congresso ↗
                            </a>
                          </div>

                          <div className="flex items-center justify-start mt-0.5">
                            <span 
                              className="font-black px-1.5 py-[0.5px] rounded border uppercase tracking-tight bg-white text-[#14532D] border-[#14532D] shadow-2xs" 
                              style={{ fontSize: "6.5px", lineHeight: "1.1" }}
                              title={`Tipo de Crédito: ${tipoPalavra}`}
                            >
                              {tipoPalavra}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 3. Datas */}
                      <td className="py-2 px-1 text-center align-middle whitespace-nowrap min-w-[80px] max-w-[95px]">
                        <div className="flex flex-col items-center justify-center gap-0.5 w-full text-center">
                          <span className="text-[9.5px] text-slate-600 flex items-center justify-center gap-1 font-medium" title={`Data de Publicação no DOU: ${dataPub || 'N/D'}`}>
                            <span className="text-slate-400">🗓</span> {dataPub || "N/D"}
                          </span>
                          <span 
                            className={`text-[9.5px] ${infoVenc.statusPrazo === 'alerta' ? 'text-amber-700 font-bold' : 'text-slate-700 font-medium'} flex items-center justify-center gap-1`} 
                            title={infoVenc.isProrrogado ? `Prazo prorrogado por mais 60 dias (total 120 dias): ${infoVenc.dataVencFormatada}` : `Prazo constitucional de deliberação: ${infoVenc.dataVencFormatada}`}
                          >
                            <span className={infoVenc.statusPrazo === 'alerta' ? 'text-amber-600' : 'text-slate-500'}>⌛</span> {infoVenc.dataVencFormatada || "N/D"}
                            {infoVenc.isProrrogado && <span className="inline-flex items-center text-sky-600 font-bold" title="Prazo prorrogado">🔄</span>}
                          </span>
                          {prazoEmendas && isAguardandoEmendas && (
                            <span className="text-[8.5px] text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded flex items-center justify-center gap-0.5 cursor-help" title={`Prazo para emendas: até ${prazoEmendas}`}>
                              <span className="text-amber-600">📝</span> {prazoEmendas}
                            </span>
                          )}
                          {linkLei ? (
                            <a href={linkLei} target="_blank" rel="noreferrer noopener" className="text-[9.5px] font-bold text-emerald-700 hover:underline flex items-center justify-center gap-0.5" title={`Convertida em Lei (${nomeNorma}): ${dataProm || 'Promulgada'}`}>
                              ✓ {dataProm || "Promulgada"} ↗
                            </a>
                          ) : foiPromulgada ? (
                            <span className="text-[9.5px] font-semibold text-emerald-700 flex items-center justify-center gap-0.5" title="Convertida em Lei">✓ {dataProm || "Promulgada"}</span>
                          ) : null}
                        </div>
                      </td>

                      {/* 4. Status */}
                      <td className="py-2 px-1 text-center align-middle w-[138px] min-w-[136px] max-w-[144px]">
                        <div className="flex items-center justify-center w-full">
                          <StatusBadgeWithTooltip mp={mp} compact />
                        </div>
                      </td>

                      {/* 5. Relatórios (Último Relatório Legislativo + Nota Técnica da Consultoria Legislativa + Nome do Relator abaixo, quando houver) */}
                      <td className="py-2 px-1.5 text-center align-middle whitespace-nowrap min-w-[118px] max-w-[146px]">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <div className="flex items-center justify-center gap-2">
                            {/* Ícone 1: Último Relatório Legislativo */}
                            {linkRelatorio ? (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left space-y-1">
                                    <div className="font-bold text-purple-900 border-b border-slate-200 pb-0.5">
                                      {descricaoRelatorio}
                                    </div>
                                    <p className="text-[11px] text-slate-600 leading-snug">
                                      {relatorNome ? `Relator: ${relatorNome}${relatorPartidoUf ? ` (${relatorPartidoUf})` : ""}. ` : ""}
                                      {dataRelatorio ? `Publicado em ${dataRelatorio}. ` : ""}
                                      Clique para abrir o último relatório legislativo oficial.
                                    </p>
                                  </div>
                                }
                                position="top"
                                widthClass="w-56"
                                variant="light"
                              >
                                <a
                                  href={linkRelatorio}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  className="p-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 shadow-2xs hover:shadow-xs transition inline-flex items-center justify-center cursor-pointer"
                                  title={`Abrir ${descricaoRelatorio}`}
                                >
                                  <FileEdit className="w-3.5 h-3.5 text-purple-700" />
                                </a>
                              </Tooltip>
                            ) : (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left text-slate-600">
                                    {carregandoRelatorios && !relInfo
                                      ? "Consultando relatórios legislativos no Senado Federal..."
                                      : "Relatório legislativo ainda não protocolado para esta MP."}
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

                            {/* Ícone 2: Nota Técnica da Consultoria Legislativa */}
                            {linkNotaTecnica ? (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left space-y-1">
                                    <div className="font-bold text-[#003366] border-b border-slate-200 pb-0.5">
                                      {descricaoNotaTecnica}
                                    </div>
                                    <p className="text-[11px] text-slate-600 leading-snug">
                                      {autoriaNotaTecnica ? `Consultoria (${autoriaNotaTecnica}). ` : "Consultoria Legislativa. "}
                                      {dataNotaTecnica ? `Publicada em ${dataNotaTecnica}. ` : ""}
                                      Clique para abrir a Nota Técnica oficial.
                                    </p>
                                  </div>
                                }
                                position="top"
                                widthClass="w-56"
                                variant="light"
                              >
                                <a
                                  href={linkNotaTecnica}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  className="p-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs hover:shadow-xs transition inline-flex items-center justify-center cursor-pointer"
                                  title="Abrir Nota Técnica da Consultoria Legislativa"
                                >
                                  <FileText className="w-3.5 h-3.5 text-blue-700" />
                                </a>
                              </Tooltip>
                            ) : (
                              <Tooltip
                                content={
                                  <div className="text-xs text-left text-slate-600">
                                    {carregandoRelatorios && !relInfo
                                      ? "Consultando Nota Técnica no Senado Federal..."
                                      : "Nota Técnica da Consultoria Legislativa não publicada para esta MP."}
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

                          {/* Nome do Relator abaixo dos ícones, quando houver */}
                          {relatorNome && (
                            <div className="flex flex-col items-center justify-center max-w-[138px]">
                              <span
                                className="text-[9.5px] font-bold text-slate-800 truncate max-w-[134px] leading-tight"
                                title={`Relator: ${relatorNome}${relatorPartidoUf ? ` (${relatorPartidoUf})` : ""}`}
                              >
                                {relatorNome}
                              </span>
                              {relatorPartidoUf && (
                                <span className="text-[8.5px] font-medium text-slate-500 font-mono leading-tight">
                                  {relatorPartidoUf}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 6. Dotação (Mesma fonte, estilo e tamanho do número e ano das MPs) */}
                      <td className="py-2 px-1.5 text-center tracking-tight min-w-[90px] max-w-[105px] align-middle">
                        <div className="flex flex-col items-center justify-center">
                          <div className="text-[13.5px] sm:text-sm font-black text-slate-900 tracking-tight leading-none whitespace-nowrap">
                            R$ {formatMilhoes(dotacao)} mi
                          </div>
                        </div>
                      </td>

                      {/* 7. Empenhado (Largura reduzida, compacto e em negrito) */}
                      <td className="py-2 px-1.5 text-center min-w-[125px] max-w-[142px] align-middle">
                        <div className="space-y-1 mx-auto max-w-[132px]">
                          <div className="flex items-center justify-between gap-1">
                            <div className="text-left">
                              <div className="text-[11px] sm:text-[11.5px] font-bold text-slate-900 tracking-tight leading-none whitespace-nowrap">
                                R$ {formatMilhoes(empenhado)} mi
                              </div>
                            </div>
                            <span className="text-[9px] font-bold text-amber-900 px-1 py-0.5 rounded bg-amber-50 border border-amber-200 shrink-0" title={`${percReal.toFixed(2)}%`}>
                              {percReal.toFixed(1)}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className="bg-amber-500 h-full rounded-full transition-all duration-300" 
                              style={{ width: `${Math.min(100, Math.max(0, perc))}%` }} 
                            />
                          </div>
                        </div>
                      </td>

                      {/* 8. Por órgão */}
                      <td className="py-1.5 px-1.5 align-middle text-left min-w-[135px] max-w-[155px]">
                        <div className="flex flex-col gap-0.5 w-full justify-center">
                          {orgaosListados.length > 0 ? (
                            orgaosListados.map((org, i) => (
                              <div key={i} className="flex items-center gap-1.5 w-full py-[1px]" title={`${org.nome}: Dotação R$ ${formatMilhoes(org.dotacao)} mi | Empenhado R$ ${formatMilhoes(org.empenhado)} mi (${org.perc.toFixed(1)}%)`}>
                                <span className="text-[7.5px] font-bold bg-slate-100 border border-slate-300 text-slate-700 px-1 py-[0.5px] rounded leading-tight shrink-0 min-w-[32px] text-center" title={org.nome}>
                                  {org.sigla}
                                </span>
                                <div className="flex-1 min-w-[65px] max-w-[105px]">
                                  <div className="flex items-center justify-between gap-1 text-[8px] leading-none mb-0.5">
                                    <span className="font-bold text-slate-800 font-mono">R$ {formatMilhoes(org.empenhado)} mi</span>
                                    <span className="font-bold text-amber-900 bg-amber-50 border border-amber-200 px-0.5 rounded text-[7px] shrink-0 font-mono">{org.perc.toFixed(0)}%</span>
                                  </div>
                                  <div className="w-full bg-slate-200 rounded-full h-1 overflow-hidden">
                                    <div className="bg-amber-500 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, Math.max(0, org.perc))}%` }} />
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <span className="text-[8px] text-slate-400 italic">Sem dados</span>
                          )}
                        </div>
                      </td>

                      {/* 9. Card */}
                      <td className="py-2 px-1 text-center min-w-[36px] w-9 align-middle">
                        <div className="flex items-center justify-center w-full">
                          <button 
                            type="button"
                            id={`btn-card-mp-${mp.numero.replace(/\D/g, '')}`}
                            onClick={() => onSelecionarMp(mp)}
                            className="p-1.5 text-slate-500 hover:text-[#003366] hover:bg-slate-100 rounded-md transition cursor-pointer inline-flex items-center justify-center group"
                            title={`Visualizar card e gráficos da MP ${mp.numero}`}
                          >
                            <BarChart3 className="w-4 h-4 transition-transform group-hover:scale-110 text-slate-600" />
                          </button>
                        </div>
                      </td>

                      {/* 10. # (Expansor) */}
                      <td className="py-2 px-1 w-7 text-center align-middle">
                        <button 
                          type="button"
                          id={`btn-expandir-mp-${mp.numero.replace(/\D/g, '')}`}
                          onClick={() => alternarExpansao(mp.id)}
                          className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-[#003366] transition inline-flex items-center justify-center cursor-pointer" 
                          title="Ver planos orçamentários da dotação"
                        >
                          <span className="text-[10px] font-bold">
                            {isExpandido ? "▲" : "▼"}
                          </span>
                        </button>
                      </td>

                      {/* 11. Caixa de seleção da MP para inclusão em relatórios */}
                      <td className="py-2 px-2 text-center w-9 min-w-[36px] max-w-[44px] align-middle">
                        <div className="flex items-center justify-center w-full">
                          <input
                            id={`checkbox-selecionar-mp-${mp.numero.replace(/\D/g, '')}-${anoMp}`}
                            type="checkbox"
                            checked={selecionadasIds.has(mp.id)}
                            onChange={() => toggleSelecionada(mp.id)}
                            className="w-4 h-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366] cursor-pointer accent-[#003366]"
                            title={`Selecionar MP ${mp.numero}/${anoMp} para relatórios`}
                            aria-label={`Selecionar MP ${mp.numero}/${anoMp} para relatórios`}
                          />
                        </div>
                      </td>
                    </tr>

                    {/* Linha Expansível com Sub-Tabela de Planos Orçamentários */}
                    {isExpandido && (
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <td colSpan={11} className="p-3 sm:p-4">
                          <div className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs">
                            
                            {/* Card Especial de Reconciliação Constitucional para MPs Reabertas (Art. 167, § 2º da CF) */}
                            {mp.isReaberta && (
                              <div className="mb-4 p-3.5 bg-gradient-to-r from-amber-50 to-orange-50/50 border border-amber-200 rounded-lg">
                                <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-amber-200/80">
                                  <div className="flex items-center gap-2">
                                    <Scale className="w-4 h-4 text-amber-800" />
                                    <span className="font-bold text-xs text-amber-900 uppercase tracking-wide">
                                      Demonstrativo de Reabertura Constitucional (Art. 167, § 2º da CF)
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded">
                                    100% Conciliada • Divergência R$ 0,00
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-2">
                                  <div className="bg-white p-2.5 rounded border border-amber-200 shadow-2xs">
                                    <div className="text-[10px] font-bold uppercase text-slate-500">1. Dotação Total Original</div>
                                    <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                                      R$ {formatMilhoes(mp.dotacaoTotalOriginal)} mi
                                    </div>
                                    <div className="text-[9.5px] text-slate-500">Aprovada em {mp.anoOriginal || mp.ano - 1}</div>
                                  </div>

                                  <div className="bg-white p-2.5 rounded border border-amber-200 shadow-2xs">
                                    <div className="text-[10px] font-bold uppercase text-slate-500">2. Empenhado Ano Anterior</div>
                                    <div className="text-sm sm:text-base font-extrabold text-slate-700 mt-0.5">
                                      R$ {formatMilhoes(mp.empenhadoAnoAnterior || 0)} mi
                                    </div>
                                    <div className="text-[9.5px] text-slate-500">Exercício {mp.anoOriginal || mp.ano - 1}</div>
                                  </div>

                                  <div className="bg-white p-2.5 rounded border border-amber-300 shadow-2xs ring-1 ring-amber-200">
                                    <div className="text-[10px] font-bold uppercase text-amber-800">3. Dotação Remanescente</div>
                                    <div className="text-sm sm:text-base font-extrabold text-amber-900 mt-0.5">
                                      R$ {formatMilhoes(mp.dotacaoReabertaAnoSeguinte || mp.dotacaoAnoConsultado)} mi
                                    </div>
                                    <div className="text-[9.5px] text-amber-700">Saldo Reaberto em {anoCorrente || mp.ano}</div>
                                  </div>

                                  <div className="bg-white p-2.5 rounded border border-emerald-300 shadow-2xs ring-1 ring-emerald-200">
                                    <div className="text-[10px] font-bold uppercase text-emerald-800">4. Empenhado no Ano</div>
                                    <div className="text-sm sm:text-base font-extrabold text-emerald-700 mt-0.5">
                                      R$ {formatMilhoes(mp.empenhado || 0)} mi
                                    </div>
                                    <div className="text-[9.5px] text-emerald-600">Exercício {anoCorrente || mp.ano}</div>
                                  </div>
                                </div>

                                <div className="text-[11px] text-amber-900 leading-relaxed mt-2 pt-2 border-t border-amber-200/60 flex items-center justify-between flex-wrap gap-2">
                                  <span>
                                    <strong>Equação Constitucional:</strong> Dotação Original (R$ {formatMilhoes(mp.dotacaoTotalOriginal)}) = Empenhado Anterior (R$ {formatMilhoes(mp.empenhadoAnoAnterior || 0)}) + Saldo Reaberto (R$ {formatMilhoes(mp.dotacaoReabertaAnoSeguinte || mp.dotacaoAnoConsultado)}).
                                  </span>
                                  <span className="font-semibold text-emerald-700">
                                    Execução no Ano: {((mp.percentualEmpenhado || 0)).toFixed(1)}% do Saldo
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between mb-2">
                              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                <Layers className="w-3.5 h-3.5 text-[#003366]" />
                                <span>Detalhamento por Linha Orçamentária e Plano Interno</span>
                              </h4>
                              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                                <span>{mp.cruzamentoIA.metodoIdentificacao}</span>
                              </div>
                            </div>

                            {/* Sub-tabela de Planos Orçamentários */}
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-[11px] border-collapse">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold uppercase text-[10px]">
                                    <th className="py-2 px-2.5">Órgão / UO</th>
                                    <th className="py-2 px-2.5">Ação / Título</th>
                                    <th className="py-2 px-2.5">Plano Orçamentário (PO / PI)</th>
                                    <th className="py-2 px-2.5 text-right">Dotação Inicial</th>
                                    <th className="py-2 px-2.5 text-right">Dotação Atual</th>
                                    <th className="py-2 px-2.5 text-right">Empenhado</th>
                                    <th className="py-2 px-2.5 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {(mp.linhasSiop || []).map((linha, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="py-2 px-2.5 font-medium text-slate-800">
                                        <div className="truncate max-w-[180px]" title={linha.descricaoorgao}>{linha.descricaoorgao}</div>
                                        <div className="text-[10px] text-slate-500 truncate max-w-[180px]">{linha.descricaouo}</div>
                                      </td>
                                      <td className="py-2 px-2.5">
                                        <div className="font-semibold text-slate-800">{linha.acao}</div>
                                        <div className="text-[10px] text-slate-500 truncate max-w-[220px]" title={linha.tituloacao}>{linha.tituloacao}</div>
                                      </td>
                                      <td className="py-2 px-2.5 font-semibold text-[#003366]">
                                        <div>{linha.pidescricao}</div>
                                        <div className="text-[10px] text-slate-500 font-normal">{linha.plano_interno} • {linha.descricaofuncao}</div>
                                      </td>
                                      <td className="py-2 px-2.5 text-right text-slate-600">
                                        {formatMilhoes(linha.dotacaoinicial)}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-bold text-slate-900">
                                        {formatMilhoes(linha.dotacaoatual)}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-bold text-emerald-700">
                                        {formatMilhoes(linha.empenhado)}
                                      </td>
                                      <td className="py-2 px-2.5 text-center">
                                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                          Ativo no Orçamento
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Validação Constitucional Específica desta MP */}
                            <div className="mt-3 p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs flex items-start gap-2.5">
                              <Scale className="w-4 h-4 text-[#003366] mt-0.5 shrink-0" />
                              <div className="text-slate-800 text-[11px] leading-relaxed">
                                <span className="font-bold text-[#003366]">
                                  {mp.validacaoConstitucional.statusTexto}:
                                </span>{" "}
                                {mp.validacaoConstitucional.parecerJuridico}
                              </div>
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

        {/* Rodapé com contagem de itens e selecionadas da tabela */}
        <div className="p-3 bg-slate-50/90 border-t border-slate-200 flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-700">
              {medidasFiltradas.length} {medidasFiltradas.length === 1 ? "Medida Provisória exibida" : "Medidas Provisórias exibidas"}
            </span>
            {temFiltroAtivo && (
              <span className="text-slate-500 font-medium">
                (filtradas de {medidas.length})
              </span>
            )}
            {medidasFiltradas.length > 0 && (
              <span className="text-slate-500 font-medium">
                • <strong className="text-[#003366] font-bold">{medidasSelecionadas.length}</strong> selecionada{medidasSelecionadas.length === 1 ? "" : "s"} para relatório
              </span>
            )}
          </div>
        </div>
        </>
        )}
      </div>

    {/* Grid de notas abaixo do grid da tabela em fonte pequena com as observações oficiais */}
    {expandida && (
      <GridNotasRodapeTabela
        dataSenado={dataArquivoBase || dataHoraConsulta}
        dataArquivoBase={dataArquivoBase || dataHoraConsulta}
        nomeUsuario={nomeUsuario}
      />
    )}

    {/* Modal com a Lista Oficial Gravada de Marcadores, Ícones e Cores das Situações Legislativas */}
    <ModalMarcadoresStatus
      aberto={modalMarcadoresAberto}
      aoFechar={() => setModalMarcadoresAberto(false)}
    />

    {/* Caixa de Diálogo de Aviso quando nenhuma MP está selecionada ao gerar relatório */}
    {avisoNenhumaSelecionada && (
      <div
        id="modal-aviso-nenhuma-mp-selecionada"
        className="fixed inset-0 z-[210] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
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

          <div className="p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800 leading-relaxed">
              {avisoNenhumaSelecionada}
            </p>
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
    </motion.div>
  );
};

