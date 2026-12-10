import React, { useState, useEffect, useMemo, useCallback } from "react";
import { PLNRegistro, PLNFiltrosState } from "../../types/pln";
import { obterPlnsLocais, obterPlnsFirestore, consultarPlnsApi } from "../../services/plnService";
import { filtrarPlnsPorBusca } from "../../utils/filtroPlnUtils";
import { PLNControlGrid } from "./PLNControlGrid";
import { PLNSummaryMetrics, FiltroTotaisPln } from "./PLNSummaryMetrics";
import { PLNTable } from "./PLNTable";
import { PLNDetalhesDrawer } from "./PLNDetalhesDrawer";
import { ModalExportarWhatsappMps } from "../ModalExportarWhatsappMps";
import { Loader2, CheckCircle2 } from "lucide-react";

export interface PLNModuleProps {
  moduloAtivo?: "INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN";
  telaInicial?: boolean;
  onAtivarModulo?: () => void;
  onVoltarInicio?: () => void;
  anoCorrente?: number;
  sinalRetrair?: number;
  onAbrirGerenciadorTelefones?: () => void;
  onAbrirExportarWhatsapp?: (plns: PLNRegistro[]) => void;
  isAdministrador?: boolean;
}

const ANOS_PLN_DISPONIVEIS = [2026, 2025, 2024, 2023];

export const PLNModule: React.FC<PLNModuleProps> = ({
  moduloAtivo = "INICIO",
  telaInicial = false,
  onAtivarModulo,
  anoCorrente = 2026,
  sinalRetrair,
  onAbrirGerenciadorTelefones,
  onAbrirExportarWhatsapp,
  isAdministrador = false
}) => {
  const [anoAtivo, setAnoAtivo] = useState<number>(anoCorrente);
  const [plns, setPlns] = useState<PLNRegistro[]>([]);
  const [carregando, setCarregando] = useState<boolean>(false);
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [consultaRealizada, setConsultaRealizada] = useState<boolean>(false);
  const [plnSelecionado, setPlnSelecionado] = useState<PLNRegistro | null>(null);
  const [modalWhatsappAberto, setModalWhatsappAberto] = useState<boolean>(false);
  const [plnsParaWhatsapp, setPlnsParaWhatsapp] = useState<PLNRegistro[]>([]);
  const [mensagemStatus, setMensagemStatus] = useState<string | null>(null);

  // Estados de expansão dos grids (Painel e Tabela, com setas no canto superior direito igual às MPs)
  const [totaisExpandido, setTotaisExpandido] = useState<boolean>(!telaInicial);
  const [tabelaExpandida, setTabelaExpandida] = useState<boolean>(!telaInicial);

  // Filtros da seção BUSCA do Painel (ANO, ÓRGÃO, RELATOR, RELATÓRIO e busca textual)
  const [filtros, setFiltros] = useState<PLNFiltrosState>({
    ano: String(anoCorrente),
    orgao: "TODOS",
    relator: "TODOS",
    relatorio: "TODOS",
    busca: ""
  });

  // Filtro ativo vindo dos cartões de PROPOSIÇÕES e STATUS do Painel
  const [filtroCardTotais, setFiltroCardTotais] = useState<FiltroTotaisPln | null>(null);

  // Retrai grids se solicitado externamente ou se voltou para tela inicial
  useEffect(() => {
    if (telaInicial) {
      setTotaisExpandido(false);
      setTabelaExpandida(false);
    }
  }, [telaInicial, sinalRetrair]);

  // Carregamento determinístico de dados
  const carregarDadosDoAno = useCallback(async (ano: number, forcarSincronizacao = false) => {
    const cacheLocal = obterPlnsLocais(ano);
    let baseExistente: PLNRegistro[] = [];

    if (cacheLocal && cacheLocal.plns.length > 0) {
      baseExistente = cacheLocal.plns;
      setPlns(cacheLocal.plns);
      setConsultaRealizada(true);
    } else {
      setCarregando(true);
      try {
        const baseFirestore = await obterPlnsFirestore(ano);
        if (baseFirestore && baseFirestore.plns.length > 0) {
          baseExistente = baseFirestore.plns;
          setPlns(baseFirestore.plns);
          setConsultaRealizada(true);
          setCarregando(false);
        }
      } catch (_) {}
    }

    try {
      if (forcarSincronizacao) setSincronizando(true);
      const res = await consultarPlnsApi(ano, forcarSincronizacao);
      if (res && res.sucesso && Array.isArray(res.plns) && res.plns.length > 0) {
        setPlns(res.plns);
        setConsultaRealizada(true);
        if (forcarSincronizacao) {
          setMensagemStatus(
            res.erro
              ? res.erro
              : `Sincronização concluída com sucesso: ${res.plns.length} PLNs do ano ${ano} atualizados.`
          );
        }
      }
    } catch (err: any) {
      console.warn(`[PLNModule] Aviso ao consultar API para ${ano}:`, err?.message);
      if (baseExistente.length === 0) {
        setMensagemStatus(`Instabilidade na consulta externa. Tente novamente.`);
      }
    } finally {
      setCarregando(false);
      setSincronizando(false);
    }
  }, []);

  const verificarESincronizar = useCallback(
    (ano: number, forcar = false) => {
      carregarDadosDoAno(ano, forcar);
    },
    [carregarDadosDoAno]
  );

  // Monitora mudança de anoCorrente passado por props
  useEffect(() => {
    if (anoCorrente && anoCorrente !== anoAtivo) {
      setAnoAtivo(() => {
        setFiltros(prev => ({ ...prev, ano: String(anoCorrente) }));
        verificarESincronizar(anoCorrente);
        return anoCorrente;
      });
    }
  }, [anoCorrente, anoAtivo, verificarESincronizar]);

  // Sempre que o módulo PLN for ativado ou acessado, expande os grids e sincroniza os dados
  useEffect(() => {
    if (moduloAtivo === "PLN" || !telaInicial) {
      setTotaisExpandido(true);
      setTabelaExpandida(true);
      setConsultaRealizada(true);
      verificarESincronizar(anoAtivo);
    }
  }, [moduloAtivo, anoAtivo, telaInicial, verificarESincronizar]);

  // Verificação periódica enquanto o módulo estiver aberto (atualiza após 30 min de inatividade)
  useEffect(() => {
    if (moduloAtivo === "PLN" || !telaInicial) {
      const interval = setInterval(() => {
        const cacheLocal = obterPlnsLocais(anoAtivo);
        const agora = Date.now();
        const tsUltima = cacheLocal?.updatedAt ? new Date(cacheLocal.updatedAt).getTime() : 0;
        if (!tsUltima || agora - tsUltima >= 30 * 60 * 1000) {
          verificarESincronizar(anoAtivo, true);
        }
      }, 60000);
      return () => clearInterval(interval);
    }
  }, [moduloAtivo, anoAtivo, telaInicial, verificarESincronizar]);

  // Limpa mensagens temporárias
  useEffect(() => {
    if (mensagemStatus) {
      const timer = setTimeout(() => setMensagemStatus(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [mensagemStatus]);

  const handleFiltroChange = useCallback(
    <K extends keyof PLNFiltrosState>(chave: K, valor: PLNFiltrosState[K]) => {
      setFiltros(prev => ({ ...prev, [chave]: valor }));
    },
    []
  );

  const handleLimparFiltros = useCallback(() => {
    setFiltros({
      ano: String(anoAtivo),
      orgao: "TODOS",
      relator: "TODOS",
      relatorio: "TODOS",
      busca: ""
    });
    setFiltroCardTotais(null);
  }, [anoAtivo]);

  const handleAnoChange = useCallback(
    (novoAno: number) => {
      setAnoAtivo(novoAno);
      setFiltros(prev => ({
        ...prev,
        ano: String(novoAno),
        orgao: "TODOS",
        relator: "TODOS",
        relatorio: "TODOS"
      }));
      setFiltroCardTotais(null);
      verificarESincronizar(novoAno, false);
    },
    [verificarESincronizar]
  );

  const handleIniciarConsulta = () => {
    setTotaisExpandido(true);
    setTabelaExpandida(true);
    setConsultaRealizada(true);
    if (onAtivarModulo) {
      onAtivarModulo();
    }
    carregarDadosDoAno(anoAtivo, false);
  };

  // Filtro base da seção BUSCA (Órgão, Relator, Relatório e busca textual)
  const plnsSemCardFilter = useMemo(() => {
    return filtrarPlnsPorBusca(plns, filtros);
  }, [plns, filtros]);

  // Filtro final refinado (aplica também os cartões clicados em PROPOSIÇÕES / STATUS do Painel)
  const plnsFiltrados = useMemo(() => {
    if (!filtroCardTotais || typeof filtroCardTotais.filtroFn !== "function") {
      return plnsSemCardFilter;
    }
    return plnsSemCardFilter.filter(item => filtroCardTotais.filtroFn(item));
  }, [plnsSemCardFilter, filtroCardTotais]);

  const temFiltroAtivo = useMemo(() => {
    return Boolean(
      (filtros.orgao && filtros.orgao !== "TODOS") ||
        (filtros.relator && filtros.relator !== "TODOS") ||
        (filtros.relatorio && filtros.relatorio !== "TODOS") ||
        (filtros.busca && filtros.busca.trim() !== "") ||
        Boolean(filtroCardTotais)
    );
  }, [filtros, filtroCardTotais]);

  const handleAbrirWhatsappComSelecionados = useCallback(
    (selecionados: PLNRegistro[]) => {
      if (onAbrirExportarWhatsapp) {
        onAbrirExportarWhatsapp(selecionados);
      } else {
        setPlnsParaWhatsapp(selecionados);
        setModalWhatsappAberto(true);
      }
    },
    [onAbrirExportarWhatsapp]
  );

  const moduloIniciadoEfetivo = !telaInicial && (moduloAtivo === "PLN" || consultaRealizada);

  return (
    <div className="w-full">
      {/* 1. Grid do Título do Módulo PLN (sem grid anexo de filtros) */}
      <PLNControlGrid
        onConsultar={handleIniciarConsulta}
        moduloIniciado={moduloIniciadoEfetivo}
        telaInicial={telaInicial}
        onIniciar={handleIniciarConsulta}
      >
        {/* Sub-conteúdo quando o módulo está ativo */}
        {moduloIniciadoEfetivo && (
          <div className="w-full mt-2.5 space-y-2.5">
            {/* Mensagem de Feedback */}
            {mensagemStatus && (
              <div className="p-3 bg-[#003366]/10 border border-[#003366]/20 rounded-xl text-[#003366] text-xs font-semibold flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#003366] shrink-0" />
                  <span>{mensagemStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMensagemStatus(null)}
                  className="text-blue-700 hover:text-blue-900 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Spinner de Carregamento */}
            {carregando ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#003366] mx-auto" />
                <p className="text-xs font-bold text-slate-700">
                  Consultando proposições orçamentárias (PLN) no Senado e Congresso Nacional...
                </p>
                <p className="text-[11px] text-slate-400">
                  Capturando dados da Comissão Mista de Orçamento (CMO) e bases oficiais.
                </p>
              </div>
            ) : (
              <>
                {/* 2. Grid do Painel Consolidado de PLNs (com PROPOSIÇÕES, STATUS, TOTAIS em bilhões e BUSCA) */}
                <PLNSummaryMetrics
                  plns={plnsSemCardFilter}
                  plnsBaseTodos={plns}
                  ano={anoAtivo}
                  anoPadrao={anoCorrente}
                  anosDisponiveis={ANOS_PLN_DISPONIVEIS}
                  onAnoChange={handleAnoChange}
                  filtros={filtros}
                  onFiltroChange={handleFiltroChange}
                  onLimparTodosFiltros={handleLimparFiltros}
                  filtroAtivo={filtroCardTotais}
                  onSelecionarFiltro={setFiltroCardTotais}
                  expandido={totaisExpandido}
                  onToggleExpandido={() => setTotaisExpandido(p => !p)}
                />

                {/* 3. Tabela de Apresentação de Resultados de PLNs (com botões somente ícone no cabeçalho) */}
                <PLNTable
                  plns={plnsFiltrados}
                  totalBasePlns={plns.length}
                  temFiltroAtivo={temFiltroAtivo}
                  onLimparFiltros={handleLimparFiltros}
                  onAtualizarBase={() => carregarDadosDoAno(anoAtivo, true)}
                  atualizandoBase={carregando || sincronizando}
                  onExportarWhatsapp={handleAbrirWhatsappComSelecionados}
                  onSelecionar={setPlnSelecionado}
                  anoCorrente={anoAtivo}
                  expandida={tabelaExpandida}
                  onToggleExpandida={() => setTabelaExpandida(p => !p)}
                />
              </>
            )}
          </div>
        )}
      </PLNControlGrid>

      {/* 4. Drawer de Detalhes Técnicos e Destinações do PLN */}
      <PLNDetalhesDrawer
        pln={plnSelecionado}
        onFechar={() => setPlnSelecionado(null)}
      />

      {/* 5. Modal Intermediário de Envio por WhatsApp para PLNs selecionados */}
      <ModalExportarWhatsappMps
        aberto={modalWhatsappAberto}
        onFechar={() => setModalWhatsappAberto(false)}
        tipoModulo="PLNS"
        plns={plnsParaWhatsapp.length > 0 ? plnsParaWhatsapp : plnsFiltrados}
        anoExercicio={anoAtivo}
        onAbrirGerenciadorTelefones={onAbrirGerenciadorTelefones}
        isAdministrador={isAdministrador}
      />
    </div>
  );
};
