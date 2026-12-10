import React, { useState, useRef, useEffect } from "react";
import { 
  Menu, 
  Info, 
  X, 
  Trash2, 
  Database,
  Table,
  Landmark,
  FileText,
  Home,
  DollarSign,
  Settings,
  KeyRound,
  HelpCircle,
  Users,
  FileSpreadsheet,
  ShieldCheck,
  History,
  Activity,
  AlertCircle,
  Search,
  Bot,
  Mail,
  Scale
} from "lucide-react";
import { PtStarIcon, PtNoSenadoLogoIcon } from "./icons";
import { CongressIcon } from "./icons/CongressIcon";
import { temChaveApiDados, escutarAlteracaoChaveApi } from "../utils/chaveApiStorage";
import { GoogleAuthModal } from "./GoogleAuthModal";
import { UsuarioGoogle, obterUsuarioLogado, escutarAlteracaoUsuario, isUsuarioAdministrador } from "../utils/googleAuthUtils";

interface HeaderProps {
  moduloAtivo?: "INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN" | "AJUDA";
  setModuloAtivo?: (modulo: "INICIO" | "MPS" | "EMENDAS" | "BUSCA" | "PLN" | "AJUDA") => void;
  abaAtiva?: "CONSOLIDADO" | "PLANOS_ORCAMENTARIOS" | "RECONCILIACAO_CF" | "CRUZAMENTO_IA" | "VERIFICAR_DADOS" | "LEGENDAS";
  setAbaAtiva?: (aba: any) => void;
  onVoltarInicio?: () => void;
  onAbrirUploadSiop?: () => void;
  onAbrirIngestaoSiop?: () => void;
  onAbrirGestaoUsuarios?: () => void;
  onAbrirTabelaStatus?: () => void;
  onAbrirApiAgenteIa?: () => void;
  onAbrirAgendamentoEmails?: () => void;
  onAbrirTermosExpressoes?: () => void;
  onAbrirHistorico?: () => void;
  onAbrirHistoricoAtualizacoes?: () => void;
  onAbrirAlertas?: () => void;
  onAbrirFontesConsultadas?: () => void;
  onAbrirAjuda?: () => void;
  onAbrirPainelAdmin?: () => void;
  onAbrirTabelaMemoria?: () => void;
  onAbrirApis?: () => void;
  onAbrirConfiguracoes?: () => void;
  onAbrirChaveApi?: () => void;
  onAbrirDiagnostico?: () => void;
  onAbrirReportarErro?: () => void;
  onAbrirGestaoErros?: () => void;
  modalInfoAberto?: boolean;
  setModalInfoAberto?: (aberto: boolean) => void;
  totalHistorico?: number;
  totalAlertas?: number;
  dados?: any;
  onExportarExcel?: () => void;
  onExportarWord?: () => void;
  onLimparBaseDados?: () => void;
  incluirReabertas?: boolean;
  setIncluirReabertas?: (incluir: boolean) => void;
  valorTotal?: boolean;
  setValorTotal?: (valorTotal: boolean) => void;
  anoCorrente?: number;
  setAnoCorrente?: (ano: number) => void;
  carregando?: boolean;
  usuarioLogado?: UsuarioGoogle | null;
}

export const Header: React.FC<HeaderProps> = ({
  moduloAtivo = "INICIO",
  setModuloAtivo,
  setAbaAtiva,
  onVoltarInicio,
  onAbrirUploadSiop,
  onAbrirIngestaoSiop,
  onAbrirGestaoUsuarios,
  onAbrirTabelaStatus,
  onAbrirApiAgenteIa,
  onAbrirAgendamentoEmails,
  onAbrirTermosExpressoes,
  onAbrirHistorico,
  onAbrirHistoricoAtualizacoes,
  onAbrirAlertas,
  onAbrirFontesConsultadas,
  onAbrirAjuda,
  onAbrirPainelAdmin,
  onAbrirTabelaMemoria,
  onAbrirApis,
  onAbrirConfiguracoes,
  onAbrirChaveApi,
  onAbrirDiagnostico,
  onAbrirReportarErro,
  onAbrirGestaoErros,
  modalInfoAberto: modalInfoAbertoProp,
  setModalInfoAberto: setModalInfoAbertoProp,
  totalHistorico = 0,
  totalAlertas = 0,
  dados,
  onLimparBaseDados,
  incluirReabertas = true,
  setIncluirReabertas,
  valorTotal = false,
  setValorTotal,
  anoCorrente = 2026,
  setAnoCorrente,
  carregando = false,
  usuarioLogado: usuarioLogadoProp
}) => {
  const [internalModalInfoAberto, setInternalModalInfoAberto] = useState(false);
  const modalInfoAberto = modalInfoAbertoProp !== undefined ? modalInfoAbertoProp : internalModalInfoAberto;
  const setModalInfoAberto = setModalInfoAbertoProp || setInternalModalInfoAberto;
  const [modalGoogleAuthAberto, setModalGoogleAuthAberto] = useState(false);
  const [internalUsuarioLogado, setInternalUsuarioLogado] = useState<UsuarioGoogle | null>(() => obterUsuarioLogado());
  const usuarioLogado = usuarioLogadoProp !== undefined ? usuarioLogadoProp : internalUsuarioLogado;
  const [menuAberto, setMenuAberto] = useState(false);
  const [hoverCreditos, setHoverCreditos] = useState(false);
  const [temChaveLocal, setTemChaveLocal] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const anoAnterior = anoCorrente - 1;

  // Monitora alterações de autenticação Google SSO
  useEffect(() => {
    setInternalUsuarioLogado(obterUsuarioLogado());
    const cancelar = escutarAlteracaoUsuario((u) => {
      setInternalUsuarioLogado(u);
    });
    return cancelar;
  }, []);

  // Monitora o estado da chave de API armazenada localmente
  useEffect(() => {
    setTemChaveLocal(temChaveApiDados());
    const cancelar = escutarAlteracaoChaveApi((status) => {
      setTemChaveLocal(status.configurada);
    });
    return cancelar;
  }, []);

  // Fecha o menu ao clicar fora
  useEffect(() => {
    const handleClickFora = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuAberto(false);
      }
    };
    if (menuAberto) {
      document.addEventListener("mousedown", handleClickFora);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
    };
  }, [menuAberto]);

  const handleVoltar = () => {
    if (onVoltarInicio) {
      onVoltarInicio();
    } else if (setAbaAtiva) {
      setAbaAtiva("CONSOLIDADO");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <header id="app-main-header" className="bg-[#003366] border-b border-[#002244] text-white sticky top-0 z-40 relative h-[54px] shadow-[inset_0_-5px_5px_-5px_rgba(0,0,0,0.5),_0_25px_50px_-12px_rgba(0,51,102,0.5)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between relative transition-all duration-200">
          
          {/* Lado Esquerdo: Botão Voltar para a Tela Inicial */}
          <div className="flex items-center w-10 sm:w-12 justify-start z-10">
            <button
              id="btn-voltar-inicio"
              onClick={handleVoltar}
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/40"
              title="Voltar à tela inicial"
              aria-label="Voltar à tela inicial"
            >
              <Home className="w-5 h-5" />
            </button>
          </div>

          {/* Centro Absoluto: Logo ptnosenado */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-14 sm:px-20">
            <PtNoSenadoLogoIcon className="h-[30px] sm:h-[33px] md:h-[34px] w-auto text-white" />
          </div>

          {/* Lado Direito: Menu Sanduíche */}
          <div className="flex items-center gap-2 justify-end relative z-10" ref={menuRef}>
            <button
              id="btn-menu-sanduiche"
              onClick={() => setMenuAberto(!menuAberto)}
              className={`p-2 rounded-lg transition flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/40 relative ${
                menuAberto ? "bg-white/30 text-white shadow-inner" : "bg-white/10 hover:bg-white/20 text-white"
              }`}
              title="Menu principal"
              aria-label="Abrir menu de opções"
              aria-expanded={menuAberto}
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Dropdown Menu Sanduíche */}
            {menuAberto && (
              <div 
                id="dropdown-menu-sanduiche"
                className="absolute right-0 top-full mt-2 w-64 max-h-[calc(100vh-75px)] overflow-y-auto overscroll-contain bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-150 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                {/* 0. Card de Identificação Google SSO no Topo do Menu */}
                <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80 mb-1">
                  {usuarioLogado ? (
                    <button
                      onClick={() => {
                        setMenuAberto(false);
                        setModalGoogleAuthAberto(true);
                      }}
                      className="w-full flex items-center gap-2 text-left cursor-pointer group"
                    >
                      {usuarioLogado.fotoUrl ? (
                        <img 
                          src={usuarioLogado.fotoUrl} 
                          alt={usuarioLogado.nome} 
                          className="w-7 h-7 rounded-full border border-blue-600 object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#003366] text-white flex items-center justify-center text-xs font-bold">
                          {usuarioLogado.nome.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#003366] truncate">
                          {usuarioLogado.nome}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          Google SSO Ativo
                        </div>
                      </div>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setMenuAberto(false);
                        setModalGoogleAuthAberto(true);
                      }}
                      className="w-full flex items-center justify-between p-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:border-blue-400 hover:bg-blue-50/40 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                        </svg>
                        <span>Entrar com Google</span>
                      </div>
                      <span className="text-[10px] text-blue-700 bg-blue-50 px-1 rounded">SSO</span>
                    </button>
                  )}
                </div>


                {/* 2. Item do Menu: Emendas */}
                {setModuloAtivo && (
                  <button
                    id="menu-item-sanduiche-emendas"
                    onClick={() => {
                      setMenuAberto(false);
                      setModuloAtivo("EMENDAS");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                      moduloAtivo === "EMENDAS" 
                        ? "bg-blue-50/60 text-[#003366] border-l-3 border-[#003366] font-black" 
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#003366]/10 text-[#003366] flex items-center justify-center border border-[#003366]/20 shrink-0">
                      <DollarSign className="w-4 h-4 text-[#003366]" />
                    </div>
                    <div className="flex flex-col flex-1">
                      <div className="flex items-center justify-between">
                        <span>Emendas</span>
                        {moduloAtivo === "EMENDAS" && (
                          <span className="text-[9px] font-bold text-[#003366] bg-blue-100 px-1.5 py-0.5 rounded">Ativo</span>
                        )}
                      </div>
                      <span className="text-[10px] font-normal text-slate-500">RP6, RP7 e RP8</span>
                    </div>
                  </button>
                )}

                {/* 3. Item do Menu: MPs */}
                {setModuloAtivo && (
                  <button
                    id="menu-item-sanduiche-mps"
                    onClick={() => {
                      setMenuAberto(false);
                      setModuloAtivo("MPS");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                      moduloAtivo === "MPS" 
                        ? "bg-blue-50 text-[#003366] border-l-3 border-[#003366] font-black" 
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#003366]/10 text-[#003366] flex items-center justify-center border border-[#003366]/20 shrink-0">
                      <FileText className="w-4 h-4 text-[#003366]" />
                    </div>
                    <div className="flex flex-col flex-1">
                      <div className="flex items-center justify-between">
                        <span>MPs</span>
                        {moduloAtivo === "MPS" && (
                          <span className="text-[9px] font-bold text-[#003366] bg-blue-100 px-1.5 py-0.5 rounded">Ativo</span>
                        )}
                      </div>
                      <span className="text-[10px] font-normal text-slate-500">Medidas Provisórias</span>
                    </div>
                  </button>
                )}

                {/* 3.1 Item do Menu: PLNs */}
                {setModuloAtivo && (
                  <button
                    id="menu-item-sanduiche-pln"
                    onClick={() => {
                      setMenuAberto(false);
                      setModuloAtivo("PLN");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                      moduloAtivo === "PLN" 
                        ? "bg-blue-50 text-[#003366] border-l-3 border-[#003366] font-black" 
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#003366]/10 text-[#003366] flex items-center justify-center border border-[#003366]/20 shrink-0">
                      <CongressIcon className="w-4 h-4 text-[#003366]" />
                    </div>
                    <div className="flex flex-col flex-1">
                      <div className="flex items-center justify-between">
                        <span>PLNs</span>
                        {moduloAtivo === "PLN" && (
                          <span className="text-[9px] font-bold text-[#003366] bg-blue-100 px-1.5 py-0.5 rounded">Ativo</span>
                        )}
                      </div>
                      <span className="text-[10px] font-normal text-slate-500">Projetos de Lei do Congresso</span>
                    </div>
                  </button>
                )}

                {/* 3.2 Item do Menu: Busca */}
                {setModuloAtivo && (
                  <button
                    id="menu-item-sanduiche-busca"
                    onClick={() => {
                      setMenuAberto(false);
                      setModuloAtivo("BUSCA");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                      moduloAtivo === "BUSCA" 
                        ? "bg-amber-50 text-[#003366] border-l-3 border-[#003366] font-black" 
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center border border-amber-200 shrink-0">
                      <Search className="w-4 h-4 text-[#003366]" />
                    </div>
                    <div className="flex flex-col flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold">Busca</span>
                        {moduloAtivo === "BUSCA" && (
                          <span className="text-[9px] font-bold text-[#003366] bg-amber-200 px-1.5 py-0.5 rounded">Ativo</span>
                        )}
                      </div>
                      <span className="text-[10px] font-normal text-slate-500">Pesquisa Unificada Multi-Módulo</span>
                    </div>
                  </button>
                )}



                <div className="my-1.5 border-t border-slate-100" />

                {/* 4. Grupo: Ajustes */}
                <div className="px-3 py-1">
                  <span className="text-[11px] font-extrabold tracking-wide text-slate-400">
                    Ajustes
                  </span>
                </div>



                {/* Ajustes -> Configurações */}
                <button
                  id="menu-item-sanduiche-ajustes"
                  onClick={() => {
                    setMenuAberto(false);
                    onAbrirConfiguracoes?.();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <Settings className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col">
                    <span>Configurações</span>
                    <span className="text-[10px] font-normal text-slate-500">Parâmetros do sistema</span>
                  </div>
                </button>

                {/* Grupo Exclusivo do Administrador: Admin */}
                {isUsuarioAdministrador(usuarioLogado) && (
                  <>
                    <div className="my-1.5 border-t border-slate-100" />
                    <div className="px-3 py-1 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold tracking-wide text-blue-700">
                        Admin
                      </span>
                      <span className="text-[9px] font-bold bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">
                        Privilegiado
                      </span>
                    </div>

                    {/* Diagnóstico de conectividade (Exclusivo Administrador) */}
                    {onAbrirDiagnostico && (
                      <button
                        id="menu-item-sanduiche-diagnostico-conectividade"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirDiagnostico();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50/60 hover:text-emerald-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <Activity className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">Diagnóstico de conectividade</span>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1 py-0.2 rounded">
                              Rotas
                            </span>
                          </div>
                          <span className="text-[10px] font-normal text-slate-500">Testar SIOP & Emendas em tempo real</span>
                        </div>
                      </button>
                    )}

                    {/* Carga de dados (Exclusivo Administrador) */}
                    {onAbrirIngestaoSiop && (
                      <button
                        id="menu-item-sanduiche-carga-dados"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirIngestaoSiop();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50/60 hover:text-emerald-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Carga de dados</span>
                          <span className="text-[10px] font-normal text-slate-500">Carga e sincronização (ambos os módulos)</span>
                        </div>
                      </button>
                    )}

                    {/* Api do agente de ia (Exclusivo Administrador) */}
                    {onAbrirApiAgenteIa && (
                      <button
                        id="menu-item-sanduiche-api-agente-ia"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirApiAgenteIa();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-purple-50/70 hover:text-purple-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Api do agente de ia</span>
                          <span className="text-[10px] font-normal text-slate-500">Integração e cargas automáticas</span>
                        </div>
                      </button>
                    )}

                    {/* Agendamento de relatórios (Exclusivo Administrador) */}
                    {onAbrirAgendamentoEmails && (
                      <button
                        id="menu-item-sanduiche-agendamento-emails"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirAgendamentoEmails();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-blue-50/60 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                          <Mail className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">Agendamento de relatórios</span>
                            <span className="text-[9px] font-bold text-blue-700 bg-blue-100 px-1 py-0.2 rounded">
                              E-mail
                            </span>
                          </div>
                          <span className="text-[10px] font-normal text-slate-500">Envio automático por dia e hora (HTML)</span>
                        </div>
                      </button>
                    )}

                    {/* Usuários (Exclusivo Administrador) */}
                    {onAbrirGestaoUsuarios && (
                      <button
                        id="menu-item-sanduiche-gestao-usuarios"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirGestaoUsuarios();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-blue-50/60 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                          <Users className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Usuários</span>
                          <span className="text-[10px] font-normal text-slate-500">Acessos Google e administradores</span>
                        </div>
                      </button>
                    )}

                    {/* Tabela de status (Exclusivo Administrador) */}
                    {onAbrirTabelaStatus && (
                      <button
                        id="menu-item-sanduiche-tabela-status"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirTabelaStatus();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50/60 hover:text-emerald-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Tabela de status</span>
                          <span className="text-[10px] font-normal text-slate-500">Gestão de PLNs e MPs (status e versão curta)</span>
                        </div>
                      </button>
                    )}

                    {/* Histórico de atualizações (Exclusivo Administrador) */}
                    {onAbrirHistoricoAtualizacoes && (
                      <button
                        id="menu-item-sanduiche-historico-atualizacoes"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirHistoricoAtualizacoes();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-blue-50/60 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-[#003366]/10 text-[#003366] flex items-center justify-center shrink-0">
                          <History className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Histórico de atualizações</span>
                          <span className="text-[10px] font-normal text-slate-500">Registros de sincronização e arquivos brutos</span>
                        </div>
                      </button>
                    )}

                    {/* Erros e falhas reportados (Exclusivo Administrador) */}
                    {onAbrirGestaoErros && (
                      <button
                        id="menu-item-sanduiche-gestao-erros"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirGestaoErros();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-amber-50/60 hover:text-amber-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                          <AlertCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Erros e falhas reportados</span>
                          <span className="text-[10px] font-normal text-slate-500">Visualizar relatos e anexos</span>
                        </div>
                      </button>
                    )}

                    {/* Chave api (Exclusivo Administrador) */}
                    {onAbrirChaveApi && (
                      <button
                        id="menu-item-sanduiche-chave-api"
                        onClick={() => {
                          setMenuAberto(false);
                          onAbrirChaveApi();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-amber-50/60 hover:text-amber-900 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <KeyRound className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">Chave api</span>
                          <span className="text-[10px] font-normal text-slate-500">Portal da Transparência (CGU)</span>
                        </div>
                      </button>
                    )}
                  </>
                )}

                <div className="my-1.5 border-t border-slate-100" />

                {/* 5. Grupo: Infos */}
                <div className="px-3 py-1">
                  <span className="text-[11px] font-extrabold tracking-wide text-slate-400">
                    Infos
                  </span>
                </div>

                {/* Informações -> Fontes */}
                <button
                  id="menu-item-sanduiche-fontes"
                  onClick={() => {
                    setMenuAberto(false);
                    onAbrirFontesConsultadas?.();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <Database className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col">
                    <span>Fontes</span>
                    <span className="text-[10px] font-normal text-slate-500">Bases Públicas Oficiais</span>
                  </div>
                </button>

                {/* Informações -> Ajuda */}
                <button
                  id="menu-item-sanduiche-ajuda"
                  onClick={() => {
                    setMenuAberto(false);
                    if (setModuloAtivo) {
                      setModuloAtivo("AJUDA");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                    onAbrirAjuda?.();
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-bold transition cursor-pointer flex items-center gap-2.5 ${
                    moduloAtivo === "AJUDA" 
                      ? "bg-amber-50 text-amber-900 border-l-3 border-amber-600 font-black" 
                      : "text-slate-700 hover:bg-slate-50 hover:text-[#003366]"
                  }`}
                >
                  <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <HelpCircle className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col flex-1">
                    <div className="flex items-center justify-between">
                      <span>Ajuda</span>
                      {moduloAtivo === "AJUDA" && (
                        <span className="text-[9px] font-bold text-amber-800 bg-amber-200 px-1.5 py-0.5 rounded">Ativo</span>
                      )}
                    </div>
                    <span className="text-[10px] font-normal text-slate-500">Tutorial guiado de todos os módulos</span>
                  </div>
                </button>

                {/* Informações -> Reportar falha ou erro */}
                {onAbrirReportarErro && (
                  <button
                    id="menu-item-sanduiche-reportar-erro"
                    onClick={() => {
                      setMenuAberto(false);
                      onAbrirReportarErro();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-900 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <div className="w-6 h-6 rounded-md bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col">
                      <span>Reportar falha ou erro</span>
                      <span className="text-[10px] font-normal text-slate-500">Descrever erro e anexar arquivos</span>
                    </div>
                  </button>
                )}

                {/* Informações -> Sobre o aplicativo */}
                <button
                  id="menu-item-sanduiche-sobre"
                  onClick={() => {
                    setMenuAberto(false);
                    setModalInfoAberto(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#003366] flex items-center gap-2.5 transition cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-blue-50 text-[#003366] flex items-center justify-center shrink-0">
                    <Info className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col">
                    <span>Sobre o aplicativo</span>
                    <span className="text-[10px] font-normal text-slate-500">Informações e créditos</span>
                  </div>
                </button>
              </div>
            )}
          </div>

        </div>
      </header>

      {/* Modal / Janela de Informações do Aplicativo */}
      {modalInfoAberto && (
        <div 
          id="modal-info-backdrop"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setModalInfoAberto(false)}
        >
          <div
            id="modal-info-card"
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho da Janela */}
            <div className="py-3 px-4 sm:px-5 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shadow-inner">
                  <Info className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base tracking-tight text-white">
                    Sobre o Aplicativo
                  </h3>
                </div>
              </div>
              <button
                id="btn-fechar-modal-info"
                onClick={() => setModalInfoAberto(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                title="Fechar janela"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo da Janela com rolagem suave se necessário */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-slate-800">
              {/* Título e Badge */}
              <div className="text-center space-y-1 pb-1">
                <h4 className="text-base sm:text-lg font-black text-[#003366] tracking-tight leading-snug">
                  Execução Orçamentária
                </h4>
                <p className="text-xs sm:text-sm font-semibold text-slate-600">
                  Emendas e MPs de Crédito
                </p>
                <div className="flex items-center justify-center pt-1.5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#8B0000] text-slate-100 border border-rose-200/40 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] filter [text-shadow:_0_1px_2px_#003366]">
                    Versão β
                  </span>
                </div>
              </div>

              {/* Créditos e Desenvolvimento */}
              <div 
                id="container-creditos-modal-info"
                className="pt-3 border-t border-slate-200 w-full flex flex-col items-center justify-center text-center relative group"
                onMouseEnter={() => setHoverCreditos(true)}
                onMouseLeave={() => setHoverCreditos(false)}
              >
                {/* Tooltip flutuante ao passar o mouse sobre o texto ou sobre a estrela vermelha */}
                <div 
                  id="tooltip-creditos-elaboracao"
                  className={`absolute -top-16 z-30 pointer-events-none transition-all duration-200 ease-out transform ${
                    hoverCreditos ? "opacity-100 -translate-y-1 scale-100" : "opacity-0 translate-y-1 scale-95"
                  } group-hover:opacity-100 group-hover:-translate-y-1 group-hover:scale-100`}
                  role="tooltip"
                  aria-hidden={!hoverCreditos}
                >
                  <div className="bg-[#002244] text-white py-2 px-3.5 rounded-xl shadow-2xl border border-slate-600/80 flex flex-col items-center justify-center text-center min-w-[145px] relative">
                    <span className="text-[10px] sm:text-[11px] text-slate-300 font-normal leading-tight">
                      Elaboração:
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-white tracking-wide leading-snug mt-0.5">
                      Danilo Pitarello
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-slate-300 font-medium leading-tight">
                      PT no Senado
                    </span>
                    {/* Seta do tooltip */}
                    <div className="w-2.5 h-2.5 bg-[#002244] border-r border-b border-slate-600/80 transform rotate-45 absolute -bottom-1.5 left-1/2 -translate-x-1/2" />
                  </div>
                </div>

                {/* Texto ajustado */}
                <div 
                  id="texto-creditos-ajustado"
                  className="space-y-0.5 cursor-pointer select-none py-1 px-3 rounded-lg transition-colors hover:bg-slate-50"
                  title={"Elaboração:\nDanilo Pitarello\nPT no Senado"}
                  onMouseEnter={() => setHoverCreditos(true)}
                  onMouseLeave={() => setHoverCreditos(false)}
                >
                  <p className="text-xs text-slate-600 leading-snug">
                    Desenvolvido com Google AI Studio pela
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                    Assessoria Técnica da Liderança do PT no Senado
                  </p>
                </div>

                {/* Estrela vermelha no rodapé da janela */}
                <div 
                  id="estrela-creditos-modal-info"
                  className="pt-2 flex justify-center items-center cursor-pointer transition-transform duration-200 hover:scale-110 p-1"
                  title={"Elaboração:\nDanilo Pitarello\nPT no Senado"}
                  onMouseEnter={() => setHoverCreditos(true)}
                  onMouseLeave={() => setHoverCreditos(false)}
                >
                  <PtStarIcon 
                    className="w-8 h-8 text-[#8B0000] drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
      {/* Modal de Autenticação Google SSO */}
      <GoogleAuthModal
        aberto={modalGoogleAuthAberto}
        onFechar={() => setModalGoogleAuthAberto(false)}
        usuarioAtual={usuarioLogado}
        onLoginSucesso={(u) => setInternalUsuarioLogado(u)}
      />
    </>
  );
};
