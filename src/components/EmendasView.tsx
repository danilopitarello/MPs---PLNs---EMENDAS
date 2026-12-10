import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  RespostaConsultaEmendas, 
  SenadorPtEmendas,
  StatusBaseOficial,
  JanelaStatusState
} from "../types";
import { 
  EmendasControlGrid, 
  TipoAutorOpcao, 
  TipoEmendaOpcao,
  CasaLegislativaOpcao 
} from "./EmendasControlGrid";
import { EmendasSummaryMetrics, FiltroTotaisEmenda } from "./EmendasSummaryMetrics";
import { EmendasTable } from "./EmendasTable";
import { EmendasConsolidadoTable } from "./EmendasConsolidadoTable";
import { EmendasDetailModal } from "./EmendasDetailModal";
import { exportarEmendasToExcel, exportarEmendasToCsv, exportarEmendasToHtml } from "../utils/exportUtils";
import { 
  VariavelConsolidacao, 
  consolidarPorVariavelHierarquica,
  resolverInfoMunicipioDestino
} from "../utils/emendasConsolidador";
import { 
  validarConsistenciaEmendas, 
  ResultadoConsistenciaEmendas, 
  InconsistenciaEmenda 
} from "../utils/emendasValidadorConsistencia";
import { ModalInconsistenciaEmendas } from "./ModalInconsistenciaEmendas";
import { ModalRelatorioQualidadeCarga } from "./ModalRelatorioQualidadeCarga";
import { ModalStatusConsulta } from "./ModalStatusConsulta";
import { UploadEmendasModal } from "./UploadEmendasModal";
import { ModalLimparBaseEmendas } from "./ModalLimparBaseEmendas";
import { obterConfiguracaoEtapaConsulta } from "../utils/consultaEtapas";
import { obterConfigInicialEmendas, ConfigInicialEmendas } from "../utils/configuracoesUtils";
import { obterUsuarioLogado, isUsuarioAdministrador } from "../utils/googleAuthUtils";
import { 
  obterUltimaAtualizacaoEmendas, 
  salvarUltimaAtualizacaoEmendas, 
  obterConfigAtualizacaoBases,
  precisaAtualizarBase,
  isBaseEmendasAtualizada,
  obterTextoTempoDecorrido,
  decorreuMaisDe15Minutos,
  foiAtualizadaHoje
} from "../utils/periodoAtualizacaoUtils";
import { 
  salvarConsultaEmendasSessao, 
  obterConsultaEmendasSessao, 
  limparConsultaEmendasSessao,
  jaIniciouModuloEmendasSessao,
  marcarModuloEmendasIniciadoSessao 
} from "../utils/emendasSessionStorage";
import { fetchJson } from "../utils/apiClient";
import { AlertCircle, X, Table, ChevronDown, ChevronUp, CheckCircle2, RefreshCw, Activity } from "lucide-react";

interface EmendasViewProps {
  onAbrirFontesConsultadas?: () => void;
  onAbrirDadosBrutos?: () => void;
  onAbrirPainelAdmin?: () => void;
  onConsultaIniciada?: () => void;
  onDadosCarregados?: (dados: RespostaConsultaEmendas | null) => void;
  sinalRetrair?: number;
  onAtivarModulo?: () => void;
  moduloAtivo?: "INICIO" | "MPS" | "EMENDAS";
  telaInicial?: boolean;
  onVoltarInicio?: () => void;
  onRegistrarInconsistenciasAlertas?: (inconsistencias: InconsistenciaEmenda[]) => void;
  onIrParaAreaAlertas?: () => void;
  flagVermelhaExternal?: boolean;
  inconsistenciasExternal?: InconsistenciaEmenda[];
  onAbrirHistorico?: () => void;
  onAbrirDiagnostico?: (rota?: "/api/siop/consultar" | "/api/emendas/verificar-atualizacao") => void;
}

export const EmendasView: React.FC<EmendasViewProps> = ({ 
  onAbrirFontesConsultadas,
  onAbrirDadosBrutos,
  onAbrirPainelAdmin,
  onConsultaIniciada,
  onDadosCarregados,
  sinalRetrair,
  onAtivarModulo,
  moduloAtivo = "INICIO",
  telaInicial = true,
  onVoltarInicio,
  onRegistrarInconsistenciasAlertas,
  onIrParaAreaAlertas,
  flagVermelhaExternal = false,
  inconsistenciasExternal,
  onAbrirHistorico,
  onAbrirDiagnostico
}) => {
  // Recupera consulta e opções de filtros salvas na sessão contínua (se houver)
  const sessaoSalva = useMemo(() => obterConsultaEmendasSessao(), []);

  // Estado básico
  const [anoCorrente, setAnoCorrente] = useState<number>(() => {
    return sessaoSalva?.anoCorrente || 2026;
  });
  const [dadosEmendas, setDadosEmendas] = useState<RespostaConsultaEmendas | null>(() => {
    return sessaoSalva?.dadosEmendas || null;
  });
  const [statusBaseOficial, setStatusBaseOficial] = useState<StatusBaseOficial | null>(null);
  const [carregando, setCarregando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);
  const [foiConsultado, setFoiConsultado] = useState<boolean>(() => {
    return Boolean(sessaoSalva?.foiConsultado && sessaoSalva?.dadosEmendas);
  });

  // Estados dos painéis recolhíveis (padrão MPs: recolhido por default, a menos que restaurado da sessão)
  const [botoesExpandido, setBotoesExpandido] = useState<boolean>(() => {
    return sessaoSalva?.botoesExpandido !== undefined ? sessaoSalva.botoesExpandido : true;
  });
  const [gridAnexoExpandido, setGridAnexoExpandido] = useState<boolean>(() => {
    return sessaoSalva?.gridAnexoExpandido !== undefined ? sessaoSalva.gridAnexoExpandido : true;
  });
  const [totaisExpandido, setTotaisExpandido] = useState<boolean>(() => {
    return sessaoSalva ? sessaoSalva.totaisExpandido : false;
  });
  const [tabelaExpandida, setTabelaExpandida] = useState<boolean>(() => {
    return sessaoSalva ? sessaoSalva.tabelaExpandida : false;
  });

  // Regra fundamental: Nunca mostre os grids dos filtros e da tabela, de nenhum dos módulos, expandido na tela inicial
  useEffect(() => {
    if (telaInicial) {
      setGridAnexoExpandido(false);
      setTotaisExpandido(false);
      setTabelaExpandida(false);
    } else {
      setGridAnexoExpandido(true);
    }
  }, [telaInicial]);

  // Janela unificada de status
  const [janelaStatus, setJanelaStatus] = useState<JanelaStatusState | null>(null);

  // Modal de inconsistência de dados (bloqueante)
  const [modalInconsistenciaAberto, setModalInconsistenciaAberto] = useState<boolean>(false);
  const [modalRelatorioQualidadeAberto, setModalRelatorioQualidadeAberto] = useState<boolean>(false);
  const [flagVermelhaInterna, setFlagVermelhaInterna] = useState<boolean>(false);
  const [inconsistenciasInternas, setInconsistenciasInternas] = useState<InconsistenciaEmenda[]>([]);
  const [resultadoConsistencia, setResultadoConsistencia] = useState<ResultadoConsistenciaEmendas | null>(null);

  // Lista consolidada e resultado efetivo para garantir exibição sempre precisa e sem bloqueio em branco
  const listaInconsistenciasEmendas = useMemo(() => {
    return (inconsistenciasExternal && inconsistenciasExternal.length > 0)
      ? inconsistenciasExternal
      : inconsistenciasInternas;
  }, [inconsistenciasExternal, inconsistenciasInternas]);

  const resultadoConsistenciaEfetivo = useMemo<ResultadoConsistenciaEmendas | null>(() => {
    if (resultadoConsistencia) return resultadoConsistencia;
    if (listaInconsistenciasEmendas.length > 0) {
      return {
        valido: false,
        totalInconsistencias: listaInconsistenciasEmendas.length,
        totalCriticas: listaInconsistenciasEmendas.filter(i => i.severidade === "CRITICA").length || listaInconsistenciasEmendas.length,
        inconsistencias: listaInconsistenciasEmendas,
        dataHoraVerificacao: new Date().toLocaleTimeString("pt-BR"),
        anoExercicio: anoCorrente,
        resumo: `Inconsistência orçamentária detectada nos dados do exercício ${anoCorrente}.`
      };
    }
    return null;
  }, [resultadoConsistencia, listaInconsistenciasEmendas, anoCorrente]);

  // Timers para controle da animação
  const timerTransicaoRef = useRef<NodeJS.Timeout | null>(null);
  const timerAutoFecharRef = useRef<NodeJS.Timeout | null>(null);

  // Fecha a janela de status
  const fecharJanelaStatus = useCallback(() => {
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }
    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    setJanelaStatus(null);
  }, []);

  // Fechamento automático suave da janela de status após 1.8s quando concluído
  useEffect(() => {
    if (janelaStatus?.aberta && janelaStatus?.etapa === "concluido") {
      timerAutoFecharRef.current = setTimeout(() => {
        fecharJanelaStatus();
      }, 1800);
    }
    return () => {
      if (timerAutoFecharRef.current) {
        clearTimeout(timerAutoFecharRef.current);
      }
    };
  }, [janelaStatus?.aberta, janelaStatus?.etapa, fecharJanelaStatus]);

  // Responde a sinal de retração global
  useEffect(() => {
    if (sinalRetrair && sinalRetrair > 0) {
      setGridAnexoExpandido(false);
      setTotaisExpandido(false);
      setTabelaExpandida(false);
    }
  }, [sinalRetrair]);

  // Carrega a data da última atualização da Base Oficial da União ao carregar o componente
  useEffect(() => {
    let ativo = true;
    const carregarStatusBase = async () => {
      try {
        const data = await fetchJson<any>("/api/emendas/status-base", {
          maxRetries: 1,
          retryDelayMs: 1000,
        });
        if (ativo && data && (data.sucesso || data.existe !== undefined)) {
          setStatusBaseOficial(data);
        }
      } catch (e) {
        console.warn("[EmendasView] Falha ao consultar status da base oficial:", e);
      }
    };
    carregarStatusBase();
    return () => { ativo = false; };
  }, []);

  // =========================================================================
  // FILTROS: CAIXAS DE SELEÇÃO FIXAS + LISTAS SUSPENSAS DINÂMICAS
  // Regra Padrão: Quando não houver configuração salva, todas as caixas de seleção
  // iniciam desticadas (não ativadas).
  // =========================================================================
  const configInicialSalva = useMemo(() => obterConfigInicialEmendas(), []);

  // 1. Casas Legislativas (SENADO, CAMARA) - Caixas de seleção
  const [casasSelecionadas, setCasasSelecionadas] = useState<CasaLegislativaOpcao[]>(() => {
    if (sessaoSalva?.casasSelecionadas && sessaoSalva.casasSelecionadas.length > 0) return sessaoSalva.casasSelecionadas;
    return configInicialSalva && configInicialSalva.casas && configInicialSalva.casas.length > 0 ? configInicialSalva.casas : ["SENADO", "CAMARA"];
  });

  // 2. Tipo de Autor (DEPUTADO, SENADOR, BANCADA, COMISSAO) - Caixas de seleção
  const [tiposAutorSelecionados, setTiposAutorSelecionados] = useState<TipoAutorOpcao[]>(() => {
    if (sessaoSalva?.tiposAutorSelecionados && sessaoSalva.tiposAutorSelecionados.length > 0) return sessaoSalva.tiposAutorSelecionados;
    return configInicialSalva && configInicialSalva.tiposAutor && configInicialSalva.tiposAutor.length > 0 ? configInicialSalva.tiposAutor : ["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"];
  });

  // 3. Tipo de Emenda (Individual RP6, Bancada RP7, Comissão RP8) - Caixas de seleção
  const [tiposEmendaSelecionados, setTiposEmendaSelecionados] = useState<TipoEmendaOpcao[]>(() => {
    if (sessaoSalva?.tiposEmendaSelecionados && sessaoSalva.tiposEmendaSelecionados.length > 0) return sessaoSalva.tiposEmendaSelecionados;
    return configInicialSalva && configInicialSalva.tiposEmenda && configInicialSalva.tiposEmenda.length > 0 ? configInicialSalva.tiposEmenda : ["RP6", "RP7", "RP8"];
  });

  // 4. Coletiva (engloba Bancada RP7 e Comissão RP8)
  const [coletivaAtiva, setColetivaAtiva] = useState<boolean>(() => {
    if (sessaoSalva && sessaoSalva.coletivaAtiva !== undefined) return sessaoSalva.coletivaAtiva;
    const rps = configInicialSalva?.tiposEmenda || [];
    if (rps.length > 0) return rps.includes("RP7") || rps.includes("RP8");
    return true;
  });

  // 5. Filtro de Ano e Consolidação por Ano
  const [filtroAno, setFiltroAno] = useState<string>(() => {
    if (sessaoSalva?.filtroAno) return sessaoSalva.filtroAno;
    return String(configInicialSalva?.anoExercicio || 2026);
  });
  const [consolidarPorAno, setConsolidarPorAno] = useState<boolean>(() => {
    return sessaoSalva?.consolidarPorAno || false;
  });

  // Modais de Upload e Limpeza de Base
  const [modalUploadAberto, setModalUploadAberto] = useState<boolean>(false);
  const [modalLimparBaseAberto, setModalLimparBaseAberto] = useState<boolean>(false);

  // Sincroniza em tempo real caso o usuário altere a configuração na área de configurações
  useEffect(() => {
    const handleConfigAlterada = (e: any) => {
      const cfg = e.detail as ConfigInicialEmendas | null;
      if (cfg) {
        setCasasSelecionadas(cfg.casas || []);
        setTiposAutorSelecionados(cfg.tiposAutor || []);
        setTiposEmendaSelecionados(cfg.tiposEmenda || []);
        if (cfg.anoExercicio) {
          setAnoCorrente(cfg.anoExercicio);
          setFiltroAno(String(cfg.anoExercicio));
        }
        if (cfg.partido) setFiltroPartido(cfg.partido);
        if (cfg.autor) setFiltroAutor(cfg.autor);
        if (cfg.orgao) setFiltroOrgao(cfg.orgao);
        if (cfg.acao) setFiltroAcao(cfg.acao);
        if (cfg.busca !== undefined) setBusca(cfg.busca);
      } else {
        setCasasSelecionadas([]);
        setTiposAutorSelecionados([]);
        setTiposEmendaSelecionados([]);
        setFiltroPartido("TODOS");
        setFiltroAutor("TODOS");
        setFiltroOrgao("TODOS");
        setFiltroAcao("TODAS");
        setBusca("");
      }
    };
    window.addEventListener("config_inicial_emendas_atualizada", handleConfigAlterada);
    return () => window.removeEventListener("config_inicial_emendas_atualizada", handleConfigAlterada);
  }, []);

  // Handlers manuais com sincronização precisa e sem seleções cruzadas forçadas
  const handleToggleCasa = useCallback((casa: CasaLegislativaOpcao) => {
    setCasasSelecionadas(prev => {
      const jaSelecionado = prev.includes(casa);
      const novasCasas = jaSelecionado ? prev.filter(c => c !== casa) : [...prev, casa];

      // Sincroniza tipos de autor imediatamente com base na alteração da casa
      setTiposAutorSelecionados(ta => {
        if (jaSelecionado) {
          // Desativou CÂMARA -> remove DEPUTADO
          if (casa === "CAMARA") return ta.filter(t => t !== "DEPUTADO");
          // Desativou SENADO -> remove SENADOR
          if (casa === "SENADO") return ta.filter(t => t !== "SENADOR");
        } else {
          // Ativou a casa -> se Individual (RP6) estiver selecionado, habilita o parlamentar correspondente
          const n = [...ta];
          if (casa === "CAMARA" && tiposEmendaSelecionados.includes("RP6") && !n.includes("DEPUTADO")) {
            n.push("DEPUTADO");
          }
          if (casa === "SENADO" && tiposEmendaSelecionados.includes("RP6") && !n.includes("SENADOR")) {
            n.push("SENADOR");
          }
          return n;
        }
        return ta;
      });

      return novasCasas;
    });
  }, [tiposEmendaSelecionados]);

  const handleSelecionarTodasCasas = useCallback(() => {
    setCasasSelecionadas(["SENADO", "CAMARA"]);
    if (tiposEmendaSelecionados.includes("RP6")) {
      setTiposAutorSelecionados(prev => {
        const n = [...prev];
        if (!n.includes("SENADOR")) n.push("SENADOR");
        if (!n.includes("DEPUTADO")) n.push("DEPUTADO");
        return n;
      });
    }
  }, [tiposEmendaSelecionados]);

  const handleLimparCasas = useCallback(() => {
    setCasasSelecionadas([]);
    setTiposAutorSelecionados(prev => prev.filter(t => t !== "SENADOR" && t !== "DEPUTADO"));
  }, []);

  // Variável Única de Consolidação
  const [variavelConsolidacao, setVariavelConsolidacao] = useState<VariavelConsolidacao>(() => {
    return sessaoSalva?.variavelConsolidacao || "NENHUMA";
  });

  const handleToggleConsolidacao = useCallback((variavel: VariavelConsolidacao) => {
    setVariavelConsolidacao(prev => {
      const proximo = prev === variavel ? "NENHUMA" : variavel;
      if (proximo !== "NENHUMA") {
        setTabelaExpandida(true);
        if (proximo === "MUNICIPIO") {
          setFiltroMunicipio("TODOS");
        }
      }
      return proximo;
    });
  }, []);

  // Toggle do Tipo de Autor sem seleção cruzada forçada
  const handleToggleTipoAutor = useCallback((tipo: TipoAutorOpcao) => {
    setTiposAutorSelecionados(prev => {
      const jaSelecionado = prev.includes(tipo);
      return jaSelecionado ? prev.filter(t => t !== tipo) : [...prev, tipo];
    });
  }, []);

  // Toggle do Tipo de Emenda com sincronização dos autores correspondentes
  const handleToggleTipoEmenda = useCallback((tipo: TipoEmendaOpcao) => {
    setTiposEmendaSelecionados(prev => {
      const jaSelecionado = prev.includes(tipo);
      const novosTipos = jaSelecionado ? prev.filter(t => t !== tipo) : [...prev, tipo];

      setTiposAutorSelecionados(ta => {
        if (tipo === "RP6") {
          if (jaSelecionado) {
            // Desativou Individual: remove Senador e Deputado
            return ta.filter(t => t !== "SENADOR" && t !== "DEPUTADO");
          } else {
            // Ativou Individual: adiciona conforme as casas ativas
            const n = [...ta];
            if (casasSelecionadas.includes("SENADO") && !n.includes("SENADOR")) n.push("SENADOR");
            if (casasSelecionadas.includes("CAMARA") && !n.includes("DEPUTADO")) n.push("DEPUTADO");
            return n;
          }
        } else if (tipo === "RP7") {
          if (jaSelecionado) {
            return ta.filter(t => t !== "BANCADA");
          } else {
            return ta.includes("BANCADA") ? ta : [...ta, "BANCADA"];
          }
        } else if (tipo === "RP8") {
          if (jaSelecionado) {
            return ta.filter(t => t !== "COMISSAO");
          } else {
            return ta.includes("COMISSAO") ? ta : [...ta, "COMISSAO"];
          }
        }
        return ta;
      });

      return novosTipos;
    });
  }, [casasSelecionadas]);

  // Toggle de Coletiva (ativa Bancada e Comissão em Tipo de Autor e RP7/RP8 em Tipo de Emenda)
  const handleToggleColetiva = useCallback(() => {
    setColetivaAtiva(prev => {
      const novo = !prev;
      if (!novo) {
        setTiposEmendaSelecionados(rps => rps.filter(r => r !== "RP7" && r !== "RP8"));
        setTiposAutorSelecionados(ta => ta.filter(t => t !== "BANCADA" && t !== "COMISSAO"));
      } else {
        setTiposEmendaSelecionados(rps => {
          const n = [...rps];
          if (!n.includes("RP7")) n.push("RP7");
          if (!n.includes("RP8")) n.push("RP8");
          return n;
        });
        setTiposAutorSelecionados(ta => {
          const n = [...ta];
          if (!n.includes("BANCADA")) n.push("BANCADA");
          if (!n.includes("COMISSAO")) n.push("COMISSAO");
          return n;
        });
      }
      return novo;
    });
  }, []);

  const handleSelecionarTodosTiposAutor = useCallback(() => {
    const todos: TipoAutorOpcao[] = [];
    const individualAtivo = tiposEmendaSelecionados.includes("RP6");
    if (casasSelecionadas.includes("SENADO") && individualAtivo) todos.push("SENADOR");
    if (casasSelecionadas.includes("CAMARA") && individualAtivo) todos.push("DEPUTADO");
    if (coletivaAtiva || tiposEmendaSelecionados.includes("RP7")) todos.push("BANCADA");
    if (coletivaAtiva || tiposEmendaSelecionados.includes("RP8")) todos.push("COMISSAO");
    setTiposAutorSelecionados(todos);
  }, [casasSelecionadas, tiposEmendaSelecionados, coletivaAtiva]);

  const handleLimparTiposAutor = useCallback(() => {
    setTiposAutorSelecionados([]);
  }, []);

  const handleSelecionarTodosTiposEmenda = useCallback(() => {
    setTiposEmendaSelecionados(["RP6", "RP7", "RP8"]);
  }, []);

  const handleLimparTiposEmenda = useCallback(() => {
    setTiposEmendaSelecionados([]);
    setTiposAutorSelecionados([]);
  }, []);

  // Guarda de consistência estrita: garante que nenhum tipo de autor continue selecionado
  // se a sua origem (Casa) ou seu tipo de emenda correspondente foi desativado
  useEffect(() => {
    const temOrigem = casasSelecionadas.length > 0;
    const individualAtivo = tiposEmendaSelecionados.includes("RP6");
    const coletivaEfetiva = coletivaAtiva || tiposEmendaSelecionados.includes("RP7") || tiposEmendaSelecionados.includes("RP8");

    const podeSenador = temOrigem && casasSelecionadas.includes("SENADO") && individualAtivo;
    const podeDeputado = temOrigem && casasSelecionadas.includes("CAMARA") && individualAtivo;
    const podeBancada = temOrigem && coletivaEfetiva && (tiposEmendaSelecionados.includes("RP7") || coletivaAtiva);
    const podeComissao = temOrigem && coletivaEfetiva && (tiposEmendaSelecionados.includes("RP8") || coletivaAtiva);

    setTiposAutorSelecionados(prev => {
      const filtrados = prev.filter(t => {
        if (t === "SENADOR") return podeSenador;
        if (t === "DEPUTADO") return podeDeputado;
        if (t === "BANCADA") return podeBancada;
        if (t === "COMISSAO") return podeComissao;
        return true;
      });
      if (filtrados.length !== prev.length) {
        return filtrados;
      }
      return prev;
    });
  }, [casasSelecionadas, tiposEmendaSelecionados, coletivaAtiva]);

  // 3. Partido (partido): Lista suspensa dinâmica de Partidos
  const [filtroPartido, setFiltroPartido] = useState<string>(() => {
    if (sessaoSalva?.filtroPartido) return sessaoSalva.filtroPartido;
    return configInicialSalva?.partido || "PT";
  });

  // 4. Autor (autor): Lista suspensa dinâmica de Autores
  const [filtroAutor, setFiltroAutor] = useState<string>(() => {
    if (sessaoSalva?.filtroAutor) return sessaoSalva.filtroAutor;
    return configInicialSalva?.autor || "TODOS";
  });

  // 5. Órgão (orgao / nomeOrgaoUge): Lista suspensa dinâmica de Órgãos que receberam emendas
  const [filtroOrgao, setFiltroOrgao] = useState<string>(() => {
    if (sessaoSalva?.filtroOrgao) return sessaoSalva.filtroOrgao;
    return configInicialSalva?.orgao || "TODOS";
  });

  // 6. Ação (acao / acaoOrcamentaria): Lista suspensa dinâmica de Ações que receberam emendas
  const [filtroAcao, setFiltroAcao] = useState<string>(() => {
    if (sessaoSalva?.filtroAcao) return sessaoSalva.filtroAcao;
    return configInicialSalva?.acao || "TODAS";
  });

  // 7. Município de Aplicação (Destino)
  const [filtroMunicipio, setFiltroMunicipio] = useState<string>(() => {
    if (sessaoSalva?.filtroMunicipio) return sessaoSalva.filtroMunicipio;
    return "TODOS";
  });

  // Busca rápida textual
  const [busca, setBusca] = useState<string>(() => {
    if (sessaoSalva?.busca !== undefined) return sessaoSalva.busca;
    return configInicialSalva?.busca || "";
  });

  // Filtro interativo ativado ao clicar em badges da barra de totais consolidados
  const [filtroTotaisAtivo, setFiltroTotaisAtivo] = useState<FiltroTotaisEmenda | null>(null);

  // Notifica o componente pai caso os dados já tenham sido restaurados da sessão
  useEffect(() => {
    if (sessaoSalva?.dadosEmendas) {
      onDadosCarregados?.(sessaoSalva.dadosEmendas);
    }
  }, [sessaoSalva, onDadosCarregados]);

  // Modal de detalhe do parlamentar
  const [senadorSelecionado, setSenadorSelecionado] = useState<SenadorPtEmendas | null>(null);

  // Timestamp da última atualização da base de Emendas
  const [ultimaAtualizacaoEmendas, setUltimaAtualizacaoEmendas] = useState<number>(() => obterUltimaAtualizacaoEmendas());

  // Consulta à API oficial do backend (carrega base integral do Congresso Nacional para filtragem instantânea)
  const handleIniciarConsulta = useCallback(async (
    ano: number = anoCorrente,
    forcarAtualizacaoBase: boolean = false
  ) => {
    if (timerAutoFecharRef.current) {
      clearTimeout(timerAutoFecharRef.current);
      timerAutoFecharRef.current = null;
    }
    if (timerTransicaoRef.current) {
      clearTimeout(timerTransicaoRef.current);
      timerTransicaoRef.current = null;
    }

    setCarregando(true);
    setErro(null);
    onAtivarModulo?.();
    onConsultaIniciada?.();
    setGridAnexoExpandido(true);
    setTotaisExpandido(false);
    setTabelaExpandida(true);

    // Etapa 1: Obtenção da Base de Dados (download/upload se desatualizado OU leitura do arquivo local se atualizado)
    let statusAtual = statusBaseOficial;
    if (!statusAtual) {
      try {
        const respStatus = await fetch("/api/emendas/status-base");
        if (respStatus.ok) {
          const dataStatus = await respStatus.json();
          if (dataStatus.sucesso || dataStatus.existe !== undefined) {
            statusAtual = dataStatus;
            setStatusBaseOficial(dataStatus);
          }
        }
      } catch (e) {
        console.warn("[EmendasView] Falha ao checar status da base:", e);
      }
    }

    const configAtualizacao = obterConfigAtualizacaoBases();
    
    // Identifica se a base oficial já foi atualizada na data da consulta (data de hoje)
    // O timestamp de referência da base é o mesmo avaliado no indicador do grid
    const tsBase = (statusAtual?.ultimaAtualizacao ? new Date(statusAtual.ultimaAtualizacao).getTime() : 0) || ultimaAtualizacaoEmendas || 0;
    
    // Regra estrita e consistente com o aviso exibido no grid:
    // A base oficial só é considerada "já atualizada na data da consulta" se:
    // 1. Não estamos forçando atualização explícita (!forcarAtualizacaoBase)
    // 2. O arquivo da base oficial existe no servidor (statusAtual?.existe === true)
    // 3. O servidor confirma que a base foi efetivamente atualizada na data de hoje (statusAtual?.foiAtualizadoHoje === true)
    // 4. O timestamp da base é estritamente do dia de hoje (tsBase > 0 && foiAtualizadaHoje(tsBase) === true)
    // Se o aviso do grid ou a base indicarem que ela está desatualizada (ex: há 20 dias, ontem, etc.),
    // ela NÃO está atualizada na data da consulta e será baixada/atualizada!
    const atualizadaNaDataConsulta = Boolean(
      !forcarAtualizacaoBase &&
      statusAtual?.existe &&
      statusAtual?.foiAtualizadoHoje === true &&
      tsBase > 0 &&
      foiAtualizadaHoje(tsBase)
    );

    // Usuários comuns não atualizam a base no provedor. O comando de consulta atualiza a base mantida localmente a partir da base no provedor.
    const etapa1 = obterConfiguracaoEtapaConsulta("EMENDAS", "ETAPA_1_OBTENCAO_BASE", {
      baseDesatualizada: false,
      atualizadaHoje: true,
      anoExercicio: ano,
      timestampCargaProvedor: statusAtual?.timestampCargaProvedor || tsBase
    });
    setJanelaStatus({
      aberta: true,
      etapa: etapa1.etapaAnimacao,
      titulo: etapa1.titulo,
      mensagem: etapa1.mensagem,
      detalhe: etapa1.detalhe,
      numeroEtapa: etapa1.numeroEtapa,
      totalEtapas: etapa1.totalEtapas,
      rotuloEtapa: etapa1.rotuloEtapa,
      progresso: etapa1.progresso,
      marcador: etapa1.marcador
    });

    try {

      // Sempre trazemos o universo completo do Congresso Nacional (Câmara e Senado) e todos os RPs (RP6, RP7, RP8)
      // para que a diferenciação e filtragem por Casa, Partido e RP seja instantânea (0ms) e sem erros!
      const data = await fetchJson<RespostaConsultaEmendas>(
        `/api/emendas/consultar?ano=${ano}&casas=SENADO,CAMARA&partido=TODOS&rps=RP6,RP7,RP8`,
        { maxRetries: 2, retryDelayMs: 1200 }
      );
      if (!data || !data.sucesso) {
        throw new Error("Não foi possível carregar as emendas parlamentares.");
      }

      // Atualiza o estado da base oficial com os metadados mais recentes gravados
      if (data.statusBaseOficial) {
        setStatusBaseOficial(data.statusBaseOficial);
      }

      // Registra timestamp da carga do administrador no provedor preservando o mais recente (evita regressão pós-republicação)
      const tsCargaProvedor = Number((data as any).timestampCargaProvedor || data.statusBaseOficial?.timestampCargaProvedor || 0);
      const tsMaisRecente = Math.max(tsCargaProvedor, obterUltimaAtualizacaoEmendas());
      if (tsMaisRecente > 0) {
        setUltimaAtualizacaoEmendas(tsMaisRecente);
        salvarUltimaAtualizacaoEmendas(tsMaisRecente);
      }

      // Etapa 2: Filtragem e Agrupamento dos Registros
      const etapa2 = obterConfiguracaoEtapaConsulta("EMENDAS", "ETAPA_2_FILTRAGEM_DADOS", {
        anoExercicio: ano
      });
      setJanelaStatus({
        aberta: true,
        etapa: etapa2.etapaAnimacao,
        titulo: etapa2.titulo,
        mensagem: etapa2.mensagem,
        detalhe: etapa2.detalhe,
        numeroEtapa: etapa2.numeroEtapa,
        totalEtapas: etapa2.totalEtapas,
        rotuloEtapa: etapa2.rotuloEtapa,
        progresso: etapa2.progresso,
        marcador: etapa2.marcador
      });
      await new Promise(r => setTimeout(r, 280));

      // Etapa 3: Auditoria de Consistência e Conciliação Contábil
      const etapa3 = obterConfiguracaoEtapaConsulta("EMENDAS", "ETAPA_3_AUDITORIA_INTEGRIDADE", {
        anoExercicio: ano
      });
      setJanelaStatus({
        aberta: true,
        etapa: etapa3.etapaAnimacao,
        titulo: etapa3.titulo,
        mensagem: etapa3.mensagem,
        detalhe: etapa3.detalhe,
        numeroEtapa: etapa3.numeroEtapa,
        totalEtapas: etapa3.totalEtapas,
        rotuloEtapa: etapa3.rotuloEtapa,
        progresso: etapa3.progresso,
        marcador: etapa3.marcador
      });
      await new Promise(r => setTimeout(r, 280));

      // Checagem de consistência dos dados oficiais antes da apresentação
      const resultadoValidacao = validarConsistenciaEmendas(data, {
        casasEsperadas: ["SENADO", "CAMARA"]
      });

      if (!resultadoValidacao.valido) {
        console.warn("[Auditoria Prévia] Inconsistências detectadas nos dados:", resultadoValidacao);

        setDadosEmendas(null);
        onDadosCarregados?.(null);
        setCarregando(false);
        setJanelaStatus(null);
        setFoiConsultado(false);

        setFlagVermelhaInterna(true);
        setInconsistenciasInternas(resultadoValidacao.inconsistencias);
        setResultadoConsistencia(resultadoValidacao);

        setGridAnexoExpandido(false);
        setTotaisExpandido(false);
        setTabelaExpandida(false);
        onVoltarInicio?.();

        onRegistrarInconsistenciasAlertas?.(resultadoValidacao.inconsistencias);
        setModalInconsistenciaAberto(true);
        return;
      }

      // Dados válidos e sincronizados
      setFlagVermelhaInterna(false);
      setInconsistenciasInternas([]);
      setResultadoConsistencia(null);
      setDadosEmendas(data);
      onDadosCarregados?.(data);
      setFoiConsultado(true);

      // Se houver alertas informativos (não críticos), registra na área de alertas sem bloquear o módulo
      if (resultadoValidacao.inconsistencias.length > 0) {
        onRegistrarInconsistenciasAlertas?.(resultadoValidacao.inconsistencias);
      }

      // Regra solicitada: Deixar os grids dos filtros expandidos por default, antes e depois de feita uma consulta
      setTotaisExpandido(false);
      setGridAnexoExpandido(true);
      setTabelaExpandida(true);
      setBotoesExpandido(true);

      // Etapa 4: Apresentação das Informações na Tela e Conclusão imediata
      setCarregando(false);
      const etapa4 = obterConfiguracaoEtapaConsulta("EMENDAS", "ETAPA_4_APRESENTACAO_TELA", {
        anoExercicio: ano
      });
      setJanelaStatus({
        aberta: true,
        etapa: etapa4.etapaAnimacao,
        titulo: etapa4.titulo,
        mensagem: etapa4.mensagem,
        detalhe: etapa4.detalhe,
        numeroEtapa: etapa4.numeroEtapa,
        totalEtapas: etapa4.totalEtapas,
        rotuloEtapa: etapa4.rotuloEtapa,
        progresso: etapa4.progresso,
        marcador: etapa4.marcador
      });

    } catch (err: any) {
      console.error("Erro na consulta de emendas:", err);
      setErro(err.message || "Erro inesperado ao consultar emendas.");
      setCarregando(false);
      setJanelaStatus(null);
    }
  }, [
    anoCorrente, 
    statusBaseOficial,
    onAtivarModulo, 
    onConsultaIniciada, 
    onDadosCarregados, 
    onVoltarInicio, 
    onRegistrarInconsistenciasAlertas
  ]);

  // Força download direto da base oficial do dia
  const handleForcarAtualizacaoBase = useCallback(async () => {
    setCarregando(true);
    const etapa1 = obterConfiguracaoEtapaConsulta("EMENDAS", "ETAPA_1_OBTENCAO_BASE", {
      baseDesatualizada: true,
      atualizadaHoje: false,
      anoExercicio: anoCorrente
    });
    setJanelaStatus({
      aberta: true,
      etapa: etapa1.etapaAnimacao,
      titulo: etapa1.titulo,
      mensagem: etapa1.mensagem,
      detalhe: etapa1.detalhe,
      numeroEtapa: etapa1.numeroEtapa,
      totalEtapas: etapa1.totalEtapas,
      rotuloEtapa: etapa1.rotuloEtapa,
      progresso: etapa1.progresso,
      marcador: etapa1.marcador
    });
    try {
      const data = await fetchJson<any>("/api/emendas/verificar-atualizacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forcar: true }),
        maxRetries: 1,
        retryDelayMs: 1000
      });
      if (data && data.status) {
        setStatusBaseOficial(data.status);
      }
      await handleIniciarConsulta(anoCorrente, false);
    } catch (e: any) {
      console.error("Erro ao forçar atualização:", e);
      setCarregando(false);
      setJanelaStatus(null);
    }
  }, [anoCorrente, handleIniciarConsulta]);

  // Ação ao clicar no grid ou no botão Acessar na tela inicial / painel de controle
  const handleAcessarGridOuConsultar = useCallback(() => {
    onAtivarModulo?.();

    const tsBase = (statusBaseOficial?.ultimaAtualizacao ? new Date(statusBaseOficial.ultimaAtualizacao).getTime() : 0) || ultimaAtualizacaoEmendas || 0;
    const atualizadaNaDataConsulta = Boolean(
      statusBaseOficial?.existe &&
      statusBaseOficial?.foiAtualizadoHoje === true &&
      tsBase > 0 &&
      foiAtualizadaHoje(tsBase)
    );
    const precisaAtualizar = !atualizadaNaDataConsulta;
    const temConsultaRealizada = Boolean(foiConsultado && dadosEmendas && dadosEmendas.senadores && dadosEmendas.senadores.length > 0);

    if (temConsultaRealizada && !precisaAtualizar) {
      // Caso uma consulta já tenha sido feita e a base esteja atualizada, mostrar o resultado com grid de filtros expandido
      setGridAnexoExpandido(true);
      setTotaisExpandido(false);
      setTabelaExpandida(true);
      setBotoesExpandido(true);
    } else {
      // Iniciar consulta respeitando o status de atualização na data corrente
      marcarModuloEmendasIniciadoSessao();
      setGridAnexoExpandido(true);
      setTotaisExpandido(false);
      if (!temConsultaRealizada) {
        setCasasSelecionadas(["SENADO"]);
        setTiposAutorSelecionados(["SENADOR"]);
        setTiposEmendaSelecionados(["RP6"]);
        setColetivaAtiva(false);
        setFiltroPartido("PT");
        setFiltroAutor("TODOS");
        setFiltroOrgao("TODOS");
        setFiltroAcao("TODAS");
        setBusca("");
        setVariavelConsolidacao("NENHUMA");
      }
      handleIniciarConsulta(anoCorrente, precisaAtualizar);
    }
  }, [
    onAtivarModulo,
    ultimaAtualizacaoEmendas,
    statusBaseOficial,
    foiConsultado,
    dadosEmendas,
    anoCorrente,
    handleIniciarConsulta
  ]);

  // Ação ao clicar no botão Iniciar: ativa o módulo, atualiza a base de emendas e consulta com os filtros solicitados
  const handleBotaoIniciarConsulta = useCallback(() => {
    handleAcessarGridOuConsultar();
  }, [handleAcessarGridOuConsultar]);

  // Ação ao clicar no botão Consultar do grid
  const handleBotaoAtualizarConsulta = useCallback(async () => {
    await handleIniciarConsulta(anoCorrente, false);
  }, [anoCorrente, handleIniciarConsulta]);

  // Se o ano mudar após já ter consultado, re-consulta automaticamente
  const handleMudarAno = useCallback((novoAno: number) => {
    setAnoCorrente(novoAno);
    if (foiConsultado) {
      setTimeout(() => {
        handleIniciarConsulta(novoAno);
      }, 50);
    }
  }, [foiConsultado, handleIniciarConsulta]);

  // Ao ativar ou retornar ao módulo de Emendas Parlamentares
  useEffect(() => {
    if (moduloAtivo !== "EMENDAS") return;

    // 1. Se já temos consulta realizada e guardada na sessão contínua, restaura e exibe instantaneamente
    const sessaoAtual = obterConsultaEmendasSessao();
    if (sessaoAtual && sessaoAtual.foiConsultado && sessaoAtual.dadosEmendas) {
      setGridAnexoExpandido(true);
      setTabelaExpandida(true);
      setTotaisExpandido(false);
      setBotoesExpandido(sessaoAtual.botoesExpandido !== undefined ? sessaoAtual.botoesExpandido : true);
      if (!dadosEmendas || !foiConsultado) {
        setDadosEmendas(sessaoAtual.dadosEmendas);
        setFoiConsultado(true);
        setCasasSelecionadas(sessaoAtual.casasSelecionadas);
        setTiposAutorSelecionados(sessaoAtual.tiposAutorSelecionados);
        setTiposEmendaSelecionados(sessaoAtual.tiposEmendaSelecionados);
        setColetivaAtiva(sessaoAtual.coletivaAtiva);
        setFiltroPartido(sessaoAtual.filtroPartido);
        setFiltroAutor(sessaoAtual.filtroAutor);
        setFiltroOrgao(sessaoAtual.filtroOrgao);
        setFiltroAcao(sessaoAtual.filtroAcao);
        if (sessaoAtual.filtroMunicipio) {
          setFiltroMunicipio(sessaoAtual.filtroMunicipio);
        }
        setBusca(sessaoAtual.busca);
        setAnoCorrente(sessaoAtual.anoCorrente);
        setFiltroAno(sessaoAtual.filtroAno);
        setConsolidarPorAno(sessaoAtual.consolidarPorAno);
        setVariavelConsolidacao(sessaoAtual.variavelConsolidacao);
        onDadosCarregados?.(sessaoAtual.dadosEmendas);
      }
      return;
    }

    // 2. Quando o usuário iniciar o módulo de emendas pela primeira vez na sessão
    if (!jaIniciouModuloEmendasSessao() && !foiConsultado && !carregando) {
      marcarModuloEmendasIniciadoSessao();

      // Configura os filtros canônicos abrangentes para cobrir o universo orçamentário integral da LOA
      setCasasSelecionadas(["SENADO", "CAMARA"]);
      setTiposAutorSelecionados(["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"]);
      setTiposEmendaSelecionados(["RP6", "RP7", "RP8"]);
      setColetivaAtiva(true);
      setFiltroPartido("TODOS");
      setFiltroAutor("TODOS");
      setFiltroOrgao("TODOS");
      setFiltroAcao("TODAS");
      setBusca("");
      setVariavelConsolidacao("NENHUMA");

      // Inicia consulta oficial com atualização da base de emendas conforme requerido
      handleIniciarConsulta(anoCorrente, true);
    } else {
      // Se já foi iniciado e está sem dados (ex: após o usuário clicar em Filtros), mantém o grid expandido
      setGridAnexoExpandido(true);
    }
  }, [
    moduloAtivo, 
    foiConsultado, 
    carregando, 
    dadosEmendas, 
    anoCorrente, 
    handleIniciarConsulta, 
    onDadosCarregados
  ]);

  // Mantém sempre as opções de filtro e os resultados da última consulta guardados na sessão contínua
  useEffect(() => {
    if (foiConsultado && dadosEmendas) {
      salvarConsultaEmendasSessao({
        anoCorrente,
        filtroAno,
        consolidarPorAno,
        casasSelecionadas,
        tiposAutorSelecionados,
        tiposEmendaSelecionados,
        coletivaAtiva,
        filtroPartido,
        filtroAutor,
        filtroOrgao,
        filtroAcao,
        filtroMunicipio,
        busca,
        variavelConsolidacao,
        dadosEmendas,
        foiConsultado: true,
        tabelaExpandida,
        totaisExpandido,
        gridAnexoExpandido,
        botoesExpandido
      });
    }
  }, [
    foiConsultado,
    dadosEmendas,
    anoCorrente,
    filtroAno,
    consolidarPorAno,
    casasSelecionadas,
    tiposAutorSelecionados,
    tiposEmendaSelecionados,
    coletivaAtiva,
    filtroPartido,
    filtroAutor,
    filtroOrgao,
    filtroAcao,
    filtroMunicipio,
    busca,
    variavelConsolidacao,
    tabelaExpandida,
    totaisExpandido,
    gridAnexoExpandido,
    botoesExpandido
  ]);

  // =========================================================================
  // FUNÇÕES DE COMPATIBILIDADE E CATEGORIZAÇÃO (AUTOR E TIPO DE EMENDA)
  // =========================================================================
  const matchCategoriaAutor = useCallback((p: SenadorPtEmendas, tipos: TipoAutorOpcao[]): boolean => {
    if (tipos.length === 0) return false;

    const tipoRaw = (p.tipoAutor || "").toUpperCase();
    const nome = (p.nomeParlamentar || "").toUpperCase();
    const cod = (p.codigoParlamentar || "").toUpperCase();
    const rp = (p.tipoEmenda || "").toUpperCase();
    const casa = (p.casa || "").toUpperCase();

    let categoria: TipoAutorOpcao = "DEPUTADO";
    if (tipoRaw === "COMISSAO" || tipoRaw === "COMISSÃO" || rp === "RP8" || cod.startsWith("COM_") || nome.startsWith("COMISSÃO") || nome.startsWith("COMISSAO")) {
      categoria = "COMISSAO";
    } else if (tipoRaw === "BANCADA" || rp === "RP7" || cod.startsWith("BANC_") || nome.startsWith("BANCADA") || p.partido === "Bancada Estadual" || p.partido === "BANCADA") {
      categoria = "BANCADA";
    } else if (casa === "SENADO" || tipoRaw === "SENADOR") {
      categoria = "SENADOR";
    } else {
      categoria = "DEPUTADO";
    }

    return tipos.includes(categoria);
  }, []);

  const matchTipoEmenda = useCallback((p: SenadorPtEmendas, tipos: TipoEmendaOpcao[]): boolean => {
    if (tipos.length === 0) return false;

    const rpPrincipal = (p.tipoEmenda || "RP6").toUpperCase() as TipoEmendaOpcao;
    if (tipos.includes(rpPrincipal)) return true;

    const temRpDestinos = (p.destinos || []).some(d => {
      const rpD = (d.tipoEmenda || rpPrincipal).toUpperCase() as TipoEmendaOpcao;
      return tipos.includes(rpD);
    });

    return temRpDestinos;
  }, []);

  // =========================================================================
  // GERAÇÃO DINÂMICA EM CASCATA DAS OPÇÕES PARA AS LISTAS SUSPENSAS
  // =========================================================================

  // 1. Universo base filtrado pelos parâmetros fixos (Casas Legislativas, Tipo de Autor e Tipo de Emenda)
  const autoresBaseFixos = useMemo(() => {
    if (!dadosEmendas?.senadores) return [];
    return dadosEmendas.senadores.filter(p => {
      // 0. Origem (SENADO, CAMARA)
      if (casasSelecionadas.length === 0) return false;

      const tipoRaw = (p.tipoAutor || "").toUpperCase();
      const nome = (p.nomeParlamentar || "").toUpperCase();
      const cod = (p.codigoParlamentar || "").toUpperCase();
      const rp = (p.tipoEmenda || "").toUpperCase();
      const casa = (p.casa || "").toUpperCase();

      let categoria: TipoAutorOpcao = "DEPUTADO";
      if (tipoRaw === "COMISSAO" || tipoRaw === "COMISSÃO" || rp === "RP8" || cod.startsWith("COM_") || nome.startsWith("COMISSÃO") || nome.startsWith("COMISSAO")) {
        categoria = "COMISSAO";
      } else if (tipoRaw === "BANCADA" || rp === "RP7" || cod.startsWith("BANC_") || nome.startsWith("BANCADA") || p.partido === "Bancada Estadual" || p.partido === "BANCADA") {
        categoria = "BANCADA";
      } else if (casa === "SENADO" || tipoRaw === "SENADOR") {
        categoria = "SENADOR";
      } else {
        categoria = "DEPUTADO";
      }

      // Regra Estrita de Origem por Casa Legislativa:
      // Senador da República EXIGE estritamente que "SENADO" esteja selecionado em Origem
      if (categoria === "SENADOR" && !casasSelecionadas.includes("SENADO")) {
        return false;
      }
      // Deputado Federal EXIGE estritamente que "CAMARA" esteja selecionado em Origem
      if (categoria === "DEPUTADO" && !casasSelecionadas.includes("CAMARA")) {
        return false;
      }
      // Bancadas e Comissões exigem que ao menos uma casa esteja selecionada
      if ((categoria === "BANCADA" || categoria === "COMISSAO") && casasSelecionadas.length === 0) {
        return false;
      }

      // 1. Tipo de Autor (DEPUTADO, SENADOR, BANCADA, COMISSAO)
      if (tiposAutorSelecionados.length === 0 || !tiposAutorSelecionados.includes(categoria)) {
        return false;
      }

      // 2. Tipo de Emenda (RP6, RP7, RP8)
      if (tiposEmendaSelecionados.length === 0 || !matchTipoEmenda(p, tiposEmendaSelecionados)) {
        return false;
      }

      return true;
    });
  }, [dadosEmendas?.senadores, casasSelecionadas, matchCategoriaAutor, matchTipoEmenda, tiposAutorSelecionados, tiposEmendaSelecionados]);

  // 2. Lista dinâmica de Partidos: apenas partidos dos autores sob o tipo de autor e tipo de emenda escolhidos
  const opcoesPartidos = useMemo(() => {
    const partidos = new Set<string>();
    autoresBaseFixos.forEach(s => {
      if (s.partido && s.partido !== "SEM PARTIDO" && s.partido !== "N/D" && s.partido !== "BANCADA" && s.partido !== "COMISSAO") {
        partidos.add(s.partido.trim());
      }
    });
    return Array.from(partidos).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [autoresBaseFixos]);

  // Se o partido selecionado não existe mais nas opções vigentes, reseta para TODOS (somente após a base estar carregada)
  useEffect(() => {
    if (dadosEmendas && opcoesPartidos.length > 0 && filtroPartido !== "TODOS" && !opcoesPartidos.includes(filtroPartido)) {
      setFiltroPartido("TODOS");
    }
  }, [opcoesPartidos, filtroPartido, dadosEmendas]);

  // 3. Autores após aplicação do filtro de Partido
  const autoresComPartido = useMemo(() => {
    if (filtroPartido === "TODOS") return autoresBaseFixos;
    return autoresBaseFixos.filter(s => s.partido === filtroPartido);
  }, [autoresBaseFixos, filtroPartido]);

  // Lista dinâmica de Autores: apenas autores que pertencem aos tipos, RPs e partido selecionados
  const opcoesAutores = useMemo(() => {
    const mapaAutores = new Map<string, {
      nome: string;
      casa?: string;
      partido?: string;
      uf?: string;
      tipoAutor?: string;
      codigo?: string;
    }>();

    autoresComPartido.forEach(s => {
      const nome = (s.nomeParlamentar || "").trim();
      if (!nome) return;
      if (!mapaAutores.has(nome)) {
        mapaAutores.set(nome, {
          nome,
          casa: s.casa,
          partido: s.partido,
          uf: s.uf,
          tipoAutor: s.tipoAutor,
          codigo: s.codigoParlamentar || s.codigoAutorOrcamento
        });
      }
    });

    return Array.from(mapaAutores.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [autoresComPartido]);

  // Se o autor selecionado não existe mais nas opções, reseta para TODOS (somente após a base estar carregada)
  useEffect(() => {
    if (dadosEmendas && opcoesAutores.length > 0 && filtroAutor !== "TODOS" && !opcoesAutores.some(a => a.nome === filtroAutor)) {
      setFiltroAutor("TODOS");
    }
  }, [opcoesAutores, filtroAutor, dadosEmendas]);

  // 4. Autores após aplicação do filtro de Autor
  const autoresComAutor = useMemo(() => {
    if (filtroAutor === "TODOS") return autoresComPartido;
    return autoresComPartido.filter(s => s.nomeParlamentar === filtroAutor || s.nomeCompleto === filtroAutor);
  }, [autoresComPartido, filtroAutor]);

  // 5. Lista dinâmica de Órgãos: apenas órgãos que receberam emendas dos autores selecionados
  const opcoesOrgaos = useMemo(() => {
    const orgaos = new Set<string>();
    autoresComAutor.forEach(s => {
      (s.destinos || []).forEach(d => {
        const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
        if (org && org !== "N/D") {
          orgaos.add(org);
        }
      });
    });
    return Array.from(orgaos).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [autoresComAutor]);

  // Se o órgão selecionado não existe mais nas opções, reseta para TODOS (somente após a base estar carregada)
  useEffect(() => {
    if (dadosEmendas && opcoesOrgaos.length > 0 && filtroOrgao !== "TODOS" && !opcoesOrgaos.includes(filtroOrgao)) {
      setFiltroOrgao("TODOS");
    }
  }, [opcoesOrgaos, filtroOrgao, dadosEmendas]);

  // 6. Lista dinâmica de Ações: apenas ações que receberam recursos desses autores e órgãos selecionados
  const opcoesAcoes = useMemo(() => {
    const acoes = new Set<string>();
    autoresComAutor.forEach(s => {
      (s.destinos || []).forEach(d => {
        const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
        if (filtroOrgao === "TODOS" || org === filtroOrgao) {
          const ac = (d.acaoOrcamentaria || (d as any).acao || "").trim();
          if (ac && ac !== "N/D") {
            acoes.add(ac);
          }
        }
      });
    });
    return Array.from(acoes).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [autoresComAutor, filtroOrgao]);

  // Se a ação selecionada não existe mais nas opções, reseta para TODAS (somente após a base estar carregada)
  useEffect(() => {
    if (dadosEmendas && opcoesAcoes.length > 0 && filtroAcao !== "TODAS" && !opcoesAcoes.includes(filtroAcao)) {
      setFiltroAcao("TODAS");
    }
  }, [opcoesAcoes, filtroAcao, dadosEmendas]);

  // 7. Lista dinâmica de Municípios de Aplicação (Destino): apenas municípios que receberam recursos desses autores, órgãos e ações
  const opcoesMunicipios = useMemo(() => {
    const mapaMun = new Map<string, { nome: string; uf?: string; ibge?: string }>();
    autoresComAutor.forEach(s => {
      (s.destinos || []).forEach(d => {
        const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
        if (filtroOrgao !== "TODOS" && org !== filtroOrgao) return;
        const ac = (d.acaoOrcamentaria || (d as any).acao || "").trim();
        if (filtroAcao !== "TODAS" && ac !== filtroAcao) return;

        const infoMun = resolverInfoMunicipioDestino(d, s);
        if (infoMun.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
          if (!mapaMun.has(infoMun.chave)) {
            mapaMun.set(infoMun.chave, { nome: infoMun.titulo, uf: infoMun.uf, ibge: infoMun.codigoIbge });
          }
        }
      });
    });
    return Array.from(mapaMun.entries())
      .map(([chave, info]) => ({
        chave,
        label: `${info.nome}${info.uf ? ` - ${info.uf}` : ""}${info.ibge ? ` (IBGE: ${info.ibge})` : ""}`,
        nome: info.nome,
        uf: info.uf,
        ibge: info.ibge
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [autoresComAutor, filtroOrgao, filtroAcao]);

  // Se o município selecionado não existe mais nas opções, reseta para TODOS
  useEffect(() => {
    if (dadosEmendas && opcoesMunicipios.length > 0 && filtroMunicipio !== "TODOS") {
      const existe = opcoesMunicipios.some(m => m.chave === filtroMunicipio || m.nome === filtroMunicipio);
      if (!existe) {
        setFiltroMunicipio("TODOS");
      }
    }
  }, [opcoesMunicipios, filtroMunicipio, dadosEmendas]);

  // =========================================================================
  // FILTRAGEM SIMULTÂNEA DOS PARLAMENTARES CONFORME OS FILTROS
  // =========================================================================
  const senadoresFiltrados = useMemo(() => {
    if (!dadosEmendas?.senadores) return [];

    return dadosEmendas.senadores.filter(p => {
      // 0. Casas Legislativas (SENADO, CAMARA)
      if (casasSelecionadas.length === 0) {
        return false;
      }

      const tipoRaw = (p.tipoAutor || "").toUpperCase();
      const nome = (p.nomeParlamentar || "").toUpperCase();
      const cod = (p.codigoParlamentar || "").toUpperCase();
      const rp = (p.tipoEmenda || "").toUpperCase();
      const casa = (p.casa || "").toUpperCase();

      let categoria: TipoAutorOpcao = "DEPUTADO";
      if (tipoRaw === "COMISSAO" || tipoRaw === "COMISSÃO" || rp === "RP8" || cod.startsWith("COM_") || nome.startsWith("COMISSÃO") || nome.startsWith("COMISSAO")) {
        categoria = "COMISSAO";
      } else if (tipoRaw === "BANCADA" || rp === "RP7" || cod.startsWith("BANC_") || nome.startsWith("BANCADA") || p.partido === "Bancada Estadual" || p.partido === "BANCADA") {
        categoria = "BANCADA";
      } else if (casa === "SENADO" || tipoRaw === "SENADOR") {
        categoria = "SENADOR";
      } else {
        categoria = "DEPUTADO";
      }

      // Regra Estrita de Origem por Casa Legislativa:
      // Senador da República EXIGE estritamente que "SENADO" esteja selecionado em Origem
      if (categoria === "SENADOR" && !casasSelecionadas.includes("SENADO")) {
        return false;
      }
      // Deputado Federal EXIGE estritamente que "CAMARA" esteja selecionado em Origem
      if (categoria === "DEPUTADO" && !casasSelecionadas.includes("CAMARA")) {
        return false;
      }
      // Bancadas e Comissões exigem que ao menos uma casa esteja selecionada em Origem
      if ((categoria === "BANCADA" || categoria === "COMISSAO") && casasSelecionadas.length === 0) {
        return false;
      }

      // 1. Tipo de Autor (DEPUTADO, SENADOR, BANCADA, COMISSAO)
      if (tiposAutorSelecionados.length === 0 || !tiposAutorSelecionados.includes(categoria)) {
        return false;
      }

      // 2. Tipo de Emenda (RP6, RP7, RP8)
      if (tiposEmendaSelecionados.length === 0 || !matchTipoEmenda(p, tiposEmendaSelecionados)) {
        return false;
      }

      // 3. Partido (partido)
      if (filtroPartido !== "TODOS" && (p.partido || "").trim() !== filtroPartido.trim()) {
        return false;
      }

      // 4. Autor (autor)
      if (filtroAutor !== "TODOS" && (p.nomeParlamentar || "").trim() !== filtroAutor.trim() && (p.nomeCompleto || "").trim() !== filtroAutor.trim()) {
        return false;
      }

      // 5. Órgão (orgao / nomeOrgaoUge)
      if (filtroOrgao !== "TODOS") {
        const temOrgao = (p.destinos || []).some(d => {
          const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
          return org === filtroOrgao;
        });
        if (!temOrgao) {
          return false;
        }
      }

      // 6. Ação (acao / acaoOrcamentaria)
      if (filtroAcao !== "TODAS") {
        const temAcao = (p.destinos || []).some(d => {
          const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
          if (filtroOrgao !== "TODOS" && org !== filtroOrgao) return false;
          const ac = (d.acaoOrcamentaria || (d as any).acao || "").trim();
          return ac === filtroAcao;
        });
        if (!temAcao) {
          return false;
        }
      }

      // 7. Município de Aplicação (Destino)
      if (filtroMunicipio !== "TODOS") {
        const temMunicipio = (p.destinos || []).some(d => {
          const org = (d.nomeOrgaoUge || (d as any).orgao || "").trim();
          if (filtroOrgao !== "TODOS" && org !== filtroOrgao) return false;
          const ac = (d.acaoOrcamentaria || (d as any).acao || "").trim();
          if (filtroAcao !== "TODAS" && ac !== filtroAcao) return false;

          const infoMun = resolverInfoMunicipioDestino(d, p);
          return infoMun.chave === filtroMunicipio || 
                 infoMun.titulo.toUpperCase() === filtroMunicipio.toUpperCase() ||
                 (infoMun.codigoIbge && filtroMunicipio === `IBGE_${infoMun.codigoIbge}`);
        });
        if (!temMunicipio) {
          return false;
        }
      }

      // 8. Busca livre rápida
      if (busca.trim() !== "") {
        const termo = busca.toLowerCase();
        const matchNome = (p.nomeParlamentar || "").toLowerCase().includes(termo);
        const matchCompleto = (p.nomeCompleto || "").toLowerCase().includes(termo);
        const matchUf = (p.uf || "").toLowerCase().includes(termo);
        const matchPartido = (p.partido || "").toLowerCase().includes(termo);
        const matchCodigo = (p.codigoAutorOrcamento || "").includes(termo);
        const matchDestino = (p.destinos || []).some(d => 
          (d.nomeFavorecido || "").toLowerCase().includes(termo) ||
          (d.cnpjFavorecido || "").includes(termo) ||
          ((d as any).municipioDestino || "").toLowerCase().includes(termo) ||
          (d.localidadeGasto || "").toLowerCase().includes(termo) ||
          (d.municipioFavorecido || "").toLowerCase().includes(termo) ||
          (d.codigoIbge || "").includes(termo) ||
          ((d as any).codigoIbgeDestino || "").includes(termo) ||
          (d.notaEmpenho || "").toLowerCase().includes(termo) ||
          (d.acaoOrcamentaria || (d as any).acao || "").toLowerCase().includes(termo) ||
          (d.nomeOrgaoUge || (d as any).orgao || "").toLowerCase().includes(termo)
        );
        if (!matchNome && !matchCompleto && !matchUf && !matchPartido && !matchCodigo && !matchDestino) {
          return false;
        }
      }

      // 9. Filtro interativo ativado pelos badges do grid de totais consolidados
      if (filtroTotaisAtivo && !filtroTotaisAtivo.filtroFn(p)) {
        return false;
      }

      return true;
    });
  }, [
    dadosEmendas?.senadores,
    casasSelecionadas,
    matchCategoriaAutor,
    matchTipoEmenda,
    tiposAutorSelecionados,
    tiposEmendaSelecionados,
    filtroPartido,
    filtroAutor,
    filtroOrgao,
    filtroAcao,
    filtroMunicipio,
    busca,
    filtroTotaisAtivo
  ]);

  // Consolidação sob demanda pela variável única selecionada (se houver)
  const dadosConsolidados = useMemo(() => {
    if (variavelConsolidacao === "NENHUMA") return [];
    return consolidarPorVariavelHierarquica(senadoresFiltrados, variavelConsolidacao, busca);
  }, [senadoresFiltrados, variavelConsolidacao, busca]);

  // Totais orçamentários calculados dinamicamente com base no escopo filtrado
  const totaisDinamicos = useMemo(() => {
    if (!dadosEmendas || !foiConsultado) return undefined;

    const dot = senadoresFiltrados.reduce((acc, s) => acc + (s.dotacaoTotal || 0), 0);
    const emp = senadoresFiltrados.reduce((acc, s) => acc + (s.valorEmpenhado || 0), 0);
    const pag = senadoresFiltrados.reduce((acc, s) => acc + (s.valorPago || 0), 0);
    const sal = senadoresFiltrados.reduce((acc, s) => acc + (s.saldoAPagar || 0), 0);
    const pctEmp = dot > 0 ? (emp / dot) * 100 : 0;
    const pctPag = dot > 0 ? (pag / dot) * 100 : 0;

    return {
      totalItens: variavelConsolidacao !== "NENHUMA" ? dadosConsolidados.length : senadoresFiltrados.length,
      rotuloItens: variavelConsolidacao !== "NENHUMA"
        ? (variavelConsolidacao === "PARTIDO" ? "Partidos" : variavelConsolidacao === "CASA" ? "Casas" : variavelConsolidacao === "TIPO_EMENDA" ? "Tipos de Emenda" : variavelConsolidacao === "TIPO_AUTOR" ? "Tipos de Autor" : variavelConsolidacao === "ORGAO" ? "Órgãos" : variavelConsolidacao === "ACAO" ? "Ações" : variavelConsolidacao === "MUNICIPIO" ? "Municípios de Aplicação" : "Autores")
        : (senadoresFiltrados.length === 1 ? "Autor" : "Autores"),
      dotacaoTotal: dot,
      valorEmpenhado: emp,
      percentualEmpenhado: pctEmp,
      valorPago: pag,
      percentualPago: pctPag,
      saldoAPagar: sal
    };
  }, [dadosEmendas, foiConsultado, senadoresFiltrados, variavelConsolidacao, dadosConsolidados]);

  // Resetar todos os filtros para o estado limpo e limpar a tabela de resultados e a sessão
  const handleResetFiltros = useCallback(() => {
    // 1. Limpa todos os filtros
    setCasasSelecionadas([]);
    setTiposAutorSelecionados([]);
    setTiposEmendaSelecionados([]);
    setColetivaAtiva(false);
    setFiltroPartido("TODOS");
    setFiltroAutor("TODOS");
    setFiltroOrgao("TODOS");
    setFiltroAcao("TODAS");
    setFiltroMunicipio("TODOS");
    setBusca("");
    setVariavelConsolidacao("NENHUMA");
    setFiltroTotaisAtivo(null);

    // 2. Limpa a tabela de resultados e os totais
    setDadosEmendas(null);
    setFoiConsultado(false);
    setTabelaExpandida(false);
    setTotaisExpandido(false);
    onDadosCarregados?.(null);

    // 3. Limpa a consulta guardada na sessão contínua
    limparConsultaEmendasSessao();
  }, [onDadosCarregados]);

  // Interceptor para checar atualização antes de exportar
  const checarAtualizacaoAntesDeExportarEmendas = (callbackExportacao: () => void) => {
    callbackExportacao();
  };

  // Exportações
  const handleExportarExcel = () => {
    checarAtualizacaoAntesDeExportarEmendas(() => {
      if (dadosEmendas) {
        exportarEmendasToExcel({
          ...dadosEmendas,
          senadores: senadoresFiltrados
        });
      }
    });
  };

  const handleExportarCsv = () => {
    checarAtualizacaoAntesDeExportarEmendas(() => {
      if (dadosEmendas) {
        exportarEmendasToCsv({
          ...dadosEmendas,
          senadores: senadoresFiltrados
        });
      }
    });
  };

  const handleExportarHtml = () => {
    checarAtualizacaoAntesDeExportarEmendas(() => {
      const baseDados = dadosEmendas || sessaoSalva?.dadosEmendas;
      if (baseDados) {
        const senadoresParaExportar = (senadoresFiltrados && senadoresFiltrados.length > 0)
          ? senadoresFiltrados
          : (baseDados.senadores || []);

        exportarEmendasToHtml({
          ...baseDados,
          senadores: senadoresParaExportar,
          anoExercicio: anoCorrente
        }, anoCorrente);
      }
    });
  };

  const handleConfirmarLimparBaseEmendas = useCallback(() => {
    setDadosEmendas(null);
    setFoiConsultado(false);
    setModalLimparBaseAberto(false);
    handleResetFiltros();
  }, [handleResetFiltros]);

  const handleProcessarUploadEmendas = useCallback(async (conteudo: string, nomeArquivo?: string) => {
    try {
      setCarregando(true);
      const respUpload = await fetchJson<any>("/api/emendas/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conteudo, nomeArquivo, ano: anoCorrente, salvarNoProvedor: true })
      }).catch(() => null);

      const agoraCarga = Date.now();
      setUltimaAtualizacaoEmendas(agoraCarga);
      salvarUltimaAtualizacaoEmendas(agoraCarga);

      try {
        const { salvarBaseConsolidadaNoFirestore } = await import("../services/firebaseAuthService");
        await salvarBaseConsolidadaNoFirestore(
          "EMENDAS",
          {
            csvConteudo: conteudo,
            ano: anoCorrente,
            totalRegistros: respUpload?.registrosProcessados || 0
          },
          {
            nomeArquivo: nomeArquivo || "emendas_siop.csv",
            timestampCarga: agoraCarga
          }
        );
      } catch (eFs) {
        console.warn("[EmendasView] Aviso ao persistir base de Emendas no Firestore:", eFs);
      }

      setModalUploadAberto(false);
      await handleIniciarConsulta(anoCorrente, true);
    } catch (err: any) {
      console.error("Erro no processamento do upload:", err);
    } finally {
      setCarregando(false);
    }
  }, [anoCorrente, handleIniciarConsulta]);

  // Anos disponíveis na base de Emendas Parlamentares
  const anosDisponiveisBase = useMemo(() => {
    const setAnos = new Set<number>();
    if (anoCorrente) setAnos.add(anoCorrente);
    dadosEmendas?.senadores?.forEach(p => {
      p.emendas?.forEach(em => {
        const a = Number(em.anoExercicio || em.anoEmenda || em.ano);
        if (a && !isNaN(a) && a > 2000) {
          setAnos.add(a);
        }
      });
    });
    return Array.from(setAnos).sort((a, b) => b - a);
  }, [dadosEmendas, anoCorrente]);

  return (
    <div id="secao-emendas-parlamentares" className="space-y-6">
      {/* Grid de Controle com Caixas de Seleção e Listas Suspensas Dinâmicas */}
      <EmendasControlGrid
        moduloIniciado={moduloAtivo === "EMENDAS" || foiConsultado || gridAnexoExpandido}
        anoCorrente={anoCorrente}
        setAnoCorrente={handleMudarAno}
        anosDisponiveis={anosDisponiveisBase}
        filtroAno={filtroAno}
        setFiltroAno={(ano) => {
          setFiltroAno(ano);
          if (ano !== "TODOS") {
            const nAno = Number(ano);
            if (!isNaN(nAno)) handleMudarAno(nAno);
          }
        }}
        consolidarPorAno={consolidarPorAno}
        onToggleConsolidarPorAno={() => setConsolidarPorAno(prev => !prev)}
        coletivaAtiva={coletivaAtiva}
        onToggleColetiva={handleToggleColetiva}
        carregando={carregando}
        onIniciarConsulta={handleBotaoIniciarConsulta}
        onAtualizarConsulta={handleBotaoAtualizarConsulta}
        onAtualizarBaseDados={handleForcarAtualizacaoBase}
        onAbrirUploadEmendas={() => setModalUploadAberto(true)}
        onAbrirLimparBaseEmendas={() => setModalLimparBaseAberto(true)}
        onAbrirHistorico={onAbrirHistorico}
        dados={dadosEmendas}
        statusBaseOficial={statusBaseOficial}
        onForcarAtualizacaoBase={handleForcarAtualizacaoBase}
        ultimaAtualizacaoBase={ultimaAtualizacaoEmendas}
        flagVermelha={flagVermelhaExternal || flagVermelhaInterna}
        inconsistencias={listaInconsistenciasEmendas}
        onAbrirModalInconsistencia={() => setModalInconsistenciaAberto(true)}
        casasSelecionadas={casasSelecionadas}
        onToggleCasa={handleToggleCasa}
        onSelecionarTodasCasas={handleSelecionarTodasCasas}
        onLimparCasas={handleLimparCasas}
        tiposAutorSelecionados={tiposAutorSelecionados}
        onToggleTipoAutor={handleToggleTipoAutor}
        onSelecionarTodosTiposAutor={handleSelecionarTodosTiposAutor}
        onLimparTiposAutor={handleLimparTiposAutor}
        tiposEmendaSelecionados={tiposEmendaSelecionados}
        onToggleTipoEmenda={handleToggleTipoEmenda}
        onSelecionarTodosTiposEmenda={handleSelecionarTodosTiposEmenda}
        onLimparTiposEmenda={handleLimparTiposEmenda}
        filtroPartido={filtroPartido}
        setFiltroPartido={setFiltroPartido}
        opcoesPartidos={opcoesPartidos}
        filtroAutor={filtroAutor}
        setFiltroAutor={setFiltroAutor}
        opcoesAutores={opcoesAutores}
        filtroOrgao={filtroOrgao}
        setFiltroOrgao={setFiltroOrgao}
        opcoesOrgaos={opcoesOrgaos}
        filtroAcao={filtroAcao}
        setFiltroAcao={setFiltroAcao}
        opcoesAcoes={opcoesAcoes}
        filtroMunicipio={filtroMunicipio}
        setFiltroMunicipio={setFiltroMunicipio}
        opcoesMunicipios={opcoesMunicipios}
        busca={busca}
        setBusca={setBusca}
        variavelConsolidacao={variavelConsolidacao}
        onToggleConsolidacao={handleToggleConsolidacao}
        onResetFiltros={handleResetFiltros}
        onVoltarInicio={onVoltarInicio}
        onExportarExcel={handleExportarExcel}
        onExportarCsv={handleExportarCsv}
        onExportarHtml={handleExportarHtml}
        gridAnexoExpandido={gridAnexoExpandido}
        onToggleGridAnexo={() => {
          onAtivarModulo?.();
          setGridAnexoExpandido(prev => !prev);
        }}
        botoesExpandido={botoesExpandido}
        onToggleBotoes={() => {
          onAtivarModulo?.();
          setBotoesExpandido(prev => !prev);
        }}
        totaisExpandido={totaisExpandido}
        onToggleTotais={() => {
          onAtivarModulo?.();
          setTotaisExpandido(prev => !prev);
        }}
        tabelaExpandida={tabelaExpandida}
        onToggleTabela={() => {
          onAtivarModulo?.();
          setTabelaExpandida(prev => !prev);
        }}
        telaInicial={telaInicial}
        onAbrirPainelAdmin={onAbrirPainelAdmin}
        totalExibido={variavelConsolidacao !== "NENHUMA" ? dadosConsolidados.length : senadoresFiltrados.length}
        totalGeral={dadosEmendas?.senadores?.length || 0}
      />

      {/* Mensagem de Erro (se houver) */}
      {erro && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-900 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">Aviso na Consulta:</strong> {erro}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {onAbrirDiagnostico && isUsuarioAdministrador(obterUsuarioLogado()) && (
              <button
                type="button"
                onClick={() => onAbrirDiagnostico("/api/emendas/verificar-atualizacao")}
                className="px-3 py-1.5 bg-white hover:bg-red-100 text-red-900 rounded-lg font-bold border border-red-300 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                title="Diagnosticar conectividade com as rotas de emendas"
              >
                <Activity className="w-3.5 h-3.5 text-red-700" />
                <span>Diagnóstico</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleIniciarConsulta(anoCorrente)}
              className="px-3 py-1.5 bg-red-900 hover:bg-red-950 text-white rounded-lg font-bold border border-red-950 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tentar novamente</span>
            </button>
          </div>
        </div>
      )}

      {/* Cards de Métricas Consolidadas (após consulta e fora da tela inicial, completamente oculto se recolhido) */}
      <AnimatePresence initial={false}>
        {dadosEmendas && foiConsultado && !telaInicial && totaisExpandido && (
          <motion.div
            key="painel-totais-emendas-motion"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{
              height: { duration: 0.38, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.26, ease: [0.4, 0, 0.2, 1] }
            }}
            style={{ overflow: "hidden" }}
            className="w-full"
          >
            <div className="pt-1 pb-1">
              <EmendasSummaryMetrics 
                dados={dadosEmendas} 
                parlamentaresFiltrados={senadoresFiltrados}
                totaisPersonalizados={totaisDinamicos}
                expandido={totaisExpandido}
                onToggleExpandido={() => setTotaisExpandido(prev => !prev)}
                onFechar={() => setTotaisExpandido(false)}
                onAbrirRelatorioQualidade={() => setModalRelatorioQualidadeAberto(true)}
                filtroAtivo={filtroTotaisAtivo}
                onSelecionarFiltro={setFiltroTotaisAtivo}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabela de Emendas Parlamentares com Resultados Filtrados (completamente oculta se recolhida, animação fluida ease-in-out sem saltos) */}
      <AnimatePresence initial={false}>
        {foiConsultado && dadosEmendas && !telaInicial && tabelaExpandida && (
          <motion.div 
            key="tabela-emendas-container-motion"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{
              height: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.28, ease: [0.4, 0, 0.2, 1] }
            }}
            style={{ overflow: "hidden" }}
            className="w-full"
          >
            <div className="relative pb-6">
              {variavelConsolidacao !== "NENHUMA" ? (
                <EmendasConsolidadoTable
                  itens={dadosConsolidados}
                  tipoDestino={
                    variavelConsolidacao === "CASA"
                      ? "CASA"
                      : variavelConsolidacao === "PARTIDO"
                      ? "PARTIDO"
                      : variavelConsolidacao === "TIPO_EMENDA"
                      ? "TIPO_EMENDA"
                      : variavelConsolidacao === "TIPO_AUTOR"
                      ? "TIPO_AUTOR"
                      : variavelConsolidacao === "AUTOR"
                      ? "PARLAMENTAR"
                      : variavelConsolidacao === "ORGAO"
                      ? "ORGAO"
                      : variavelConsolidacao === "MUNICIPIO"
                      ? "MUNICIPIO"
                      : "ACAO"
                  }
                  anoExercicio={anoCorrente}
                  dataHoraConsulta={dadosEmendas?.dataHoraConsulta}
                  onAbrirFontesConsultadas={onAbrirFontesConsultadas}
                  onAbrirDadosBrutos={onAbrirDadosBrutos}
                  onSelecionarSenador={setSenadorSelecionado}
                  senadoresReferencia={senadoresFiltrados}
                />
              ) : (
                <EmendasTable
                  senadores={senadoresFiltrados}
                  onSelecionarSenador={setSenadorSelecionado}
                  anoExercicio={anoCorrente}
                  dataHoraConsulta={dadosEmendas?.dataHoraConsulta}
                  onAbrirFontesConsultadas={onAbrirFontesConsultadas}
                  onAbrirDadosBrutos={onAbrirDadosBrutos}
                  onIniciarConsulta={() => handleIniciarConsulta(anoCorrente)}
                  carregando={carregando}
                  foiConsultado={foiConsultado}
                  onExportarHtml={handleExportarHtml}
                  onExportarExcel={handleExportarExcel}
                  onExportarCsv={handleExportarCsv}
                />
              )}

              {/* Seta para recolher ao centro e na borda inferior da tabela */}
              <div className="absolute left-1/2 -translate-x-1/2 bottom-0 z-30">
                <button
                  type="button"
                  id="btn-seta-recolher-tabela-emendas"
                  onClick={() => setTabelaExpandida(false)}
                  title="Recolher tabela de emendas"
                  className="w-5.5 h-5.5 rounded-full flex items-center justify-center border transition-all duration-200 select-none cursor-pointer active:scale-90 bg-white hover:bg-slate-50 border-slate-300 text-slate-600 hover:text-[#003366] shadow-xs hover:shadow-[0_0_10px_rgba(234,179,8,0.7)]"
                >
                  <ChevronUp className="w-3 h-3 text-slate-500" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Botão Atualizar Base posicionado abaixo de todos os grids e abaixo da tabela somente após realizada uma consulta e fora da tela inicial */}
      {!telaInicial && foiConsultado && dadosEmendas && (
        <div className="flex justify-center items-center py-4">
          <button
            type="button"
            id="btn-atualizar-base-emendas-rodape"
            onClick={handleForcarAtualizacaoBase}
            disabled={carregando}
            className="h-[34px] px-4 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-bold uppercase tracking-tight transition cursor-pointer select-none bg-[#003366] hover:bg-[#002244] text-white border border-[#002244] shadow-xs hover:shadow-sm active:scale-[0.98] disabled:opacity-50"
            title="Atualizar base de dados oficial de Emendas Parlamentares"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 shrink-0 ${carregando ? "animate-spin" : ""}`} />
            <span>Atualizar Base</span>
          </button>
        </div>
      )}

      {/* Modal de Detalhamento com Visão de Origem e Destino do Parlamentar */}
      {senadorSelecionado && (
        <EmendasDetailModal
          senador={senadorSelecionado}
          onFechar={() => setSenadorSelecionado(null)}
          anoExercicio={anoCorrente}
        />
      )}

      {/* Janela Unificada de Consulta e Confirmação Estruturada em 4 Etapas com Marcadores */}
      <ModalStatusConsulta
        status={janelaStatus}
        onFechar={fecharJanelaStatus}
        modulo="EMENDAS"
      />

      {/* Modal de Alerta Bloqueante de Inconsistência de Dados */}
      <ModalInconsistenciaEmendas
        aberto={modalInconsistenciaAberto}
        resultado={resultadoConsistenciaEfetivo}
        inconsistencias={listaInconsistenciasEmendas}
        anoExercicio={anoCorrente}
        onFechar={() => {
          setModalInconsistenciaAberto(false);
        }}
        onIrParaTelaInicial={() => {
          setModalInconsistenciaAberto(false);
          onVoltarInicio?.();
        }}
        onIrParaAreaAlertas={() => {
          setModalInconsistenciaAberto(false);
          onIrParaAreaAlertas?.();
        }}
      />

      {/* Modal para Carregar Arquivo de Emendas */}
      <UploadEmendasModal
        aberto={modalUploadAberto}
        onFechar={() => setModalUploadAberto(false)}
        onProcessarArquivo={handleProcessarUploadEmendas}
        carregando={carregando}
        anoCorrente={anoCorrente}
      />

      {/* Modal para Limpar Base de Dados de Emendas */}
      <ModalLimparBaseEmendas
        aberto={modalLimparBaseAberto}
        onFechar={() => setModalLimparBaseAberto(false)}
        onConfirmar={handleConfirmarLimparBaseEmendas}
        carregando={carregando}
      />

      {/* Modal de Auditoria e Qualidade da Carga LOA / SIAFI */}
      <ModalRelatorioQualidadeCarga
        aberto={modalRelatorioQualidadeAberto}
        onFechar={() => setModalRelatorioQualidadeAberto(false)}
        relatorio={dadosEmendas?.relatorioQualidadeCarga || null}
        anoExercicio={anoCorrente}
      />
    </div>
  );
};
