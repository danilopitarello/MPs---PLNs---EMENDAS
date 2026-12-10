import React, { useState, useMemo, useRef, useEffect } from "react";
import { 
  Layers, 
  Filter,
  CheckCircle,
  AlertTriangle,
  Clock,
  UserCheck,
  FileEdit,
  BookOpen,
  FileText,
  DollarSign,
  TrendingDown,
  RotateCcw,
  X,
  Sparkles,
  Search,
  Calendar,
  Landmark,
  Building2,
  Eraser,
  ChevronDown,
  ChevronUp,
  Check
} from "lucide-react";
import { MedidaProvisoria, RespostaConsultaSiop, FiltrosMpState } from "../types";
import { ModalBatimentoSiop } from "./ModalBatimentoSiop";
import {
  isMpTramitando,
  isMpReaberta,
  deveOcultarMp,
  obterDotacaoMp,
  coincideAnoMp,
  coincideNumeroMp,
  coincideOrgaoMp,
  coincideRelatorMp,
  obterNomeRelatorMp
} from "../utils/filtroMpUtils";
import { localizarTermoNaMp } from "../utils/searchUtils";
import { obterSiglaOrgao } from "../utils/siglaOrgaoUtils";
import { obterInfoMateriaSenado, obterDataPublicacao } from "../utils/senadoUtils";
import { obterDescricaoStatusBadge } from "./StatusBadgeWithTooltip";
import { 
  encontrarMarcadorSituacao, 
  StatusSvgMarker, 
  LISTA_MARCADORES_PADRAO, 
  ItemMarcadorSituacao 
} from "../utils/marcadoresStatusManager";

export interface FiltroTotaisMp {
  id: string;
  rotulo: string;
  filtroFn: (m: MedidaProvisoria) => boolean;
}

export interface MpSummaryMetricsProps {
  dados: RespostaConsultaSiop | null;
  medidas?: MedidaProvisoria[];
  medidasBaseTodas?: MedidaProvisoria[];
  valorTotal?: boolean;
  anoCorrente?: number;
  expandido?: boolean;
  onToggleExpandido?: () => void;
  onFechar?: () => void;
  onAbrirTabelaMemoria?: () => void;
  filtroAtivo?: FiltroTotaisMp | null;
  onSelecionarFiltro?: (filtro: FiltroTotaisMp | null) => void;
  filtrosMp?: FiltrosMpState;
  onFiltroMpChange?: (campo: keyof FiltrosMpState, valor: string) => void;
  onLimparFiltros?: () => void;
  busca?: string;
  setBusca?: (busca: string) => void;
}

interface ClassificacaoMp {
  mp: MedidaProvisoria;
  ehReaberta: boolean;
  anoEdicao: number;
  isTramitando: boolean;
  isPromulgada: boolean;
  isSemEficacia: boolean;
  isOutraFinalizada: boolean;
  isAguardandoRelator: boolean;
  isEmFaseEmendas: boolean;
  isAguardandoLeitura: boolean;
  isComRelatoria: boolean;
  isOutraFase: boolean;
  pctEmpenhado: number;
  is100Empenhado: boolean;
  isMenor100Empenhado: boolean;
  isEmp50a100: boolean;
  isEmpMenor50: boolean;
  diasRestantes: number | null;
  isPrazoAte15: boolean;
  isPrazoAte30: boolean;
  isPrazoMaior30: boolean;
}

export const MpSummaryMetrics: React.FC<MpSummaryMetricsProps> = ({ 
  dados, 
  medidas: medidasProps,
  medidasBaseTodas,
  valorTotal = false,
  anoCorrente = 2026,
  expandido = true,
  onToggleExpandido,
  onAbrirTabelaMemoria,
  filtroAtivo,
  onSelecionarFiltro,
  filtrosMp,
  onFiltroMpChange,
  onLimparFiltros,
  busca = "",
  setBusca
}) => {
  const [modalBatimentoAberto, setModalBatimentoAberto] = useState(false);
  const [filtroLocal, setFiltroLocal] = useState<FiltroTotaisMp | null>(null);
  const [dropdownAberto, setDropdownAberto] = useState<"ANO" | "NUMERO" | "ORGAO" | "RELATOR" | "BUSCA" | null>(null);
  const [textoBuscaRascunho, setTextoBuscaRascunho] = useState<string>(busca || "");
  const [dialogoBusca, setDialogoBusca] = useState<{
    aberto: boolean;
    expressao: string;
    totalEncontrado: number;
  } | null>(null);

  const secaoBuscaRef = useRef<HTMLDivElement>(null);
  const inputBuscaRef = useRef<HTMLInputElement>(null);

  // Sincroniza rascunho quando a busca externa for limpa/alterada
  useEffect(() => {
    setTextoBuscaRascunho(busca || "");
  }, [busca]);

  // Foca o campo de texto automaticamente ao abrir o popover de BUSCA
  useEffect(() => {
    if (dropdownAberto === "BUSCA") {
      setTimeout(() => {
        inputBuscaRef.current?.focus();
      }, 30);
    }
  }, [dropdownAberto]);

  // Fecha dropdowns ao clicar fora da seção BUSCA ou pressionar Escape
  useEffect(() => {
    if (!dropdownAberto) return;
    const handleClickFora = (event: MouseEvent) => {
      if (secaoBuscaRef.current && !secaoBuscaRef.current.contains(event.target as Node)) {
        setDropdownAberto(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownAberto(null);
      }
    };
    document.addEventListener("mousedown", handleClickFora);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownAberto]);

  const filtroCorrente = filtroAtivo !== undefined ? filtroAtivo : filtroLocal;
  const dispararFiltro = (filtro: FiltroTotaisMp | null) => {
    if (onSelecionarFiltro) {
      onSelecionarFiltro(filtro);
    } else {
      setFiltroLocal(filtro);
    }
  };

  const handleCliqueBadge = (id: string, rotulo: string, filtroFn: (m: MedidaProvisoria) => boolean) => {
    if (filtroCorrente?.id === id) {
      dispararFiltro(null); // Desmarca o filtro se já estava ativo
    } else {
      dispararFiltro({ id, rotulo, filtroFn });
    }
  };

  const medidas = medidasProps || dados?.medidas || [];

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

  // Mantém apenas medidas válidas (dotação >= R$ 5,00 e não vencidas sem empenho) para consolidação dos totais
  const medidasValidas = useMemo(() => {
    return medidas.filter(m => {
      const dot = getDotacaoExibir(m);
      return !deveOcultarMp(m, dot) && dot >= 5;
    });
  }, [medidas, valorTotal]);

  // Quando em modo valorTotal, deduplica por número de MP
  const medidasParaTotais = useMemo(() => {
    if (!valorTotal) return medidasValidas;
    const mapa = new Map<string, MedidaProvisoria>();
    medidasValidas.forEach(m => {
      const num = m.numero.replace(/\D/g, '');
      const existente = mapa.get(num);
      if (!existente || (m.dotacaoTotalOriginal || 0) > (existente.dotacaoTotalOriginal || 0) || (m.isReaberta && !existente.isReaberta)) {
        mapa.set(num, m);
      }
    });
    return Array.from(mapa.values());
  }, [medidasValidas, valorTotal]);

  const totalGeralMps = medidasParaTotais.length;

  const dotacaoTotal = useMemo(() => {
    return medidasParaTotais.reduce((acc, m) => {
      return acc + getDotacaoExibir(m);
    }, 0);
  }, [medidasParaTotais, valorTotal]);

  const empenhadoTotal = useMemo(() => {
    return medidasParaTotais.reduce((acc, m) => acc + getEmpenhadoExibir(m), 0);
  }, [medidasParaTotais, valorTotal]);

  const pctEmpenhadoTotal = dotacaoTotal > 0 ? Math.min(100, Math.max(0, (empenhadoTotal / dotacaoTotal) * 100)) : 0;
  const pagoTotal = useMemo(() => {
    return medidasParaTotais.reduce((acc, m) => {
      const v = valorTotal ? (m.pagoAcumuladoTotal ?? m.pago ?? 0) : (m.pago ?? 0);
      return acc + (Number(v) || 0);
    }, 0);
  }, [medidasParaTotais, valorTotal]);
  const pctPagoTotal = dotacaoTotal > 0 ? Math.min(100, Math.max(0, (pagoTotal / dotacaoTotal) * 100)) : 0;
  const saldoAPagarTotal = Math.max(0, dotacaoTotal - empenhadoTotal);

  // Classificação detalhada unificada de todas as MPs
  const mpsClassificadas = useMemo<ClassificacaoMp[]>(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return medidasParaTotais.map(mp => {
      const ehReaberta = Boolean(mp.isReaberta || isMpReaberta(mp, anoCorrente));
      const anoEdicao = Number(mp.anoOriginal || mp.ano || anoCorrente);
      const tramitando = isMpTramitando(mp);

      const info = obterInfoMateriaSenado(mp.numero, mp.ano);
      const situacaoTexto = (
        mp.situacaoAtual || 
        mp.status || 
        mp.statusLegislativo || 
        info?.situacaoAtual || 
        info?.status_descricao || 
        ""
      ).toUpperCase();

      // 1. Finalizadas
      const isPromulgada = Boolean(
        mp.isPromulgada || 
        mp.dataPromulgacao || 
        mp.normaPromulgada || 
        mp.normaGerada || 
        mp.leiConversao || 
        info?.promulgada || 
        info?.normaPromulgada ||
        situacaoTexto.includes("TRANSFORMADA") || 
        situacaoTexto.includes("PROMULGADA") || 
        situacaoTexto.includes("CONVERTIDA") ||
        mp.statusLegislativo === "Convertida em Lei"
      );

      const isSemEficacia = Boolean(
        !isPromulgada && (
          situacaoTexto.includes("EFICÁCIA") ||
          situacaoTexto.includes("EFICACIA") ||
          situacaoTexto.includes("REVOGADA") ||
          situacaoTexto.includes("REJEITADA") ||
          situacaoTexto.includes("PREJUDICADA") ||
          situacaoTexto.includes("ENCERRADA") ||
          situacaoTexto.includes("ARQUIVADA") ||
          situacaoTexto.includes("VENCIDO") ||
          mp.semEficaciaSemEmpenho ||
          mp.statusLegislativo === "Sem Eficácia"
        )
      );

      const isOutraFinalizada = !tramitando && !isPromulgada && !isSemEficacia;

      // 2. Tramitando: Fases Legislativas
      const isAguardandoRelator = Boolean(
        tramitando && (
          situacaoTexto.includes("AGUARDANDO DESIGNAÇÃO DO RELATOR") ||
          situacaoTexto.includes("AGUARDANDO RELATOR") ||
          situacaoTexto.includes("AGUARDANDO NOMEAÇÃO") ||
          situacaoTexto.includes("DESIGNAÇÃO DE RELATOR")
        )
      );

      const isEmFaseEmendas = Boolean(
        tramitando && !isAguardandoRelator && (
          (situacaoTexto.includes("RECEBIMENTO DE EMENDAS") ||
           situacaoTexto.includes("FASE DE EMENDAS") ||
           situacaoTexto.includes("PRAZO PARA APRESENTAÇÃO DE EMENDAS")) &&
          !situacaoTexto.includes("ENCERRADO")
        )
      );

      const isAguardandoLeitura = Boolean(
        tramitando && !isAguardandoRelator && !isEmFaseEmendas && (
          situacaoTexto.includes("AGUARDANDO LEITURA") ||
          situacaoTexto.includes("LEITURA DE PARECER") ||
          situacaoTexto.includes("LEITURA DO RELATÓRIO") ||
          situacaoTexto.includes("LEITURA DO PARECER")
        )
      );

      const isComRelatoria = Boolean(
        tramitando && !isAguardandoRelator && !isEmFaseEmendas && !isAguardandoLeitura && (
          situacaoTexto.includes("COM A RELATORIA") ||
          situacaoTexto.includes("MATÉRIA COM A RELATORIA") ||
          situacaoTexto.includes("COM O RELATOR") ||
          situacaoTexto.includes("AO RELATOR")
        )
      );

      const isOutraFase = Boolean(
        tramitando && !isAguardandoRelator && !isEmFaseEmendas && !isAguardandoLeitura && !isComRelatoria
      );

      // 3. Execução Orçamentária e Empenho
      const dot = getDotacaoExibir(mp);
      const emp = getEmpenhadoExibir(mp);
      const pctEmp = dot > 0 ? (emp / dot) * 100 : 0;
      const is100Empenhado = dot > 0 && (pctEmp >= 99.99 || emp >= dot);
      const isMenor100Empenhado = dot > 0 && !is100Empenhado;
      const isEmp50a100 = dot > 0 && !is100Empenhado && pctEmp >= 50;
      const isEmpMenor50 = dot > 0 && !is100Empenhado && pctEmp < 50;

      // 4. Prazos Constitucionais e Vencimento
      let dataVencStr = mp.dataVencimento && mp.dataVencimento !== "N/D" && !mp.dataVencimento.includes("120 dias") && mp.dataVencimento !== "A definir" ? mp.dataVencimento : (info?.dataVencimento || "");
      let dataVencDate: Date | null = null;

      if (dataVencStr) {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataVencStr)) {
          const [d, mo, y] = dataVencStr.split("/").map(Number);
          dataVencDate = new Date(y, mo - 1, d);
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(dataVencStr)) {
          const [y, mo, d] = dataVencStr.split("-").map(Number);
          dataVencDate = new Date(y, mo - 1, d);
        }
      }

      if (!dataVencDate) {
        let pubStr = mp.dataPublicacao && mp.dataPublicacao !== "DOU" && mp.dataPublicacao !== "N/D" ? mp.dataPublicacao : (info?.dataPublicacao || obterDataPublicacao(mp.numero, mp.ano) || "");
        if (pubStr && /^\d{2}\/\d{2}\/\d{4}$/.test(pubStr)) {
          const [d, mo, y] = pubStr.split("/").map(Number);
          const pDate = new Date(y, mo - 1, d);
          if (!isNaN(pDate.getTime())) {
            pDate.setDate(pDate.getDate() + (mp.prazoProrrogado ? 120 : 60));
            dataVencDate = pDate;
          }
        }
      }

      let diasRestantes: number | null = null;
      if (dataVencDate && !isNaN(dataVencDate.getTime())) {
        dataVencDate.setHours(0, 0, 0, 0);
        diasRestantes = Math.ceil((dataVencDate.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      }

      const isPrazoAte15 = Boolean(diasRestantes !== null && diasRestantes <= 15);
      const isPrazoAte30 = Boolean(diasRestantes !== null && diasRestantes > 15 && diasRestantes <= 30);
      const isPrazoMaior30 = Boolean(diasRestantes !== null && diasRestantes > 30);

      return {
        mp,
        ehReaberta,
        anoEdicao,
        isTramitando: tramitando,
        isPromulgada,
        isSemEficacia,
        isOutraFinalizada,
        isAguardandoRelator,
        isEmFaseEmendas,
        isAguardandoLeitura,
        isComRelatoria,
        isOutraFase,
        pctEmpenhado: pctEmp,
        is100Empenhado,
        isMenor100Empenhado,
        isEmp50a100,
        isEmpMenor50,
        diasRestantes,
        isPrazoAte15,
        isPrazoAte30,
        isPrazoMaior30
      };
    });
  }, [medidasParaTotais, anoCorrente, valorTotal]);

  // Contagens consolidadas para TODAS as MPs
  const totaisConsolidados = useMemo(() => {
    const total = mpsClassificadas.length;
    const reabertas = mpsClassificadas.filter(c => c.ehReaberta);
    const ano = mpsClassificadas.filter(c => !c.ehReaberta);

    const finalizadas = mpsClassificadas.filter(c => !c.isTramitando);
    const tramitando = mpsClassificadas.filter(c => c.isTramitando);

    const promulgadas = finalizadas.filter(c => c.isPromulgada);
    const semEficacia = finalizadas.filter(c => c.isSemEficacia);
    const outrasFinalizadas = finalizadas.filter(c => c.isOutraFinalizada);

    const aguardandoRelator = tramitando.filter(c => c.isAguardandoRelator);
    const faseEmendas = tramitando.filter(c => c.isEmFaseEmendas);
    const aguardandoLeitura = tramitando.filter(c => c.isAguardandoLeitura);
    const comRelatoria = tramitando.filter(c => c.isComRelatoria);
    const outrasFases = tramitando.filter(c => c.isOutraFase);

    const emp100 = tramitando.filter(c => c.is100Empenhado);
    const empMenor100 = tramitando.filter(c => c.isMenor100Empenhado);
    const emp50a100 = tramitando.filter(c => c.isEmp50a100);
    const empMenor50 = tramitando.filter(c => c.isEmpMenor50);

    const prazo15 = empMenor100.filter(c => c.isPrazoAte15);
    const prazo30 = empMenor100.filter(c => c.isPrazoAte30);
    const prazoMaior30 = empMenor100.filter(c => c.isPrazoMaior30);

    return {
      total,
      totalAno: ano.length,
      totalReabertas: reabertas.length,
      finalizadasCount: finalizadas.length,
      promulgadasCount: promulgadas.length,
      semEficaciaCount: semEficacia.length,
      outrasFinalizadasCount: outrasFinalizadas.length,
      tramitandoCount: tramitando.length,
      aguardandoRelatorCount: aguardandoRelator.length,
      faseEmendasCount: faseEmendas.length,
      aguardandoLeituraCount: aguardandoLeitura.length,
      comRelatoriaCount: comRelatoria.length,
      outrasFasesCount: outrasFases.length,
      emp100Count: emp100.length,
      empMenor100Count: empMenor100.length,
      emp50a100Count: emp50a100.length,
      empMenor50Count: empMenor50.length,
      prazo15Count: prazo15.length,
      prazo30Count: prazo30.length,
      prazoMaior30Count: prazoMaior30.length
    };
  }, [mpsClassificadas]);

  // Agrupamento dinâmico e flexível dos totais por status considerando todos os status possíveis
  // Apresenta estritamente os status que tenham alguma MP na situação (não apresenta quando total for zero)
  const statusComMps = useMemo(() => {
    const mapaContagem = new Map<string, { status: ItemMarcadorSituacao; count: number }>();

    // Inicializa todos os status possíveis oficiais
    LISTA_MARCADORES_PADRAO.forEach(st => {
      mapaContagem.set(st.id, { status: st, count: 0 });
    });

    // Mapeia e contabiliza cada MP de acordo com o seu marcador correspondente
    medidasParaTotais.forEach(mp => {
      const desc = (obterDescricaoStatusBadge(mp) || mp.situacaoAtual || mp.status || mp.statusLegislativo || '').trim();
      const st = encontrarMarcadorSituacao(desc);
      const entry = mapaContagem.get(st.id);
      if (entry) {
        entry.count += 1;
      } else {
        mapaContagem.set(st.id, { status: st, count: 1 });
      }
    });

    // Filtra para exibir SOMENTE os status com pelo menos 1 MP (count > 0)
    return Array.from(mapaContagem.values())
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [medidasParaTotais]);

  // Status ativos exclusivos de MPs em tramitação (exclui marcadores conclusivos de finalizadas)
  const statusTramitandoComMps = useMemo(() => {
    const idsFinalizadas = new Set([
      'TRANSFORMADA_NORMA_JURIDICA',
      'PERDA_EFICACIA',
      'REJEITADA',
      'REVOGADA',
      'APROVADA_MEDIDA_PROVISORIA',
      'promulgada',
      'sem_eficacia'
    ]);
    return statusComMps.filter(item => {
      if (idsFinalizadas.has(item.status.id)) return false;
      const sitUpper = item.status.situacao.toUpperCase();
      if (
        sitUpper.includes("TRANSFORMADA") ||
        sitUpper.includes("PROMULGADA") ||
        sitUpper.includes("CONVERTIDA") ||
        sitUpper.includes("EFICÁCIA") ||
        sitUpper.includes("EFICACIA") ||
        sitUpper.includes("REVOGADA") ||
        sitUpper.includes("REJEITADA")
      ) {
        return false;
      }
      return true;
    });
  }, [statusComMps]);

  const marcadorConvertida = useMemo(() => encontrarMarcadorSituacao("TRANSFORMADA EM NORMA JURIDICA"), []);
  const marcadorSemEficacia = useMemo(() => encontrarMarcadorSituacao("PERDA DE EFICACIA"), []);

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const formatarBilhoes = (valor: number) => {
    const bilhoes = (valor || 0) / 1_000_000_000;
    return `R$ ${bilhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Opções dinâmicas das listas suspensas da seção BUSCA carregadas a partir dos dados exibidos na tabela
  const baseValidaOpcoes = useMemo(() => {
    const origem = (medidasBaseTodas && medidasBaseTodas.length > 0) ? medidasBaseTodas : medidas;
    return origem.filter(m => {
      const dot = obterDotacaoMp(m, valorTotal);
      if (deveOcultarMp(m, dot) || dot < 5) return false;
      if (filtroCorrente && filtroCorrente.filtroFn && !filtroCorrente.filtroFn(m)) return false;
      if (busca && busca.trim() !== "") {
        if (localizarTermoNaMp(m, busca).length === 0) return false;
      }
      return true;
    });
  }, [medidasBaseTodas, medidas, valorTotal, filtroCorrente, busca]);

  const opcoesBusca = useMemo(() => {
    const fAno = filtrosMp?.ano || "TODOS";
    const fNum = filtrosMp?.numero || "TODOS";
    const fOrg = filtrosMp?.orgao || "TODOS";
    const fRel = filtrosMp?.relator || "TODOS";

    // Anos disponíveis (ignorando filtro de ano para permitir alternar anos)
    const anosSet = new Set<string>();
    baseValidaOpcoes.forEach(m => {
      if (fNum !== "TODOS" && !coincideNumeroMp(m, fNum)) return;
      if (fOrg !== "TODOS" && !coincideOrgaoMp(m, fOrg)) return;
      if (fRel !== "TODOS" && !coincideRelatorMp(m, fRel)) return;
      const a = String(m.anoOriginal || m.ano || "").trim();
      if (a && a !== "undefined" && a !== "null") {
        anosSet.add(a);
      }
    });
    const anos = Array.from(anosSet).sort((a, b) => Number(b) - Number(a));

    // Números disponíveis (filtrados por ano, órgão e relator ativos)
    const numerosMap = new Map<string, { valor: string; rotulo: string; ano: number }>();
    baseValidaOpcoes.forEach(m => {
      if (fAno !== "TODOS" && !coincideAnoMp(m, fAno, anoCorrente)) return;
      if (fOrg !== "TODOS" && !coincideOrgaoMp(m, fOrg)) return;
      if (fRel !== "TODOS" && !coincideRelatorMp(m, fRel)) return;
      const anoExib = Number(m.anoOriginal || m.ano);
      const numStr = m.numero.includes("MP") ? m.numero : `MPV ${m.numero}/${anoExib}`;
      numerosMap.set(m.numero, { valor: m.numero, rotulo: numStr, ano: anoExib });
    });
    const numeros = Array.from(numerosMap.values()).sort((a, b) => {
      const numA = parseInt(a.valor.replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(b.valor.replace(/\D/g, ""), 10) || 0;
      return numB - numA;
    });

    // Órgãos disponíveis (filtrados por ano, número e relator ativos)
    const orgaosSet = new Set<string>();
    baseValidaOpcoes.forEach(m => {
      if (fAno !== "TODOS" && !coincideAnoMp(m, fAno, anoCorrente)) return;
      if (fNum !== "TODOS" && !coincideNumeroMp(m, fNum)) return;
      if (fRel !== "TODOS" && !coincideRelatorMp(m, fRel)) return;
      (m.orgaosBeneficiados || []).forEach(o => {
        if (o && o.trim()) orgaosSet.add(o.trim());
      });
      (m.linhasSiop || []).forEach(l => {
        const org = l.descricaoorgao || l.orgao;
        if (org && org.trim()) orgaosSet.add(org.trim());
      });
    });
    const orgaos = Array.from(orgaosSet).sort((a, b) => a.localeCompare(b, "pt-BR"));

    // Relatores disponíveis (filtrados por ano, número e órgão ativos)
    const relatoresMap = new Map<string, { nome: string; partidoUf?: string }>();
    let temSemRelator = false;
    baseValidaOpcoes.forEach(m => {
      if (fAno !== "TODOS" && !coincideAnoMp(m, fAno, anoCorrente)) return;
      if (fNum !== "TODOS" && !coincideNumeroMp(m, fNum)) return;
      if (fOrg !== "TODOS" && !coincideOrgaoMp(m, fOrg)) return;
      const nomeRel = obterNomeRelatorMp(m);
      if (nomeRel) {
        const chave = nomeRel.toLowerCase();
        const existente = relatoresMap.get(chave);
        if (!existente || (!existente.partidoUf && m.relatorPartidoUf)) {
          relatoresMap.set(chave, {
            nome: nomeRel,
            partidoUf: m.relatorPartidoUf
          });
        }
      } else {
        temSemRelator = true;
      }
    });
    const relatores = Array.from(relatoresMap.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );

    return { anos, numeros, orgaos, relatores, temSemRelator };
  }, [baseValidaOpcoes, filtrosMp?.ano, filtrosMp?.numero, filtrosMp?.orgao, filtrosMp?.relator, anoCorrente]);

  const anoSelecionado = Boolean(filtrosMp?.ano && filtrosMp.ano !== "TODOS");
  const numeroSelecionado = Boolean(filtrosMp?.numero && filtrosMp.numero !== "TODOS");
  const orgaoSelecionado = Boolean(filtrosMp?.orgao && filtrosMp.orgao !== "TODOS");
  const relatorSelecionado = Boolean(filtrosMp?.relator && filtrosMp.relator !== "TODOS");
  const buscaAtiva = Boolean(busca && busca.trim() !== "");
  const temExpressaoBusca = Boolean(buscaAtiva || textoBuscaRascunho.trim() !== "");
  const temFiltroOuConsultaAtiva = Boolean(
    anoSelecionado ||
    numeroSelecionado ||
    orgaoSelecionado ||
    relatorSelecionado ||
    temExpressaoBusca ||
    filtroCorrente
  );
  const siglaOrgaoSelecionado = orgaoSelecionado ? obterSiglaOrgao(filtrosMp!.orgao) : "";
  const rotuloRelatorSelecionado = relatorSelecionado
    ? (filtrosMp!.relator === "SEM_RELATOR" ? "Sem rel." : filtrosMp!.relator)
    : "";

  const executarBuscaTexto = () => {
    const termo = textoBuscaRascunho.trim();
    setBusca?.(termo);
    setDropdownAberto(null);

    if (!termo) {
      return;
    }

    // Verifica quantas MPs da tabela atual atendem à expressão procurada
    const candidatasTabela = medidasValidas.filter(m => {
      if (filtroCorrente && filtroCorrente.filtroFn && !filtroCorrente.filtroFn(m)) return false;
      return localizarTermoNaMp(m, termo).length > 0;
    });

    setDialogoBusca({
      aberto: true,
      expressao: termo,
      totalEncontrado: candidatasTabela.length
    });
  };

  const handleLimparTodosFiltrosBusca = () => {
    setTextoBuscaRascunho("");
    setBusca?.("");
    dispararFiltro(null);
    onLimparFiltros?.();
    setDropdownAberto(null);
  };

  if (!dados) {
    return null;
  }

  return (
    <div 
      id="painel-totais-mps-container" 
      className="relative mb-3.5 w-full font-sans z-30"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-omni-md transition-all">
        
        {/* Barra Superior Compacta (mesmo padrão e altura da barra da tabela): Ícone + Painel | Filtre os resultados + Seta de Retração/Expansão */}
        <div className={`bg-slate-50 ${expandido ? "border-b border-slate-200 rounded-t-xl" : "rounded-xl"} px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700`}>
          {/* Lado Esquerdo: Ícone + Título reduzidos, linha vertical, frase "Filtre os resultados" e Chip de Filtro Ativo */}
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-[#003366] shrink-0" />
              <span className="font-bold text-slate-800 whitespace-nowrap">Painel</span>
            </div>
            <span className="w-px h-3.5 bg-slate-300 shrink-0" aria-hidden="true" />
            <div className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
              Filtre os resultados
            </div>

            {/* Chip de Filtro Ativo */}
            {filtroCorrente && (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200 text-[11px] font-bold shadow-xs animate-fadeIn">
                <Filter className="w-3 h-3 text-blue-600" />
                <span className="truncate max-w-[140px] sm:max-w-none">{filtroCorrente.rotulo}</span>
                <button
                  type="button"
                  onClick={() => dispararFiltro(null)}
                  className="p-0.5 hover:bg-blue-200 rounded text-blue-700 cursor-pointer"
                  title="Limpar filtro"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Canto Direito Superior: Seta de Retração / Expansão do Grid do Painel */}
          {onToggleExpandido && (
            <button
              id="btn-seta-expandir-retrair-painel-mps"
              type="button"
              onClick={onToggleExpandido}
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md bg-white hover:bg-slate-100 border border-slate-300 hover:border-[#003366] text-slate-600 hover:text-[#003366] transition cursor-pointer shadow-2xs active:scale-95 shrink-0 ml-auto"
              title={expandido ? "Retrair Painel" : "Expandir Painel"}
              aria-label={expandido ? "Retrair Painel" : "Expandir Painel"}
              aria-expanded={expandido}
            >
              {expandido ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {/* GRID DO SUMÁRIO DIVIDIDO EM 5 COLUNAS (Seção BUSCA posicionada após TOTAIS) */}
        {expandido && (
        <div className="p-2.5 sm:p-3">
        <div 
          id="grid-totais-colunas-sumario" 
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 w-full select-none"
        >
          {/* COLUNA 1: PUBLICADAS & FINALIZADAS (Finalizadas abaixo de Publicadas) */}
          <div className="flex flex-col gap-2.5 justify-between">
            {/* BLOCO 1: PUBLICADAS */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <button
                type="button"
                onClick={() => handleCliqueBadge(
                  "todas_mps",
                  `${totaisConsolidados.total} MPs Publicadas`,
                  () => true
                )}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#003366] text-white hover:brightness-110 ${
                  filtroCorrente?.id === "todas_mps" || !filtroCorrente
                    ? "ring-2 ring-sky-400 ring-offset-1"
                    : ""
                }`}
                title="Exibir todas as MPs sem filtro"
              >
                <span className="whitespace-nowrap">PUBLICADAS:</span>
                <span className="text-xs font-black text-[#003366] bg-white px-2 py-0.5 rounded shadow-xs leading-none">
                  {totaisConsolidados.total}
                </span>
              </button>

              <div className="pt-2 flex-1 flex flex-col justify-center">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "mps_ano",
                      `${totaisConsolidados.totalAno} MPs de ${anoCorrente}`,
                      (m) => !Boolean(m.isReaberta || isMpReaberta(m, anoCorrente))
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                      filtroCorrente?.id === "mps_ano"
                        ? "bg-blue-100 border-[#003366] text-[#003366] font-black ring-1 ring-[#003366]"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold"
                    }`}
                    title={`Filtrar apenas MPs editadas em ${anoCorrente}`}
                  >
                    <strong className="text-sm font-black text-[#003366] leading-none">{totaisConsolidados.totalAno}</strong>
                    <span className="text-[9.5px] text-slate-600 mt-0.5">de {anoCorrente}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "mps_reabertas",
                      `${totaisConsolidados.totalReabertas} MPs de 2025`,
                      (m) => Boolean(m.isReaberta || isMpReaberta(m, anoCorrente))
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                      filtroCorrente?.id === "mps_reabertas"
                        ? "bg-blue-100 border-[#003366] text-[#003366] font-black ring-1 ring-[#003366]"
                        : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold"
                    }`}
                    title="Filtrar MPs de 2025 (Reabertas)"
                  >
                    <strong className="text-sm font-black text-[#003366] leading-none">{totaisConsolidados.totalReabertas}</strong>
                    <span className="text-[9.5px] text-slate-600 mt-0.5">de 2025</span>
                  </button>
                </div>
              </div>
            </div>

            {/* BLOCO 2: FINALIZADAS */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <button
                type="button"
                onClick={() => handleCliqueBadge(
                  "todas_finalizadas",
                  `${totaisConsolidados.finalizadasCount} MPs Finalizadas`,
                  (m) => !isMpTramitando(m)
                )}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-black text-white hover:bg-neutral-800 ${
                  filtroCorrente?.id === "todas_finalizadas"
                    ? "ring-2 ring-sky-400 ring-offset-1"
                    : ""
                }`}
                title="Filtrar todas as MPs finalizadas"
              >
                <span className="whitespace-nowrap">FINALIZADAS:</span>
                <span className="text-xs font-black text-black bg-white px-2 py-0.5 rounded shadow-xs leading-none">
                  {totaisConsolidados.finalizadasCount}
                </span>
              </button>

              <div className="pt-2 flex-1 flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  {/* Convertidas em Lei */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_promulgadas",
                      `${totaisConsolidados.promulgadasCount} Convertidas em Lei`,
                      (m) => {
                        if (isMpTramitando(m)) return false;
                        const info = obterInfoMateriaSenado(m.numero, m.ano);
                        const desc = (m.situacaoAtual || m.status || m.statusLegislativo || info?.situacaoAtual || "").toUpperCase();
                        return Boolean(
                          m.isPromulgada || m.normaPromulgada || m.normaGerada || m.leiConversao || info?.promulgada ||
                          desc.includes("TRANSFORMADA") || desc.includes("PROMULGADA") || desc.includes("CONVERTIDA")
                        );
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                      filtroCorrente?.id === "todas_promulgadas"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black ring-1 ring-emerald-600"
                        : "bg-slate-50 hover:bg-emerald-50/60 border-slate-200 text-slate-700 font-semibold"
                    }`}
                    title="MPs convertidas em Lei / Promulgadas"
                  >
                    <div className="flex items-center gap-3 leading-none">
                      <span 
                        className="w-2.5 h-2.5 rounded-full flex items-center justify-center shrink-0 border"
                        style={{ 
                          backgroundColor: `${marcadorConvertida.corHex}15`, 
                          borderColor: `${marcadorConvertida.corHex}35` 
                        }}
                      >
                        <StatusSvgMarker marcador={marcadorConvertida} size={6} corStroke={marcadorConvertida.corHex} />
                      </span>
                      <strong className="text-base font-black text-emerald-700 leading-none">
                        {totaisConsolidados.promulgadasCount}
                      </strong>
                    </div>
                    <span className="text-[9.5px] font-semibold text-slate-600 mt-1">Convertidas</span>
                  </button>

                  {/* Sem eficácia */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_sem_eficacia",
                      `${totaisConsolidados.semEficaciaCount} Sem Eficácia`,
                      (m) => {
                        if (isMpTramitando(m)) return false;
                        const info = obterInfoMateriaSenado(m.numero, m.ano);
                        const desc = (m.situacaoAtual || m.status || m.statusLegislativo || info?.situacaoAtual || "").toUpperCase();
                        return Boolean(
                          desc.includes("EFICÁCIA") || desc.includes("EFICACIA") || desc.includes("REVOGADA") ||
                          desc.includes("REJEITADA") || desc.includes("PREJUDICADA") || desc.includes("ENCERRADA") ||
                          desc.includes("ARQUIVADA") || desc.includes("VENCIDO") || m.semEficaciaSemEmpenho
                        );
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                      filtroCorrente?.id === "todas_sem_eficacia"
                        ? "bg-rose-100 border-rose-600 text-rose-950 font-black ring-1 ring-rose-600"
                        : "bg-slate-50 hover:bg-rose-50/60 border-slate-200 text-slate-700 font-semibold"
                    }`}
                    title="MPs rejeitadas, revogadas ou com perda de eficácia"
                  >
                    <div className="flex items-center gap-3 leading-none">
                      <span 
                        className="w-2.5 h-2.5 rounded-full flex items-center justify-center shrink-0 border"
                        style={{ 
                          backgroundColor: `${marcadorSemEficacia.corHex}15`, 
                          borderColor: `${marcadorSemEficacia.corHex}35` 
                        }}
                      >
                        <StatusSvgMarker marcador={marcadorSemEficacia} size={6} corStroke={marcadorSemEficacia.corHex} />
                      </span>
                      <strong className="text-base font-black text-rose-700 leading-none">
                        {totaisConsolidados.semEficaciaCount}
                      </strong>
                    </div>
                    <span className="text-[9.5px] font-semibold text-slate-600 mt-1">Sem eficácia</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* COLUNA 2: TRAMITANDO */}
          <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
            <button
              type="button"
              onClick={() => handleCliqueBadge(
                "todas_tramitando",
                `${totaisConsolidados.tramitandoCount} MPs Tramitando`,
                (m) => isMpTramitando(m)
              )}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#064E3B] text-white hover:brightness-110 ${
                filtroCorrente?.id === "todas_tramitando"
                  ? "ring-2 ring-sky-400 ring-offset-1"
                  : ""
              }`}
              title="Filtrar todas as MPs em tramitação legislativa"
            >
              <span className="whitespace-nowrap">TRAMITANDO:</span>
              <span className="text-xs font-black text-[#064E3B] bg-white px-2 py-0.5 rounded shadow-xs leading-none">
                {totaisConsolidados.tramitandoCount}
              </span>
            </button>

            <div className="pt-2 flex-1 flex flex-col gap-2">
              {/* Status de Tramitação Ativos */}
              {statusTramitandoComMps.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5 max-h-[160px] overflow-y-auto pr-0.5">
                  {statusTramitandoComMps.map(item => {
                    const filterId = `status_${item.status.id}`;
                    const isAtivo = filtroCorrente?.id === filterId;

                    return (
                      <button
                        key={`grid_${item.status.id}`}
                        type="button"
                        onClick={() => handleCliqueBadge(
                          filterId,
                          `${item.count} MPs: ${item.status.situacao}`,
                          (m) => {
                            const desc = (obterDescricaoStatusBadge(m) || m.situacaoAtual || m.status || m.statusLegislativo || '').trim();
                            return encontrarMarcadorSituacao(desc).id === item.status.id;
                          }
                        )}
                        className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none relative shadow-xs hover:shadow-sm ${
                          isAtivo
                            ? "ring-2 font-black"
                            : "bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-700"
                        }`}
                        style={isAtivo ? {
                          backgroundColor: `${item.status.corHex}18`,
                          borderColor: item.status.corHex,
                          outlineColor: item.status.corHex
                        } : undefined}
                        title={`${item.status.situacao} (${item.count} MPs)`}
                      >
                        <div className="flex items-center gap-3 leading-none">
                          <span 
                            className="w-2.5 h-2.5 rounded-full flex items-center justify-center shrink-0 border"
                            style={{ 
                              backgroundColor: `${item.status.corHex}15`, 
                              borderColor: `${item.status.corHex}35` 
                            }}
                          >
                            <StatusSvgMarker marcador={item.status} size={6} corStroke={item.status.corHex} />
                          </span>
                          <strong 
                            className="text-base font-black leading-none"
                            style={{ color: item.status.corHex }}
                          >
                            {item.count}
                          </strong>
                        </div>
                        <span className="text-[9.5px] font-semibold text-slate-700 leading-tight mt-1 truncate max-w-full px-1">
                          {item.status.rotuloCurto}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400 text-xs py-3">
                  Nenhuma MP tramitando
                </div>
              )}
            </div>
          </div>

          {/* COLUNA 3: % EMPENHADO & VENCIMENTO (Vencimento abaixo de Empenhado) */}
          <div className="flex flex-col gap-2.5 justify-between">
            {/* BLOCO 4: % EMPENHADO */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <div className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs bg-[#1E0836] text-white select-none">
                <span className="whitespace-nowrap">% EMPENHADO:</span>
                <span className="text-xs font-black text-[#1E0836] bg-white px-2 py-0.5 rounded shadow-xs leading-none">
                  {totaisConsolidados.emp100Count + totaisConsolidados.emp50a100Count + totaisConsolidados.empMenor50Count}
                </span>
              </div>

              <div className="pt-2 flex-1 flex flex-col justify-center">
                <div className="grid grid-cols-3 gap-1">
                  {/* 100% Empenhado com contorno e fonte verdes em tom mais escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_emp100",
                      `${totaisConsolidados.emp100Count} MPs 100% Empenhadas`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        return dot > 0 && (emp >= dot || (emp / dot) >= 0.9999);
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-emerald-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_emp100"
                        ? "bg-emerald-100 text-emerald-950 font-black ring-2 ring-emerald-600"
                        : "bg-slate-50 hover:bg-emerald-50/50 text-emerald-800 font-semibold"
                    }`}
                    title="Crédito 100% empenhado"
                  >
                    <div className="flex items-center gap-1 leading-none">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <strong className="text-base font-black text-emerald-800 leading-none">
                        {totaisConsolidados.emp100Count}
                      </strong>
                    </div>
                    <span className="text-[9px] font-bold text-emerald-800 whitespace-nowrap mt-1">100% Emp.</span>
                  </button>

                  {/* 50% a < 100% Empenhado com contorno e fonte laranja escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_emp_50a100",
                      `${totaisConsolidados.emp50a100Count} MPs 50% a < 100% Empenhadas`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        if (dot <= 0) return false;
                        const pct = (emp / dot) * 100;
                        return pct >= 50 && emp < dot && pct < 99.99;
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-amber-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_emp_50a100"
                        ? "bg-amber-100 text-amber-950 font-black ring-2 ring-amber-600"
                        : "bg-slate-50 hover:bg-amber-50/50 text-amber-800 font-semibold"
                    }`}
                    title="Empenho entre 50% e menos de 100% da dotação"
                  >
                    <div className="flex items-center gap-1 leading-none">
                      <TrendingDown className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <strong className="text-base font-black text-amber-800 leading-none">
                        {totaisConsolidados.emp50a100Count}
                      </strong>
                    </div>
                    <span className="text-[9px] font-bold text-amber-800 whitespace-nowrap mt-1">50% a &lt;100%</span>
                  </button>

                  {/* < 50% Empenhado com contorno e fonte vermelhos em tom escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_emp_menor50",
                      `${totaisConsolidados.empMenor50Count} MPs < 50% Empenhadas`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        if (dot <= 0) return false;
                        const pct = (emp / dot) * 100;
                        return pct < 50;
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-rose-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_emp_menor50"
                        ? "bg-rose-100 text-rose-950 font-black ring-2 ring-rose-600"
                        : "bg-slate-50 hover:bg-rose-50/50 text-rose-800 font-semibold"
                    }`}
                    title="Empenho inferior a 50% da dotação"
                  >
                    <div className="flex items-center gap-1 leading-none">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                      <strong className="text-base font-black text-rose-800 leading-none">
                        {totaisConsolidados.empMenor50Count}
                      </strong>
                    </div>
                    <span className="text-[9px] font-bold text-rose-800 whitespace-nowrap mt-1">&lt; 50% Emp.</span>
                  </button>
                </div>
              </div>
            </div>

            {/* BLOCO 5: VENCIMENTO (Abaixo de % Empenhado) */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between flex-1">
              <div className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs bg-[#7F1D1D] text-white select-none">
                <span className="whitespace-nowrap">VENCIMENTO:</span>
                <span className="text-xs font-black text-[#7F1D1D] bg-white px-2 py-0.5 rounded shadow-xs leading-none">
                  {totaisConsolidados.prazo15Count + totaisConsolidados.prazo30Count + totaisConsolidados.prazoMaior30Count}
                </span>
              </div>

              <div className="pt-2 flex-1 flex flex-col justify-center">
                <div className="grid grid-cols-3 gap-1">
                  {/* <= 15 dias sem sombra, contorno e fonte vermelho escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_prazo15",
                      `${totaisConsolidados.prazo15Count} MPs ≤ 15 dias`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
                        const item = mpsClassificadas.find(c => c.mp.id === m.id);
                        return Boolean(item?.isPrazoAte15);
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-rose-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_prazo15"
                        ? "bg-rose-100 text-rose-950 font-black ring-2 ring-rose-600"
                        : "bg-slate-50 hover:bg-rose-50/50 text-rose-800 font-semibold"
                    }`}
                    title="Prazo crítico de vigência: ≤ 15 dias"
                  >
                    <strong className="text-base font-black text-rose-800 leading-none">{totaisConsolidados.prazo15Count}</strong>
                    <span className="text-[9px] text-rose-800 font-bold mt-1">≤ 15 dias</span>
                  </button>

                  {/* 16 a 30 dias com contorno e fonte laranja escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_prazo30",
                      `${totaisConsolidados.prazo30Count} MPs 16-30 dias`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
                        const item = mpsClassificadas.find(c => c.mp.id === m.id);
                        return Boolean(item?.isPrazoAte30);
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-amber-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_prazo30"
                        ? "bg-amber-100 text-amber-950 font-black ring-2 ring-amber-600"
                        : "bg-slate-50 hover:bg-amber-50/50 text-amber-800 font-semibold"
                    }`}
                    title="Prazo de vigência em alerta: 16 a 30 dias"
                  >
                    <strong className="text-base font-black text-amber-800 leading-none">{totaisConsolidados.prazo30Count}</strong>
                    <span className="text-[9px] text-amber-800 font-bold mt-1">16-30 dias</span>
                  </button>

                  {/* > 30 dias com contorno e fonte verdes em tom mais escuro */}
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "todas_prazo_maior30",
                      `${totaisConsolidados.prazoMaior30Count} MPs > 30 dias`,
                      (m) => {
                        if (!isMpTramitando(m)) return false;
                        const dot = getDotacaoExibir(m);
                        const emp = getEmpenhadoExibir(m);
                        if (dot > 0 && emp >= dot && (emp / dot) >= 0.9999) return false;
                        const item = mpsClassificadas.find(c => c.mp.id === m.id);
                        return Boolean(item?.isPrazoMaior30);
                      }
                    )}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-lg border border-emerald-700 text-center transition cursor-pointer select-none shadow-none ${
                      filtroCorrente?.id === "todas_prazo_maior30"
                        ? "bg-emerald-100 text-emerald-950 font-black ring-2 ring-emerald-600"
                        : "bg-slate-50 hover:bg-emerald-50/50 text-emerald-800 font-semibold"
                    }`}
                    title="Prazo de vigência regular: > 30 dias"
                  >
                    <strong className="text-base font-black text-emerald-800 leading-none">{totaisConsolidados.prazoMaior30Count}</strong>
                    <span className="text-[9px] text-emerald-800 font-bold mt-1">&gt; 30 dias</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* COLUNA 4: TOTAIS (EM BILHÕES) */}
          <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between">
            <div className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs bg-[#0F2942] text-white select-none">
              <span className="whitespace-nowrap">TOTAIS (EM BILHÕES):</span>
              <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white text-[#0F2942] font-black shadow-xs">
                <span className="font-black text-xs leading-none">R</span>
                <DollarSign className="w-3.5 h-3.5 text-[#0F2942] -ml-0.5" />
              </span>
            </div>

            <div className="pt-2 flex-1 flex flex-col justify-between gap-1.5">
              {/* Dotação */}
              <div
                className="grid grid-cols-[65px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs"
                title={`Dotação total: ${formatarMoeda(dotacaoTotal)}`}
              >
                <span className="text-[11px] font-bold text-[#003366]">Dotação</span>
                <strong className="text-xs sm:text-[13px] font-black text-[#003366] text-right pr-2 leading-none whitespace-nowrap">{formatarBilhoes(dotacaoTotal)}</strong>
                <span className="text-[10px] font-bold text-white bg-[#003366] px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px]">
                  100%
                </span>
              </div>

              {/* Empenhado */}
              <div
                className="grid grid-cols-[65px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs"
                title={`Empenhado total: ${formatarMoeda(empenhadoTotal)}`}
              >
                <span className="text-[11px] font-bold text-amber-900">Empenhado</span>
                <strong className="text-xs sm:text-[13px] font-black text-amber-900 text-right pr-2 leading-none whitespace-nowrap">{formatarBilhoes(empenhadoTotal)}</strong>
                <span className="text-[10px] font-bold text-white bg-amber-800 px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px]">
                  {pctEmpenhadoTotal.toFixed(1)}%
                </span>
              </div>

              {/* Pago */}
              <div
                className="grid grid-cols-[65px_1fr_auto] items-center p-2 rounded-lg border bg-slate-50 border-slate-200 shadow-xs"
                title={`Pago total: ${formatarMoeda(pagoTotal)}`}
              >
                <span className="text-[11px] font-bold text-[#064E3B]">Pago</span>
                <strong className="text-xs sm:text-[13px] font-black text-[#064E3B] text-right pr-2 leading-none whitespace-nowrap">{formatarBilhoes(pagoTotal)}</strong>
                <span className="text-[10px] font-bold text-white bg-[#064E3B] px-1.5 py-0.5 rounded shadow-xs text-center min-w-[42px]">
                  {pctPagoTotal.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* COLUNA 5: BUSCA (Depois da seção TOTAIS) */}
          <div
            ref={secaoBuscaRef}
            id="painel-secao-busca-mps"
            className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between relative"
          >
            {/* Barra superior BUSCA: ícone de lupa (abre busca) ou ícone de borracha quando há expressão (limpa filtros e busca) */}
            <div className="relative">
              <div
                className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition select-none shadow-xs bg-[#003366] text-white ${
                  temExpressaoBusca || dropdownAberto === "BUSCA"
                    ? "ring-2 ring-sky-400 ring-offset-1"
                    : ""
                }`}
              >
                <button
                  id="btn-painel-titulo-busca"
                  type="button"
                  onClick={() => setDropdownAberto(prev => (prev === "BUSCA" ? null : "BUSCA"))}
                  className="flex-1 min-w-0 text-left whitespace-nowrap truncate cursor-pointer hover:opacity-90 transition"
                  title={buscaAtiva ? `Expressão ativa: "${busca}" (clique para editar)` : "Clique para abrir o campo de busca por palavras"}
                >
                  {buscaAtiva ? `BUSCA: "${busca}"` : "BUSCA"}
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {temFiltroOuConsultaAtiva && (
                    <span
                      id="icone-aviso-filtro-ativo-busca"
                      className="inline-flex items-center justify-center shrink-0"
                      title="Há busca ou filtro ativo nos resultados"
                      aria-label="Há busca ou filtro ativo nos resultados"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse stroke-[2.5]" />
                    </span>
                  )}

                  {temExpressaoBusca ? (
                    <button
                      id="btn-painel-limpar-busca-filtros"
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
                      id="btn-painel-abrir-busca"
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

              {/* Campo suspenso para digitação da expressão com botão buscar alinhado à direita */}
              {dropdownAberto === "BUSCA" && (
                <div
                  id="popover-busca-texto-painel"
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
                    id="campo-busca-painel-container"
                    className="w-full h-[34px] flex items-center gap-1.5 pl-2.5 pr-1 border rounded-lg bg-white border-[#003366] ring-2 ring-[#003366]/15 transition"
                  >
                    <input
                      ref={inputBuscaRef}
                      id="input-busca-painel-mps"
                      type="text"
                      placeholder="Digite a expressão..."
                      value={textoBuscaRascunho}
                      onChange={(e) => setTextoBuscaRascunho(e.target.value)}
                      onKeyDown={(e) => {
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
                          setBusca?.("");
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
                      id="btn-executar-busca-painel-mps"
                      type="button"
                      onClick={executarBuscaTexto}
                      className="text-[#003366] hover:text-blue-700 p-1 rounded cursor-pointer shrink-0 transition active:scale-90"
                      title="Buscar nas Medidas Provisórias"
                      aria-label="Buscar nas Medidas Provisórias"
                    >
                      <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Grid 2x2 de filtros: ANO, NÚMERO, ÓRGÃO e UNID. ORÇ. (com balão vermelho X quando ativo) */}
            <div className="pt-2 flex-1 grid grid-cols-2 gap-2">
              {/* 1. Botão ANO */}
              <div className="relative flex">
                <button
                  id="btn-painel-filtro-ano"
                  type="button"
                  onClick={() => setDropdownAberto(prev => (prev === "ANO" ? null : "ANO"))}
                  className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                    anoSelecionado
                      ? "bg-blue-100 border-[#003366] text-[#003366] font-black ring-1 ring-[#003366]"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                  }`}
                  title={anoSelecionado ? `Ano selecionado: ${filtrosMp?.ano}` : "Filtrar por Ano da MP"}
                >
                  {anoSelecionado ? (
                    <>
                      <div className="flex items-center gap-1 leading-none">
                        <Calendar className="w-3 h-3 text-[#003366] shrink-0" />
                        <strong className="text-sm font-black text-[#003366] leading-none">{filtrosMp?.ano}</strong>
                      </div>
                      <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5">
                        ANO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                      </span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-3.5 h-3.5 text-[#003366]" />
                      <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5">
                        ANO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                      </span>
                    </>
                  )}
                </button>

                {anoSelecionado && (
                  <button
                    id="btn-limpar-balao-filtro-ano"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFiltroMpChange?.("ano", "TODOS");
                      setDropdownAberto(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                    title="Limpar filtro de Ano"
                    aria-label="Limpar filtro de Ano"
                  >
                    <X className="w-2.5 h-2.5 stroke-[3]" />
                  </button>
                )}

                {dropdownAberto === "ANO" && (
                  <div
                    id="dropdown-painel-filtro-ano"
                    className="absolute right-0 top-full mt-1 z-[90] w-44 bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-56 overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFiltroMpChange?.("ano", "TODOS");
                        setDropdownAberto(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                        !anoSelecionado ? "font-black text-[#003366] bg-blue-50/70" : "text-slate-600"
                      }`}
                    >
                      <span>Todos os Anos ({opcoesBusca.anos.length})</span>
                      {!anoSelecionado && <Check className="w-3.5 h-3.5 text-[#003366]" />}
                    </button>
                    {opcoesBusca.anos.map(ano => {
                      const ativo = filtrosMp?.ano === ano;
                      return (
                        <button
                          key={ano}
                          type="button"
                          onClick={() => {
                            onFiltroMpChange?.("ano", ano);
                            setDropdownAberto(null);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-blue-50 transition cursor-pointer ${
                            ativo ? "font-black text-[#003366] bg-blue-50" : "font-semibold text-slate-800"
                          }`}
                        >
                          <span>{ano}</span>
                          {ativo && <Check className="w-3.5 h-3.5 text-[#003366]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Botão NÚMERO */}
              <div className="relative flex">
                <button
                  id="btn-painel-filtro-numero"
                  type="button"
                  onClick={() => setDropdownAberto(prev => (prev === "NUMERO" ? null : "NUMERO"))}
                  className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                    numeroSelecionado
                      ? "bg-blue-100 border-[#003366] text-[#003366] font-black ring-1 ring-[#003366]"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                  }`}
                  title={numeroSelecionado ? `MP selecionada: ${filtrosMp?.numero}` : "Filtrar por Número da MP"}
                >
                  {numeroSelecionado ? (
                    <>
                      <div className="flex items-center gap-1 leading-none max-w-full px-0.5">
                        <FileText className="w-3 h-3 text-[#003366] shrink-0" />
                        <strong className="text-sm font-black text-[#003366] leading-none truncate">{filtrosMp?.numero}</strong>
                      </div>
                      <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5">
                        NÚMERO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                      </span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-3.5 h-3.5 text-[#003366]" />
                      <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5">
                        NÚMERO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                      </span>
                    </>
                  )}
                </button>

                {numeroSelecionado && (
                  <button
                    id="btn-limpar-balao-filtro-numero"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFiltroMpChange?.("numero", "TODOS");
                      setDropdownAberto(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm border border-white transition cursor-pointer active:scale-90"
                    title="Limpar filtro de Número da MP"
                    aria-label="Limpar filtro de Número da MP"
                  >
                    <X className="w-2.5 h-2.5 stroke-[3]" />
                  </button>
                )}

                {dropdownAberto === "NUMERO" && (
                  <div
                    id="dropdown-painel-filtro-numero"
                    className="absolute right-0 top-full mt-1 z-[90] w-56 bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-60 overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFiltroMpChange?.("numero", "TODOS");
                        setDropdownAberto(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                        !numeroSelecionado ? "font-black text-[#003366] bg-blue-50/70" : "text-slate-600"
                      }`}
                    >
                      <span>Todas as MPs ({opcoesBusca.numeros.length})</span>
                      {!numeroSelecionado && <Check className="w-3.5 h-3.5 text-[#003366]" />}
                    </button>
                    {opcoesBusca.numeros.map(item => {
                      const ativo = filtrosMp?.numero === item.valor;
                      return (
                        <button
                          key={item.valor}
                          type="button"
                          onClick={() => {
                            onFiltroMpChange?.("numero", item.valor);
                            setDropdownAberto(null);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-blue-50 transition cursor-pointer ${
                            ativo ? "font-black text-[#003366] bg-blue-50" : "font-semibold text-slate-800"
                          }`}
                        >
                          <span className="truncate">{item.rotulo}</span>
                          {ativo && <Check className="w-3.5 h-3.5 text-[#003366] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Botão ÓRGÃO */}
              <div className="relative flex">
                <button
                  id="btn-painel-filtro-orgao"
                  type="button"
                  onClick={() => setDropdownAberto(prev => (prev === "ORGAO" ? null : "ORGAO"))}
                  className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm ${
                    orgaoSelecionado
                      ? "bg-emerald-100 border-emerald-700 text-emerald-950 font-black ring-1 ring-emerald-700"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                  }`}
                  title={orgaoSelecionado ? `Órgão selecionado: ${filtrosMp?.orgao}` : "Filtrar por Órgão Beneficiado"}
                >
                  {orgaoSelecionado ? (
                    <>
                      <div className="flex items-center gap-1 leading-none max-w-full px-0.5">
                        <Landmark className="w-3 h-3 text-emerald-700 shrink-0" />
                        <strong className="text-sm font-black text-emerald-800 leading-none truncate">
                          {siglaOrgaoSelecionado}
                        </strong>
                      </div>
                      <span className="text-[9px] font-bold text-slate-600 mt-0.5 flex items-center gap-0.5">
                        ÓRGÃO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                      </span>
                    </>
                  ) : (
                    <>
                      <Landmark className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="text-[9.5px] font-bold text-slate-700 mt-1 flex items-center gap-0.5">
                        ÓRGÃO
                        <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                      </span>
                    </>
                  )}
                </button>

                {orgaoSelecionado && (
                  <button
                    id="btn-limpar-balao-filtro-orgao"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFiltroMpChange?.("orgao", "TODOS");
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
                    id="dropdown-painel-filtro-orgao"
                    className="absolute right-0 top-full mt-1 z-[90] w-72 max-w-[85vw] bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-60 overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFiltroMpChange?.("orgao", "TODOS");
                        setDropdownAberto(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                        !orgaoSelecionado ? "font-black text-emerald-800 bg-emerald-50/70" : "text-slate-600"
                      }`}
                    >
                      <span>Todos os Órgãos ({opcoesBusca.orgaos.length})</span>
                      {!orgaoSelecionado && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                    </button>
                    {opcoesBusca.orgaos.map(org => {
                      const ativo = filtrosMp?.orgao === org;
                      const sigla = obterSiglaOrgao(org);
                      return (
                        <button
                          key={org}
                          type="button"
                          onClick={() => {
                            onFiltroMpChange?.("orgao", org);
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
                    })}
                  </div>
                )}
              </div>

              {/* 4. Botão RELATOR */}
              <div className="relative flex">
                <button
                  id="btn-painel-filtro-relator"
                  type="button"
                  onClick={() => setDropdownAberto(prev => (prev === "RELATOR" ? null : "RELATOR"))}
                  className={`w-full flex flex-col items-center justify-center p-1.5 rounded-lg border text-center transition cursor-pointer select-none shadow-xs hover:shadow-sm min-w-0 ${
                    relatorSelecionado
                      ? "bg-purple-100 border-purple-800 text-purple-950 font-black ring-1 ring-purple-800"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 font-semibold"
                  }`}
                  title={
                    relatorSelecionado
                      ? `Relator selecionado: ${filtrosMp?.relator === "SEM_RELATOR" ? "Sem relator" : filtrosMp?.relator}`
                      : "Filtrar por Relator da MP"
                  }
                >
                  {relatorSelecionado ? (
                    <>
                      <div className="flex items-center gap-1 leading-none max-w-full px-0.5 min-w-0">
                        <UserCheck className="w-3 h-3 text-purple-800 shrink-0" />
                        <strong className="text-[11px] font-black text-purple-900 leading-none truncate">
                          {rotuloRelatorSelecionado}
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
                    id="btn-limpar-balao-filtro-relator"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFiltroMpChange?.("relator", "TODOS");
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
                    id="dropdown-painel-filtro-relator"
                    className="absolute right-0 top-full mt-1 z-[90] w-72 max-w-[88vw] bg-white border border-slate-200 rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.2)] py-1 max-h-60 overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFiltroMpChange?.("relator", "TODOS");
                        setDropdownAberto(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-100 transition cursor-pointer ${
                        !relatorSelecionado ? "font-black text-purple-900 bg-purple-50/70" : "text-slate-600"
                      }`}
                    >
                      <span>Todos os Relatores ({opcoesBusca.relatores.length})</span>
                      {!relatorSelecionado && <Check className="w-3.5 h-3.5 text-purple-800" />}
                    </button>

                    {opcoesBusca.relatores.length === 0 && !opcoesBusca.temSemRelator ? (
                      <div className="px-3 py-2 text-[11px] text-slate-400 text-center">
                        Nenhum relator designado encontrado
                      </div>
                    ) : (
                      <>
                        {opcoesBusca.relatores.map(relItem => {
                          const ativo = filtrosMp?.relator === relItem.nome;
                          return (
                            <button
                              key={relItem.nome}
                              type="button"
                              onClick={() => {
                                onFiltroMpChange?.("relator", relItem.nome);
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
                                  <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-950 text-[9.5px] font-bold font-mono shrink-0">
                                    {relItem.partidoUf}
                                  </span>
                                )}
                              </div>
                              {ativo && <Check className="w-3.5 h-3.5 text-purple-800 shrink-0" />}
                            </button>
                          );
                        })}

                        {opcoesBusca.temSemRelator && (
                          <button
                            type="button"
                            onClick={() => {
                              onFiltroMpChange?.("relator", "SEM_RELATOR");
                              setDropdownAberto(null);
                            }}
                            className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 border-t border-slate-100 mt-0.5 pt-1.5 hover:bg-slate-100 transition cursor-pointer ${
                              filtrosMp?.relator === "SEM_RELATOR"
                                ? "font-black text-purple-950 bg-purple-50"
                                : "font-medium text-slate-500 italic"
                            }`}
                          >
                            <span>Sem relator designado</span>
                            {filtrosMp?.relator === "SEM_RELATOR" && <Check className="w-3.5 h-3.5 text-purple-800 shrink-0" />}
                          </button>
                        )}
                      </>
                    )}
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
          id="modal-resultado-busca-mps"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setDialogoBusca(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 py-3.5 flex items-center justify-between ${
              dialogoBusca.totalEncontrado > 0 ? "bg-[#003366]" : "bg-[#7F1D1D]"
            } text-white`}>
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
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                dialogoBusca.totalEncontrado > 0
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}>
                {dialogoBusca.totalEncontrado > 0 ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800 leading-relaxed">
                  {dialogoBusca.totalEncontrado > 0
                    ? `Sua busca encontrou ${dialogoBusca.totalEncontrado} ${dialogoBusca.totalEncontrado === 1 ? "MP" : "MPs"} com a expressão procurada.`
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

      {/* Modal de Batimento, Conferência e Checagem Oficial */}
      <ModalBatimentoSiop
        aberto={modalBatimentoAberto}
        onFechar={() => setModalBatimentoAberto(false)}
        batimento={dados?.batimentoOficial}
        anoConsultado={anoCorrente}
        onAbrirTabelaMemoria={onAbrirTabelaMemoria}
      />
    </div>
  );
};
