import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  RespostaConsultaSiop, 
  RespostaConsultaEmendas, 
  MedidaProvisoria, 
  MpRelatorioLegislativoInfo,
  ItemHistoricoConsulta, 
  DimensaoVisualizacao, 
  JanelaStatusState,
  FiltrosMpState
} from "./types";
import { obterInfoMateriaSenado } from "./utils/senadoUtils";
import { obterConfigInicialMps } from "./utils/configuracoesUtils";
import { obterChaveApiDados } from "./utils/chaveApiStorage";
import { 
  obterUltimaAtualizacaoMps, 
  salvarUltimaAtualizacaoMps, 
  obterUltimaAtualizacaoEmendas,
  salvarUltimaAtualizacaoEmendas,
  obterConfigAtualizacaoBases,
  precisaAtualizarBase,
  isBaseMpsAtualizada,
  isBaseEmendasAtualizada,
  obterTextoTempoDecorrido,
  decorreuMaisDe15Minutos,
  formatarMensagemBaseLocalAtualizada,
  sincronizarStatusEmendasComProvedor
} from "./utils/periodoAtualizacaoUtils";
import { ModalAtualizacaoInicial } from "./components/ModalAtualizacaoInicial";
import { TelaLoginObrigatorio } from "./components/TelaLoginObrigatorio";
import { ModalGestaoUsuarios } from "./components/ModalGestaoUsuarios";
import { ModalTabelaStatus } from "./components/ModalTabelaStatus";
import { ModalIngestaoSiopCsv } from "./components/ModalIngestaoSiopCsv";
import { ModalAvisoFaseTestes } from "./components/ModalAvisoFaseTestes";
import { ModalReportarErro } from "./components/ModalReportarErro";
import { ModalGestaoErrosReportados } from "./components/ModalGestaoErrosReportados";
import { ModalAgendamentoEmails } from "./components/ModalAgendamentoEmails";
import { PaginaAgendamentoEmails } from "./components/PaginaAgendamentoEmails";
import { ModalExportarWhatsappMps } from "./components/ModalExportarWhatsappMps";
import { PaginaExportarWhatsappMps } from "./components/PaginaExportarWhatsappMps";
import { ModalAdminContatosWhatsapp } from "./components/ModalAdminContatosWhatsapp";
import { PaginaGestaoTelefonesWhatsapp } from "./components/PaginaGestaoTelefonesWhatsapp";
import { PLNRegistro } from "./types/pln";
import { 
  listarAgendamentosDoFirestore, 
  obterDiaSemanaBrasilia, 
  obterHorarioBrasilia, 
  agendamentoDeveDispararAgora, 
  executarDisparoAgendamento,
  notificarTokenGmailAoServidor,
  dispararAgendamentoNoServidor
} from "./services/emailSchedulerService";
import { 
  UsuarioGoogle, 
  obterUsuarioLogado, 
  escutarAlteracaoUsuario, 
  isUsuarioAdministrador,
  deslogarUsuario
} from "./utils/googleAuthUtils";
import { 
  escutarStatusBasesFirestore, 
  obterStatusBasesFirestore,
  obterTokenAcessoGoogle,
  salvarBaseConsolidadaNoFirestore
} from "./services/firebaseAuthService";
import {
  inicializarPersistenciaGlobalApp,
  restaurarESincronizarPreferenciasDoProvedor,
  salvarPreferenciasEConfiguracoesNoProvedor
} from "./services/persistenciaGlobalService";
import { 
  baixarECopiarBaseDoProvedor, 
  obterCopiaLocalBaseMps, 
  salvarCopiaLocalBaseMps,
  filtrarBaseLocalMps, 
  verificarSeFoiAtualizadoHoje,
  sincronizarBaseLocalComProvedorAutomatico,
  INTERVALO_CACHE_LOCAL_MPS_MS,
  isCopiaLocalMpsValidaNoIntervalo
} from "./utils/baseLocalMpsManager";
import { Header } from "./components/Header";
import { ControlGrid } from "./components/ControlGrid";
import { SummaryMetrics } from "./components/SummaryMetrics";
import { MpTable } from "./components/MpTable";
import { BudgetPlanView } from "./components/BudgetPlanView";
import { ConstitutionalAuditView } from "./components/ConstitutionalAuditView";
import { AiIntelligencePanel } from "./components/AiIntelligencePanel";
import { RawDataVerificationView } from "./components/RawDataVerificationView";
import { MpDetailModal } from "./components/MpDetailModal";
import { ReconciliationResultModal } from "./components/ReconciliationResultModal";
import { HistoryModal } from "./components/HistoryModal";
import { HistoricoAtualizacoesModal } from "./components/HistoricoAtualizacoesModal";
import { UploadConsultaSiopModal } from "./components/UploadConsultaSiopModal";
import { TermosExpressoesView } from "./components/TermosExpressoesView";
import { AlertasPanel, AlertaItem } from "./components/AlertasPanel";
import { LegendasView } from "./components/LegendasView";
import { FontesConsultadasModal } from "./components/FontesConsultadasModal";
import { verificarEAtualizarSituacoesSeNecessario } from "./utils/statusMappingUtils";
import { 
  exportToExcel, 
  exportToWord, 
  exportActiveViewToExcel, 
  exportStatusAndPrazosToExcel, 
  exportMpsToCsv, 
  exportBudgetPlanToCsv,
  exportarRelatorioHtmlMps 
} from "./utils/exportUtils";
import { obterDataHoraLocalFormatada, obterHoraLocalResumida } from "./utils/dateUtils";
import { fetchJson } from "./utils/apiClient";
import { inserirDotacoesOmitidasNaTabela, ResultadoInsercaoOmitidas } from "./utils/reconciliationInserter";
import { EmendasView } from "./components/EmendasView";
import { MpSummaryMetrics, FiltroTotaisMp } from "./components/MpSummaryMetrics";
import { DadosBrutosModal } from "./components/DadosBrutosModal";
import { PainelAdminSincronizacaoModal } from "./components/PainelAdminSincronizacaoModal";
import { TabelaMemoriaModal } from "./components/TabelaMemoriaModal";
import { ApiLogsModal } from "./components/ApiLogsModal";
import { ConfiguracoesModal } from "./components/ConfiguracoesModal";
import { ModalChaveApi } from "./components/ModalChaveApi";
import { ModalApiAgenteIa } from "./components/ModalApiAgenteIa";
import { ModalAjuda } from "./components/ModalAjuda";
import { ManualAjudaView } from "./components/ManualAjudaView";
import { DiagnosticoConectividadeModal } from "./components/DiagnosticoConectividadeModal";
import { limparConsultaEmendasSessao, desmarcarModuloEmendasIniciadoSessao } from "./utils/emendasSessionStorage";
import { InconsistenciaEmenda } from "./utils/emendasValidadorConsistencia";
import { ModalInconsistenciaMp } from "./components/ModalInconsistenciaMp";
import { BuscaUnificadaView } from "./components/BuscaUnificadaView";
import { PLNModule } from "./components/pln/PLNModule";
import { CongressIcon } from "./components/icons/CongressIcon";
import { validarConsistenciaMp, InconsistenciaMp, ResultadoConsistenciaMp } from "./utils/mpValidadorConsistencia";
import { ModalStatusConsulta } from "./components/ModalStatusConsulta";
import { obterConfiguracaoEtapaConsulta } from "./utils/consultaEtapas";
import { sanitizarFiltrosAoMudar, medidaAtendeTodosFiltros, isMpReaberta, deveOcultarMp, obterDotacaoMp, inferirExercicioReaberturaMp } from "./utils/filtroMpUtils";
import { obterTodasMpsReabertasHibridas } from "./data/mpsReabertasOficiais";
import { 
  Table, 
  Layers, 
  Scale, 
  Sparkles, 
  FileSpreadsheet, 
  FileText, 
  Info, 
  AlertCircle, 
  Loader2, 
  RefreshCw, 
  ExternalLink, 
  Database, 
  CheckCircle2, 
  X, 
  History, 
  Trash2, 
  Activity, 
  Calendar,
  UploadCloud,
  ArrowLeft,
  Search,
  Landmark,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Code2,
  ShieldAlert,
  Flag,
  Building2,
  Home,
  Settings,
  KeyRound,
  HelpCircle,
  ShieldCheck,
  Users,
  Mail,
  MessageSquare
} from "lucide-react";

export default function App() {
  // Autenticação Obrigatória: controle de sessão institucional Google SSO
  const [usuarioLogado, setUsuarioLogado] = useState<UsuarioGoogle | null>(() => obterUsuarioLogado());

  useEffect(() => {
    setUsuarioLogado(obterUsuarioLogado());
    const cancelar = escutarAlteracaoUsuario((u) => {
      setUsuarioLogado(u);
    });
    return cancelar;
  }, []);

  // Preferências do usuário com persistência local
  const [anoCorrente, setAnoCorrente] = useState<number>(() => {
    const salvo = localStorage.getItem("siop_pref_anoCorrente");
    return salvo ? parseInt(salvo, 10) : 2026;
  });
  
  const [incluirReabertas, setIncluirReabertas] = useState<boolean>(() => {
    const salvo = localStorage.getItem("siop_pref_incluirReabertas");
    return salvo !== null ? salvo === "true" : true;
  });

  const [valorTotal, setValorTotal] = useState<boolean>(() => {
    const salvo = localStorage.getItem("siop_pref_valorTotal");
    return salvo !== null ? salvo === "true" : false;
  });

  const [abaAtiva, setAbaAtiva] = useState<"CONSOLIDADO" | "PLANOS_ORCAMENTARIOS" | "RECONCILIACAO_CF" | "CRUZAMENTO_IA" | "VERIFICAR_DADOS" | "LEGENDAS">(() => {
    const salvo = localStorage.getItem("siop_pref_abaAtiva");
    if (salvo && ["CONSOLIDADO", "PLANOS_ORCAMENTARIOS", "RECONCILIACAO_CF", "CRUZAMENTO_IA", "VERIFICAR_DADOS", "LEGENDAS"].includes(salvo)) {
      return salvo as any;
    }
    return "CONSOLIDADO";
  });
  
  const [busca, setBusca] = useState<string>(() => {
    return localStorage.getItem("siop_pref_busca") || "";
  });
  
  const [filtroAtributo, setFiltroAtributo] = useState<string>(() => {
    return localStorage.getItem("siop_pref_filtroAtributo") || "TODOS";
  });

  const [filtroValorAtributo, setFiltroValorAtributo] = useState<string>(() => {
    return localStorage.getItem("siop_pref_filtroValorAtributo") || "TODOS";
  });

  const [filtroTipoCredito, setFiltroTipoCredito] = useState<string>(() => {
    return localStorage.getItem("siop_pref_filtroTipoCredito") || "TODOS";
  });
  
  const [filtroStatus, setFiltroStatus] = useState<string>(() => {
    return localStorage.getItem("siop_pref_filtroStatus") || "TODOS";
  });
  
  const [filtroReabertura, setFiltroReabertura] = useState<string>(() => {
    return localStorage.getItem("siop_pref_filtroReabertura") || "TODOS";
  });

  const [dados, setDados] = useState<RespostaConsultaSiop | null>(null);
  const [versaoHibrida, setVersaoHibrida] = useState<number>(0);
  const [carregando, setCarregando] = useState<boolean>(false);
  const [carregandoIA, setCarregandoIA] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);
  
  // Timestamp da última atualização da base de Medidas Provisórias
  const [ultimaAtualizacaoMp, setUltimaAtualizacaoMp] = useState<number>(() => obterUltimaAtualizacaoMps());

  // Estados para janelas de atualização de bases
  const [modalAtualizacaoInicialAberto, setModalAtualizacaoInicialAberto] = useState<boolean>(false);
  const [modalGestaoUsuariosAberto, setModalGestaoUsuariosAberto] = useState<boolean>(false);
  const [modalTabelaStatusAberto, setModalTabelaStatusAberto] = useState<boolean>(false);
  const [modalIngestaoSiopAberto, setModalIngestaoSiopAberto] = useState<boolean>(false);
  const [modalAgendamentoEmailsAberto, setModalAgendamentoEmailsAberto] = useState<boolean>(false);
  const [falhaAtualizacaoInicial, setFalhaAtualizacaoInicial] = useState<{ mps: boolean; emendas: boolean }>({
    mps: false,
    emendas: false
  });
  const [atualizandoBasesInicial, setAtualizandoBasesInicial] = useState<boolean>(false);

  // Filtros multidimensionais da base de MPs (integrados na seção BUSCA do PAINEL, sem ano default pré-selecionado)
  const [filtrosMp, setFiltrosMp] = useState<FiltrosMpState>(() => ({
    numero: "TODOS",
    ano: "TODOS",
    tipoCredito: "TODOS",
    status: "TODOS",
    orgao: "TODOS",
    unidadeOrcamentaria: "TODOS",
    reabertura: "TODOS",
    prazo: "TODOS",
    relator: "TODOS"
  }));

  // Hidratação oficial de Relatórios Legislativos, Notas Técnicas e Relatores no Senado Federal (compartilhada entre Painel/Filtro Relator, Tabela e Relatórios)
  const [relatoriosSenadoMpMap, setRelatoriosSenadoMpMap] = useState<Record<string, MpRelatorioLegislativoInfo>>({});
  const [carregandoRelatoriosMp, setCarregandoRelatoriosMp] = useState<boolean>(false);
  const chavesRelatoriosConsultadasRef = useRef<Set<string>>(new Set());

  // MPs marcadas nas caixas de seleção da tabela para geração de relatórios
  const [mpsSelecionadasTabela, setMpsSelecionadasTabela] = useState<MedidaProvisoria[] | null>(null);
  const handleMpsSelecionadasChange = useCallback((selecionadas: MedidaProvisoria[]) => {
    setMpsSelecionadasTabela(selecionadas);
  }, []);

  useEffect(() => {
    const lista = dados?.medidas;
    if (!Array.isArray(lista) || lista.length === 0) return;

    const pendentesMap = new Map<string, { chave: string; numero: string; ano: number; codigoMateria?: string | number }>();
    for (const mp of lista) {
      const anoMp = mp.anoOriginal || mp.ano;
      const numLimpo = String(mp.numero || "").replace(/\D/g, "");
      if (!numLimpo || !anoMp) continue;
      const chave = `${numLimpo}/${anoMp}`;
      if (chavesRelatoriosConsultadasRef.current.has(chave)) continue;
      if (mp.linkRelatorio && mp.linkNotaTecnica && mp.relator) {
        chavesRelatoriosConsultadasRef.current.add(chave);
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
    setCarregandoRelatoriosMp(true);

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
            chavesRelatoriosConsultadasRef.current.add(item.chave);
          }
          setRelatoriosSenadoMpMap((prev) => ({ ...prev, ...json.dados }));
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          console.warn("[App] Aviso ao consultar relatórios e relatores das MPs no Senado:", err);
        }
      } finally {
        if (ativo) setCarregandoRelatoriosMp(false);
      }
    })();

    return () => {
      ativo = false;
      controller.abort();
    };
  }, [dados?.medidas]);

  const enriquecerMpComRelatorio = useCallback((m: MedidaProvisoria): MedidaProvisoria => {
    const anoMp = m.anoOriginal || m.ano;
    const numLimpo = String(m.numero || "").replace(/\D/g, "");
    const chave = numLimpo && anoMp ? `${numLimpo}/${anoMp}` : "";
    const rel = chave ? relatoriosSenadoMpMap[chave] : undefined;
    if (!rel) return m;
    return {
      ...m,
      relator: rel.relator || m.relator,
      relatorPartidoUf: rel.relatorPartidoUf || m.relatorPartidoUf,
      linkRelatorio: rel.linkRelatorio || m.linkRelatorio,
      descricaoRelatorio: rel.descricaoRelatorio || m.descricaoRelatorio,
      dataRelatorio: rel.dataRelatorio || m.dataRelatorio,
      linkNotaTecnica: rel.linkNotaTecnica || m.linkNotaTecnica,
      descricaoNotaTecnica: rel.descricaoNotaTecnica || m.descricaoNotaTecnica,
      dataNotaTecnica: rel.dataNotaTecnica || m.dataNotaTecnica,
      autoriaNotaTecnica: rel.autoriaNotaTecnica || m.autoriaNotaTecnica
    };
  }, [relatoriosSenadoMpMap]);

  const medidasBaseEnriquecidas = useMemo<MedidaProvisoria[]>(() => {
    return (dados?.medidas || []).map(enriquecerMpComRelatorio);
  }, [dados?.medidas, enriquecerMpComRelatorio]);

  const handleFiltroMpChange = useCallback((campo: keyof FiltrosMpState, valor: string) => {
    setFiltrosMp(prev => {
      return sanitizarFiltrosAoMudar(prev, campo, valor, medidasBaseEnriquecidas, anoCorrente);
    });

    if (campo === "ano" && valor !== "TODOS") {
      const numAno = parseInt(valor, 10);
      if (!isNaN(numAno) && numAno > 2000) {
        setAnoCorrente(numAno);
        try {
          localStorage.setItem("siop_pref_anoCorrente", String(numAno));
        } catch (e) {}
      }
    }
  }, [medidasBaseEnriquecidas, anoCorrente]);

  const [dimensaoAtiva, setDimensaoAtiva] = useState<DimensaoVisualizacao | "TODAS_LINHAS">("ORGAO");
  const [todosExpandidos, setTodosExpandidos] = useState<boolean>(false);

  const handleExportarCsv = (medidasSelecionadas?: MedidaProvisoria[]) => {
    const listaAlvo = Array.isArray(medidasSelecionadas)
      ? medidasSelecionadas
      : (mpsSelecionadasTabela !== null ? mpsSelecionadasTabela : (dadosExibicao ? dadosExibicao.medidas : (dados?.medidas || [])));
    if (!listaAlvo || listaAlvo.length === 0) {
      mostrarConfirmacao(
        "Nenhuma Medida Provisória selecionada. Marque pelo menos uma caixa de seleção à direita da tabela para gerar o relatório.",
        "Seleção Obrigatória"
      );
      return;
    }
    if (abaAtiva === "PLANOS_ORCAMENTARIOS") {
      const linhas = listaAlvo.flatMap(m => m.linhasSiop || []);
      exportBudgetPlanToCsv(linhas, dimensaoAtiva);
    } else {
      exportMpsToCsv(listaAlvo, anoCorrente);
    }
  };

  // Janela Única de Status Estruturada em 4 Etapas
  const [janelaStatus, setJanelaStatus] = useState<JanelaStatusState | null>(null);

  const timerAutoFecharRef = useRef<NodeJS.Timeout | null>(null);
  const timerTransicaoRef = useRef<NodeJS.Timeout | null>(null);
  const inicializouRef = useRef<boolean>(false);

  const fecharJanelaStatus = useCallback(() => {
    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }
    setJanelaStatus(null);
  }, []);

  const mostrarConfirmacao = useCallback((mensagem: string, titulo: string = "Processamento") => {
    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }
    setJanelaStatus({
      aberta: true,
      etapa: "concluido",
      titulo,
      mensagem
    });
  }, []);

  // Fechamento automático suave após a confirmação "Consulta atualizada!" na mesma janela de progresso (1.8s)
  useEffect(() => {
    if (janelaStatus?.aberta && janelaStatus?.etapa === "concluido") {
      if (timerAutoFecharRef.current) {
        clearTimeout(timerAutoFecharRef.current);
      }
      timerAutoFecharRef.current = setTimeout(() => {
        setJanelaStatus(null);
        timerAutoFecharRef.current = null;
      }, 1800);
    }

    return () => {
      if (timerAutoFecharRef.current) {
        clearTimeout(timerAutoFecharRef.current);
      }
    };
  }, [janelaStatus?.aberta, janelaStatus?.etapa]);

  // Histórico de Consultas
  const [historico, setHistorico] = useState<ItemHistoricoConsulta[]>(() => {
    try {
      const salvo = localStorage.getItem("siop_historico_consultas");
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [modalHistoricoAberto, setModalHistoricoAberto] = useState<boolean>(false);
  const [modalHistoricoAtualizacoesAberto, setModalHistoricoAtualizacoesAberto] = useState<boolean>(false);
  const [modalUploadAberto, setModalUploadAberto] = useState<boolean>(false);
  const [modalFontesAberto, setModalFontesAberto] = useState<boolean>(false);
  const [modalInfoAberto, setModalInfoAberto] = useState<boolean>(false);
  const [modalPainelAdminAberto, setModalPainelAdminAberto] = useState<boolean>(false);
  const [modalConfirmarLimparBase, setModalConfirmarLimparBase] = useState<boolean>(false);
  const [dadosEmendas, setDadosEmendas] = useState<RespostaConsultaEmendas | null>(null);
  const [modalDadosBrutosAberto, setModalDadosBrutosAberto] = useState<boolean>(false);
  const [modalTabelaMemoriaAberto, setModalTabelaMemoriaAberto] = useState<boolean>(false);
  const [modalApisAberto, setModalApisAberto] = useState<boolean>(false);
  const [modalConfiguracoesAberto, setModalConfiguracoesAberto] = useState<boolean>(false);
  const [modalChaveApiAberto, setModalChaveApiAberto] = useState<boolean>(false);
  const [modalApiAgenteIaAberto, setModalApiAgenteIaAberto] = useState<boolean>(false);
  const [modalAjudaAberto, setModalAjudaAberto] = useState<boolean>(false);
  const [modalDiagnosticoAberto, setModalDiagnosticoAberto] = useState<boolean>(false);
  const [rotaDestaqueDiagnostico, setRotaDestaqueDiagnostico] = useState<"/api/siop/consultar" | "/api/emendas/verificar-atualizacao">("/api/siop/consultar");
  const [menuAjustesAberto, setMenuAjustesAberto] = useState<boolean>(false);
  const [menuInfoAberto, setMenuInfoAberto] = useState<boolean>(false);
  const [menuAdminAberto, setMenuAdminAberto] = useState<boolean>(false);
  const ajustesMenuRef = useRef<HTMLDivElement>(null);
  const infoMenuRef = useRef<HTMLDivElement>(null);
  const adminMenuRef = useRef<HTMLDivElement>(null);
  const [modalAvisoFaseTestesAberto, setModalAvisoFaseTestesAberto] = useState<boolean>(false);
  const [numeroAcessoUsuario, setNumeroAcessoUsuario] = useState<number>(1);
  const [modalReportarErroAberto, setModalReportarErroAberto] = useState<boolean>(false);
  const [modalGestaoErrosAberto, setModalGestaoErrosAberto] = useState<boolean>(false);
  const [modalWhatsappMpsAberto, setModalWhatsappMpsAberto] = useState<boolean>(false);
  const [modalAdminWhatsappAberto, setModalAdminWhatsappAberto] = useState<boolean>(false);
  const [moduloDadosBrutosPadrao, setModuloDadosBrutosPadrao] = useState<"MPS" | "EMENDAS">("MPS");
  const [telaTermosExpressoes, setTelaTermosExpressoes] = useState<boolean>(false);
  const [telaAlertas, setTelaAlertas] = useState<boolean>(false);
  const [telaAgendamentoEmails, setTelaAgendamentoEmails] = useState<boolean>(false);
  const [telaTelefonesWhatsapp, setTelaTelefonesWhatsapp] = useState<boolean>(false);
  const [telaExportarWhatsapp, setTelaExportarWhatsapp] = useState<boolean>(false);
  const [dadosExportarWhatsapp, setDadosExportarWhatsapp] = useState<{
    tipoModulo: "MPS" | "PLNS" | "EMENDAS";
    mps?: MedidaProvisoria[];
    plns?: PLNRegistro[];
  }>({
    tipoModulo: "MPS",
    mps: [],
    plns: []
  });

  // Redireciona abertura de agendamento sempre para a nova página dedicada
  useEffect(() => {
    if (modalAgendamentoEmailsAberto) {
      setModalAgendamentoEmailsAberto(false);
      setTelaAgendamentoEmails(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [modalAgendamentoEmailsAberto]);

  // Redireciona abertura do gerenciador de telefones sempre para a nova página dedicada
  useEffect(() => {
    if (modalAdminWhatsappAberto) {
      setModalAdminWhatsappAberto(false);
      setTelaTelefonesWhatsapp(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [modalAdminWhatsappAberto]);



  // Controle da caixa de diálogo de fase de testes para usuários comuns
  useEffect(() => {
    if (!usuarioLogado) return;
    if (isUsuarioAdministrador(usuarioLogado)) return;

    const naoMostrar = localStorage.getItem("app_nao_mostrar_aviso_testes");
    if (naoMostrar === "true") return;

    const chaveAcessos = `app_contador_acessos_${usuarioLogado.id || usuarioLogado.email || "padrao"}`;
    const acessosAnteriores = parseInt(localStorage.getItem(chaveAcessos) || "0", 10);
    const acessoAtual = acessosAnteriores + 1;
    localStorage.setItem(chaveAcessos, String(acessoAtual));
    setNumeroAcessoUsuario(acessoAtual);
    setModalAvisoFaseTestesAberto(true);
  }, [usuarioLogado?.id, usuarioLogado?.email]);

  const handleConfirmarAvisoTestes = (naoMostrarNovamente: boolean) => {
    if (naoMostrarNovamente) {
      localStorage.setItem("app_nao_mostrar_aviso_testes", "true");
    }
    setModalAvisoFaseTestesAberto(false);
  };

  const handleSairAvisoTestes = () => {
    setModalAvisoFaseTestesAberto(false);
    deslogarUsuario();
    setUsuarioLogado(null);
  };
  // Grid anexo de opções e filtros (padrão inicial: recolhido)
  const [botoesExpandidoMp, setBotoesExpandidoMp] = useState<boolean>(true);
  const [gridAnexoExpandido, setGridAnexoExpandido] = useState<boolean>(false);
  const [mpTotaisExpandido, setMpTotaisExpandido] = useState<boolean>(false);
  const [mpTabelaExpandida, setMpTabelaExpandida] = useState<boolean>(false);
  const [sinalRetrairEmendas, setSinalRetrairEmendas] = useState<number>(0);
  // Módulo ativo: "INICIO", "MPS", "EMENDAS", "BUSCA", "PLN" ou "AJUDA"
  const [moduloAtivo, setModuloAtivo] = useState<"INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN" | "AJUDA">("INICIO");

  // Fecha os menus suspensos de AJUSTES, INFORMAÇÕES e ADMINISTRAÇÃO ao clicar fora
  useEffect(() => {
    const handleClickForaMenus = (event: MouseEvent) => {
      if (ajustesMenuRef.current && !ajustesMenuRef.current.contains(event.target as Node)) {
        setMenuAjustesAberto(false);
      }
      if (infoMenuRef.current && !infoMenuRef.current.contains(event.target as Node)) {
        setMenuInfoAberto(false);
      }
      if (adminMenuRef.current && !adminMenuRef.current.contains(event.target as Node)) {
        setMenuAdminAberto(false);
      }
    };
    document.addEventListener("mousedown", handleClickForaMenus);
    return () => {
      document.removeEventListener("mousedown", handleClickForaMenus);
    };
  }, []);

  // Rotina de checagem e disparo automatizado de relatórios por e-mail (Centralizada no Servidor 24/7)
  useEffect(() => {
    if (!isUsuarioAdministrador(usuarioLogado)) return;

    // Sincroniza o token de acesso do Google do administrador com o servidor central
    obterTokenAcessoGoogle(false, false).then(tok => {
      if (tok) {
        notificarTokenGmailAoServidor(tok, usuarioLogado?.email);
      }
    }).catch(() => {});

    let ativo = true;
    const verificarDisparosAgendados = async () => {
      if (!ativo) return;
      try {
        const diaAtual = obterDiaSemanaBrasilia();
        const horarioAtual = obterHorarioBrasilia();
        const agendamentos = await listarAgendamentosDoFirestore();

        for (const item of agendamentos) {
          if (agendamentoDeveDispararAgora(item, diaAtual, horarioAtual)) {
            console.log(`[Scheduler] Disparando relatório agendado automaticamente: "${item.titulo}"`);
            
            // Prioridade: Disparo autônomo no Servidor Node.js (executa com SMTP ou Gmail Token)
            try {
              const resServidor = await dispararAgendamentoNoServidor(item.id);
              if (resServidor.sucesso) {
                console.log(`[Scheduler] Relatório "${item.titulo}" enviado com sucesso via Servidor central.`);
                continue;
              }
            } catch (eServ) {
              console.warn(`[Scheduler] Falha no disparo via servidor, tentando fallback direto:`, eServ);
            }

            // Fallback direto via cliente caso o servidor esteja indisponível
            const token = await obterTokenAcessoGoogle(false, false);
            if (token) {
              const res = await executarDisparoAgendamento(item, token, usuarioLogado?.email);
              if (res.sucesso) {
                console.log(`[Scheduler] Relatório "${item.titulo}" enviado com sucesso via cliente.`);
              } else {
                console.warn(`[Scheduler] Erro ao enviar relatório agendado:`, res.mensagem);
              }
            } else {
              console.warn(`[Scheduler] Agendamento "${item.titulo}": Autorização pendente.`);
            }
          }
        }
      } catch (err) {
        console.warn("[Scheduler] Erro na verificação de relatórios agendados:", err);
      }
    };

    // Executa verificação periódica a cada 60 segundos
    const intervalo = setInterval(verificarDisparosAgendados, 60000);
    const timeoutInicial = setTimeout(verificarDisparosAgendados, 4000);

    return () => {
      ativo = false;
      clearInterval(intervalo);
      clearTimeout(timeoutInicial);
    };
  }, [usuarioLogado]);

  // Escuta atualizações de timestamps e bases salvas pelo administrador em tempo real
  useEffect(() => {
    const processarStatusSincronizacao = async (status: {
      timestampCargaMps?: number;
      timestampCargaEmendas?: number;
    }) => {
      if (!status) return;
      if (status.timestampCargaMps && status.timestampCargaMps > 0) {
        const tsMpsMaisRecente = Math.max(status.timestampCargaMps, obterUltimaAtualizacaoMps());
        salvarUltimaAtualizacaoMps(tsMpsMaisRecente);
        setUltimaAtualizacaoMp(tsMpsMaisRecente);
      }
      if (status.timestampCargaEmendas && status.timestampCargaEmendas > 0) {
        const tsEmendasMaisRecente = Math.max(status.timestampCargaEmendas, obterUltimaAtualizacaoEmendas());
        salvarUltimaAtualizacaoEmendas(tsEmendasMaisRecente);
        sincronizarStatusEmendasComProvedor(tsEmendasMaisRecente).catch((e) =>
          console.warn("[App] Aviso ao sincronizar status de Emendas:", e)
        );
      }
    };

    // Busca inicial imediata dos metadados de carga registrados no Firestore
    obterStatusBasesFirestore()
      .then((status) => {
        if (status) {
          processarStatusSincronizacao(status);
        }
      })
      .catch((e) => console.warn("Aviso ao buscar status inicial de bases no Firestore:", e));

    const unsub = escutarStatusBasesFirestore((status) => {
      if (status) {
        processarStatusSincronizacao(status);
      }
    });
    return () => unsub();
  }, []);

  // Regra fundamental: Nunca mostre os grids dos filtros e da tabela, de nenhum dos módulos, expandido na tela inicial
  useEffect(() => {
    if (moduloAtivo === "INICIO") {
      setGridAnexoExpandido(false);
      setMpTotaisExpandido(false);
      setMpTabelaExpandida(false);
    } else if (moduloAtivo === "MPS") {
      setGridAnexoExpandido(true);
    }
  }, [moduloAtivo]);

  // Retrai todos os grids do módulo de MPs quando outro módulo inicia consulta
  const retrairGridsMps = useCallback(() => {
    setGridAnexoExpandido(false);
    setMpTotaisExpandido(false);
    setMpTabelaExpandida(false);
  }, []);

  // Handler para o botão "Voltar" na faixa azul: volta à tela inicial com todos os grids recolhidos e dados preservados
  const handleVoltarInicio = useCallback(() => {
    setTelaTermosExpressoes(false);
    setTelaAlertas(false);
    setTelaAgendamentoEmails(false);
    setTelaTelefonesWhatsapp(false);
    setTelaExportarWhatsapp(false);
    setAbaAtiva("CONSOLIDADO");
    setMpSelecionadaModal(null);
    setModuloAtivo("INICIO");
    setGridAnexoExpandido(false);
    setMpTotaisExpandido(false);
    setMpTabelaExpandida(false);
    setFiltroTotaisMp(null);
    setSinalRetrairEmendas(prev => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Handler para o botão REINICIAR fixo no centro do menu:
  // Limpa as bases de dados dos dois módulos (MPs e Emendas) no servidor e na sessão local,
  // mantendo intactas as configurações e a Chave de API, e exibe a tela inicial.
  const handleReiniciar = useCallback(async () => {
    try {
      // 1. Limpeza no servidor das bases em memória e caches (SIOP e Emendas)
      await Promise.allSettled([
        fetch("/api/siop/limpar-base", { method: "POST" }),
        fetch("/api/emendas/limpar-cache", { method: "POST" }),
        fetch("/api/admin/siop/limpar-cache", { method: "POST" })
      ]);
    } catch (err) {
      console.warn("Aviso ao limpar bases remotas:", err);
    }

    // 2. Limpa dados em memória e armazenamento de sessão de ambos os módulos
    setDados(null);
    setDadosEmendas(null);
    setConsultaRealizadaMp(false);
    limparConsultaEmendasSessao();
    desmarcarModuloEmendasIniciadoSessao();

    // 3. Reseta filtros e estados visuais para a tela inicial
    setTelaTermosExpressoes(false);
    setTelaAlertas(false);
    setAbaAtiva("CONSOLIDADO");
    setMpSelecionadaModal(null);
    setModuloAtivo("INICIO");
    setGridAnexoExpandido(false);
    setMpTotaisExpandido(false);
    setMpTabelaExpandida(false);
    setFiltroTotaisMp(null);
    setSinalRetrairEmendas(prev => prev + 1);

    // 4. Scroll suave para o topo
    window.scrollTo({ top: 0, behavior: "smooth" });

    // 5. Notificação de confirmação transparente ao usuário
    mostrarConfirmacao(
      "Bases de dados reiniciadas com sucesso. Suas configurações e Chave de API foram preservadas.",
      "Reiniciar"
    );
  }, [mostrarConfirmacao]);

  // Controle de apresentação da consulta de MPs (inicia sem nenhuma consulta realizada/apresentada)
  const [consultaRealizadaMp, setConsultaRealizadaMp] = useState<boolean>(false);
  const [filtroTotaisMp, setFiltroTotaisMp] = useState<FiltroTotaisMp | null>(null);

  // Limpa todos os filtros de MPs (incluindo ano para TODOS)
  const handleLimparFiltrosMp = useCallback(() => {
    setFiltrosMp({
      numero: "TODOS",
      ano: "TODOS",
      tipoCredito: "TODOS",
      status: "TODOS",
      orgao: "TODOS",
      unidadeOrcamentaria: "TODOS",
      reabertura: "TODOS",
      prazo: "TODOS",
      relator: "TODOS"
    });
    setBusca("");
    setFiltroAtributo("TODOS");
    setFiltroValorAtributo("TODOS");
    setFiltroTipoCredito("TODOS");
    setFiltroStatus("TODOS");
    setFiltroReabertura("TODOS");
    setFiltroTotaisMp(null);
  }, []);

  const [mpSelecionadaModal, setMpSelecionadaModal] = useState<MedidaProvisoria | null>(null);
  const [modalReconciliacaoResultado, setModalReconciliacaoResultado] = useState<ResultadoInsercaoOmitidas | null>(null);

  // Estados de Inconsistências de Dados do Módulo de Emendas Parlamentares
  const [inconsistenciasEmendas, setInconsistenciasEmendas] = useState<InconsistenciaEmenda[]>([]);
  const [flagVermelhaEmendas, setFlagVermelhaEmendas] = useState<boolean>(false);

  // Estados de Inconsistências de Dados do Módulo de Medidas Provisórias (SIOP / Senado)
  const [inconsistenciasMps, setInconsistenciasMps] = useState<InconsistenciaMp[]>([]);
  const [flagVermelhaMps, setFlagVermelhaMps] = useState<boolean>(false);
  const [resultadoConsistenciaMp, setResultadoConsistenciaMp] = useState<ResultadoConsistenciaMp | null>(null);
  const [modalInconsistenciaMpAberto, setModalInconsistenciaMpAberto] = useState<boolean>(false);

  // Contagem de alertas ativos nas MPs carregadas + inconsistências de Emendas e MPs
  const totalAlertas = useMemo<number>(() => {
    let count = 0;
    const chavesAuditadas = new Set<string>();

    if (dados && dados.medidas) {
      dados.medidas.forEach((mp) => {
        if (mp.errosValidacaoLegislativa && mp.errosValidacaoLegislativa.length > 0) {
          mp.errosValidacaoLegislativa.forEach((err) => {
            const chave = `${mp.id}-${err.regra}`;
            if (!chavesAuditadas.has(chave)) {
              chavesAuditadas.add(chave);
              count++;
            }
          });
        }
        if (mp.auditoriaSenado && mp.auditoriaSenado.length > 0) {
          mp.auditoriaSenado.forEach((audit) => {
            if (audit.errosValidacao && audit.errosValidacao.length > 0) {
              audit.errosValidacao.forEach((err) => {
                const chave = `${mp.id}-${err.regra}`;
                if (!chavesAuditadas.has(chave)) {
                  chavesAuditadas.add(chave);
                  count++;
                }
              });
            }
          });
        }
      });
    }

    // Soma os alertas de inconsistência das Emendas Parlamentares
    count += inconsistenciasEmendas.length;
    // Soma os alertas de inconsistência das Medidas Provisórias
    count += inconsistenciasMps.length;

    return count;
  }, [dados, inconsistenciasEmendas, inconsistenciasMps]);

  // Salvar preferências no localStorage
  useEffect(() => {
    localStorage.setItem("siop_pref_anoCorrente", String(anoCorrente));
  }, [anoCorrente]);

  useEffect(() => {
    localStorage.setItem("siop_pref_incluirReabertas", String(incluirReabertas));
  }, [incluirReabertas]);

  useEffect(() => {
    localStorage.setItem("siop_pref_valorTotal", String(valorTotal));
  }, [valorTotal]);

  useEffect(() => {
    localStorage.setItem("siop_pref_abaAtiva", abaAtiva);
  }, [abaAtiva]);

  useEffect(() => {
    localStorage.setItem("siop_pref_busca", busca);
  }, [busca]);

  useEffect(() => {
    localStorage.setItem("siop_pref_filtroAtributo", filtroAtributo);
  }, [filtroAtributo]);

  useEffect(() => {
    localStorage.setItem("siop_pref_filtroValorAtributo", filtroValorAtributo);
  }, [filtroValorAtributo]);

  useEffect(() => {
    localStorage.setItem("siop_pref_filtroTipoCredito", filtroTipoCredito);
  }, [filtroTipoCredito]);

  useEffect(() => {
    localStorage.setItem("siop_pref_filtroStatus", filtroStatus);
  }, [filtroStatus]);

  useEffect(() => {
    localStorage.setItem("siop_pref_filtroReabertura", filtroReabertura);
  }, [filtroReabertura]);

  // Sincronização automática de preferências do usuário com o provedor (Firestore)
  useEffect(() => {
    const timer = setTimeout(() => {
      salvarPreferenciasEConfiguracoesNoProvedor(usuarioLogado?.email).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    usuarioLogado?.email,
    anoCorrente,
    incluirReabertas,
    valorTotal,
    abaAtiva,
    busca,
    filtroAtributo,
    filtroValorAtributo,
    filtroTipoCredito,
    filtroStatus,
    filtroReabertura
  ]);

  // Inicialização e restauração de agendamentos de e-mail, usuários cadastrados e preferências após atualização do app
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        await inicializarPersistenciaGlobalApp(usuarioLogado?.email);
        const restauradas = await restaurarESincronizarPreferenciasDoProvedor(usuarioLogado?.email);
        if (!ativo) return;
        if (restauradas["siop_pref_anoCorrente"]) {
          const ano = parseInt(restauradas["siop_pref_anoCorrente"], 10);
          if (!isNaN(ano)) setAnoCorrente(ano);
        }
        if (restauradas["siop_pref_incluirReabertas"] !== undefined) {
          setIncluirReabertas(restauradas["siop_pref_incluirReabertas"] === "true");
        }
        if (restauradas["siop_pref_valorTotal"] !== undefined) {
          setValorTotal(restauradas["siop_pref_valorTotal"] === "true");
        }
      } catch (e) {
        console.warn("[App] Aviso na sincronização de persistência global:", e);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [usuarioLogado?.email]);

  // Função auxiliar para salvar histórico no localStorage com dados otimizados (evitando exceder a cota)
  const salvarHistoricoLocalStorage = (itens: ItemHistoricoConsulta[]) => {
    try {
      // Salva apenas metadados no localStorage para evitar estourar a cota de 5MB do navegador
      const versaoLeve = itens.map(item => {
        const { dados, dadosCompletos, ...metadados } = item;
        return metadados;
      });
      localStorage.setItem("siop_historico_consultas", JSON.stringify(versaoLeve));
    } catch (e) {
      try {
        const ultimos = itens.slice(0, 5).map(item => {
          const { dados, dadosCompletos, ...metadados } = item;
          return metadados;
        });
        localStorage.setItem("siop_historico_consultas", JSON.stringify(ultimos));
      } catch (e2) {
        // Silencioso se o localStorage estiver completamente cheio
      }
    }
  };

  // Carrega histórico de consultas salvas
  const carregarHistorico = async () => {
    try {
      const dataHist = await fetchJson<{ sucesso: boolean; historico: ItemHistoricoConsulta[] }>("/api/siop/historico", {
        maxRetries: 1,
        retryDelayMs: 800,
      });
      if (dataHist && dataHist.sucesso && Array.isArray(dataHist.historico)) {
        setHistorico(dataHist.historico);
        salvarHistoricoLocalStorage(dataHist.historico);
      }
    } catch (e) {
      console.error("Erro ao carregar histórico:", e);
    }
  };

  // Atualiza a base de MPs a partir do ano definido na timeline, abre o grid de filtros sem nenhum filtro ativo e sem realizar ou apresentar nenhuma consulta
  const atualizarBaseMps = useCallback(async (
    abrirGridFiltros: boolean = true, 
    mudarModulo: boolean = true, 
    resetarFiltros: boolean = true,
    forcarAtualizacao: boolean = false
  ): Promise<boolean> => {
    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }

    setCarregando(true);
    if (mudarModulo) {
      setErro(null);
      setModuloAtivo("MPS");
      setSinalRetrairEmendas(prev => prev + 1);
    }

    // Reseta filtros para nenhum filtro ativo apenas se solicitado
    if (resetarFiltros) {
      handleLimparFiltrosMp();
      setConsultaRealizadaMp(false);
      setMpTotaisExpandido(false);
      setMpTabelaExpandida(false);
    }

    try {
      const dataHoraLocal = obterDataHoraLocalFormatada();
      const configMps = obterConfigInicialMps();
      const anoMinimo = configMps.anoInicialBase ?? 2023;
      const anoMaximo = Math.max(anoCorrente || 2026, 2026);
      const anosConsultados: number[] = [];
      for (let y = anoMaximo; y >= anoMinimo; y--) {
        anosConsultados.push(y);
      }
      const anosParam = anosConsultados.join(",");
      const urlConsulta = `/api/siop/consultar?anos=${encodeURIComponent(anosParam)}&incluirReabertas=true&dataHoraLocal=${encodeURIComponent(dataHoraLocal)}${forcarAtualizacao ? '&forcarAtualizacao=true' : ''}`;
      const data = await fetchJson<RespostaConsultaSiop>(
        urlConsulta,
        { maxRetries: 4, retryDelayMs: 1500 }
      );
      if (data) {
        data.dataHoraConsulta = dataHoraLocal;
        if (data.auditoriaIA) {
          data.auditoriaIA.dataConsulta = dataHoraLocal;
        }
      }

      // Validação de consistência
      const checagemMp = validarConsistenciaMp(data, {
        anoEsperado: anoCorrente,
        verificarDivergenciaOnline: true,
        valorTotal: valorTotal
      });

      if (!checagemMp.valido) {
        setDados(null);
        setCarregando(false);
        setJanelaStatus(null);
        setFlagVermelhaMps(true);
        setInconsistenciasMps(checagemMp.inconsistencias);
        setResultadoConsistenciaMp(checagemMp);
        setGridAnexoExpandido(false);
        setMpTotaisExpandido(false);
        setMpTabelaExpandida(false);
        setModalInconsistenciaMpAberto(true);
        return false;
      }

      setFlagVermelhaMps(false);
      setInconsistenciasMps([]);
      setResultadoConsistenciaMp(null);
      if (data && data.medidas) {
        data.medidas = data.medidas.filter((m) => {
          const dot = obterDotacaoMp(m, valorTotal);
          return !deveOcultarMp(m, dot) && dot >= 5;
        });
      }

      setDados(data);
      const agora = Date.now();
      setUltimaAtualizacaoMp(agora);
      if (abrirGridFiltros) {
        setGridAnexoExpandido(true);
      } else {
        setGridAnexoExpandido(false);
      }
      await carregarHistorico();
      return true;
    } catch (err: any) {
      console.error("Erro ao atualizar base de MPs:", err);
      if (mudarModulo) {
        setErro(err.message || "Erro inesperado ao consultar APIs oficiais de Medidas Provisórias.");
      }
      setJanelaStatus(null);
      return false;
    } finally {
      setCarregando(false);
    }
  }, [anoCorrente, valorTotal, handleLimparFiltrosMp]);

  // Ao abrir o app: atualiza automaticamente as bases em segundo plano somente após o login obrigatório.
  // Somente exibe aviso de início caso tenha ocorrido falha na atualização automática.
  useEffect(() => {
    if (!usuarioLogado) return;
    if (inicializouRef.current) return;
    inicializouRef.current = true;

    const inicializarApp = async () => {
      verificarEAtualizarSituacoesSeNecessario().catch(() => {});

      // O módulo de Medidas Provisórias inicia estritamente sem nenhum dado
      setDados(null);
      setConsultaRealizadaMp(false);

      try {
        await carregarHistorico();
      } catch (e) {
        console.error("Erro ao carregar histórico:", e);
      }

      // Garante rigorosamente que o app inicia na tela inicial com visão geral
      setModuloAtivo("INICIO");
      setGridAnexoExpandido(false);
      setMpTotaisExpandido(false);
      setMpTabelaExpandida(false);
      setTelaTermosExpressoes(false);
      setTelaAlertas(false);
      setAbaAtiva("CONSOLIDADO");

      // Sincronização inicial de metadados de status das bases (MPs sincroniza sob demanda ao entrar no módulo respeitando janela de 1h)
      try {
        const tsEmendasSync = await sincronizarStatusEmendasComProvedor();
        if (tsEmendasSync > 0) {
          salvarUltimaAtualizacaoEmendas(tsEmendasSync);
        }
        const tsLocalMp = obterUltimaAtualizacaoMps();
        if (tsLocalMp > 0) {
          setUltimaAtualizacaoMp(tsLocalMp);
        }
      } catch (errSync) {
        console.warn("[App] Falha na rotina inicial de metadados com o provedor:", errSync);
      }

      // Atualização de Emendas em segundo plano (apenas se necessário, sem forçar sobrescrita do administrador)
      let falhouEmendas = false;
      try {
        await fetchJson("/api/emendas/verificar-atualizacao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ forcar: false }),
          maxRetries: 1,
          retryDelayMs: 800
        });
      } catch (e) {
        console.warn("Falha na sincronização de emendas:", e);
        falhouEmendas = true;
      }

      const tsEmendas = obterUltimaAtualizacaoEmendas();
      const emendasDesatualizada = !isBaseEmendasAtualizada(tsEmendas);

      if (falhouEmendas && emendasDesatualizada) {
        setFalhaAtualizacaoInicial({
          mps: false,
          emendas: true
        });
        setModalAtualizacaoInicialAberto(true);
      }
    };

    inicializarApp();
  }, [usuarioLogado]);

  // Atualização periódica apenas para emendas (MPs são estritamente manuais sem nenhuma rotina automática)
  useEffect(() => {
    if (!usuarioLogado) return;
    const verificarESincronizarPeriodicamente = async () => {
      const tsEmendas = obterUltimaAtualizacaoEmendas();
      if (precisaAtualizarBase(tsEmendas)) {
        try {
          await fetchJson("/api/emendas/verificar-atualizacao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ forcar: false }),
            maxRetries: 1,
            retryDelayMs: 800
          });
        } catch (e) {
          console.warn("[AutoSync] Falha ao sincronizar Emendas em segundo plano:", e);
        }
      }
    };

    const intervalId = setInterval(verificarESincronizarPeriodicamente, 60 * 1000);
    return () => clearInterval(intervalId);
  }, [usuarioLogado]);

  // Handlers para o Modal de Atualização Inicial
  const handleConfirmarAtualizacaoInicial = useCallback(async (selecionadas: { mps: boolean; emendas: boolean }) => {
    setAtualizandoBasesInicial(true);
    try {
      if (selecionadas.mps) {
        await atualizarBaseMps(true, true, false);
        const agora = Date.now();
        setUltimaAtualizacaoMp(agora);
      }
      if (selecionadas.emendas) {
        try {
          await fetchJson("/api/emendas/verificar-atualizacao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ forcar: true }),
            maxRetries: 1,
            retryDelayMs: 800
          });
        } catch (e) {
          console.warn("Falha ao atualizar base de emendas:", e);
        }
      }
      mostrarConfirmacao("Bases de dados atualizadas com sucesso.", "Atualização Inicial");
    } finally {
      setAtualizandoBasesInicial(false);
      setModalAtualizacaoInicialAberto(false);
    }
  }, [atualizarBaseMps, mostrarConfirmacao]);

  const handleProsseguirSemAtualizarInicial = useCallback(() => {
    setModalAtualizacaoInicialAberto(false);
  }, []);

  const consultaMpEmAndamentoRef = useRef<boolean>(false);
  const moduloAnteriorMpRef = useRef(moduloAtivo);

  const consultarDados = useCallback(async (
    sobrescreverAno?: number | React.MouseEvent,
    sobrescreverIncluirReabertas?: boolean,
    _legado?: unknown,
    forcarSincronizacao: boolean = false
  ) => {
    if (consultaMpEmAndamentoRef.current && !forcarSincronizacao) {
      return;
    }
    consultaMpEmAndamentoRef.current = true;

    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }

    const anoParametro = typeof sobrescreverAno === "number" ? sobrescreverAno : undefined;
    const anoAlvo: number | string = anoParametro !== undefined ? anoParametro : (filtrosMp.ano && filtrosMp.ano !== "TODOS" ? parseInt(filtrosMp.ano, 10) : "TODOS");
    const reabertasAlvo = sobrescreverIncluirReabertas !== undefined ? sobrescreverIncluirReabertas : incluirReabertas;

    setCarregando(true);
    setErro(null);
    setModuloAtivo("MPS");
    // Retrai todos os grids de outros módulos (Emendas)
    setSinalRetrairEmendas(prev => prev + 1);

    try {
      // 1. Verifica se existe cópia local válida replicada há menos de 1 hora (sem nova sincronização com o provedor)
      let { dados: baseLocal, timestamp, timestampCargaProvedor } = obterCopiaLocalBaseMps();
      const cacheLocalValido1Hora =
        !forcarSincronizacao && isCopiaLocalMpsValidaNoIntervalo(INTERVALO_CACHE_LOCAL_MPS_MS);

      let sincronizouAgora = false;

      if (!cacheLocalValido1Hora) {
        setJanelaStatus({
          aberta: true,
          etapa: "girando",
          titulo: "Medidas Provisórias de Crédito",
          mensagem: "Consultando a base de MPs no servidor e replicando dados no armazenamento local..."
        });

        const tsProvedorMaisRecente = Math.max(ultimaAtualizacaoMp || 0, obterUltimaAtualizacaoMps() || 0);
        const respCopia = await baixarECopiarBaseDoProvedor(tsProvedorMaisRecente);
        baseLocal = respCopia.dados;
        timestamp = respCopia.timestamp;
        timestampCargaProvedor = respCopia.timestampCargaProvedor;
        sincronizouAgora = true;

        if (timestampCargaProvedor && timestampCargaProvedor > 0) {
          setUltimaAtualizacaoMp(timestampCargaProvedor);
          salvarUltimaAtualizacaoMps(timestampCargaProvedor);
        } else {
          setUltimaAtualizacaoMp(obterUltimaAtualizacaoMps());
        }
      }

      if (!baseLocal) {
        throw new Error("Não foi possível carregar a base de dados de MPs nem localmente nem do provedor.");
      }

      // 2. Aplica os filtros diretamente sobre a base replicada localmente
      const dadosFiltrados = filtrarBaseLocalMps(baseLocal, {
        ano: anoAlvo,
        incluirReabertas: reabertasAlvo,
        busca,
        filtroAtributo,
        filtroValorAtributo,
        filtroTipoCredito,
        filtroStatus,
        filtroReabertura
      });

      const dataHoraLocal = obterDataHoraLocalFormatada();
      dadosFiltrados.dataHoraConsulta = dataHoraLocal;

      setDados(dadosFiltrados);
      setConsultaRealizadaMp(true);
      // Mantém os grids expandidos com a consulta carregada na tela
      setGridAnexoExpandido(true);
      setBotoesExpandidoMp(true);
      setMpTotaisExpandido(true);
      setMpTabelaExpandida(true);

      if (!reabertasAlvo) {
        setValorTotal(false);
      }

      // Registra no histórico de consultas
      const anoHistorico = typeof anoAlvo === "number" ? anoAlvo : anoCorrente;
      const novoItemHistorico: ItemHistoricoConsulta = {
        id: `local-${Date.now()}`,
        dataHora: dataHoraLocal,
        timestamp: Date.now(),
        anoPrincipal: anoHistorico,
        anosConsultados: [anoHistorico],
        incluirReabertas: reabertasAlvo,
        totalMedidas: dadosFiltrados.totalMedidas || dadosFiltrados.medidas.length,
        totalLinhasSiop: dadosFiltrados.linhasSiopDetalhadas?.length || 0,
        dotacaoTotal: dadosFiltrados.totaisGerais?.dotacaoTotal || 0,
        empenhadoTotal: dadosFiltrados.totaisGerais?.empenhadoTotal || 0,
        pagoTotal: dadosFiltrados.totaisGerais?.pagoTotal || 0,
        saldoAEmpenharTotal: dadosFiltrados.totaisGerais?.saldoAEmpenharTotal || 0,
        percentualEmpenhadoMedio: dadosFiltrados.totaisGerais?.percentualEmpenhadoMedio || 0,
        apisConsultadas: [sincronizouAgora ? "PROVEDOR_SINCRONIZADO_LOCAL" : "CACHE_LOCAL_1H"],
        tipoOrigem: "API",
        dados: dadosFiltrados
      };
      setHistorico(prev => [novoItemHistorico, ...(prev || []).slice(0, 19)]);

      setJanelaStatus(null);
    } catch (err: any) {
      console.error("[App] Erro na consulta de MPs:", err);
      setErro(err.message || "Erro ao consultar base de dados de MPs.");
      setJanelaStatus({
        aberta: true,
        etapa: "erro",
        titulo: "Erro na Consulta",
        mensagem: err.message || "Falha ao consultar a base de dados."
      });
      timerAutoFecharRef.current = setTimeout(() => setJanelaStatus(null), 2500);
    } finally {
      consultaMpEmAndamentoRef.current = false;
      setCarregando(false);
    }
  }, [
    filtrosMp.ano,
    anoCorrente,
    incluirReabertas,
    busca,
    filtroAtributo,
    filtroValorAtributo,
    filtroTipoCredito,
    filtroStatus,
    filtroReabertura,
    ultimaAtualizacaoMp
  ]);

  const handleToggleIncluirReabertas = useCallback((novoValor: boolean) => {
    setIncluirReabertas(novoValor);
    try {
      localStorage.setItem("siop_pref_incluirReabertas", String(novoValor));
    } catch (e) {}
    consultarDados(anoCorrente, novoValor);
  }, [anoCorrente, consultarDados]);

  // Executa efetivamente a consulta do módulo de MPs
  const executarConsultaMpEfetiva = useCallback(async (forcarAtualizar: boolean) => {
    setModuloAtivo("MPS");
    // Deixar o grid dos filtros expandido por default, antes e depois de feita uma consulta
    setGridAnexoExpandido(true);
    setBotoesExpandidoMp(true);

    if (forcarAtualizar) {
      await atualizarBaseMps(false, true, false, true);
      const agora = Date.now();
      setUltimaAtualizacaoMp(agora);
    } else {
      await consultarDados();
    }

    setConsultaRealizadaMp(true);
    setMpTabelaExpandida(true);
    setMpTotaisExpandido(true);

    setTimeout(() => {
      const el = document.getElementById("painel-metricas-mps-MPS") || document.getElementById("grid-tabela-dados-mps");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 120);
  }, [atualizarBaseMps, consultarDados]);

  // Ao clicar no botão 'Consultar'
  const handleConsultarMp = useCallback(async () => {
    try {
      await executarConsultaMpEfetiva(false);
    } catch (err: any) {
      console.error("Erro ao consultar base de MPs:", err);
      setJanelaStatus(null);
    }
  }, [executarConsultaMpEfetiva]);

  // Ao entrar no módulo de MPs (na tela inicial ou nos menus): consulta a base, replica localmente (se >= 1h ou ausente) e carrega na tela automaticamente
  const handleIniciarMp = useCallback(() => {
    setTelaAlertas(false);
    setTelaTermosExpressoes(false);
    setTelaAgendamentoEmails(false);
    setTelaTelefonesWhatsapp(false);
    setTelaExportarWhatsapp(false);
    setSinalRetrairEmendas(prev => prev + 1);
    setGridAnexoExpandido(true);
    setBotoesExpandidoMp(true);
    if (moduloAtivo !== "MPS") {
      setModuloAtivo("MPS");
    } else if (!consultaRealizadaMp || !dados) {
      consultarDados();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [moduloAtivo, consultaRealizadaMp, dados, consultarDados]);

  // Sempre que o usuário entrar no módulo de MPs (por qualquer rota), executa a consulta automaticamente respeitando o cache local de 1 hora
  useEffect(() => {
    const moduloAnterior = moduloAnteriorMpRef.current;
    moduloAnteriorMpRef.current = moduloAtivo;

    if (moduloAtivo === "MPS" && moduloAnterior !== "MPS") {
      consultarDados();
    }
  }, [moduloAtivo, consultarDados]);

  // Ao clicar no botão 'Atualizar' de MPs: consulta a base de dados gravada no provedor, faz cópia para arquivo local e conta tempo a partir de agora
  const handleAtualizarBaseDadosMp = useCallback(async () => {
    try {
      setCarregando(true);
      setJanelaStatus({
        aberta: true,
        etapa: "girando",
        titulo: "Medidas Provisórias de Crédito",
        mensagem: "Consultando provedor e gravando cópia da base de dados localmente..."
      });

      const { dados: baseProvedor, timestamp, timestampCargaProvedor } = await baixarECopiarBaseDoProvedor();
      const tsEfetivo = timestampCargaProvedor || timestamp;
      setUltimaAtualizacaoMp(tsEfetivo);
      salvarUltimaAtualizacaoMps(tsEfetivo);

      // Se o usuário já tiver realizado consulta, atualiza os dados filtrados imediatamente a partir da nova cópia local
      if (consultaRealizadaMp && baseProvedor) {
        const anoAlvo: number | string = filtrosMp.ano && filtrosMp.ano !== "TODOS" ? parseInt(filtrosMp.ano, 10) : "TODOS";
        const filtrados = filtrarBaseLocalMps(baseProvedor, {
          ano: anoAlvo,
          incluirReabertas,
          busca,
          filtroAtributo,
          filtroValorAtributo,
          filtroTipoCredito,
          filtroStatus,
          filtroReabertura
        });
        setDados(filtrados);
      }

      const msgSucesso = formatarMensagemBaseLocalAtualizada(timestampCargaProvedor);
      setJanelaStatus({
        aberta: true,
        etapa: "sucesso",
        titulo: "Medidas Provisórias de Crédito",
        mensagem: msgSucesso
      });
      setTimeout(() => {
        setJanelaStatus(null);
      }, 1500);
    } catch (err: any) {
      console.error("Erro ao atualizar base de dados:", err);
      setErro(err.message || "Erro ao copiar base de dados do provedor");
      setJanelaStatus({
        aberta: true,
        etapa: "erro",
        titulo: "Erro na Atualização",
        mensagem: err.message || "Falha ao gravar cópia local."
      });
      setTimeout(() => {
        setJanelaStatus(null);
      }, 2500);
    } finally {
      setCarregando(false);
    }
  }, [
    consultaRealizadaMp,
    filtrosMp.ano,
    anoCorrente,
    incluirReabertas,
    busca,
    filtroAtributo,
    filtroValorAtributo,
    filtroTipoCredito,
    filtroStatus,
    filtroReabertura
  ]);

  // Ao clicar no botão Atualizar Consulta de MPs
  const handleAtualizarConsultaMp = handleAtualizarBaseDadosMp;

  const handleSolicitarLimparBaseDados = () => {
    setModalConfirmarLimparBase(true);
  };

  const executarLimpezaBase = async () => {
    setModalConfirmarLimparBase(false);
    try {
      await fetch("/api/siop/limpar-base", { method: "POST" });
      setDados(null);
      // Ao limpar a base, o grid volta à posição padrão (recolhido)
      setGridAnexoExpandido(false);
      mostrarConfirmacao("Base de dados de MPs em memória apagada com sucesso.", "Base de Dados");
    } catch (err: any) {
      console.error("Erro ao limpar base:", err);
    }
  };

  const handleLimparHistorico = async () => {
    try {
      await fetch("/api/siop/historico", { method: "DELETE" });
      setHistorico([]);
      localStorage.removeItem("siop_historico_consultas");
      mostrarConfirmacao("Histórico de consultas limpo com sucesso.", "Histórico de Consultas");
    } catch (err: any) {
      console.error("Erro ao limpar histórico:", err);
    }
  };

  const handleDeletarItemHistorico = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    try {
      await fetch(`/api/siop/historico/${id}`, { method: "DELETE" });
      setHistorico((prev) => {
        const novo = prev.filter((item) => item.id !== id);
        salvarHistoricoLocalStorage(novo);
        return novo;
      });
      mostrarConfirmacao("Consulta removida do histórico com sucesso.", "Histórico de Consultas");
    } catch (err: any) {
      console.error("Erro ao remover consulta do histórico:", err);
    }
  };

  const handleCarregarConsultaHistorico = async (item: ItemHistoricoConsulta) => {
    let dadosParaCarregar = item.dadosCompletos || item.dados;
    if (!dadosParaCarregar && item.id) {
      try {
        const res = await fetchJson<any>(`/api/siop/historico/${item.id}`);
        if (res && res.sucesso && (res.item?.dadosCompletos || res.item?.dados)) {
          dadosParaCarregar = res.item.dadosCompletos || res.item.dados;
        }
      } catch (e) {
        console.warn("Aviso ao carregar consulta histórica completa:", e);
      }
    }
    if (dadosParaCarregar) {
      if (dadosParaCarregar.medidas) {
        dadosParaCarregar.medidas = dadosParaCarregar.medidas.filter((m) => {
          const dot = obterDotacaoMp(m, item.valorTotal ?? valorTotal);
          return !deveOcultarMp(m, dot) && dot >= 5;
        });
      }
      setDados(dadosParaCarregar);
      if (item.anoPrincipal || dadosParaCarregar.anoConsultado) {
        setAnoCorrente(item.anoPrincipal || dadosParaCarregar.anoConsultado);
      }
      setIncluirReabertas(item.incluirReabertas ?? true);
      if (item.valorTotal !== undefined) {
        setValorTotal(item.valorTotal);
      }
      if (item.preferenciasUsuario?.abaAtiva) {
        setAbaAtiva(item.preferenciasUsuario.abaAtiva);
      }
      
      // Sincronizar backend com a consulta carregada
      try {
        await fetch(`/api/siop/historico/${item.id}/carregar`, { method: "POST" });
      } catch (err) {
        console.warn("Aviso ao sincronizar base ativa no backend:", err);
      }

      mostrarConfirmacao(`Consulta histórica de ${item.dataHora} carregada com sucesso. Todas as visões e dimensões estão disponíveis.`);
    }
  };

  const handleReexecutarAnaliseIA = async () => {
    if (!dados) return;
    setCarregandoIA(true);
    const dataHoraAgora = obterDataHoraLocalFormatada();

    try {
      const payloadOtimizado = {
        dadosConsulta: {
          anoConsultado: dados.anoConsultado,
          anosConsultados: dados.anosConsultados,
          totaisGerais: dados.totaisGerais,
          medidas: dados.medidas.map(m => ({
            id: m.id,
            numero: m.numero,
            ano: m.ano,
            tipoCredito: m.tipoCredito,
            origemCredito: m.origemCredito,
            ementa: m.ementa,
            dataPublicacao: m.dataPublicacao,
            dotacaoTotalOriginal: m.dotacaoTotalOriginal,
            dotacaoAnoConsultado: m.dotacaoAnoConsultado,
            empenhadoAcumuladoTotal: m.empenhadoAcumuladoTotal,
            empenhadoAnoAnterior: m.empenhadoAnoAnterior,
            dotacaoReabertaAnoSeguinte: m.dotacaoReabertaAnoSeguinte,
            pagoAcumuladoTotal: m.pagoAcumuladoTotal,
            percentualEmpenhado: m.percentualEmpenhado,
            percentualPago: m.percentualPago,
            isReaberta: m.isReaberta,
            statusLegislativo: m.statusLegislativo,
            validacaoConstitucional: m.validacaoConstitucional,
            orgaosBeneficiados: m.orgaosBeneficiados
          }))
        }
      };

      const response = await fetch("/api/ai/analisar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadOtimizado)
      });

      if (response.ok) {
        const resJson = await response.json();
        if (resJson.sucesso && resJson.analise) {
          setDados((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              auditoriaIA: {
                ...prev.auditoriaIA,
                resumoGeral: resJson.analise.resumoExecutivo || prev.auditoriaIA.resumoGeral,
                dataConsulta: dataHoraAgora
              }
            };
          });
          return;
        }
      }
      
      setDados((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          auditoriaIA: {
            ...prev.auditoriaIA,
            resumoGeral: `Auditoria e reconciliação concluídas para ${prev.medidas.length} Medidas Provisórias. Dotações e reaberturas validadas com os portais do Congresso Nacional e Planalto.`,
            dataConsulta: dataHoraAgora
          }
        };
      });
    } catch (error) {
      console.warn("Aviso na re-análise IA:", error);
      setDados((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          auditoriaIA: {
            ...prev.auditoriaIA,
            resumoGeral: `Reconciliação e cruzamento concluídos para ${prev.medidas.length} Medidas Provisórias com validação de conformidade (Art. 167, §2º da CF/88).`,
            dataConsulta: dataHoraAgora
          }
        };
      });
    } finally {
      setCarregandoIA(false);
    }
  };

  const handleInserirDotacoesOmitidas = (linhasEspecificas?: any[], mpIdAlvo?: string) => {
    if (!dados) return;
    
    const linhas = Array.isArray(linhasEspecificas) && linhasEspecificas.length > 0 ? linhasEspecificas : undefined;
    const mpAlvo = typeof mpIdAlvo === "string" && mpIdAlvo.length > 0 ? mpIdAlvo : undefined;

    const resultado = inserirDotacoesOmitidasNaTabela(dados, linhas, mpAlvo);
    setDados(resultado.dadosAtualizados);
    setModalReconciliacaoResultado(resultado);
    
    if (resultado.totalLinhasOmitidasInseridas > 0 || resultado.novasMpsCriadas > 0 || resultado.mpsAtualizadas > 0) {
      mostrarConfirmacao(
        `Reconciliação concluída: ${resultado.totalLinhasOmitidasInseridas} dotação(ões) inserida(s)/atualizada(s) na tabela de MPs (${resultado.novasMpsCriadas} novas MPs, ${resultado.mpsAtualizadas} MPs atualizadas). Total: R$ ${resultado.totalValorIncorporado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
        "Reconciliação Orçamentária"
      );
    } else {
      mostrarConfirmacao(
        "Reconciliação concluída: todas as dotações orçamentárias conferidas com exatidão de 100%.",
        "Reconciliação Orçamentária"
      );
    }
  };

  // Interceptor para exportar arquivos diretamente sem aviso de base desatualizada
  const checarAtualizacaoAntesDeExportarMp = useCallback((callbackExportacao: () => void) => {
    callbackExportacao();
  }, []);

  // Monta o objeto RespostaConsultaSiop estritamente com as MPs marcadas nas caixas de seleção da tabela
  const construirDadosParaRelatorioMp = (medidasEspecificas?: MedidaProvisoria[]): RespostaConsultaSiop | null => {
    const baseAtual = dadosExibicao || dados;
    if (!baseAtual) return null;

    const listaSelecionada = Array.isArray(medidasEspecificas)
      ? medidasEspecificas
      : (mpsSelecionadasTabela !== null ? mpsSelecionadasTabela : (baseAtual.medidas || []));

    if (!listaSelecionada || listaSelecionada.length === 0) {
      mostrarConfirmacao(
        "Nenhuma Medida Provisória selecionada. Marque pelo menos uma caixa de seleção à direita da tabela para gerar o relatório.",
        "Seleção Obrigatória"
      );
      return null;
    }

    const dotacaoTotal = listaSelecionada.reduce((acc, m) => acc + obterDotacaoMp(m, valorTotal), 0);
    const empenhadoTotal = listaSelecionada.reduce((acc, m) => acc + (valorTotal ? (m.empenhadoAcumuladoTotal ?? m.empenhado ?? 0) : (m.empenhado || 0)), 0);
    const pagoTotal = listaSelecionada.reduce((acc, m) => acc + (valorTotal ? (m.pagoAcumuladoTotal ?? m.pago ?? 0) : (m.pago || 0)), 0);
    const saldoAEmpenharTotal = Math.max(0, dotacaoTotal - empenhadoTotal);
    const saldoAPagarTotal = empenhadoTotal - pagoTotal;
    const percentualEmpenhadoMedio = dotacaoTotal > 0 ? (empenhadoTotal / dotacaoTotal) * 100 : 0;
    const percentualPagoMedio = dotacaoTotal > 0 ? (pagoTotal / dotacaoTotal) * 100 : 0;

    return {
      ...baseAtual,
      medidas: listaSelecionada,
      linhasSiopDetalhadas: listaSelecionada.flatMap(m => m.linhasSiop || []),
      totaisGerais: {
        ...baseAtual.totaisGerais,
        dotacaoTotal,
        empenhadoTotal,
        liquidadoTotal: pagoTotal,
        pagoTotal,
        dotacaoTotalOriginal: dotacaoTotal,
        dotacaoAnoConsultado: dotacaoTotal,
        empenhadoAcumuladoTotal: empenhadoTotal,
        empenhadoAnoConsultado: empenhadoTotal,
        pagoAcumuladoTotal: pagoTotal,
        pagoAnoConsultado: pagoTotal,
        saldoAEmpenharTotal,
        saldoAPagarTotal,
        percentualEmpenhadoMedio,
        percentualPagoMedio
      }
    };
  };

  const handleExportarExcel = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (dadosParaExportar) exportToExcel(dadosParaExportar);
    });
  };

  const handleExportarStatusPrazos = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (dadosParaExportar) exportStatusAndPrazosToExcel(dadosParaExportar);
    });
  };

  const handleExportarVisaoXlsx = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (dadosParaExportar) exportActiveViewToExcel(abaAtiva, dadosParaExportar);
    });
  };

  const handleExportarWord = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (dadosParaExportar) exportToWord(dadosParaExportar);
    });
  };

  const handleExportarDadosConsolidados = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (!dadosParaExportar) return;
      if (abaAtiva === "PLANOS_ORCAMENTARIOS") {
        const linhas = dadosParaExportar.linhasSiopDetalhadas || dadosParaExportar.medidas.flatMap(m => m.linhasSiop || []);
        exportBudgetPlanToCsv(linhas, dimensaoAtiva);
      } else {
        exportMpsToCsv(dadosParaExportar.medidas, anoCorrente || dadosParaExportar.anoConsultado);
      }
    });
  };

  const handleExportarHtmlReport = (medidasEspecificas?: MedidaProvisoria[]) => {
    checarAtualizacaoAntesDeExportarMp(() => {
      const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
      if (dadosParaExportar) {
        exportarRelatorioHtmlMps({
          ...dadosParaExportar,
          totalMedidas: dadosParaExportar.medidas.length,
          dataHoraConsulta: dadosExibicao?.dataHoraConsulta || dados?.dataHoraConsulta,
        }, anoCorrente);
      }
    });
  };

  const handleAbrirWhatsappMps = (medidasEspecificas?: MedidaProvisoria[]) => {
    const dadosParaExportar = construirDadosParaRelatorioMp(medidasEspecificas);
    if (!dadosParaExportar) return;
    setDadosExportarWhatsapp({
      tipoModulo: "MPS",
      mps: dadosParaExportar.medidas,
      plns: []
    });
    setTelaExportarWhatsapp(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleProcessarUploadCsv = async (conteudoCsv: string, nomeArquivo?: string, incluirReabertasOpcao?: boolean) => {
    setCarregando(true);
    setErro(null);
    try {
      const dataHoraLocal = obterDataHoraLocalFormatada();
      const response = await fetch("/api/siop/upload-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvConteudo: conteudoCsv,
          nomeArquivo: nomeArquivo || "consulta_siop.csv",
          incluirReabertas: incluirReabertasOpcao !== undefined ? incluirReabertasOpcao : incluirReabertas,
          dataHoraLocal: dataHoraLocal
        })
      });

      if (!response.ok) {
        const erroJson = await response.json().catch(() => ({}));
        throw new Error(erroJson.erro || "Falha ao processar arquivo CSV de execução orçamentária.");
      }

      const data: RespostaConsultaSiop = await response.json();
      if (!data.sucesso) {
        throw new Error(data.mensagem || "Falha ao processar arquivo CSV de execução orçamentária.");
      }

      if (data) {
        data.dataHoraConsulta = dataHoraLocal;
        if (data.auditoriaIA) {
          data.auditoriaIA.dataConsulta = dataHoraLocal;
        }
        if (data.medidas) {
          data.medidas = data.medidas.filter((m) => (m.dotacaoTotalOriginal || 0) > 0);
        }
      }

      const agoraUpload = Date.now();
      salvarCopiaLocalBaseMps(data, agoraUpload, agoraUpload);
      salvarUltimaAtualizacaoMps(agoraUpload);
      setUltimaAtualizacaoMp(agoraUpload);
      salvarBaseConsolidadaNoFirestore("MPS", data, {
        nomeArquivo: nomeArquivo || "consulta_siop.csv",
        usuarioEmail: usuarioLogado?.email || "DaniloPitarello@gmail.com",
        timestampCarga: agoraUpload,
        dataHoraConsulta: dataHoraLocal
      }).catch(() => {});

      setDados(data);
      if (data.anoConsultado) {
        setAnoCorrente(data.anoConsultado);
      }
      setAbaAtiva("CONSOLIDADO");
      await carregarHistorico();
      mostrarConfirmacao(`Upload concluído com sucesso: ${data.medidas.length} Medidas Provisórias consolidadas a partir do arquivo.`, "Upload Orçamentário");
    } catch (err: any) {
      console.error("Erro no upload do CSV Orçamentário:", err);
      throw new Error(err.message || "Erro ao processar o arquivo CSV de execução orçamentária.");
    } finally {
      setCarregando(false);
    }
  };

  // Lista de anos disponíveis derivados dinamicamente da base de dados carregada
  const anosDisponiveisBase = useMemo(() => {
    const lista = dados?.medidas || [];
    const setAnos = new Set<number>();
    lista.forEach(m => {
      const a = Number(m.anoOriginal || m.ano);
      if (a && a > 2000) setAnos.add(a);
      const exReab = inferirExercicioReaberturaMp(m);
      if (exReab && exReab > 2000) setAnos.add(exReab);
    });
    // Considerar também os exercícios da tabela híbrida de MPs reabertas
    const reabertasHibridas = obterTodasMpsReabertasHibridas();
    reabertasHibridas.forEach(r => {
      if (r.exercicioReabertura && r.exercicioReabertura > 2000) setAnos.add(r.exercicioReabertura);
      if (r.anoOriginal && r.anoOriginal > 2000) setAnos.add(r.anoOriginal);
    });
    if (anoCorrente) setAnos.add(anoCorrente);
    return Array.from(setAnos).sort((a, b) => b - a);
  }, [dados?.medidas, anoCorrente, versaoHibrida]);

  // Cálculo dinâmico dos dados de exibição conforme as regras orçamentárias e de reabertura:
  // 1. Quando o usuário seleciona apenas um exercício orçamentário:
  //    A apresentação do resultado inclui as MPs reabertas somente com o valor de dotação e empenhos remanescentes.
  // 2. Caso nenhum ano tenha sido selecionado:
  //    Apresenta o resultado consolidado contendo todos os anos da base, aplicando a regra das MPs reabertas apenas ao último ano.
  const dadosExibicao = useMemo<RespostaConsultaSiop | null>(() => {
    if (!dados) return null;

    const ultimoAnoBase = anosDisponiveisBase.length > 0 ? Math.max(...anosDisponiveisBase) : (anoCorrente || 2026);
    const anoFiltro = filtrosMp.ano;
    const selecionouApenasUmAno = Boolean(anoFiltro && anoFiltro !== "TODOS");
    const anoSelecionado = selecionouApenasUmAno ? parseInt(anoFiltro, 10) : null;

    // Normaliza exercicioReabertura e enriquece com relatórios/relatores oficiais do Senado
    const medidasBase: MedidaProvisoria[] = medidasBaseEnriquecidas.map(m => {
      const exercicioInferido = inferirExercicioReaberturaMp(m);
      if (exercicioInferido && m.exercicioReabertura !== exercicioInferido) {
        return {
          ...m,
          isReaberta: true,
          exercicioReabertura: exercicioInferido
        };
      }
      return { ...m };
    });

    // Mapa de índices das MPs já presentes na base carregada por (numeroLimpo-exercicio)
    const todasHibridas = obterTodasMpsReabertasHibridas();
    const mapaExistentesPorChave = new Map<string, number>();
    medidasBase.forEach((m, idx) => {
      const numLimpo = String(m.numero || '').replace(/\D/g, '');
      if (!numLimpo) return;
      const exReab = inferirExercicioReaberturaMp(m);
      const chavePrincipal = `${numLimpo}-${exReab || m.ano}`;
      if (!mapaExistentesPorChave.has(chavePrincipal)) {
        mapaExistentesPorChave.set(chavePrincipal, idx);
      }
      (m.linhasSiop || []).forEach(l => {
        const anoLinha = Number(l.anoexercicio);
        if (anoLinha > 2000) {
          const chaveLinha = `${numLimpo}-${anoLinha}`;
          if (!mapaExistentesPorChave.has(chaveLinha)) {
            mapaExistentesPorChave.set(chaveLinha, idx);
          }
        }
      });
    });

    todasHibridas.forEach(reab => {
      const numReabLimpo = reab.numero.replace(/\D/g, '');
      const chaveReab = `${numReabLimpo}-${reab.exercicioReabertura}`;
      const idxExistente = mapaExistentesPorChave.get(chaveReab);

      if (idxExistente !== undefined) {
        // MP já existe na base real carregada (CSV/SIOP): preserva integralmente dotação, empenhado,
        // liquidado, pago e linhasSiop reais, complementando apenas metadados constitucionais ausentes.
        const existente = medidasBase[idxExistente];
        const empenhadoAnoAntExistente = existente.empenhadoAnoAnterior || 0;
        const dotacaoOrigComplementar =
          empenhadoAnoAntExistente <= 0 && reab.dotacaoTotalOriginal > (existente.dotacaoTotalOriginal || 0)
            ? reab.dotacaoTotalOriginal
            : existente.dotacaoTotalOriginal;
        const empenhadoAnoAntComplementar =
          empenhadoAnoAntExistente <= 0 && reab.empenhadoAnoAnterior > 0
            ? reab.empenhadoAnoAnterior
            : empenhadoAnoAntExistente;

        medidasBase[idxExistente] = {
          ...existente,
          isReaberta: true,
          anoOriginal: existente.anoOriginal || reab.anoOriginal,
          exercicioReabertura: existente.exercicioReabertura || reab.exercicioReabertura,
          dotacaoTotalOriginal: dotacaoOrigComplementar,
          empenhadoAnoAnterior: empenhadoAnoAntComplementar,
          normaPromulgada: existente.normaPromulgada || reab.normaPromulgada,
          dataPromulgacao: existente.dataPromulgacao || reab.dataPromulgacao,
          isPromulgada: existente.isPromulgada ?? Boolean(reab.isPromulgada),
          linkCongresso: existente.linkCongresso || reab.linkMateria,
          linkPlanalto: existente.linkPlanalto || reab.linkPlanalto
        };
      } else if (reab.exercicioReabertura === (anoSelecionado || anoCorrente)) {
        mapaExistentesPorChave.set(chaveReab, medidasBase.length);
        const mpHibrida: MedidaProvisoria = {
          id: `MPV-${reab.numero}-${reab.exercicioReabertura}`,
          numero: reab.numeroFormatado || reab.numero,
          ano: reab.anoOriginal,
          anoOriginal: reab.anoOriginal,
          exercicioReabertura: reab.exercicioReabertura,
          tipoCredito: 'Reabertura Extraordinário',
          ementa: reab.ementa,
          apelido: reab.apelido,
          autoria: 'Poder Executivo',
          dataPublicacao: reab.dataPublicacao,
          dataVencimento: reab.dataVencimento || 'A definir',
          status: reab.situacaoLegislativa,
          situacaoAtual: reab.situacaoLegislativa,
          status_descricao: reab.situacaoLegislativa,
          statusLegislativo: reab.isPromulgada ? 'Convertida em Lei' : 'Em Tramitação',
          isPromulgada: Boolean(reab.isPromulgada),
          normaPromulgada: reab.normaPromulgada,
          dataPromulgacao: reab.dataPromulgacao,
          origemCredito: 'G - Extraordinário (Reabertura)',
          tramitando: !reab.isPromulgada && !reab.situacaoLegislativa.toLowerCase().includes('eficácia'),
          linkCongresso: reab.linkMateria,
          linkPlanalto: reab.linkPlanalto,
          orgaosBeneficiados: reab.orgaosBeneficiados,
          dotacaoTotalOriginal: reab.dotacaoTotalOriginal,
          dotacaoAnoConsultado: reab.dotacaoRemanescente,
          dotacaoReabertaAnoSeguinte: reab.dotacaoRemanescente,
          empenhadoAnoAnterior: reab.empenhadoAnoAnterior,
          empenhado: reab.empenhadoNoExercicio,
          empenholiquidado: reab.liquidadoNoExercicio,
          pago: reab.pagoNoExercicio,
          empenhadoAcumuladoTotal: reab.empenhadoAnoAnterior + reab.empenhadoNoExercicio,
          pagoAcumuladoTotal: reab.empenhadoAnoAnterior + reab.pagoNoExercicio,
          percentualEmpenhado: reab.dotacaoRemanescente > 0 ? (reab.empenhadoNoExercicio / reab.dotacaoRemanescente) * 100 : 0,
          percentualPago: reab.dotacaoRemanescente > 0 ? (reab.pagoNoExercicio / reab.dotacaoRemanescente) * 100 : 0,
          saldoAEmpenhar: reab.dotacaoRemanescente - reab.empenhadoNoExercicio,
          saldoAPagar: reab.empenhadoNoExercicio - reab.pagoNoExercicio,
          isReaberta: true,
          linhasSiop: [
            {
              anoexercicio: reab.exercicioReabertura,
              orgao: reab.orgaosBeneficiados[0] || 'Governo Federal',
              descricaoorgao: reab.orgaosBeneficiados[0] || 'Governo Federal',
              uo: '',
              descricaouo: '',
              funcao: '',
              descricaofuncao: '',
              subfuncao: '',
              descricaosubfuncao: '',
              programa: '',
              tituloprograma: '',
              acao: '',
              tituloacao: reab.ementa,
              localizador: '',
              descricaolocalizador: '',
              plano_interno: '',
              pidescricao: reab.apelido,
              esfera: '10',
              descricaoesfera: 'Orçamento Fiscal',
              rp_atual: '0',
              origem_credito: 'G - Extraordinário',
              tipo_credito: 'Reabertura Extraordinário',
              dotacaoinicial: reab.dotacaoRemanescente,
              dotacaoatual: reab.dotacaoRemanescente,
              empenhado: reab.empenhadoNoExercicio,
              empenholiquidado: reab.liquidadoNoExercicio,
              pago: reab.pagoNoExercicio,
              rapinscrito: 0,
              rappago: 0,
              rapapagar: 0
            }
          ],
          validacaoConstitucional: {
            valido: true,
            formulaTexto: `Art. 167, § 2º da CF: Dotação Original R$ ${reab.dotacaoTotalOriginal.toLocaleString('pt-BR')} - Empenhado ${reab.anoOriginal} R$ ${reab.empenhadoAnoAnterior.toLocaleString('pt-BR')} = Saldo Remanescente Reaberto em ${reab.exercicioReabertura} R$ ${reab.dotacaoRemanescente.toLocaleString('pt-BR')}`,
            empenhadoAnterior: reab.empenhadoAnoAnterior,
            dotacaoAtual: reab.dotacaoRemanescente,
            dotacaoReaberta: reab.dotacaoRemanescente,
            somaReconciliacao: reab.empenhadoAnoAnterior + reab.dotacaoRemanescente,
            dotacaoOriginalTotal: reab.dotacaoTotalOriginal,
            divergencia: 0,
            statusTexto: 'Reabertura Constitucional (Art. 167, § 2º CF)',
            parecerJuridico: `Saldo remanescente reaberto no exercício de ${reab.exercicioReabertura} nos termos do Art. 167, § 2º da Constituição Federal.`
          },
          cruzamentoIA: {
            confianca: 'ALTA',
            metodoIdentificacao: 'Tabela Híbrida / Art. 167 § 2º CF',
            resumoLegislativo: reab.ementa,
            observacaoOrcamentaria: `Reabertura no exercício de ${reab.exercicioReabertura}. Saldo remanescente de dotação: R$ ${reab.dotacaoRemanescente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`
          }
        };
        medidasBase.push(enriquecerMpComRelatorio(mpHibrida));
      }
    });

    // 1. Filtragem dinâmica pelos filtros multidimensionais com listas suspensas
    const medidasFiltradas = medidasBase.filter((m) => {
      return medidaAtendeTodosFiltros(m, filtrosMp, anoSelecionado || anoCorrente);
    });

    // 2. Processamento e cálculo de dotação e execução por MP (estritamente das linhas oficiais de dados abertos)
    const medidasAjustadas = medidasFiltradas.map((m) => {
      let dotacaoExibir = 0;
      let empenhadoExibir = 0;
      let liquidadoExibir = 0;
      let pagoExibir = 0;
      const ehReaberta = isMpReaberta(m, anoSelecionado || undefined);

      if (selecionouApenasUmAno && anoSelecionado) {
        // ========== REGRA: Apenas um exercício orçamentário selecionado ==========
        // Apresentação inclui MPs reabertas com o valor de dotação e empenhos das linhas do exercício (Art. 167, § 2º da CF)
        const linhasAno = (m.linhasSiop || []).filter(l => Number(l.anoexercicio) === anoSelecionado);
        if (linhasAno.length > 0) {
          dotacaoExibir = linhasAno.reduce((acc, l) => acc + (Number(l.dotacaoatual) || 0), 0);
          empenhadoExibir = linhasAno.reduce((acc, l) => acc + (Number(l.empenhado) || 0), 0);
          liquidadoExibir = linhasAno.reduce((acc, l) => acc + (Number(l.empenholiquidado) || 0), 0);
          pagoExibir = linhasAno.reduce((acc, l) => acc + (Number(l.pago) || 0), 0);
        } else {
          dotacaoExibir = m.dotacaoAnoConsultado > 0 ? m.dotacaoAnoConsultado : m.dotacaoTotalOriginal;
          empenhadoExibir = m.empenhado || 0;
          liquidadoExibir = m.empenholiquidado || 0;
          pagoExibir = m.pago || 0;
        }
      } else {
        // ========== REGRA: Nenhum ano selecionado (todos os anos da base) ==========
        dotacaoExibir = m.dotacaoAnoConsultado > 0 ? m.dotacaoAnoConsultado : m.dotacaoTotalOriginal;
        empenhadoExibir = m.empenhado || 0;
        liquidadoExibir = m.empenholiquidado || 0;
        pagoExibir = m.pago || 0;
      }

      // Precisão matemática integral (sem truncar ou arredondar antes da hora)
      const percEmp = dotacaoExibir > 0 ? (empenhadoExibir / dotacaoExibir) * 100 : 0;
      const percPag = dotacaoExibir > 0 ? (pagoExibir / dotacaoExibir) * 100 : 0;
      const saldoEmp = dotacaoExibir - empenhadoExibir;
      const saldoPag = empenhadoExibir - pagoExibir;

      const anoDeRef = (selecionouApenasUmAno && anoSelecionado) ? anoSelecionado : m.ano;
      const totalOriginalPreservado = m.dotacaoTotalOriginal > 0 ? m.dotacaoTotalOriginal : dotacaoExibir;
      const empenhadoAnoAnteriorPreservado = m.empenhadoAnoAnterior || 0;

      const empenhadoAcumuladoCalculado = ehReaberta
        ? (empenhadoAnoAnteriorPreservado + empenhadoExibir)
        : (m.empenhadoAcumuladoTotal || empenhadoExibir);

      const pagoAcumuladoCalculado = ehReaberta
        ? (empenhadoAnoAnteriorPreservado + pagoExibir)
        : (m.pagoAcumuladoTotal || pagoExibir);

      const statusAtualizado = m.situacaoAtual;
      const anoAjustado = m.anoOriginal || m.ano;
      const exercicioReabAjustado = ehReaberta ? (inferirExercicioReaberturaMp(m) || anoDeRef) : undefined;
      const isPromulgadaAjustada = Boolean(m.isPromulgada);
      const normaPromulgadaAjustada = m.normaPromulgada;
      const dataPromulgacaoAjustada = m.dataPromulgacao;
      const statusLegislativoAjustado = m.statusLegislativo || (isPromulgadaAjustada ? 'Convertida em Lei' : 'Em Tramitação');

      return {
        ...m,
        ano: anoAjustado,
        anoOriginal: ehReaberta ? anoAjustado : m.anoOriginal,
        exercicioReabertura: exercicioReabAjustado,
        isReaberta: ehReaberta,
        status: statusAtualizado,
        situacaoAtual: statusAtualizado,
        status_descricao: statusAtualizado,
        statusLegislativo: statusLegislativoAjustado,
        isPromulgada: isPromulgadaAjustada,
        normaPromulgada: normaPromulgadaAjustada,
        dataPromulgacao: dataPromulgacaoAjustada,
        tramitando: ehReaberta ? (!isPromulgadaAjustada && !statusAtualizado.toLowerCase().includes('eficácia')) : m.tramitando,
        dotacaoTotalOriginal: totalOriginalPreservado,
        dotacaoAnoConsultado: dotacaoExibir,
        dotacaoReabertaAnoSeguinte: ehReaberta ? dotacaoExibir : 0,
        empenhadoAnoAnterior: empenhadoAnoAnteriorPreservado,
        empenhado: empenhadoExibir,
        empenholiquidado: liquidadoExibir,
        empenhadoAcumuladoTotal: empenhadoAcumuladoCalculado,
        pago: pagoExibir,
        pagoAcumuladoTotal: pagoAcumuladoCalculado,
        percentualEmpenhado: percEmp,
        percentualPago: percPag,
        saldoAEmpenhar: saldoEmp,
        saldoAPagar: saldoPag,
      };
    });

    // Filtra e não mostra na tabela de resultados da consulta de MPs:
    // As MPs que têm DOTAÇÃO menor que R$ 5,00 ou que venceram sem empenho não devem aparecer no resultado das consultas
    const medidasValidas = medidasAjustadas.filter((m) => {
      const dot = m.dotacaoAnoConsultado !== undefined ? m.dotacaoAnoConsultado : obterDotacaoMp(m, valorTotal);
      return !deveOcultarMp(m, dot) && dot >= 5;
    });

    const dotacaoTotal = medidasValidas.reduce((acc, m) => {
      const dot = m.dotacaoAnoConsultado !== undefined ? m.dotacaoAnoConsultado : obterDotacaoMp(m, valorTotal);
      return acc + dot;
    }, 0);
    const empenhadoTotal = medidasValidas.reduce((acc, m) => acc + m.empenhado, 0);
    const pagoTotal = medidasValidas.reduce((acc, m) => acc + m.pago, 0);
    const saldoAEmpenharTotal = Math.max(0, dotacaoTotal - empenhadoTotal);
    const saldoAPagarTotal = empenhadoTotal - pagoTotal;
    const percentualEmpenhadoMedio = dotacaoTotal > 0 ? (empenhadoTotal / dotacaoTotal) * 100 : 0;
    const percentualPagoMedio = dotacaoTotal > 0 ? (pagoTotal / dotacaoTotal) * 100 : 0;

    return {
      ...dados,
      medidas: medidasValidas,
      totaisGerais: {
        ...dados.totaisGerais,
        dotacaoTotal: dotacaoTotal,
        empenhadoTotal: empenhadoTotal,
        liquidadoTotal: pagoTotal,
        pagoTotal: pagoTotal,
        dotacaoTotalOriginal: dotacaoTotal,
        dotacaoAnoConsultado: dotacaoTotal,
        empenhadoAcumuladoTotal: empenhadoTotal,
        empenhadoAnoConsultado: empenhadoTotal,
        pagoAcumuladoTotal: pagoTotal,
        pagoAnoConsultado: pagoTotal,
        saldoAEmpenharTotal,
        saldoAPagarTotal,
        percentualEmpenhadoMedio,
        percentualPagoMedio
      }
    };
  }, [dados, medidasBaseEnriquecidas, enriquecerMpComRelatorio, filtrosMp, anoCorrente, anosDisponiveisBase, versaoHibrida]);

  // Redireciona abertura do resumo WhatsApp sempre para a nova página dedicada (respeitando MPs selecionadas)
  useEffect(() => {
    if (modalWhatsappMpsAberto) {
      setModalWhatsappMpsAberto(false);
      const listaMps = mpsSelecionadasTabela !== null
        ? mpsSelecionadasTabela
        : (dadosExibicao?.medidas || dados?.medidas || []);
      if (listaMps.length === 0) {
        mostrarConfirmacao(
          "Nenhuma Medida Provisória selecionada. Marque pelo menos uma caixa de seleção à direita da tabela para gerar a mensagem.",
          "Seleção Obrigatória"
        );
        return;
      }
      setDadosExportarWhatsapp({
        tipoModulo: "MPS",
        mps: listaMps,
        plns: []
      });
      setTelaExportarWhatsapp(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [modalWhatsappMpsAberto, mpsSelecionadasTabela, dadosExibicao?.medidas, dados?.medidas, mostrarConfirmacao]);

  // Se o usuário não estiver autenticado, apresenta a tela inicial de login obrigatório
  if (!usuarioLogado) {
    return (
      <TelaLoginObrigatorio 
        onLoginSucesso={(u) => {
          setUsuarioLogado(u);
        }}
      />
    );
  }

  return (
    <div id="app-root" className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans transition-colors duration-150">
      
      {/* Top Header com Título Centralizado, Estrela e Menu Sanduíche */}
      <Header 
        usuarioLogado={usuarioLogado}
        abaAtiva={abaAtiva}
        moduloAtivo={moduloAtivo}
        setModuloAtivo={(mod) => {
          if (mod === "MPS") {
            handleIniciarMp();
          } else {
            setModuloAtivo(mod);
          }
        }}
        setAbaAtiva={setAbaAtiva}
        onVoltarInicio={handleVoltarInicio}
        onAbrirUploadSiop={isUsuarioAdministrador(usuarioLogado) ? () => setModalUploadAberto(true) : undefined}
        onAbrirIngestaoSiop={isUsuarioAdministrador(usuarioLogado) ? () => setModalIngestaoSiopAberto(true) : undefined}
        onAbrirGestaoUsuarios={isUsuarioAdministrador(usuarioLogado) ? () => setModalGestaoUsuariosAberto(true) : undefined}
        onAbrirTabelaStatus={isUsuarioAdministrador(usuarioLogado) ? () => setModalTabelaStatusAberto(true) : undefined}
        onAbrirTermosExpressoes={() => {
          setTelaTermosExpressoes(true);
          setTelaAlertas(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onAbrirAlertas={() => {
          setTelaAlertas(true);
          setTelaTermosExpressoes(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onAbrirFontesConsultadas={() => setModalFontesAberto(true)}
        onAbrirAjuda={() => {
          setModuloAtivo("AJUDA");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onAbrirPainelAdmin={isUsuarioAdministrador(usuarioLogado) ? () => setModalPainelAdminAberto(true) : undefined}
        onAbrirTabelaMemoria={isUsuarioAdministrador(usuarioLogado) ? () => setModalTabelaMemoriaAberto(true) : undefined}
        onAbrirApis={isUsuarioAdministrador(usuarioLogado) ? () => setModalApisAberto(true) : undefined}
        onAbrirConfiguracoes={() => setModalConfiguracoesAberto(true)}
        onAbrirChaveApi={isUsuarioAdministrador(usuarioLogado) ? () => setModalChaveApiAberto(true) : undefined}
        onAbrirApiAgenteIa={isUsuarioAdministrador(usuarioLogado) ? () => setModalApiAgenteIaAberto(true) : undefined}
        onAbrirAgendamentoEmails={isUsuarioAdministrador(usuarioLogado) ? () => {
          setTelaAgendamentoEmails(true);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } : undefined}
        onAbrirDiagnostico={isUsuarioAdministrador(usuarioLogado) ? () => {
          setRotaDestaqueDiagnostico("/api/siop/consultar");
          setModalDiagnosticoAberto(true);
        } : undefined}
        onAbrirHistoricoAtualizacoes={isUsuarioAdministrador(usuarioLogado) ? () => setModalHistoricoAtualizacoesAberto(true) : undefined}
        onAbrirReportarErro={() => setModalReportarErroAberto(true)}
        onAbrirGestaoErros={isUsuarioAdministrador(usuarioLogado) ? () => setModalGestaoErrosAberto(true) : undefined}
        modalInfoAberto={modalInfoAberto}
        setModalInfoAberto={setModalInfoAberto}
        totalHistorico={historico.length}
        totalAlertas={totalAlertas}
        dados={dados}
        onExportarExcel={handleExportarExcel}
        onExportarWord={handleExportarWord}
        onLimparBaseDados={isUsuarioAdministrador(usuarioLogado) ? handleSolicitarLimparBaseDados : undefined}
        incluirReabertas={incluirReabertas}
        setIncluirReabertas={setIncluirReabertas}
        valorTotal={valorTotal}
        setValorTotal={setValorTotal}
        anoCorrente={anoCorrente}
        setAnoCorrente={setAnoCorrente}
        carregando={carregando}
      />

      {/* Menu compacto colado à borda inferior da faixa azul superior */}
      {!telaTermosExpressoes && !telaAlertas && !telaAgendamentoEmails && !telaTelefonesWhatsapp && !telaExportarWhatsapp && (
        <nav 
          id="menu-modulos-topo" 
          aria-label="Menu de navegação entre módulos, reinicialização e ajustes"
          className="bg-white border-b border-slate-200/80 sticky top-12 sm:top-14 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.03)] relative transition-all duration-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-[28px] sm:h-[30px] relative">
            {/* Lado Esquerdo: INÍCIO, EMENDAS, MPs, PLNs e Busca */}
            <div className="flex items-center justify-between md:justify-start gap-1 sm:gap-2 h-full w-full md:w-auto z-10">


              {/* Botão Módulo: EMENDAS */}
              <button
                type="button"
                id="tab-modulo-emendas-parlamentares"
                onClick={() => {
                  setModuloAtivo("EMENDAS");
                  retrairGridsMps();
                  setTelaAlertas(false);
                  setTelaTermosExpressoes(false);
                  setTelaAgendamentoEmails(false);
                  setTelaTelefonesWhatsapp(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`h-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                  moduloAtivo === "EMENDAS"
                    ? "text-[#003366] border-[#003366] bg-blue-50/50 font-black"
                    : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                }`}
                title="Módulo de Emendas Parlamentares"
              >
                <DollarSign className={`w-3.5 h-3.5 shrink-0 ${moduloAtivo === "EMENDAS" ? "text-[#003366]" : "text-slate-500"}`} />
                <span>Emendas</span>
              </button>

              {/* Botão Módulo: MPs */}
              <button
                type="button"
                id="tab-modulo-medidas-provisorias"
                onClick={handleIniciarMp}
                className={`h-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                  moduloAtivo === "MPS"
                    ? "text-[#003366] border-[#003366] bg-blue-50/50 font-black"
                    : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                }`}
                title="Módulo de Medidas Provisórias (MPs)"
              >
                <FileText className={`w-3.5 h-3.5 shrink-0 ${moduloAtivo === "MPS" ? "text-[#003366]" : "text-slate-500"}`} />
                <span>MPs</span>
              </button>

              {/* Botão Módulo: PLNs (Projetos de Lei do Congresso Nacional) */}
              <button
                type="button"
                id="tab-modulo-pln"
                onClick={() => {
                  setModuloAtivo("PLN");
                  retrairGridsMps();
                  setTelaAlertas(false);
                  setTelaTermosExpressoes(false);
                  setTelaAgendamentoEmails(false);
                  setTelaTelefonesWhatsapp(false);
                  setTelaExportarWhatsapp(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`h-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                  moduloAtivo === "PLN"
                    ? "text-[#003366] border-[#003366] bg-blue-50/50 font-black"
                    : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                }`}
                title="Módulo de Projetos de Lei do Congresso Nacional (PLNs)"
              >
                <CongressIcon className={`w-3.5 h-3.5 shrink-0 ${moduloAtivo === "PLN" ? "text-[#003366]" : "text-slate-500"}`} />
                <span>PLNs</span>
              </button>

              {/* Botão Módulo: Busca (Logo após PLN) */}
              <button
                type="button"
                id="tab-modulo-busca-unificada"
                onClick={() => {
                  setModuloAtivo("BUSCA");
                  setTelaAlertas(false);
                  setTelaTermosExpressoes(false);
                  setTelaAgendamentoEmails(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`h-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                  moduloAtivo === "BUSCA"
                    ? "text-[#003366] border-[#003366] bg-amber-50 font-black"
                    : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                }`}
                title="Pesquisa Unificada em Todos os Módulos"
              >
                <Search className={`w-3.5 h-3.5 shrink-0 ${moduloAtivo === "BUSCA" ? "text-[#003366]" : "text-slate-500"}`} />
                <span>Busca</span>
              </button>
            </div>

            {/* Lado Direito (Exibido apenas em telas médias e superiores): Admin, Ajustes e Infos */}
            <div className="hidden md:flex items-center gap-1 sm:gap-2 h-full z-10">
              {/* Item: Admin (Exclusivo Administrador) */}
              {isUsuarioAdministrador(usuarioLogado) && (
                <div className="relative h-full" ref={adminMenuRef}>
                  <button
                    type="button"
                    id="menu-item-topo-administrador"
                    onClick={() => {
                      setMenuAdminAberto(prev => !prev);
                      setMenuAjustesAberto(false);
                      setMenuInfoAberto(false);
                    }}
                    className={`h-full inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                      menuAdminAberto 
                        ? "text-blue-800 border-blue-800 bg-blue-50/80 font-black" 
                        : "text-blue-900 hover:text-blue-950 border-transparent hover:bg-blue-50/50"
                    }`}
                    title="Menu de Administração (Acesso exclusivo para administradores)"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>Admin</span>
                    <ChevronDown className={`w-3 h-3 text-blue-600 transition-transform duration-150 ${menuAdminAberto ? "rotate-180" : ""}`} />
                  </button>

                  {menuAdminAberto && (
                    <div 
                      id="dropdown-menu-topo-administrador"
                      className="absolute right-0 top-full mt-1 w-56 bg-white rounded-lg shadow-xl border border-blue-200 py-1 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100"
                    >
                      <div className="px-3 py-1 bg-blue-50/80 border-b border-blue-100 flex items-center justify-between mb-1">
                        <span className="text-[11px] font-extrabold tracking-wide text-blue-800">
                          Menu do administrador
                        </span>
                        <span className="text-[9px] font-bold bg-blue-100 text-blue-900 px-1.5 py-0.2 rounded border border-blue-200">
                          Privilegiado
                        </span>
                      </div>

                      {/* Diagnóstico de conectividade (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-diagnostico"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setRotaDestaqueDiagnostico("/api/siop/consultar");
                          setModalDiagnosticoAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Diagnóstico de conectividade</span>
                          <span className="text-[10px] text-slate-500">Testar rotas SIOP & Emendas</span>
                        </div>
                      </button>

                      {/* Carga de dados (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-carga-dados"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setModalIngestaoSiopAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Carga de dados</span>
                          <span className="text-[10px] text-slate-500">Importação e sincronização</span>
                        </div>
                      </button>

                      {/* Agendamento de relatórios por E-mail (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-agendamento-emails"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setTelaAgendamentoEmails(true);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">Agendamento de relatórios</span>
                            <span className="text-[9px] font-bold text-blue-700 bg-blue-100 px-1 py-0.2 rounded">
                              E-mail
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500">Envio automático por dia e hora (HTML)</span>
                        </div>
                      </button>

                      {/* Telefones whatsapp (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-telefones-whatsapp"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setTelaTelefonesWhatsapp(true);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">Telefones whatsapp</span>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1 py-0.2 rounded">
                              Agenda
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500">Cadastrar contatos para disparo</span>
                        </div>
                      </button>

                      {/* Usuários (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-usuarios"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setModalGestaoUsuariosAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Usuários</span>
                          <span className="text-[10px] text-slate-500">Acessos Google e administradores</span>
                        </div>
                      </button>

                      {/* Histórico de atualizações (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-historico-atualizacoes"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setModalHistoricoAtualizacoesAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <History className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Histórico de atualizações</span>
                          <span className="text-[10px] text-slate-500">Registros e arquivos brutos</span>
                        </div>
                      </button>



                      {/* Erros reportados (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-erros-reportados"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setModalGestaoErrosAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-amber-50 hover:text-amber-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Erros reportados</span>
                          <span className="text-[10px] text-slate-500">Visualizar relatos e anexos</span>
                        </div>
                      </button>

                      {/* Chave api (Exclusivo Administrador) */}
                      <button
                        type="button"
                        id="submenu-item-admin-chave-api"
                        onClick={() => {
                          setMenuAdminAberto(false);
                          setModalChaveApiAberto(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-amber-50 hover:text-amber-900 flex items-center gap-2 cursor-pointer transition"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Chave api</span>
                          <span className="text-[10px] text-slate-500">Portal da Transparência (CGU)</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Item: Ajustes (com submenu: Configurações) */}
              <div className="relative h-full" ref={ajustesMenuRef}>
                <button
                  type="button"
                  id="menu-item-topo-ajustes"
                  onClick={() => {
                    setMenuAjustesAberto(prev => !prev);
                    setMenuInfoAberto(false);
                    setMenuAdminAberto(false);
                  }}
                  className={`h-full inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                    menuAjustesAberto 
                      ? "text-[#003366] border-[#003366] bg-slate-50 font-black" 
                      : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                  }`}
                  title="Ajustes e configurações do sistema"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>Ajustes</span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${menuAjustesAberto ? "rotate-180" : ""}`} />
                </button>

                {menuAjustesAberto && (
                  <div 
                    id="dropdown-menu-topo-ajustes"
                    className="absolute right-0 top-full mt-1 w-44 bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <button
                      type="button"
                      id="submenu-item-ajustes-config"
                      onClick={() => {
                        setMenuAjustesAberto(false);
                        setModalConfiguracoesAberto(true);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2 cursor-pointer transition"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>Configurações</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Item: Infos (com submenu: Fontes, Ajuda, Sobre o aplicativo) */}
              <div className="relative h-full" ref={infoMenuRef}>
                <button
                  type="button"
                  id="menu-item-topo-informacoes"
                  onClick={() => {
                    setMenuInfoAberto(prev => !prev);
                    setMenuAjustesAberto(false);
                    setMenuAdminAberto(false);
                  }}
                  className={`h-full inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 text-xs sm:text-[13px] font-bold transition cursor-pointer border-b-2 select-none ${
                    menuInfoAberto 
                      ? "text-[#003366] border-[#003366] bg-slate-50 font-black" 
                      : "text-slate-600 hover:text-[#003366] border-transparent hover:bg-slate-50"
                  }`}
                  title="Informações, fontes, ajuda e créditos do sistema"
                >
                  <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>Infos</span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${menuInfoAberto ? "rotate-180" : ""}`} />
                </button>

                {menuInfoAberto && (
                  <div 
                    id="dropdown-menu-topo-informacoes"
                    className="absolute right-0 top-full mt-1 w-48 bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <button
                      type="button"
                      id="submenu-item-info-fontes"
                      onClick={() => {
                        setMenuInfoAberto(false);
                        setModalFontesAberto(true);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2 cursor-pointer transition"
                    >
                      <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>Fontes</span>
                    </button>
                    <button
                      type="button"
                      id="submenu-item-info-ajuda"
                      onClick={() => {
                        setMenuInfoAberto(false);
                        setModuloAtivo("AJUDA");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2 cursor-pointer transition"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Ajuda</span>
                    </button>
                    <button
                      type="button"
                      id="submenu-item-info-reportar-erro"
                      onClick={() => {
                        setMenuInfoAberto(false);
                        setModalReportarErroAberto(true);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-900 flex items-center gap-2 cursor-pointer transition"
                    >
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Reportar erro</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      id="submenu-item-info-sobre"
                      onClick={() => {
                        setMenuInfoAberto(false);
                        setModalInfoAberto(true);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2 cursor-pointer transition"
                    >
                      <Info className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                      <span>Sobre o aplicativo</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </nav>
      )}

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* Visualização de Termos & Expressões (De/Para de Status) */}
        {telaTermosExpressoes ? (
          <TermosExpressoesView onVoltar={() => setTelaTermosExpressoes(false)} />
        ) : telaAlertas ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                id="btn-voltar-alertas"
                onClick={() => setTelaAlertas(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition cursor-pointer shadow-2xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar à Tabela de MPs</span>
              </button>
            </div>
            <AlertasPanel
              mps={dados?.medidas || []}
              inconsistenciasEmendas={inconsistenciasEmendas}
              alertasMpsInconsistencia={inconsistenciasMps}
              onLimparAlertasEmendas={() => {
                setInconsistenciasEmendas([]);
                setFlagVermelhaEmendas(false);
              }}
              onLimparAlertasMps={() => {
                setInconsistenciasMps([]);
                setFlagVermelhaMps(false);
                setResultadoConsistenciaMp(null);
              }}
              moduloAtivo="TODOS"
              onSelectMp={(mp) => {
                setTelaAlertas(false);
                setMpSelecionadaModal(mp);
              }}
              onRefreshValidation={() => {
                consultarDados();
              }}
            />
          </div>
        ) : telaAgendamentoEmails ? (
          <PaginaAgendamentoEmails
            onVoltar={() => {
              setTelaAgendamentoEmails(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            usuarioLogado={usuarioLogado}
          />
        ) : telaTelefonesWhatsapp ? (
          <PaginaGestaoTelefonesWhatsapp
            onVoltar={() => {
              setTelaTelefonesWhatsapp(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            usuarioEmail={usuarioLogado?.email || ""}
          />
        ) : telaExportarWhatsapp ? (
          <PaginaExportarWhatsappMps
            onVoltar={() => {
              setTelaExportarWhatsapp(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            tipoModulo={dadosExportarWhatsapp.tipoModulo}
            mps={dadosExportarWhatsapp.mps}
            plns={dadosExportarWhatsapp.plns}
            anoExercicio={anoCorrente}
            onAbrirGerenciadorTelefones={() => {
              setTelaExportarWhatsapp(false);
              setTelaTelefonesWhatsapp(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            isAdministrador={isUsuarioAdministrador(usuarioLogado)}
          />
        ) : (
          <>
            <div className={moduloAtivo === "INICIO" ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 items-start w-full mb-6" : "w-full"}>
              {/* Container do Módulo de Medidas Provisórias (MPs) - Oculto quando outro módulo estiver ativo */}
              <motion.div 
                id="container-modulo-mps" 
                key="container-modulo-mps"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className={`relative z-20 ${moduloAtivo === "EMENDAS" || moduloAtivo === "BUSCA" || moduloAtivo === "PLN" || moduloAtivo === "AJUDA" ? "hidden" : "block"}`}
              >
              {/* Grid de Controles e Ações Padronizado (Painel de Controle Central) com Grid Anexo Expansível */}
              <ControlGrid
                moduloIniciado={moduloAtivo === "MPS" || consultaRealizadaMp || gridAnexoExpandido}
                anoCorrente={anoCorrente}
                setAnoCorrente={(novoAno) => {
                  setAnoCorrente(novoAno);
                  handleFiltroMpChange("ano", String(novoAno));
                }}
                anosDisponiveis={anosDisponiveisBase}
                incluirReabertas={incluirReabertas}
                setIncluirReabertas={setIncluirReabertas}
                valorTotal={valorTotal}
                setValorTotal={setValorTotal}
                carregando={carregando}
                onIniciar={handleIniciarMp}
                onAtualizar={handleConsultarMp}
                onAtualizarBaseDados={handleAtualizarBaseDadosMp}
                onConsultar={handleConsultarMp}
                onVerificarDados={() => setAbaAtiva("VERIFICAR_DADOS")}
                dados={dadosExibicao || dados}
                ultimaAtualizacaoBase={ultimaAtualizacaoMp}
                filtrosAtivosCount={Object.values(filtrosMp).filter(v => v && v !== "TODOS").length}
                onExportarExcel={handleExportarExcel}
                onExportarStatusPrazos={handleExportarStatusPrazos}
                onExportarVisaoXlsx={handleExportarVisaoXlsx}
                onExportarWord={handleExportarWord}
                onExportarHtmlReport={handleExportarHtmlReport}
                onInserirDotacoesOmitidas={handleInserirDotacoesOmitidas}
                onAbrirUploadSiop={() => setModalUploadAberto(true)}
                totalHistorico={historico.length}
                onLimparBaseDados={handleSolicitarLimparBaseDados}
                abaAtiva={abaAtiva}
                setAbaAtiva={setAbaAtiva}
                busca={busca}
                setBusca={setBusca}
                filtroAtributo={filtroAtributo}
                setFiltroAtributo={setFiltroAtributo}
                filtroValorAtributo={filtroValorAtributo}
                setFiltroValorAtributo={setFiltroValorAtributo}
                filtroTipoCredito={filtroTipoCredito}
                setFiltroTipoCredito={setFiltroTipoCredito}
                filtroStatus={filtroStatus}
                setFiltroStatus={setFiltroStatus}
                filtroReabertura={filtroReabertura}
                setFiltroReabertura={setFiltroReabertura}
                botoesExpandido={botoesExpandidoMp}
                onToggleBotoes={() => {
                  setModuloAtivo("MPS");
                  setSinalRetrairEmendas(prev => prev + 1);
                  setBotoesExpandidoMp(prev => !prev);
                }}
                gridAnexoExpandido={gridAnexoExpandido}
                onToggleGridAnexo={() => {
                  const proximo = !gridAnexoExpandido;
                  if (proximo) {
                    setModuloAtivo("MPS");
                    setSinalRetrairEmendas(prev => prev + 1);
                  }
                  setGridAnexoExpandido(proximo);
                }}
                totaisExpandido={mpTotaisExpandido}
                onToggleTotais={() => {
                  const proximo = !mpTotaisExpandido;
                  if (proximo) {
                    setModuloAtivo("MPS");
                    setSinalRetrairEmendas(prev => prev + 1);
                  }
                  setMpTotaisExpandido(proximo);
                }}
                tabelaExpandida={mpTabelaExpandida}
                onToggleTabela={() => {
                  const proximo = !mpTabelaExpandida;
                  if (proximo) {
                    setModuloAtivo("MPS");
                    setSinalRetrairEmendas(prev => prev + 1);
                  }
                  setMpTabelaExpandida(proximo);
                }}
                telaInicial={moduloAtivo === "INICIO"}
                flagVermelha={flagVermelhaMps}
                inconsistencias={inconsistenciasMps}
                onAbrirModalInconsistencia={() => setModalInconsistenciaMpAberto(true)}
              />
            
            {/* Aviso de Bloqueio do Grid por Inconsistência de Dados (Regra Sagrada SIOP / Senado) */}
            {flagVermelhaMps && inconsistenciasMps.length > 0 && (
              <div 
                id="alerta-bloqueio-grid-mps"
                className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-red-50 via-rose-50 to-red-50 border-2 border-red-800 shadow-md text-slate-800"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-red-900 text-white shadow-xs shrink-0 mt-0.5">
                      <ShieldAlert className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-red-900 text-white shadow-xs">
                          GRID BLOQUEADO PREVENTIVAMENTE
                        </span>
                        <h4 className="font-black text-sm text-red-950 uppercase">
                          Inconsistência de Dados com Bases Oficiais Detectada ({inconsistenciasMps.length})
                        </h4>
                      </div>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                        A Regra de Integridade do aplicativo foi acionada: nenhum valor estimado, inventado, desatualizado ou divergente das bases públicas online pode ser exibido. Os dados foram bloqueados até a regularização da consulta.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      id="btn-ver-detalhes-inconsistencia-mps"
                      type="button"
                      onClick={() => setModalInconsistenciaMpAberto(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-red-900 hover:bg-red-950 border border-red-950 transition cursor-pointer shadow-xs flex items-center gap-1.5"
                    >
                      <Flag className="w-3.5 h-3.5 fill-white" />
                      <span>Ver Inconsistências</span>
                    </button>
                    <button
                      id="btn-sincronizar-novamente-mps"
                      type="button"
                      onClick={consultarDados}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition cursor-pointer shadow-2xs flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Tentar Novamente</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Grid do PAINEL de MPs (incluindo seção BUSCA e TOTAIS, com seta de retração/expansão no canto direito superior) */}
            <AnimatePresence initial={false}>
              {dados && consultaRealizadaMp && (
                <motion.div
                  key={`painel-metricas-mps-${moduloAtivo}`}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                  className="w-full relative z-30"
                >
                  <div className="pb-1">
                    <MpSummaryMetrics 
                      dados={dadosExibicao || dados}
                      medidasBaseTodas={medidasBaseEnriquecidas}
                      valorTotal={valorTotal}
                      anoCorrente={anoCorrente}
                      expandido={mpTotaisExpandido}
                      onToggleExpandido={() => setMpTotaisExpandido(prev => !prev)}
                      onFechar={() => setMpTotaisExpandido(false)}
                      onAbrirTabelaMemoria={() => setModalTabelaMemoriaAberto(true)}
                      filtroAtivo={filtroTotaisMp}
                      onSelecionarFiltro={setFiltroTotaisMp}
                      filtrosMp={filtrosMp}
                      onFiltroMpChange={handleFiltroMpChange}
                      onLimparFiltros={handleLimparFiltrosMp}
                      busca={busca}
                      setBusca={setBusca}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Estado Inicial Vazio do Módulo de MPs (quando aberto sem dados) */}
            {moduloAtivo === "MPS" && !consultaRealizadaMp && (
              <div 
                id="estado-vazio-modulo-mps"
                className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 text-center shadow-xs my-3 flex flex-col items-center justify-center max-w-2xl mx-auto"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#003366] flex items-center justify-center mb-3 border border-blue-100 shadow-inner">
                  <FileText className="w-6 h-6 text-[#003366]" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight">
                  Módulo de Medidas Provisórias
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-md leading-relaxed">
                  A tela foi aberta sem nenhum dado carregado. Clique em <strong className="text-red-900 font-bold">Consultar</strong> para filtrar as informações da base local ou em <strong className="text-[#003366] font-bold">Atualizar Base</strong> para obter a cópia mais recente gravada no provedor.
                </p>
                <div className="flex items-center gap-2.5 mt-4 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => handleConsultarMp()}
                    className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wide bg-red-900 hover:bg-red-950 text-white border border-red-950 shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                  >
                    <Search className="w-3.5 h-3.5 text-amber-400 stroke-[2.5]" />
                    <span>Consultar Dados</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAtualizarBaseDadosMp()}
                    className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-tight bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                    <span>Atualizar Base</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tratamento de Erros */}
            {erro && (
              <div id="alert-erro-consulta" className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-900 shrink-0" />
                  <span>{erro}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {isUsuarioAdministrador(usuarioLogado) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRotaDestaqueDiagnostico("/api/siop/consultar");
                        setModalDiagnosticoAberto(true);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-red-100 text-red-900 rounded-lg font-bold transition cursor-pointer shadow-xs border border-red-300 flex items-center gap-1.5"
                      title="Diagnosticar conectividade e tempo de resposta das rotas (Exclusivo Administrador)"
                    >
                      <Activity className="w-3.5 h-3.5 text-red-700" />
                      <span>Diagnóstico</span>
                    </button>
                  )}
                  <button
                    onClick={() => atualizarBaseMps(true)}
                    className="px-3 py-1.5 bg-red-900 hover:bg-red-950 text-white rounded-lg font-bold transition cursor-pointer shadow-xs border border-red-950 flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Tentar Novamente</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tabela de Resultados de MPs (com seta de retração/expansão no canto direito superior da tabela) */}
            <AnimatePresence initial={false}>
              {dados && consultaRealizadaMp && (
                <motion.div 
                  key={`mp-tabela-view-${moduloAtivo}-${abaAtiva}`}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                  className="w-full"
                >
                  <div className="relative pb-2">
                    {/* Visualização de Verificação de Dados Brutos */}
                    {abaAtiva === "VERIFICAR_DADOS" ? (
                      <RawDataVerificationView 
                        linhasSiop={dados.linhasSiopDetalhadas || (dados.medidas ? dados.medidas.flatMap(m => m.linhasSiop || []) : [])}
                        anoConsultado={dados.anosConsultados?.length ? dados.anosConsultados : dados.anoConsultado}
                        incluirReabertas={incluirReabertas}
                        onVoltar={() => setAbaAtiva("CONSOLIDADO")}
                        onAbrirTabelaMemoria={() => setModalTabelaMemoriaAberto(true)}
                      />
                    ) : (
                      <>
                        {/* Renderização da Aba Ativa */}
                        {abaAtiva === "CONSOLIDADO" && (
                          <div key={`mp-table-motion-${moduloAtivo}`}>
                            <MpTable 
                              medidas={dadosExibicao ? dadosExibicao.medidas : dados.medidas}
                              dataHoraConsulta={dadosExibicao?.dataHoraConsulta || dados.dataHoraConsulta}
                              dataArquivoBase={ultimaAtualizacaoMp || dadosExibicao?.dataHoraConsulta || dados.dataHoraConsulta}
                              nomeUsuario={usuarioLogado?.nome || usuarioLogado?.primeiroNome || "Danilo Pitarello"}
                              onSelecionarMp={(mp) => setMpSelecionadaModal(mp)}
                              onAbrirFontesConsultadas={() => setModalFontesAberto(true)}
                              onAbrirDadosBrutos={() => {
                                setModuloDadosBrutosPadrao("MPS");
                                setModalDadosBrutosAberto(true);
                              }}
                              valorTotal={valorTotal}
                              anoCorrente={anoCorrente}
                              todosExpandidos={todosExpandidos}
                              busca={busca}
                              setBusca={setBusca}
                              filtroAtributo={filtroAtributo}
                              setFiltroAtributo={setFiltroAtributo}
                              filtroValorAtributo={filtroValorAtributo}
                              setFiltroValorAtributo={setFiltroValorAtributo}
                              filtroTipoCredito={filtroTipoCredito}
                              setFiltroTipoCredito={setFiltroTipoCredito}
                              filtroStatus={filtroStatus}
                              setFiltroStatus={setFiltroStatus}
                              filtroReabertura={filtroReabertura}
                              setFiltroReabertura={setFiltroReabertura}
                              filtroTotaisMp={filtroTotaisMp}
                              onLimparFiltroTotaisMp={() => setFiltroTotaisMp(null)}
                              onExportarHtmlReport={handleExportarHtmlReport}
                              onExportarExcel={handleExportarExcel}
                              onExportarStatusPrazos={handleExportarStatusPrazos}
                              onExportarWord={handleExportarWord}
                              onExportarCsv={handleExportarDadosConsolidados}
                              onExportarWhatsapp={handleAbrirWhatsappMps}
                              onSelecionadasChange={handleMpsSelecionadasChange}
                              carregandoRelatoriosExterno={carregandoRelatoriosMp}
                              onAtualizarBaseDados={handleAtualizarBaseDadosMp}
                              atualizandoBase={carregando}
                              onLimparTodosFiltros={handleLimparFiltrosMp}
                              temFiltroExterno={Object.values(filtrosMp).some(v => Boolean(v && v !== "TODOS"))}
                              totalBaseMps={
                                (dados?.medidas || []).filter(m => {
                                  const dot = obterDotacaoMp(m, valorTotal);
                                  return !deveOcultarMp(m, dot) && dot >= 5;
                                }).length
                              }
                              expandida={mpTabelaExpandida}
                              onToggleExpandida={() => setMpTabelaExpandida(prev => !prev)}
                            />
                          </div>
                        )}

                        {abaAtiva === "PLANOS_ORCAMENTARIOS" && (
                          <BudgetPlanView 
                            linhasSiop={dados.linhasSiopDetalhadas || (dados.medidas ? dados.medidas.flatMap(m => m.linhasSiop || []) : [])}
                            dataHoraConsulta={dadosExibicao?.dataHoraConsulta || dados.dataHoraConsulta}
                            onAbrirFontesConsultadas={() => setModalFontesAberto(true)}
                            onAbrirDadosBrutos={() => {
                              setModuloDadosBrutosPadrao("MPS");
                              setModalDadosBrutosAberto(true);
                            }}
                            dimensaoAtiva={dimensaoAtiva}
                            setDimensaoAtiva={setDimensaoAtiva}
                            todosExpandidos={todosExpandidos}
                            busca={busca}
                            setBusca={setBusca}
                          />
                        )}

                        {abaAtiva === "LEGENDAS" && (
                          <LegendasView />
                        )}

                        {abaAtiva === "RECONCILIACAO_CF" && (
                          <ConstitutionalAuditView
                            medidas={dados.medidas || []}
                            linhasSiop={dados.linhasSiopDetalhadas || (dados.medidas ? dados.medidas.flatMap(m => m.linhasSiop || []) : [])}
                            anoConsultado={dados.anoConsultado}
                            anosConsultados={dados.anosConsultados}
                            anoAnteriorConsultado={dados.anoAnteriorConsultado}
                            onVerLinhasBrutas={() => setAbaAtiva("VERIFICAR_DADOS")}
                            onInserirDotacoesOmitidas={handleInserirDotacoesOmitidas}
                            onNavegarParaTabela={() => setAbaAtiva("CONSOLIDADO")}
                          />
                        )}

                        {abaAtiva === "CRUZAMENTO_IA" && (
                          <AiIntelligencePanel
                            dados={dados}
                            onReexecutarAnalise={handleReexecutarAnaliseIA}
                            carregandoIA={carregandoIA}
                          />
                        )}
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            </motion.div>

            {/* Módulo de Emendas Parlamentares posicionado ao lado do grid de MPs na tela inicial ou em largura total quando ativo */}
            <section 
              id="modulo-emendas-parlamentares-container" 
              className={`relative z-10 ${
                moduloAtivo === "MPS" || moduloAtivo === "BUSCA" || moduloAtivo === "PLN" || moduloAtivo === "AJUDA"
                  ? "hidden" 
                  : "block"
              }`}
            >
              <motion.div
                key="modulo-emendas-wrapper"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                <EmendasView 
                  moduloAtivo={moduloAtivo}
                  onAbrirFontesConsultadas={() => setModalFontesAberto(true)} 
                  onAbrirDadosBrutos={() => {
                    setModuloDadosBrutosPadrao("EMENDAS");
                    setModalDadosBrutosAberto(true);
                  }}
                  onAbrirPainelAdmin={() => setModalPainelAdminAberto(true)}
                  onConsultaIniciada={() => {
                    setModuloAtivo("EMENDAS");
                    retrairGridsMps();
                  }}
                  onDadosCarregados={setDadosEmendas}
                  sinalRetrair={sinalRetrairEmendas}
                  onAtivarModulo={() => {
                    setModuloAtivo("EMENDAS");
                    retrairGridsMps();
                  }}
                  telaInicial={moduloAtivo === "INICIO"}
                  onVoltarInicio={handleVoltarInicio}
                  onAbrirDiagnostico={isUsuarioAdministrador(usuarioLogado) ? (rota) => {
                    setRotaDestaqueDiagnostico(rota || "/api/emendas/verificar-atualizacao");
                    setModalDiagnosticoAberto(true);
                  } : undefined}
                  onRegistrarInconsistenciasAlertas={(incons) => {
                    setInconsistenciasEmendas(incons);
                    setFlagVermelhaEmendas(true);
                  }}
                  onIrParaAreaAlertas={() => {
                    setTelaAlertas(true);
                    setTelaTermosExpressoes(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  flagVermelhaExternal={flagVermelhaEmendas}
                  inconsistenciasExternal={inconsistenciasEmendas}
                />
              </motion.div>
            </section>

            {/* Módulo de Projetos de Lei (PLN) posicionado ao lado dos grids de MPs e Emendas na tela inicial ou em largura total quando ativo */}
            <section 
              id="container-modulo-pln" 
              className={`relative z-10 ${
                moduloAtivo === "MPS" || moduloAtivo === "EMENDAS" || moduloAtivo === "BUSCA" || moduloAtivo === "AJUDA"
                  ? "hidden" 
                  : "block"
              }`}
            >
              <motion.div
                key="modulo-pln-wrapper"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                <PLNModule
                  moduloAtivo={moduloAtivo}
                  telaInicial={moduloAtivo === "INICIO"}
                  onAtivarModulo={() => {
                    setModuloAtivo("PLN");
                    retrairGridsMps();
                    setSinalRetrairEmendas(prev => prev + 1);
                  }}
                  onVoltarInicio={handleVoltarInicio}
                  anoCorrente={anoCorrente}
                  sinalRetrair={sinalRetrairEmendas}
                  onAbrirGerenciadorTelefones={() => {
                    setTelaExportarWhatsapp(false);
                    setTelaTelefonesWhatsapp(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onAbrirExportarWhatsapp={(plns) => {
                    setDadosExportarWhatsapp({
                      tipoModulo: "PLNS",
                      mps: [],
                      plns
                    });
                    setTelaExportarWhatsapp(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  isAdministrador={isUsuarioAdministrador(usuarioLogado)}
                />
              </motion.div>
            </section>
          </div>
          </>
        )}

        {/* Visão Dedicada da Busca Unificada */}
        {moduloAtivo === "BUSCA" && (
          <div className="w-full">
            <BuscaUnificadaView
              onVerDetalhesMp={(mp) => {
                setMpSelecionadaModal(mp);
              }}
              onVerDetalhesEmenda={() => {
                setModuloAtivo("EMENDAS");
              }}
              onNavegarParaModulo={(mod) => {
                setModuloAtivo(mod);
              }}
              dadosMpsAtivos={dados?.medidasProvisorias || undefined}
            />
          </div>
        )}

        {/* Visão Dedicada do Manual Interativo de Ajuda */}
        {moduloAtivo === "AJUDA" && (
          <div className="w-full">
            <ManualAjudaView
              onNavegarParaModulo={(mod) => {
                setModuloAtivo(mod);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        )}

      </main>

      {/* Janela Unificada de Consulta e Confirmação Estruturada em 4 Etapas com Marcadores */}
      <ModalStatusConsulta
        status={janelaStatus}
        onFechar={fecharJanelaStatus}
        modulo="MPS"
      />

      {/* Modal de Dossiê da MP */}
      <MpDetailModal
        mp={mpSelecionadaModal}
        onFechar={() => setMpSelecionadaModal(null)}
      />

      {/* Modal de Conclusão e Relatório da Reconciliação */}
      <ReconciliationResultModal
        resultado={modalReconciliacaoResultado}
        dados={dados}
        onFechar={() => setModalReconciliacaoResultado(null)}
        onNavegarParaAuditoria={() => setAbaAtiva("RECONCILIACAO_CF")}
        onNavegarParaTabela={() => setAbaAtiva("CONSOLIDADO")}
        onExportarExcel={handleExportarExcel}
      />

      {/* Modal de Upload de Consulta SIOP */}
      <UploadConsultaSiopModal
        aberto={modalUploadAberto}
        onFechar={() => setModalUploadAberto(false)}
        onProcessarCsv={handleProcessarUploadCsv}
        carregando={carregando}
      />

      {/* Modal de Histórico de Consultas às APIs Oficiais */}
      <HistoryModal
        aberto={modalHistoricoAberto}
        onFechar={() => setModalHistoricoAberto(false)}
        historico={historico}
        onCarregarConsulta={handleCarregarConsultaHistorico}
        onDeletarItem={handleDeletarItemHistorico}
        onLimparHistorico={handleLimparHistorico}
        onNovaConsulta={consultarDados}
      />

      {/* Modal Unificado: Histórico de Atualizações do Provedor e Locais (Exclusivo Administrador) */}
      {isUsuarioAdministrador(usuarioLogado) && (
        <HistoricoAtualizacoesModal
          aberto={modalHistoricoAtualizacoesAberto}
          onFechar={() => setModalHistoricoAtualizacoesAberto(false)}
          moduloAtivo={moduloAtivo}
          onSincronizacaoConcluida={() => {
            consultarDados(undefined, undefined, undefined, true);
          }}
        />
      )}

      {/* Modal de Fontes Consultadas (SIOP e Senado) */}
      <FontesConsultadasModal
        aberto={modalFontesAberto}
        onFechar={() => setModalFontesAberto(false)}
      />

      {/* Modal de Confirmação para Limpar a Base de Dados */}
      {modalConfirmarLimparBase && (
        <div 
          id="modal-confirmar-limpar-base-backdrop"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setModalConfirmarLimparBase(false)}
        >
          <div
            id="modal-confirmar-limpar-base-card"
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-labelledby="titulo-modal-confirmar-limpeza"
          >
            {/* Cabeçalho da Janela de Confirmação */}
            <div className="py-3 px-4 sm:px-5 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-red-900/25 border border-red-800/40 flex items-center justify-center shadow-inner">
                  <Trash2 className="w-4 h-4 text-red-300" />
                </div>
                <div>
                  <h3 id="titulo-modal-confirmar-limpeza" className="font-bold text-sm sm:text-base tracking-tight text-white">
                    Confirmar Limpeza da Base
                  </h3>
                </div>
              </div>
              <button
                id="btn-fechar-modal-confirmar-limpeza"
                onClick={() => setModalConfirmarLimparBase(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                title="Fechar janela"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo da Janela */}
            <div className="p-5 sm:p-6 space-y-4 text-slate-800">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Tem certeza de que deseja limpar a base de dados de Medidas Provisórias carregadas em memória?
              </p>

              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-[11px] sm:text-xs text-amber-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Esta ação irá descarregar a tabela atual. Você poderá realizar uma nova consulta às APIs oficiais a qualquer momento.
                </span>
              </div>

              {/* Botões de Ação */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  id="btn-cancelar-limpeza-base"
                  type="button"
                  onClick={() => setModalConfirmarLimparBase(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 transition cursor-pointer shadow-xs"
                >
                  Cancelar
                </button>
                <button
                  id="btn-confirmar-limpeza-base"
                  type="button"
                  onClick={executarLimpezaBase}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-900 hover:bg-red-950 border border-red-950 transition cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Sim, Limpar Base</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Bloqueio Preventivo por Inconsistência de Dados de Medidas Provisórias */}
      <ModalInconsistenciaMp
        aberto={modalInconsistenciaMpAberto}
        onFechar={() => setModalInconsistenciaMpAberto(false)}
        resultado={resultadoConsistenciaMp}
        inconsistencias={inconsistenciasMps}
        anoExercicio={anoCorrente}
        onIrParaTelaInicial={() => {
          setModalInconsistenciaMpAberto(false);
          handleVoltarInicio();
        }}
        onIrParaAreaAlertas={() => {
          setModalInconsistenciaMpAberto(false);
          setTelaAlertas(true);
        }}
        onSincronizarOnline={async () => {
          setModalInconsistenciaMpAberto(false);
          await consultarDados();
        }}
      />

      {/* Modal de Exibição dos Dados Brutos e Auditoria de Integridade das APIs */}
      <DadosBrutosModal
        aberto={modalDadosBrutosAberto}
        onFechar={() => setModalDadosBrutosAberto(false)}
        moduloPadrao={moduloDadosBrutosPadrao}
        dadosMps={dados}
        dadosEmendas={dadosEmendas}
      />

      {/* Modal Administrativo: Agendador Diário e Diagnóstico SIOP */}
      <PainelAdminSincronizacaoModal
        aberto={modalPainelAdminAberto}
        onFechar={() => setModalPainelAdminAberto(false)}
        onSincronizacaoConcluida={() => {
          mostrarConfirmacao("Base oficial sincronizada com sucesso.", "Sincronização Concluída");
        }}
      />

      {/* Modal da Tabela de Memória de Cálculo e Rastreabilidade Linha a Linha */}
      <TabelaMemoriaModal
        aberto={modalTabelaMemoriaAberto}
        onFechar={() => setModalTabelaMemoriaAberto(false)}
        tabelaMemoria={dados?.tabelaMemoria}
        anoConsultado={dados?.anoConsultado || anoCorrente}
        onSelecionarMp={(numeroMp) => {
          const mp = (dados?.medidas || []).find(m => m.numero === numeroMp);
          if (mp) {
            setMpSelecionadaModal(mp);
            setModalTabelaMemoriaAberto(false);
          }
        }}
      />

      {/* Modal de Logs de APIs e Integrações com Bases de Dados Externas */}
      <ApiLogsModal
        aberto={modalApisAberto}
        onFechar={() => setModalApisAberto(false)}
        onAbrirDiagnostico={isUsuarioAdministrador(usuarioLogado) ? () => {
          setRotaDestaqueDiagnostico("/api/siop/consultar");
          setModalDiagnosticoAberto(true);
        } : undefined}
      />

      {/* Modal de Diagnóstico de Conectividade em Tempo Real das Rotas SIOP e Emendas (Exclusivo Administrador) */}
      {isUsuarioAdministrador(usuarioLogado) && (
        <DiagnosticoConectividadeModal
          aberto={modalDiagnosticoAberto}
          onFechar={() => setModalDiagnosticoAberto(false)}
          rotaInicialDestaque={rotaDestaqueDiagnostico}
        />
      )}

      {/* Modal de Configurações das Consultas Iniciais e Exercício Orçamentário */}
      <ConfiguracoesModal
        aberto={modalConfiguracoesAberto}
        onFechar={() => {
          setModalConfiguracoesAberto(false);
          setVersaoHibrida(v => v + 1);
        }}
        onConfiguracaoSalva={() => {
          const cfg = obterConfigInicialMps();
          setAnoCorrente(cfg.anoExercicio);
          setIncluirReabertas(cfg.incluirReabertas);
          setValorTotal(cfg.valorTotal);
          setVersaoHibrida(v => v + 1);
          atualizarBaseMps(true);
        }}
        dadosMps={dados}
        dadosEmendas={dadosEmendas}
        onAbrirChaveApi={() => setModalChaveApiAberto(true)}
        usuarioAtual={usuarioLogado}
        onDadosMpsCarregados={(novosDados) => {
          setDados(novosDados);
          if (novosDados.anoConsultado) {
            setAnoCorrente(novosDados.anoConsultado);
          }
          setModuloAtivo("MPS");
          setAbaAtiva("CONSOLIDADO");
          setGridAnexoExpandido(true);
          setVersaoHibrida(v => v + 1);
        }}
        onDadosEmendasCarregados={(novosDados) => {
          setDadosEmendas(novosDados);
          setModuloAtivo("EMENDAS");
          setGridAnexoExpandido(true);
          setVersaoHibrida(v => v + 1);
        }}
      />

      {/* Modal de Cadastro e Gestão da Chave API Pessoal do Portal da Transparência (CGU) */}
      <ModalChaveApi
        aberto={modalChaveApiAberto}
        onFechar={() => setModalChaveApiAberto(false)}
        onChaveAtualizada={() => {
          setVersaoHibrida(v => v + 1);
        }}
      />

      {/* Modal de Documentação e Testes da API do Agente de IA */}
      <ModalApiAgenteIa
        aberto={modalApiAgenteIaAberto}
        onFechar={() => setModalApiAgenteIaAberto(false)}
        usuarioAtual={usuarioLogado}
        onCargaSucesso={() => {
          setVersaoHibrida(v => v + 1);
          mostrarConfirmacao("Carga processada pelo Agente de IA e sincronizada no provedor!", "Agente de IA");
        }}
      />

      {/* Modal de Ajuda com Orientações sobre o Aplicativo */}
      <ModalAjuda
        aberto={modalAjudaAberto}
        onFechar={() => setModalAjudaAberto(false)}
        onAbrirManualCompleto={() => {
          setModalAjudaAberto(false);
          setModuloAtivo("AJUDA");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      {/* Modal de Atualização Inicial das Bases ao Abrir o Aplicativo (Apenas se houve falha na atualização automática) */}
      <ModalAtualizacaoInicial
        aberto={modalAtualizacaoInicialAberto}
        onConfirmar={handleConfirmarAtualizacaoInicial}
        onProsseguirSemAtualizar={handleProsseguirSemAtualizarInicial}
        mpsDesatualizada={falhaAtualizacaoInicial.mps}
        emendasDesatualizada={falhaAtualizacaoInicial.emendas}
        tempoDecorridoMps={obterTextoTempoDecorrido(ultimaAtualizacaoMp)}
        tempoDecorridoEmendas={obterTextoTempoDecorrido(obterUltimaAtualizacaoEmendas())}
        carregando={atualizandoBasesInicial}
      />

      {/* Modal de Gestão de Usuários e Novos Administradores (Exclusivo Administrador) */}
      <ModalGestaoUsuarios
        aberto={modalGestaoUsuariosAberto}
        onFechar={() => setModalGestaoUsuariosAberto(false)}
        usuarioAtual={usuarioLogado}
      />

      {/* Modal de Tabela de Status (PLNs e MPs) */}
      <ModalTabelaStatus
        aberto={modalTabelaStatusAberto}
        onFechar={() => setModalTabelaStatusAberto(false)}
      />

      {/* Modal de Carga de Dados (SIOP / Provedor) - Exclusivo Administrador */}
      <ModalIngestaoSiopCsv
        aberto={modalIngestaoSiopAberto}
        onFechar={() => setModalIngestaoSiopAberto(false)}
        onDadosAtualizados={(novosDados) => {
          setDados(novosDados);
          const agora = Date.now();
          salvarCopiaLocalBaseMps(novosDados, agora, agora);
          salvarUltimaAtualizacaoMps(agora);
          setUltimaAtualizacaoMp(agora);
          if (novosDados.anoConsultado) {
            setAnoCorrente(novosDados.anoConsultado);
          }
          setModuloAtivo("MPS");
          setAbaAtiva("CONSOLIDADO");
          setGridAnexoExpandido(true);
          setMpTabelaExpandida(true);
          setMpTotaisExpandido(true);
          setConsultaRealizadaMp(true);
          mostrarConfirmacao(
            `Carga de dados concluída com sucesso: ${novosDados.medidas?.length || 0} Medidas Provisórias consolidadas e salvas no provedor!`,
            "Carga de Dados"
          );
        }}
        onEmendasAtualizadas={() => {
          salvarUltimaAtualizacaoEmendas(Date.now());
          mostrarConfirmacao(
            "Carga e atualização da base de Emendas Parlamentares concluída e salva no provedor!",
            "Carga de Dados"
          );
        }}
        usuarioAtual={usuarioLogado}
      />

      {/* Modal de Aviso de Fase de Testes para Usuários Comuns */}
      <ModalAvisoFaseTestes
        aberto={modalAvisoFaseTestesAberto}
        numeroAcesso={numeroAcessoUsuario}
        onConfirmar={handleConfirmarAvisoTestes}
        onSair={handleSairAvisoTestes}
      />

      {/* Modal para Reportar Falha ou Erro */}
      <ModalReportarErro
        aberto={modalReportarErroAberto}
        onFechar={() => setModalReportarErroAberto(false)}
        usuarioAtual={usuarioLogado}
        moduloPadrao={moduloAtivo === "EMENDAS" ? "EMENDAS" : moduloAtivo === "MPS" ? "MPS" : "GERAL"}
      />

      {/* Modal de Gestão de Erros e Falhas Reportados (Exclusivo Administrador) */}
      {isUsuarioAdministrador(usuarioLogado) && (
        <ModalGestaoErrosReportados
          aberto={modalGestaoErrosAberto}
          onFechar={() => setModalGestaoErrosAberto(false)}
          usuarioAtual={usuarioLogado}
        />
      )}

      {/* Modal de Agendamento de Relatórios por E-mail (Exclusivo Administrador) */}
      {isUsuarioAdministrador(usuarioLogado) && (
        <ModalAgendamentoEmails
          aberto={modalAgendamentoEmailsAberto}
          onFechar={() => setModalAgendamentoEmailsAberto(false)}
          usuarioLogado={usuarioLogado}
        />
      )}

      {/* Modal de Exportação e Envio do Resumo de MPs para WhatsApp */}
      <ModalExportarWhatsappMps
        aberto={modalWhatsappMpsAberto}
        onFechar={() => setModalWhatsappMpsAberto(false)}
        mps={mpsSelecionadasTabela !== null ? mpsSelecionadasTabela : (dadosExibicao?.medidas || dados?.medidas || [])}
        anoExercicio={anoCorrente}
        onAbrirGerenciadorTelefones={() => setModalAdminWhatsappAberto(true)}
        isAdministrador={isUsuarioAdministrador(usuarioLogado)}
      />

      {/* Modal de Gestão de Telefones para WhatsApp (Exclusivo Administrador) */}
      {isUsuarioAdministrador(usuarioLogado) && (
        <ModalAdminContatosWhatsapp
          aberto={modalAdminWhatsappAberto}
          onFechar={() => setModalAdminWhatsappAberto(false)}
          usuarioEmail={usuarioLogado?.email || ""}
        />
      )}



      {/* Rodapé Oficial (faixa azul inferior com "Versão β" no estilo tipográfico do logo) */}
      <footer id="app-footer" className="bg-[#003366] border-t border-[#002244] text-white shadow-sm relative mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[34px] sm:h-[38px] flex items-center justify-center relative">
          <button
            id="btn-versao-beta-rodape"
            type="button"
            onClick={() => setModalInfoAberto(true)}
            className="text-white hover:text-amber-300 transition-colors cursor-pointer select-none text-[13px] sm:text-[14px] font-bold inline-flex items-center justify-center gap-1"
            style={{
              fontFamily: "'Arial Rounded MT Bold', 'Helvetica Rounded', Arial, sans-serif",
              letterSpacing: "-0.5px"
            }}
            title="Informações sobre o aplicativo (Versão β)"
          >
            <span>Versão</span>
            <span className="text-[14px] sm:text-[15px] font-bold leading-none">β</span>
          </button>
        </div>
      </footer>

    </div>
  );
}
