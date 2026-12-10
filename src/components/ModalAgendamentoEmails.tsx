import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Mail, 
  Clock, 
  Calendar, 
  Check, 
  X, 
  Plus, 
  Trash2, 
  Edit3, 
  Play, 
  Send, 
  AlertCircle, 
  AlertTriangle,
  CheckCircle2, 
  Loader2, 
  Filter, 
  FileCode, 
  FileSpreadsheet, 
  FileText, 
  Landmark, 
  Users, 
  DollarSign, 
  HelpCircle, 
  Building2, 
  Tag, 
  ShieldCheck,
  RefreshCw,
  Power,
  Server,
  Settings,
  Key,
  Shield,
  Sparkles,
  Sun,
  Moon,
  Sunrise,
  Sunset
} from "lucide-react";
import { 
  AgendamentoRelatorioEmail, 
  FiltrosAgendamentoMp, 
  FiltrosAgendamentoEmendas, 
  FiltrosAgendamentoPln,
  listarAgendamentosDoFirestore, 
  salvarAgendamentoNoFirestore, 
  excluirAgendamentoDoFirestore, 
  alternarStatusAgendamentoNoFirestore, 
  escutarAgendamentosFirestore, 
  executarDisparoAgendamento,
  verificarDuplicidadeAgendamento,
  notificarTokenGmailAoServidor,
  obterStatusSchedulerServidor,
  dispararAgendamentoNoServidor,
  salvarConfigSmtpNoServidor,
  obterConfigSmtpDoServidor,
  testarSmtpNoServidor,
  MENSAGEM_PADRAO_EMAIL
} from "../services/emailSchedulerService";
import { CongressIcon } from "./icons/CongressIcon";
import { obterTokenAcessoGoogle } from "../services/firebaseAuthService";
import { getCachedAccessToken } from "../lib/firebase";
import { UsuarioGoogle, obterUsuarioLogado } from "../utils/googleAuthUtils";

interface ModalAgendamentoEmailsProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioLogado?: UsuarioGoogle | null;
}

const DIAS_SEMANA_NOMES = [
  { id: 0, curto: "Dom", longo: "Domingo" },
  { id: 1, curto: "Seg", longo: "Segunda-feira" },
  { id: 2, curto: "Ter", longo: "Terça-feira" },
  { id: 3, curto: "Qua", longo: "Quarta-feira" },
  { id: 4, curto: "Qui", longo: "Quinta-feira" },
  { id: 5, curto: "Sex", longo: "Sexta-feira" },
  { id: 6, curto: "Sáb", longo: "Sábado" }
];

const HORARIOS_PREDEFINIDOS = [
  { valor: "07:00", rotulo: "07:00", periodo: "Início da Manhã", icone: Sunrise },
  { valor: "08:00", rotulo: "08:00", periodo: "Abertura do Expediente", icone: Sun },
  { valor: "09:00", rotulo: "09:00", periodo: "Início das Sessões", icone: Sun },
  { valor: "12:00", rotulo: "12:00", periodo: "Almoço / Meio-dia", icone: Sun },
  { valor: "14:00", rotulo: "14:00", periodo: "Ordem do Dia", icone: Sun },
  { valor: "18:00", rotulo: "18:00", periodo: "Fim do Expediente", icone: Sunset },
  { valor: "20:00", rotulo: "20:00", periodo: "Fechamento Noturno", icone: Moon }
];

export const ModalAgendamentoEmails: React.FC<ModalAgendamentoEmailsProps> = ({
  aberto,
  onFechar,
  usuarioLogado: propUsuario
}) => {
  const usuario = propUsuario || obterUsuarioLogado();
  const [agendamentos, setAgendamentos] = useState<AgendamentoRelatorioEmail[]>([]);
  const [abaAtiva, setAbaAtiva] = useState<"LISTA" | "FORMULARIO" | "CONFIG_24H">("LISTA");
  const [carregando, setCarregando] = useState<boolean>(false);
  const [disparandoId, setDisparandoId] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [itemParaExcluir, setItemParaExcluir] = useState<AgendamentoRelatorioEmail | null>(null);
  const [excluindo, setExcluindo] = useState<boolean>(false);
  const [gmailAutorizado, setGmailAutorizado] = useState<boolean>(() => !!getCachedAccessToken());
  const [autorizandoGmail, setAutorizandoGmail] = useState<boolean>(false);
  const [idRecemSalvo, setIdRecemSalvo] = useState<string | null>(null);
  const [statusServidor, setStatusServidor] = useState<any>(null);

  // Estados do formulário SMTP (Envio 24/7 autônomo sem navegador)
  const [smtpHost, setSmtpHost] = useState<string>("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState<number>(465);
  const [smtpUser, setSmtpUser] = useState<string>(usuario?.email || "DaniloPitarello@gmail.com");
  const [smtpPass, setSmtpPass] = useState<string>("");
  const [smtpFrom, setSmtpFrom] = useState<string>(usuario?.email || "DaniloPitarello@gmail.com");
  const [testandoSmtp, setTestandoSmtp] = useState<boolean>(false);
  const [salvandoSmtp, setSalvandoSmtp] = useState<boolean>(false);
  const [resultadoTesteSmtp, setResultadoTesteSmtp] = useState<{ sucesso: boolean; mensagem: string } | null>(null);

  const carregarStatusServidor = useCallback(async () => {
    try {
      const st = await obterStatusSchedulerServidor();
      if (st) {
        setStatusServidor(st);
        if (st.autenticacao?.gmailTokenAtivo || st.autenticacao?.smtpConfigurado) {
          setGmailAutorizado(true);
        }
      }
      const smtpCfg = await obterConfigSmtpDoServidor();
      if (smtpCfg && smtpCfg.configurado) {
        if (smtpCfg.host) setSmtpHost(smtpCfg.host);
        if (smtpCfg.port) setSmtpPort(smtpCfg.port);
        if (smtpCfg.user) setSmtpUser(smtpCfg.user);
        if (smtpCfg.from) setSmtpFrom(smtpCfg.from);
      }
    } catch (err) {
      console.warn("Aviso ao carregar status do servidor:", err);
    }
  }, []);

  useEffect(() => {
    if (aberto) {
      setGmailAutorizado(!!getCachedAccessToken());
      carregarStatusServidor();
      const token = getCachedAccessToken();
      if (token) {
        notificarTokenGmailAoServidor(token, usuario?.email);
      }
    }
  }, [aberto, carregarStatusServidor, usuario]);

  const handleAutorizarGmail = async () => {
    setAutorizandoGmail(true);
    setMensagemErro(null);
    setMensagemSucesso(null);
    try {
      const token = await obterTokenAcessoGoogle(true, true);
      if (token) {
        setGmailAutorizado(true);
        await notificarTokenGmailAoServidor(token, usuario?.email);
        await carregarStatusServidor();
        setMensagemSucesso("Autorização da API do Gmail concedida com sucesso! Envios automáticos ativos.");
      } else {
        setMensagemErro("Não foi possível obter o token de autorização do Gmail.");
      }
    } catch (err: any) {
      setMensagemErro(`Falha ao autorizar Gmail: ${err?.message || "Erro desconhecido"}`);
    } finally {
      setAutorizandoGmail(false);
    }
  };

  // Estados do formulário de cadastro / edição
  const [idEdicao, setIdEdicao] = useState<string | null>(null);
  const [titulo, setTitulo] = useState<string>("");
  const [modulo, setModulo] = useState<"mps" | "emendas" | "plns">("mps");
  const [destinatariosTexto, setDestinatariosTexto] = useState<string>("");
  const [horario, setHorario] = useState<string>("08:00");
  const [diasSelecionados, setDiasSelecionados] = useState<number[]>([1, 2, 3, 4, 5]); // Seg a Sex por padrão
  const [ativo, setAtivo] = useState<boolean>(true);
  const [mensagemTexto, setMensagemTexto] = useState<string>(MENSAGEM_PADRAO_EMAIL);

  // Filtros específicos para PLNs
  const [filtroPlnAno, setFiltroPlnAno] = useState<string>("2026");
  const [filtroPlnTipoCredito, setFiltroPlnTipoCredito] = useState<string>("TODOS");
  const [filtroPlnStatus, setFiltroPlnStatus] = useState<string>("TODOS");
  const [filtroPlnOrgao, setFiltroPlnOrgao] = useState<string>("TODOS");
  const [filtroPlnRelator, setFiltroPlnRelator] = useState<string>("TODOS");
  const [filtroPlnBusca, setFiltroPlnBusca] = useState<string>("");

  // Filtros específicos para MPs
  const [filtroMpNumero, setFiltroMpNumero] = useState<string>("TODOS");
  const [filtroMpAno, setFiltroMpAno] = useState<string>("2026");
  const [filtroMpTipoCredito, setFiltroMpTipoCredito] = useState<string>("TODOS");
  const [filtroMpStatus, setFiltroMpStatus] = useState<string>("TODOS");
  const [filtroMpOrgao, setFiltroMpOrgao] = useState<string>("TODOS");
  const [filtroMpRelator, setFiltroMpRelator] = useState<string>("TODOS");
  const [filtroMpBusca, setFiltroMpBusca] = useState<string>("");
  const [filtroMpIncluirReabertas, setFiltroMpIncluirReabertas] = useState<boolean>(true);

  // Filtros específicos para Emendas
  const [filtroEmendasAno, setFiltroEmendasAno] = useState<string>("2026");
  const [filtroEmendasCasas, setFiltroEmendasCasas] = useState<("SENADO" | "CAMARA")[]>(["SENADO", "CAMARA"]);
  const [filtroEmendasTiposAutor, setFiltroEmendasTiposAutor] = useState<("DEPUTADO" | "SENADOR" | "BANCADA" | "COMISSAO")[]>([
    "SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"
  ]);
  const [filtroEmendasTiposEmenda, setFiltroEmendasTiposEmenda] = useState<("RP6" | "RP7" | "RP8")[]>([
    "RP6", "RP7", "RP8"
  ]);
  const [filtroEmendasPartido, setFiltroEmendasPartido] = useState<string>("TODOS");
  const [filtroEmendasAutor, setFiltroEmendasAutor] = useState<string>("TODOS");
  const [filtroEmendasOrgao, setFiltroEmendasOrgao] = useState<string>("TODOS");
  const [filtroEmendasAcao, setFiltroEmendasAcao] = useState<string>("TODAS");
  const [filtroEmendasMunicipio, setFiltroEmendasMunicipio] = useState<string>("TODOS");
  const [filtroEmendasBusca, setFiltroEmendasBusca] = useState<string>("");

  // Carrega e escuta alterações no Firestore
  useEffect(() => {
    if (!aberto) return;
    setCarregando(true);
    const cancelar = escutarAgendamentosFirestore((lista) => {
      setAgendamentos(lista);
      setCarregando(false);
    });

    return () => {
      cancelar();
    };
  }, [aberto]);

  // Limpa mensagens após 5 segundos
  useEffect(() => {
    if (mensagemSucesso || mensagemErro) {
      const timer = setTimeout(() => {
        setMensagemSucesso(null);
        setMensagemErro(null);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [mensagemSucesso, mensagemErro]);

  // Reseta formulário para criação
  const iniciarNovoAgendamento = useCallback(() => {
    setIdEdicao(null);
    setTitulo(modulo === "mps" ? "Relatório Diário de MPs" : modulo === "plns" ? "Relatório de Projetos de Lei (PLN)" : "Relatório Semanal de Emendas");
    setDestinatariosTexto(usuario?.email || "DaniloPitarello@gmail.com");
    setHorario("08:00");
    setDiasSelecionados([1, 2, 3, 4, 5]);
    setAtivo(true);

    // Reseta filtros MPs
    setFiltroMpNumero("TODOS");
    setFiltroMpAno("2026");
    setFiltroMpTipoCredito("TODOS");
    setFiltroMpStatus("TODOS");
    setFiltroMpOrgao("TODOS");
    setFiltroMpRelator("TODOS");
    setFiltroMpBusca("");
    setFiltroMpIncluirReabertas(true);

    // Reseta filtros PLNs
    setFiltroPlnAno("2026");
    setFiltroPlnTipoCredito("TODOS");
    setFiltroPlnStatus("TODOS");
    setFiltroPlnOrgao("TODOS");
    setFiltroPlnRelator("TODOS");
    setFiltroPlnBusca("");

    // Reseta filtros Emendas
    setFiltroEmendasAno("2026");
    setFiltroEmendasCasas(["SENADO", "CAMARA"]);
    setFiltroEmendasTiposAutor(["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"]);
    setFiltroEmendasTiposEmenda(["RP6", "RP7", "RP8"]);
    setFiltroEmendasPartido("TODOS");
    setFiltroEmendasAutor("TODOS");
    setFiltroEmendasOrgao("TODOS");
    setFiltroEmendasAcao("TODAS");
    setFiltroEmendasMunicipio("TODOS");
    setFiltroEmendasBusca("");
    setMensagemTexto(MENSAGEM_PADRAO_EMAIL);

    setAbaAtiva("FORMULARIO");
  }, [modulo, usuario]);

  // Carrega agendamento para edição
  const carregarParaEdicao = (item: AgendamentoRelatorioEmail) => {
    setIdEdicao(item.id);
    setTitulo(item.titulo);
    setModulo(item.modulo);
    setDestinatariosTexto(item.destinatarios.join(", "));
    setHorario(item.horario || "08:00");
    setDiasSelecionados(item.diasSemana || [1, 2, 3, 4, 5]);
    setAtivo(item.ativo);
    setMensagemTexto(item.mensagemTexto || MENSAGEM_PADRAO_EMAIL);

    if (item.modulo === "mps") {
      const f = item.filtros as FiltrosAgendamentoMp;
      setFiltroMpNumero(f.numero || "TODOS");
      setFiltroMpAno(f.ano || "2026");
      setFiltroMpTipoCredito(f.tipoCredito || "TODOS");
      setFiltroMpStatus(f.status || "TODOS");
      setFiltroMpOrgao(f.orgao || "TODOS");
      setFiltroMpRelator(f.relator || "TODOS");
      setFiltroMpBusca(f.busca || "");
      setFiltroMpIncluirReabertas(f.incluirReabertas !== false);
    } else if (item.modulo === "plns") {
      const f = item.filtros as FiltrosAgendamentoPln;
      setFiltroPlnAno(f.ano || "2026");
      setFiltroPlnTipoCredito(f.tipoCredito || "TODOS");
      setFiltroPlnStatus(f.status || "TODOS");
      setFiltroPlnOrgao(f.orgao || "TODOS");
      setFiltroPlnRelator(f.relator || "TODOS");
      setFiltroPlnBusca(f.busca || "");
    } else {
      const f = item.filtros as FiltrosAgendamentoEmendas;
      setFiltroEmendasAno(f.filtroAno || String(f.anoExercicio || "2026"));
      setFiltroEmendasCasas(f.casas || ["SENADO", "CAMARA"]);
      setFiltroEmendasTiposAutor(f.tiposAutor || ["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"]);
      setFiltroEmendasTiposEmenda(f.tiposEmenda || ["RP6", "RP7", "RP8"]);
      setFiltroEmendasPartido(f.partido || "TODOS");
      setFiltroEmendasAutor(f.autor || "TODOS");
      setFiltroEmendasOrgao(f.orgao || "TODOS");
      setFiltroEmendasAcao(f.acao || "TODAS");
      setFiltroEmendasMunicipio(f.municipio || "TODOS");
      setFiltroEmendasBusca(f.busca || "");
    }

    setAbaAtiva("FORMULARIO");
  };

  // Salva no Firestore
  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagemErro(null);

    const dests = destinatariosTexto
      .split(/[,;\n]+/)
      .map(e => e.trim().toLowerCase())
      .filter(e => e.length > 0 && e.includes("@"));

    if (dests.length === 0) {
      setMensagemErro("Por favor, informe ao menos um endereço de e-mail válido para o envio.");
      return;
    }

    if (diasSelecionados.length === 0) {
      setMensagemErro("Selecione ao menos um dia da semana para o agendamento.");
      return;
    }

    if (!horario || !/^\d{2}:\d{2}$/.test(horario)) {
      setMensagemErro("Informe um horário válido no formato HH:mm.");
      return;
    }

    let filtrosFinal: FiltrosAgendamentoMp | FiltrosAgendamentoEmendas | FiltrosAgendamentoPln;

    if (modulo === "mps") {
      filtrosFinal = {
        numero: filtroMpNumero,
        ano: filtroMpAno,
        tipoCredito: filtroMpTipoCredito,
        status: filtroMpStatus,
        orgao: filtroMpOrgao,
        relator: filtroMpRelator,
        busca: filtroMpBusca,
        incluirReabertas: filtroMpIncluirReabertas
      };
    } else if (modulo === "plns") {
      filtrosFinal = {
        ano: filtroPlnAno,
        tipoCredito: filtroPlnTipoCredito,
        status: filtroPlnStatus,
        orgao: filtroPlnOrgao,
        relator: filtroPlnRelator,
        busca: filtroPlnBusca
      };
    } else {
      filtrosFinal = {
        anoExercicio: parseInt(filtroEmendasAno, 10) || 2026,
        filtroAno: filtroEmendasAno,
        casas: filtroEmendasCasas,
        tiposAutor: filtroEmendasTiposAutor,
        tiposEmenda: filtroEmendasTiposEmenda,
        partido: filtroEmendasPartido,
        autor: filtroEmendasAutor,
        orgao: filtroEmendasOrgao,
        acao: filtroEmendasAcao,
        municipio: filtroEmendasMunicipio,
        busca: filtroEmendasBusca
      };
    }

    // 0. Validação de duplicidade em relação aos agendamentos existentes
    const checagem = verificarDuplicidadeAgendamento({
      id: idEdicao || undefined,
      titulo: titulo.trim() || (modulo === "mps" ? "Relatório de MPs" : "Relatório de Emendas"),
      modulo,
      destinatarios: dests,
      diasSemana: diasSelecionados,
      horario,
      filtros: filtrosFinal
    }, agendamentos);

    if (checagem.duplicado) {
      setMensagemErro(`Atenção: Não é possível salvar este agendamento pois foi detectada uma duplicidade com outro já cadastrado!\n\n${checagem.motivo}`);
      return;
    }

    try {
      setCarregando(true);
      const novoId = idEdicao || `agendamento_${modulo}_${Date.now()}`;
      const payloadSalvar: AgendamentoRelatorioEmail = {
        id: novoId,
        titulo: titulo.trim() || (modulo === "mps" ? "Relatório de MPs" : "Relatório de Emendas"),
        modulo,
        destinatarios: dests,
        diasSemana: diasSelecionados,
        horario,
        mensagemTexto: mensagemTexto.trim() || MENSAGEM_PADRAO_EMAIL,
        filtros: filtrosFinal,
        ativo,
        criadoPor: usuario?.email || "DaniloPitarello@gmail.com",
        criadoEm: idEdicao ? (agendamentos.find(a => a.id === idEdicao)?.criadoEm || new Date().toISOString()) : new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        ultimoStatus: idEdicao ? (agendamentos.find(a => a.id === idEdicao)?.ultimoStatus || "pendente") : "pendente"
      };

      await salvarAgendamentoNoFirestore(payloadSalvar);

      // 1. Atualiza imediatamente a lista na interface com o novo agendamento incluído no topo
      setAgendamentos(prev => {
        const filtrada = prev.filter(a => a.id !== novoId);
        return [payloadSalvar, ...filtrada];
      });

      // 2. Destaca visualmente o item recém-salvo
      setIdRecemSalvo(novoId);

      // 3. Reseta e limpa a janela de cadastro para nova utilização
      iniciarNovoAgendamento();

      // 4. Mostra imediatamente a lista de agendamentos com o novo agendamento já incluído
      setAbaAtiva("LISTA");
      setMensagemSucesso(`Agendamento "${payloadSalvar.titulo}" cadastrado com sucesso e incluído na lista! Envio autônomo ativo no servidor 24/7.`);

      // 5. Atualiza telemetria do servidor em background
      carregarStatusServidor();
    } catch (err: any) {
      setMensagemErro(`Erro ao salvar: ${err?.message || "Tente novamente"}`);
    } finally {
      setCarregando(false);
    }
  };

  // Disparo manual imediato de teste (prioriza Servidor 24/7 com fallback inteligente)
  const handleDispararTeste = async (item: AgendamentoRelatorioEmail) => {
    setDisparandoId(item.id);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      let token = getCachedAccessToken() || "";
      const servidorPronto = Boolean(
        statusServidor?.autenticacao?.smtpConfigurado ||
        statusServidor?.autenticacao?.gmailTokenAtivo
      );

      // Se não houver token em cache nem método configurado no servidor, solicita o token IMEDIATAMENTE
      // dentro do gesto de clique do usuário (antes de await de rede) para evitar bloqueio de popup
      if (!token && !servidorPronto) {
        token = (await obterTokenAcessoGoogle(false, true)) || "";
        if (token) {
          setGmailAutorizado(true);
        }
      }

      // 1. Tenta envio prioritário autônomo via Servidor Node.js (enviando o token junto caso exista)
      const resServidor = await dispararAgendamentoNoServidor(item.id, token || undefined, usuario?.email);
      if (resServidor.sucesso) {
        setMensagemSucesso(`Envio pelo Servidor Central realizado com sucesso! ${resServidor.mensagem}`);
        setAgendamentos(prev => prev.map(a => a.id === item.id ? { ...a, ultimoEnvioEm: new Date().toISOString(), ultimoStatus: "sucesso", ultimoErro: "" } : a));
        carregarStatusServidor();
        return;
      }

      // 2. Fallback via cliente caso tenhamos o token
      if (!token) {
        token = (await obterTokenAcessoGoogle(false, true)) || "";
      }
      if (token) {
        setGmailAutorizado(true);
        await notificarTokenGmailAoServidor(token, usuario?.email);

        const resCliente = await executarDisparoAgendamento(item, token, usuario?.email);
        if (resCliente.sucesso) {
          setMensagemSucesso(`Envio realizado com sucesso via cliente Google!`);
          setAgendamentos(prev => prev.map(a => a.id === item.id ? { ...a, ultimoEnvioEm: new Date().toISOString(), ultimoStatus: "sucesso", ultimoErro: "" } : a));
          carregarStatusServidor();
        } else {
          setMensagemErro(resCliente.mensagem);
        }
      } else {
        throw new Error(resServidor.mensagem || "Autorize o Gmail OAuth ou configure a aba Servidor SMTP.");
      }
    } catch (err: any) {
      setMensagemErro(`Falha ao disparar e-mail: ${err?.message || "Erro desconhecido"}`);
    } finally {
      setDisparandoId(null);
    }
  };

  // Teste de conexão SMTP
  const handleTestarSmtp = async () => {
    setTestandoSmtp(true);
    setResultadoTesteSmtp(null);
    setMensagemErro(null);
    try {
      const res = await testarSmtpNoServidor({
        host: smtpHost.trim(),
        port: Number(smtpPort) || 465,
        user: smtpUser.trim(),
        pass: smtpPass.trim()
      });
      setResultadoTesteSmtp(res);
      if (res.sucesso) {
        setMensagemSucesso(res.mensagem);
      } else {
        setMensagemErro(res.mensagem);
      }
    } catch (err: any) {
      setResultadoTesteSmtp({ sucesso: false, mensagem: err.message });
      setMensagemErro(`Falha no teste: ${err.message}`);
    } finally {
      setTestandoSmtp(false);
    }
  };

  // Salvar configuração SMTP
  const handleSalvarSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoSmtp(true);
    setMensagemErro(null);
    try {
      const res = await salvarConfigSmtpNoServidor({
        host: smtpHost.trim(),
        port: Number(smtpPort) || 465,
        user: smtpUser.trim(),
        pass: smtpPass.trim(),
        from: smtpFrom.trim() || smtpUser.trim(),
        ativo: true
      });
      if (res.sucesso) {
        setMensagemSucesso("Configuração SMTP salva com sucesso! Os relatórios serão enviados 24/7 de forma autônoma pelo servidor mesmo com o navegador fechado.");
        carregarStatusServidor();
      } else {
        setMensagemErro(res.mensagem);
      }
    } catch (err: any) {
      setMensagemErro(`Erro ao salvar SMTP: ${err.message}`);
    } finally {
      setSalvandoSmtp(false);
    }
  };

  // Solicitação e confirmação de exclusão customizada in-modal (sem window.confirm)
  const solicitarExclusao = (item: AgendamentoRelatorioEmail) => {
    setMensagemErro(null);
    setMensagemSucesso(null);
    setItemParaExcluir(item);
  };

  const handleConfirmarExclusao = async () => {
    if (!itemParaExcluir) return;
    try {
      setExcluindo(true);
      const { id, titulo: tituloItem } = itemParaExcluir;
      await excluirAgendamentoDoFirestore(id);
      setAgendamentos(prev => prev.filter(a => a.id !== id));
      setMensagemSucesso(`Agendamento "${tituloItem}" excluído com sucesso.`);
      setItemParaExcluir(null);
    } catch (err: any) {
      setMensagemErro(`Erro ao excluir agendamento: ${err?.message || "Erro desconhecido"}`);
    } finally {
      setExcluindo(false);
    }
  };

  const handleCancelarExclusao = () => {
    setItemParaExcluir(null);
  };

  // Alternar Ativo/Inativo
  const handleToggleAtivo = async (id: string, estadoAtual: boolean) => {
    try {
      await alternarStatusAgendamentoNoFirestore(id, !estadoAtual);
    } catch (err: any) {
      setMensagemErro(`Erro ao alterar status: ${err?.message || "Erro desconhecido"}`);
    }
  };

  // Helpers de seleção de dias
  const toggleDia = (diaId: number) => {
    setDiasSelecionados(prev => 
      prev.includes(diaId) ? prev.filter(d => d !== diaId) : [...prev, diaId].sort()
    );
  };

  const selecionarDiasUteis = () => setDiasSelecionados([1, 2, 3, 4, 5]);
  const selecionarTodosDias = () => setDiasSelecionados([0, 1, 2, 3, 4, 5, 6]);

  // Helpers do Seletor Visual de Horário Amigável
  const partesHorario = useMemo(() => {
    const [hStr, mStr] = (horario || "08:00").split(":");
    const h = parseInt(hStr || "8", 10);
    const m = parseInt(mStr || "0", 10);
    return {
      hora: isNaN(h) ? 8 : Math.max(0, Math.min(23, h)),
      minuto: isNaN(m) ? 0 : Math.max(0, Math.min(59, m))
    };
  }, [horario]);

  const atualizarHorario = (novaHora: number, novoMinuto: number) => {
    const hNorm = Math.max(0, Math.min(23, novaHora));
    const mNorm = Math.max(0, Math.min(59, novoMinuto));
    const hFormat = String(hNorm).padStart(2, "0");
    const mFormat = String(mNorm).padStart(2, "0");
    setHorario(`${hFormat}:${mFormat}`);
  };

  const ajustarHoras = (delta: number) => {
    let nova = partesHorario.hora + delta;
    if (nova < 0) nova = 23;
    if (nova > 23) nova = 0;
    atualizarHorario(nova, partesHorario.minuto);
  };

  const ajustarMinutos = (delta: number) => {
    let novo = partesHorario.minuto + delta;
    if (novo < 0) novo = 55;
    if (novo > 55) novo = 0;
    atualizarHorario(partesHorario.hora, novo);
  };

  const periodoDoDia = useMemo(() => {
    const h = partesHorario.hora;
    if (h >= 6 && h < 12) return { nome: "Manhã", icone: Sunrise, cor: "text-amber-600 bg-amber-50 border-amber-200" };
    if (h >= 12 && h < 18) return { nome: "Tarde", icone: Sun, cor: "text-sky-600 bg-sky-50 border-sky-200" };
    if (h >= 18 && h <= 23) return { nome: "Noite", icone: Sunset, cor: "text-indigo-600 bg-indigo-50 border-indigo-200" };
    return { nome: "Madrugada", icone: Moon, cor: "text-purple-600 bg-purple-50 border-purple-200" };
  }, [partesHorario.hora]);

  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800 relative"
        role="dialog"
        aria-labelledby="modal-agendamento-emails-titulo"
      >
        {/* Modal de Confirmação de Exclusão (In-Modal seguro para sandbox iframe) */}
        {itemParaExcluir && (
          <div className="absolute inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 text-slate-800 animate-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Confirmar Exclusão de Agendamento
                  </h3>
                  <p className="text-xs text-slate-600">
                    Deseja realmente remover o agendamento <strong className="text-slate-900 font-bold">"{itemParaExcluir.titulo}"</strong>?
                  </p>
                  <div className="mt-2 text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-600 space-y-0.5">
                    <div><strong>Módulo:</strong> {itemParaExcluir.modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares"}</div>
                    <div><strong>Horário:</strong> {itemParaExcluir.horario} (Brasília)</div>
                    <div className="truncate"><strong>Destinatários:</strong> {itemParaExcluir.destinatarios.join(", ")}</div>
                  </div>
                  <p className="text-[11px] text-rose-600 font-medium pt-1">
                    Esta ação removerá o envio automático de forma permanente da nuvem e do dispositivo.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCancelarExclusao}
                  disabled={excluindo}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmarExclusao}
                  disabled={excluindo}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {excluindo ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Excluindo...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir Definitivamente</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Cabeçalho do Modal */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#003366] to-[#002244] text-white flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white border border-white/20">
              <Mail className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 id="modal-agendamento-emails-titulo" className="text-sm font-extrabold tracking-tight flex items-center gap-2">
                Agendamento de Relatórios por E-mail
                <span className="text-[10px] font-bold bg-blue-500/30 text-blue-200 px-2 py-0.5 rounded-full border border-blue-400/30">
                  Gmail API
                </span>
              </h2>
            </div>
          </div>
          <button
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas e Barra de Controle */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-center gap-3 shrink-0">
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              onClick={() => setAbaAtiva("LISTA")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                abaAtiva === "LISTA"
                  ? "bg-[#003366] text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Agendamentos</span>
              {agendamentos.length > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                  abaAtiva === "LISTA" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                }`}>
                  {agendamentos.length}
                </span>
              )}
            </button>
            <button
              onClick={iniciarNovoAgendamento}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                abaAtiva === "FORMULARIO" && !idEdicao
                  ? "bg-[#003366] text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo</span>
            </button>
            <button
              onClick={() => {
                setAbaAtiva("CONFIG_24H");
                carregarStatusServidor();
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                abaAtiva === "CONFIG_24H"
                  ? "bg-[#003366] text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              <Server className="w-3.5 h-3.5 text-blue-600" />
              <span>Servidor</span>
              {statusServidor?.autenticacao?.smtpConfigurado && (
                <span className="w-2 h-2 rounded-full bg-emerald-500" title="SMTP Configurado"></span>
              )}
            </button>

            {/* Botão Gmail */}
            {gmailAutorizado ? (
              <span className="px-3 py-1 bg-emerald-50 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-300 flex items-center gap-1.5 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Gmail (Ativo)</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleAutorizarGmail}
                disabled={autorizandoGmail}
                className="px-3.5 py-1.5 bg-red-800 hover:bg-red-900 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                title="Clique para conceder autorização de envio de e-mails via Gmail API"
              >
                {autorizandoGmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>Gmail</span>
              </button>
            )}
          </div>
        </div>

        {/* Banner de aviso se nem o Gmail OAuth nem o SMTP estiverem ativos */}
        {statusServidor && !gmailAutorizado && !statusServidor?.autenticacao?.smtpConfigurado && !statusServidor?.autenticacao?.gmailTokenAtivo && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Conexão de Envio:</strong> Autorize o <strong>Gmail OAuth</strong> para esta sessão ou configure a aba <strong>Servidor (SMTP)</strong> para envios autônomos 24/7.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAbaAtiva("CONFIG_24H")}
                className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded text-xs transition cursor-pointer"
              >
                Configurar SMTP
              </button>
              <button
                type="button"
                onClick={handleAutorizarGmail}
                disabled={autorizandoGmail}
                className="px-3 py-1 bg-[#003366] hover:bg-[#002244] text-white font-bold rounded text-xs transition cursor-pointer"
              >
                {autorizandoGmail ? "Autorizando..." : "Autorizar Gmail"}
              </button>
            </div>
          </div>
        )}

        {/* Feedback de Avisos e Erros */}
        <AnimatePresence>
          {mensagemSucesso && (
            <motion.div 
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{mensagemSucesso}</span>
              </div>
              <button onClick={() => setMensagemSucesso(null)} className="text-emerald-700 hover:text-emerald-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}

          {mensagemErro && (
            <motion.div 
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-xs font-semibold flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{mensagemErro}</span>
              </div>
              <button onClick={() => setMensagemErro(null)} className="text-rose-700 hover:text-rose-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Conteúdo com Scroll */}
        <div className="flex-1 overflow-y-auto p-5">
          {abaAtiva === "LISTA" ? (
            /* =========================================================================
               ABA 1: LISTAGEM DOS AGENDAMENTOS CADASTRADOS
               ========================================================================= */
            <div className="space-y-3">
              {agendamentos.length === 0 ? (
                <div className="text-center py-12 px-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <div className="w-12 h-12 rounded-full bg-blue-50 text-[#003366] flex items-center justify-center mx-auto mb-3">
                    <Mail className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800">Nenhum agendamento de e-mail cadastrado</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                    Cadastre regras periódicas para que o sistema gere e envie relatórios HTML filtrados de Medidas Provisórias ou Emendas automaticamente.
                  </p>
                  <button
                    onClick={iniciarNovoAgendamento}
                    className="px-4 py-2 bg-[#003366] text-white text-xs font-bold rounded-lg hover:bg-[#002244] transition flex items-center gap-1.5 mx-auto cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Cadastrar Primeiro Agendamento</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {agendamentos.map((item) => {
                    const diasTexto = item.diasSemana.length === 7 
                      ? "Todos os dias"
                      : item.diasSemana.length === 5 && !item.diasSemana.includes(0) && !item.diasSemana.includes(6)
                      ? "Dias úteis (Seg a Sex)"
                      : item.diasSemana.map(d => DIAS_SEMANA_NOMES.find(n => n.id === d)?.curto).join(", ");

                    const isRecemSalvo = item.id === idRecemSalvo;

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-xl border transition flex flex-col md:flex-row md:items-center justify-between gap-3 relative ${
                          isRecemSalvo
                            ? "bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-300/40 shadow-xs animate-in zoom-in-95 duration-200"
                            : item.ativo 
                            ? "bg-white border-slate-200 hover:border-blue-300 shadow-2xs" 
                            : "bg-slate-50/80 border-slate-200/60 opacity-75"
                        }`}
                      >
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isRecemSalvo && (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white flex items-center gap-1 shadow-2xs">
                                <Sparkles className="w-3 h-3" />
                                Novo
                              </span>
                            )}
                            <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                              item.modulo === "mps" 
                                ? "bg-blue-100 text-[#003366]" 
                                : "bg-emerald-100 text-emerald-800"
                            }`}>
                              {item.modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares"}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                              item.ativo 
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                                : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${item.ativo ? "bg-emerald-500" : "bg-slate-400"}`}></span>
                              {item.ativo ? "Ativo" : "Pausado"}
                            </span>
                            <h4 className="text-xs font-bold text-slate-900 truncate">
                              {item.titulo}
                            </h4>
                          </div>

                          {/* Destinatários */}
                          <div className="flex items-center gap-1.5 text-xs text-slate-600 flex-wrap">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-semibold text-slate-700">Para:</span>
                            {item.destinatarios.map((email, idx) => (
                              <span key={idx} className="bg-slate-100 text-slate-700 text-[11px] px-1.5 py-0.2 rounded border border-slate-200">
                                {email}
                              </span>
                            ))}
                          </div>

                          {/* Horário e Dias */}
                          <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-blue-600" />
                              <span className="font-bold text-slate-800">{item.horario}</span>
                              <span className="text-[10px] text-slate-400">(Brasília)</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-blue-600" />
                              <span>{diasTexto}</span>
                            </div>
                            {item.ultimoEnvioEm && (
                              <div className="text-[10px] text-slate-400">
                                Último envio: {new Date(item.ultimoEnvioEm).toLocaleString("pt-BR")}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Botões de Ação */}
                        <div className="flex items-center gap-1.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 justify-end">
                          {/* Botão de Disparo Manual de Teste */}
                          <button
                            onClick={() => handleDispararTeste(item)}
                            disabled={disparandoId === item.id}
                            className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003366] text-xs font-bold rounded-lg border border-blue-200 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            title="Disparar relatório agora para os e-mails configurados como teste"
                          >
                            {disparandoId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#003366]" />
                            ) : (
                              <Send className="w-3.5 h-3.5 text-[#003366]" />
                            )}
                            <span>{disparandoId === item.id ? "Enviando..." : "Testar Agora"}</span>
                          </button>

                          {/* Botão Editar */}
                          <button
                            onClick={() => carregarParaEdicao(item)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer"
                            title="Editar parâmetros e filtros deste agendamento"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Toggle Ativo/Pausado */}
                          <button
                            onClick={() => handleToggleAtivo(item.id, item.ativo)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              item.ativo 
                                ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700" 
                                : "bg-slate-100 hover:bg-slate-200 text-slate-500"
                            }`}
                            title={item.ativo ? "Pausar envio automático" : "Reativar envio automático"}
                          >
                            <Power className="w-4 h-4" />
                          </button>

                          {/* Botão Excluir */}
                          <button
                            onClick={() => solicitarExclusao(item)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition cursor-pointer"
                            title="Excluir este agendamento"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : abaAtiva === "FORMULARIO" ? (
            /* =========================================================================
               ABA 2: FORMULÁRIO DE CADASTRO E EDIÇÃO COM GRADE DE FILTROS REPLICADA
               ========================================================================= */
            <form onSubmit={handleSalvar} className="space-y-4">
              {/* Seção 1: Identificação e Módulo */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-blue-600" />
                    <span>Identificação e Módulo de Consulta</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ativo}
                        onChange={(e) => setAtivo(e.target.checked)}
                        className="rounded text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Agendamento Ativo</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Título do Envio / Identificador
                    </label>
                    <input
                      type="text"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      placeholder="Ex: Relatório Diário de MPs 2026 - Liderança do PT"
                      required
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Módulo da Base
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setModulo("mps")}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center justify-center gap-1 ${
                          modulo === "mps"
                            ? "bg-[#003366] text-white border-[#003366] shadow-2xs"
                            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>MPs</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModulo("emendas")}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center justify-center gap-1 ${
                          modulo === "emendas"
                            ? "bg-[#003366] text-white border-[#003366] shadow-2xs"
                            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Emendas</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModulo("plns")}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center justify-center gap-1 ${
                          modulo === "plns"
                            ? "bg-[#003366] text-white border-[#003366] shadow-2xs"
                            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <CongressIcon className="w-3.5 h-3.5" />
                        <span>PLNs</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Destinatários */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">
                      E-mails dos Destinatários (separados por vírgula ou ponto-e-vírgula)
                    </label>
                    {usuario?.email && (
                      <button
                        type="button"
                        onClick={() => {
                          const atual = destinatariosTexto.trim();
                          if (!atual) {
                            setDestinatariosTexto(usuario.email);
                          } else if (!atual.toLowerCase().includes(usuario.email.toLowerCase())) {
                            setDestinatariosTexto(`${atual}, ${usuario.email}`);
                          }
                        }}
                        className="text-[10px] font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        + Inserir meu e-mail ({usuario.email})
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={destinatariosTexto}
                    onChange={(e) => setDestinatariosTexto(e.target.value)}
                    placeholder="ex: lideranca@senado.leg.br, assessor@senado.leg.br"
                    required
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                  <span className="text-[10px] text-slate-500">
                    O relatório HTML será anexado diretamente ao e-mail enviado via Gmail API.
                  </span>
                </div>
              </div>

              {/* Seção 2: Programação de Horários e Dias da Semana */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Programação de Disparo Automático</span>
                </h3>

                {/* Seletor Visual e Amigável de Horário */}
                <div className="space-y-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => ajustarHoras(-1)}
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer"
                        >
                          -
                        </button>
                        <div className="w-12 h-10 bg-[#003366] text-white font-mono text-lg font-black rounded-lg flex items-center justify-center shadow-xs">
                          {String(partesHorario.hora).padStart(2, "0")}
                        </div>
                        <button
                          type="button"
                          onClick={() => ajustarHoras(1)}
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="font-mono font-black text-slate-400 text-lg">:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => ajustarMinutos(-5)}
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer"
                        >
                          -
                        </button>
                        <div className="w-12 h-10 bg-[#003366] text-white font-mono text-lg font-black rounded-lg flex items-center justify-center shadow-xs">
                          {String(partesHorario.minuto).padStart(2, "0")}
                        </div>
                        <button
                          type="button"
                          onClick={() => ajustarMinutos(5)}
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <div className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 ${periodoDoDia.cor}`}>
                        <periodoDoDia.icone className="w-3 h-3" />
                        <span>{periodoDoDia.nome}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      {HORARIOS_PREDEFINIDOS.slice(0, 5).map((h) => (
                        <button
                          key={h.valor}
                          type="button"
                          onClick={() => setHorario(h.valor)}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold transition cursor-pointer border ${
                            horario === h.valor
                              ? "bg-[#003366] text-white border-[#003366]"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {h.rotulo}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                  <div className="md:col-span-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-700">
                        Dias da Semana para Disparo
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={selecionarDiasUteis}
                          className="text-[10px] text-blue-700 hover:underline font-semibold cursor-pointer"
                        >
                          Dias úteis
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={selecionarTodosDias}
                          className="text-[10px] text-blue-700 hover:underline font-semibold cursor-pointer"
                        >
                          Todos os dias
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {DIAS_SEMANA_NOMES.map((d) => {
                        const sel = diasSelecionados.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => toggleDia(d.id)}
                            className={`py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer text-center ${
                              sel
                                ? "bg-[#003366] text-white border-[#003366] shadow-2xs"
                                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                            }`}
                            title={d.longo}
                          >
                            {d.curto}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

              {/* Seção 2.5: Mensagem de Texto do E-mail */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>Mensagem de Texto do E-mail (Corpo da Mensagem)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMensagemTexto(MENSAGEM_PADRAO_EMAIL)}
                    className="text-[10.5px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1 hover:underline cursor-pointer"
                    title="Restaurar o modelo padrão institucional da mensagem"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Restaurar mensagem padrão</span>
                  </button>
                </div>
                <textarea
                  value={mensagemTexto}
                  onChange={(e) => setMensagemTexto(e.target.value)}
                  rows={6}
                  placeholder="Escreva a mensagem personalizada que acompanhará o relatório..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366] font-sans leading-relaxed resize-y text-slate-800"
                />
                <div className="flex items-center justify-end text-[10.5px] text-slate-400">
                  <span>{mensagemTexto.length} caracteres</span>
                </div>
              </div>

              {/* Seção 3: Grade de Filtros Replicada (MPs ou Emendas) */}
              <div className="p-3.5 bg-blue-50/40 rounded-xl border border-blue-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#003366] flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-blue-700" />
                    <span>Filtros Replicados da Consulta ({modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares"})</span>
                  </h3>
                </div>

                {modulo === "mps" ? (
                  /* Grade de Filtros de MPs */
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {/* Ano */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Ano da MP</label>
                      <select
                        value={filtroMpAno}
                        onChange={(e) => setFiltroMpAno(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      >
                        <option value="2026">2026 (Ano Corrente)</option>
                        <option value="2025">2025</option>
                        <option value="2024">2024</option>
                        <option value="2023">2023</option>
                        <option value="TODOS">Todos os Anos</option>
                      </select>
                    </div>

                    {/* Situação / Status */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Situação Legislativa</label>
                      <select
                        value={filtroMpStatus}
                        onChange={(e) => setFiltroMpStatus(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      >
                        <option value="TODOS">Todas as Situações</option>
                        <option value="TRAMITANDO">Tramitando (Em Tramitação)</option>
                        <option value="CONVERTIDA">Convertida em Lei</option>
                        <option value="REJEITADA">Rejeitada / Prejudicada</option>
                        <option value="ENCERRADA">Encerrada / Perda de Eficácia</option>
                      </select>
                    </div>

                    {/* Tipo de Crédito */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Tipo de Crédito</label>
                      <select
                        value={filtroMpTipoCredito}
                        onChange={(e) => setFiltroMpTipoCredito(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      >
                        <option value="TODOS">Todos os Créditos</option>
                        <option value="EXTRAORDINARIO">Crédito Extraordinário</option>
                        <option value="ESPECIAL">Crédito Especial</option>
                        <option value="SUPLEMENTAR">Crédito Suplementar</option>
                      </select>
                    </div>

                    {/* Número da MP */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Número da MP</label>
                      <input
                        type="text"
                        value={filtroMpNumero === "TODOS" ? "" : filtroMpNumero}
                        onChange={(e) => setFiltroMpNumero(e.target.value ? e.target.value : "TODOS")}
                        placeholder="Ex: 1215 ou TODOS"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      />
                    </div>

                    {/* Órgão */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Órgão Solicitante</label>
                      <input
                        type="text"
                        value={filtroMpOrgao === "TODOS" ? "" : filtroMpOrgao}
                        onChange={(e) => setFiltroMpOrgao(e.target.value ? e.target.value : "TODOS")}
                        placeholder="Ex: Ministério da Saúde ou TODOS"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      />
                    </div>

                    {/* Relator */}
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Relator(a)</label>
                      <input
                        type="text"
                        value={filtroMpRelator === "TODOS" ? "" : filtroMpRelator}
                        onChange={(e) => setFiltroMpRelator(e.target.value ? e.target.value : "TODOS")}
                        placeholder="Nome do relator ou TODOS"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      />
                    </div>

                    {/* Busca por Palavras */}
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[10.5px] font-bold text-slate-700">Busca por Palavras-chave / Ementa</label>
                      <input
                        type="text"
                        value={filtroMpBusca}
                        onChange={(e) => setFiltroMpBusca(e.target.value)}
                        placeholder="Ex: calamidade, defesa civil, saúde..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                      />
                    </div>

                    {/* Reabertas */}
                    <div className="sm:col-span-2 md:col-span-4 pt-1 flex items-center">
                      <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={filtroMpIncluirReabertas}
                          onChange={(e) => setFiltroMpIncluirReabertas(e.target.checked)}
                          className="rounded text-[#003366] focus:ring-[#003366]"
                        />
                        <span>Incluir Medidas Provisórias Reabertas (Art. 167, § 2º da CF)</span>
                      </label>
                    </div>
                  </div>
                ) : (
                  /* Grade de Filtros de Emendas */
                  <div className="space-y-3">
                    {/* Caixas de seleção rápidas: Casas, Tipos de Autor, Tipos de Emenda */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {/* Casas Legislativas */}
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1.5">
                        <span className="text-[10.5px] font-bold text-slate-700 block">Casas Legislativas</span>
                        <div className="flex items-center gap-3">
                          <label className="text-xs text-slate-700 flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={filtroEmendasCasas.includes("SENADO")}
                              onChange={(e) => {
                                setFiltroEmendasCasas(prev => e.target.checked ? [...prev, "SENADO"] : prev.filter(c => c !== "SENADO"));
                              }}
                              className="rounded text-[#003366]"
                            />
                            <span>Senado</span>
                          </label>
                          <label className="text-xs text-slate-700 flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={filtroEmendasCasas.includes("CAMARA")}
                              onChange={(e) => {
                                setFiltroEmendasCasas(prev => e.target.checked ? [...prev, "CAMARA"] : prev.filter(c => c !== "CAMARA"));
                              }}
                              className="rounded text-[#003366]"
                            />
                            <span>Câmara</span>
                          </label>
                        </div>
                      </div>

                      {/* Tipos de Autor */}
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1.5">
                        <span className="text-[10.5px] font-bold text-slate-700 block">Tipos de Autor</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(["SENADOR", "DEPUTADO", "BANCADA", "COMISSAO"] as const).map(tipo => (
                            <label key={tipo} className="text-[11px] text-slate-700 flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={filtroEmendasTiposAutor.includes(tipo)}
                                onChange={(e) => {
                                  setFiltroEmendasTiposAutor(prev => 
                                    e.target.checked ? [...prev, tipo] : prev.filter(t => t !== tipo)
                                  );
                                }}
                                className="rounded text-[#003366]"
                              />
                              <span>{tipo === "SENADOR" ? "Senadores" : tipo === "DEPUTADO" ? "Deputados" : tipo === "BANCADA" ? "Bancadas" : "Comissões"}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Tipos de Emenda */}
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1.5">
                        <span className="text-[10.5px] font-bold text-slate-700 block">Tipos de Emenda (RP)</span>
                        <div className="flex items-center gap-2 flex-wrap">
                          {(["RP6", "RP7", "RP8"] as const).map(rp => (
                            <label key={rp} className="text-xs text-slate-700 flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={filtroEmendasTiposEmenda.includes(rp)}
                                onChange={(e) => {
                                  setFiltroEmendasTiposEmenda(prev => 
                                    e.target.checked ? [...prev, rp] : prev.filter(r => r !== rp)
                                  );
                                }}
                                className="rounded text-[#003366]"
                              />
                              <span>{rp === "RP6" ? "Individual (RP6)" : rp === "RP7" ? "Bancada (RP7)" : "Comissão (RP8)"}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Linha de parâmetros textuais e ano */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-bold text-slate-700">Ano do Exercício</label>
                        <select
                          value={filtroEmendasAno}
                          onChange={(e) => setFiltroEmendasAno(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                        >
                          <option value="2026">2026</option>
                          <option value="2025">2025</option>
                          <option value="2024">2024</option>
                          <option value="TODOS">Todos os Anos</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-bold text-slate-700">Partido</label>
                        <input
                          type="text"
                          value={filtroEmendasPartido === "TODOS" ? "" : filtroEmendasPartido}
                          onChange={(e) => setFiltroEmendasPartido(e.target.value ? e.target.value : "TODOS")}
                          placeholder="Ex: PT, PL, PSD ou TODOS"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-bold text-slate-700">Autor / Parlamentar</label>
                        <input
                          type="text"
                          value={filtroEmendasAutor === "TODOS" ? "" : filtroEmendasAutor}
                          onChange={(e) => setFiltroEmendasAutor(e.target.value ? e.target.value : "TODOS")}
                          placeholder="Nome do parlamentar ou TODOS"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-bold text-slate-700">Órgão Executor</label>
                        <input
                          type="text"
                          value={filtroEmendasOrgao === "TODOS" ? "" : filtroEmendasOrgao}
                          onChange={(e) => setFiltroEmendasOrgao(e.target.value ? e.target.value : "TODOS")}
                          placeholder="Ex: Ministério da Saúde ou TODOS"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Botões do Rodapé do Formulário */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAbaAtiva("LISTA")}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  Voltar para Lista
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={carregando}
                    className="px-5 py-2 bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {carregando ? (
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <Check className="w-4 h-4 text-white" />
                    )}
                    <span>{idEdicao ? "Atualizar Agendamento" : "Salvar Agendamento"}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* =========================================================================
               ABA 3: CONFIGURAÇÃO DE ENVIO 24/7 (SMTP / SENHA DE APP / SERVIDOR CENTRAL)
               ========================================================================= */
            <div className="space-y-4">
              {/* Card Explicativo Principal */}
              <div className="p-4 bg-gradient-to-r from-slate-900 to-[#002244] text-white rounded-xl shadow-xs border border-slate-700 space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <Server className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      Envio Autônomo 24 Horas por Dia (Execução no Servidor)
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        24/7 Ativo
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Garante que os relatórios sejam enviados pontualmente nos dias e horários marcados, <strong>mesmo com o aplicativo fechado, computador desligado ou administrador desconectado</strong>.
                    </p>
                  </div>
                </div>

                {statusServidor && (
                  <div className="mt-3 pt-3 border-t border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                      <span className="text-slate-400 block text-[10px]">Hora Oficial Brasília:</span>
                      <strong className="text-white font-mono">{statusServidor.horarioAtualBrasilia || "--:--"}</strong>
                    </div>
                    <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                      <span className="text-slate-400 block text-[10px]">Total Agendamentos:</span>
                      <strong className="text-white">{statusServidor.totalAgendamentos || agendamentos.length}</strong> ({statusServidor.totalAtivos || agendamentos.filter(a => a.ativo).length} ativos)
                    </div>
                    <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                      <span className="text-slate-400 block text-[10px]">Método Recomendado:</span>
                      <strong className={statusServidor.autenticacao?.smtpConfigurado ? "text-emerald-400" : "text-amber-300"}>
                        {statusServidor.autenticacao?.smtpConfigurado ? "SMTP 24/7 Ativo" : (statusServidor.autenticacao?.gmailTokenAtivo ? "Gmail OAuth Ativo" : "Pendente")}
                      </strong>
                    </div>
                    <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                      <span className="text-slate-400 block text-[10px]">Próximo Envio:</span>
                      <strong className="text-white truncate block">
                        {statusServidor.proximoAgendamento ? `${statusServidor.proximoAgendamento.horario} (${statusServidor.proximoAgendamento.titulo})` : "Nenhum ativo"}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Formulário de Configuração SMTP */}
              <form onSubmit={handleSalvarSmtp} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-blue-600" />
                    <span>Credenciais de Conexão SMTP / Senha de App Google</span>
                  </h4>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Servidor Institucional ou Gmail
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Servidor SMTP (Host)
                    </label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com ou smtp.senado.leg.br"
                      required
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Porta SMTP
                    </label>
                    <select
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    >
                      <option value={465}>465 (SSL / Seguro - Recomendado)</option>
                      <option value={587}>587 (TLS / STARTTLS)</option>
                      <option value={25}>25 (Padrão)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Usuário / E-mail de Envio (Administrador)
                    </label>
                    <input
                      type="email"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="ex: DaniloPitarello@gmail.com"
                      required
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                      <span>Senha de App do Google (16 caracteres)</span>
                      <span className="text-[10px] text-blue-600 font-normal">Armazenada com segurança</span>
                    </label>
                    <input
                      type="password"
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                      placeholder="•••• •••• •••• •••• (Senha de App de 16 letras)"
                      required
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">
                    Remetente Exibido (From)
                  </label>
                  <input
                    type="text"
                    value={smtpFrom}
                    onChange={(e) => setSmtpFrom(e.target.value)}
                    placeholder="PT no Senado Federal <DaniloPitarello@gmail.com>"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                  <p className="text-[10.5px] text-slate-500">
                    Nome que os destinatários verão na caixa de entrada ao receber os relatórios anexos.
                  </p>
                </div>

                {/* Feedback do Teste */}
                {resultadoTesteSmtp && (
                  <div className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                    resultadoTesteSmtp.sucesso ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}>
                    {resultadoTesteSmtp.sucesso ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    <span>{resultadoTesteSmtp.mensagem}</span>
                  </div>
                )}

                {/* Ações */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={handleTestarSmtp}
                    disabled={testandoSmtp || !smtpHost || !smtpUser || !smtpPass}
                    className="px-3.5 py-1.5 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold rounded-lg border border-slate-300 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {testandoSmtp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-blue-600" />}
                    <span>{testandoSmtp ? "Testando Conexão..." : "Testar Conexão SMTP"}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAbaAtiva("LISTA")}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      disabled={salvandoSmtp || !smtpHost || !smtpUser || !smtpPass}
                      className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {salvandoSmtp ? <Loader2 className="w-3.5 h-3.5 animate-spin text-white" /> : <Check className="w-3.5 h-3.5 text-white" />}
                      <span>Salvar Configuração 24/7</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Guia Passo a Passo: Como Obter a Senha de App do Google */}
              <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-200 text-slate-700 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-[#003366]">
                  <HelpCircle className="w-4 h-4 text-blue-700" />
                  <span>Como gerar a Senha de App no Google (Gmail) para envios contínuos:</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1">
                  <li>Acesse sua conta Google em <strong className="text-slate-900">myaccount.google.com/security</strong>.</li>
                  <li>Na seção <em>"Como você faz login no Google"</em>, verifique se a <strong>Verificação em duas etapas</strong> está ativada.</li>
                  <li>Clique em <strong>Senhas de app</strong> (ou digite "Senhas de app" na barra de busca superior do Google).</li>
                  <li>No campo <em>Nome do app</em>, digite <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 font-mono text-[11px] text-blue-900 font-bold">PT Senado Relatórios</code> e clique em <strong>Criar</strong>.</li>
                  <li>O Google exibirá uma senha de <strong>16 caracteres</strong> (ex: <code className="font-mono text-slate-900">abcd efgh ijkl mnop</code>). Copie esse código e cole no campo <em>Senha de App do Google</em> acima.</li>
                  <li>Clique em <strong>Testar Conexão SMTP</strong> e depois em <strong>Salvar Configuração 24/7</strong>.</li>
                </ol>
                <div className="pt-1 text-[11px] text-blue-800 font-medium">
                  ✔️ Concluído este passo, o servidor central executará todos os seus agendamentos no horário exato todos os dias, de forma 100% autônoma e à prova de falhas.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé Informativo */}
        <div className="px-5 py-2.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
            <span>Envios assinados e autorizados via Google Workspace (Gmail API)</span>
          </div>
          <div className="text-right">
            <span>Fuso horário: Horário de Brasília (BRT / UTC-3)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
