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
  Send, 
  AlertCircle, 
  AlertTriangle,
  CheckCircle2, 
  Loader2, 
  Filter, 
  FileText, 
  Landmark,
  DollarSign, 
  RefreshCw,
  Power,
  Server,
  Key,
  ShieldCheck,
  ArrowLeft,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Sparkles,
  Tag
} from "lucide-react";
import { 
  AgendamentoRelatorioEmail, 
  FormatoAnexo,
  FiltrosAgendamentoMp, 
  FiltrosAgendamentoEmendas, 
  FiltrosAgendamentoPln, 
  listarAgendamentosDoFirestore, 
  salvarAgendamentoNoFirestore, 
  excluirAgendamentoDoFirestore, 
  alternarStatusAgendamentoNoFirestore, 
  escutarAgendamentosFirestore, 
  verificarDuplicidadeAgendamento,
  notificarTokenGmailAoServidor,
  obterStatusSchedulerServidor,
  dispararAgendamentoNoServidor,
  salvarConfigSmtpNoServidor,
  obterConfigSmtpDoServidor,
  testarSmtpNoServidor,
  executarDisparoAgendamento,
  MENSAGEM_PADRAO_EMAIL
} from "../services/emailSchedulerService";
import { obterTokenAcessoGoogle } from "../services/firebaseAuthService";
import { getCachedAccessToken } from "../lib/firebase";
import { UsuarioGoogle, obterUsuarioLogado } from "../utils/googleAuthUtils";

interface PaginaAgendamentoEmailsProps {
  onVoltar: () => void;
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
  { valor: "07:00", rotulo: "07:00", periodo: "Manhã", icone: Sunrise },
  { valor: "08:00", rotulo: "08:00", periodo: "Expediente", icone: Sun },
  { valor: "09:00", rotulo: "09:00", periodo: "Sessões", icone: Sun },
  { valor: "12:00", rotulo: "12:00", periodo: "Almoço", icone: Sun },
  { valor: "14:00", rotulo: "14:00", periodo: "Ordem Dia", icone: Sun },
  { valor: "18:00", rotulo: "18:00", periodo: "Fim Exped.", icone: Sunset },
  { valor: "20:00", rotulo: "20:00", periodo: "Noturno", icone: Moon }
];

export const PaginaAgendamentoEmails: React.FC<PaginaAgendamentoEmailsProps> = ({
  onVoltar,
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
  const [itemParaDispararTeste, setItemParaDispararTeste] = useState<AgendamentoRelatorioEmail | null>(null);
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

  // Estados do formulário de cadastro / edição
  const [idEdicao, setIdEdicao] = useState<string | null>(null);
  const [titulo, setTitulo] = useState<string>("");
  const [modulo, setModulo] = useState<"mps" | "emendas" | "plns">("mps");
  const [formatosAnexo, setFormatosAnexo] = useState<FormatoAnexo[]>(["HTML", "EXCEL"]);
  const [destinatariosTexto, setDestinatariosTexto] = useState<string>("");
  const [horario, setHorario] = useState<string>("08:00");
  const [diasSelecionados, setDiasSelecionados] = useState<number[]>([1, 2, 3, 4, 5]);
  const [ativo, setAtivo] = useState<boolean>(true);
  const [mensagemTexto, setMensagemTexto] = useState<string>(MENSAGEM_PADRAO_EMAIL);

  // Filtros específicos para MPs
  const [filtroMpNumero, setFiltroMpNumero] = useState<string>("TODOS");
  const [filtroMpAno, setFiltroMpAno] = useState<string>("2026");
  const [filtroMpTipoCredito, setFiltroMpTipoCredito] = useState<string>("TODOS");
  const [filtroMpStatus, setFiltroMpStatus] = useState<string>("TODOS");
  const [filtroMpOrgao, setFiltroMpOrgao] = useState<string>("TODOS");
  const [filtroMpRelator, setFiltroMpRelator] = useState<string>("TODOS");
  const [filtroMpBusca, setFiltroMpBusca] = useState<string>("");
  const [filtroMpIncluirReabertas, setFiltroMpIncluirReabertas] = useState<boolean>(true);

  // Filtros específicos para PLNs
  const [filtroPlnAno, setFiltroPlnAno] = useState<string>("2026");
  const [filtroPlnTipoCredito, setFiltroPlnTipoCredito] = useState<string>("TODOS");
  const [filtroPlnStatus, setFiltroPlnStatus] = useState<string>("TODOS");
  const [filtroPlnBusca, setFiltroPlnBusca] = useState<string>("");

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

  const carregarStatusServidor = useCallback(async () => {
    try {
      const st = await obterStatusSchedulerServidor();
      if (st) {
        setStatusServidor(st);
        if (st.autenticacao?.gmailTokenAtivo || st.autenticacao?.smtpConfigurado) {
          setGmailAutorizado(true);
        }
      }
    } catch (e) {
      console.warn("Servidor Scheduler indisponível:", e);
    }
  }, []);

  const carregarConfigSmtpServidor = useCallback(async () => {
    try {
      const res = await obterConfigSmtpDoServidor();
      const cfg = res?.config || res;
      if (cfg && (cfg.configurado || cfg.host || cfg.user)) {
        if (cfg.host) setSmtpHost(cfg.host);
        if (cfg.port) setSmtpPort(cfg.port);
        if (cfg.user) setSmtpUser(cfg.user);
        if (cfg.pass) setSmtpPass(cfg.pass);
        if (cfg.from) setSmtpFrom(cfg.from);
      }
    } catch (err) {
      console.warn("Aviso ao carregar SMTP:", err);
    }
  }, []);

  useEffect(() => {
    const unsub = escutarAgendamentosFirestore((lista) => {
      setAgendamentos(lista);
    });
    carregarStatusServidor();
    carregarConfigSmtpServidor();
    return () => unsub();
  }, [carregarStatusServidor, carregarConfigSmtpServidor]);

  const resetFiltros = () => {
    setFiltroMpNumero("TODOS");
    setFiltroMpAno("2026");
    setFiltroMpTipoCredito("TODOS");
    setFiltroMpStatus("TODOS");
    setFiltroMpOrgao("TODOS");
    setFiltroMpRelator("TODOS");
    setFiltroMpBusca("");
    setFiltroMpIncluirReabertas(true);

    setFiltroPlnAno("2026");
    setFiltroPlnTipoCredito("TODOS");
    setFiltroPlnStatus("TODOS");
    setFiltroPlnBusca("");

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
  };

  const iniciarNovoAgendamento = () => {
    setIdEdicao(null);
    setTitulo("");
    setModulo("mps");
    setFormatosAnexo(["HTML", "EXCEL"]);
    setDestinatariosTexto(usuario?.email || "");
    setHorario("08:00");
    setDiasSelecionados([1, 2, 3, 4, 5]);
    setAtivo(true);
    setMensagemTexto(MENSAGEM_PADRAO_EMAIL);
    resetFiltros();
    setAbaAtiva("FORMULARIO");
  };

  const carregarParaEdicao = (item: AgendamentoRelatorioEmail) => {
    setIdEdicao(item.id);
    setTitulo(item.titulo);
    setModulo(item.modulo);
    setFormatosAnexo(item.formatosAnexo || ["HTML", "EXCEL"]);
    setDestinatariosTexto((item.destinatarios || []).join(", "));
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

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagemErro(null);

    if (formatosAnexo.length === 0) {
      setMensagemErro("Selecione ao menos um formato de anexo: Relatório HTML ou Planilha Excel (ou ambos).");
      return;
    }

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

    const tituloPadrao = modulo === "mps" ? "Relatório de MPs" : modulo === "plns" ? "Relatório de PLNs" : "Relatório de Emendas";
    const checagem = verificarDuplicidadeAgendamento({
      id: idEdicao || undefined,
      titulo: titulo.trim() || tituloPadrao,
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
      const agoraIso = new Date().toISOString();
      const payloadSalvar: AgendamentoRelatorioEmail = {
        id: novoId,
        titulo: titulo.trim() || tituloPadrao,
        modulo,
        canais: ["EMAIL"],
        formatosAnexo,
        destinatarios: dests,
        telefones: [],
        diasSemana: diasSelecionados,
        horario,
        ativo,
        mensagemTexto: mensagemTexto.trim() || MENSAGEM_PADRAO_EMAIL,
        filtros: filtrosFinal,
        criadoEm: agoraIso,
        atualizadoEm: agoraIso,
        criadoPor: usuario?.email || "usuario"
      };

      await salvarAgendamentoNoFirestore(payloadSalvar);
      setIdRecemSalvo(novoId);
      setMensagemSucesso(idEdicao ? "Agendamento atualizado com sucesso!" : "Agendamento cadastrado e ativado com sucesso!");
      setAbaAtiva("LISTA");
      carregarStatusServidor();
    } catch (err: any) {
      console.error("Erro ao salvar agendamento:", err);
      setMensagemErro(`Falha ao salvar agendamento: ${err.message || "Erro desconhecido"}`);
    } finally {
      setCarregando(false);
    }
  };

  const handleToggleAtivo = async (id: string, ativoAtual: boolean) => {
    try {
      await alternarStatusAgendamentoNoFirestore(id, !ativoAtual);
      setMensagemSucesso(`Agendamento ${!ativoAtual ? "reativado" : "pausado"} com sucesso.`);
      carregarStatusServidor();
    } catch (err: any) {
      setMensagemErro(`Erro ao alterar status: ${err.message}`);
    }
  };

  const solicitarExclusao = (item: AgendamentoRelatorioEmail) => {
    setItemParaExcluir(item);
  };

  const confirmarExclusao = async () => {
    if (!itemParaExcluir) return;
    try {
      setExcluindo(true);
      await excluirAgendamentoDoFirestore(itemParaExcluir.id);
      setMensagemSucesso("Agendamento excluído com sucesso.");
      setItemParaExcluir(null);
      carregarStatusServidor();
    } catch (err: any) {
      setMensagemErro(`Erro ao excluir agendamento: ${err.message}`);
    } finally {
      setExcluindo(false);
    }
  };

  const solicitarDisparoTeste = (item: AgendamentoRelatorioEmail) => {
    setMensagemErro(null);
    setMensagemSucesso(null);
    setItemParaDispararTeste(item);
  };

  const handleDispararTeste = async (item: AgendamentoRelatorioEmail) => {
    try {
      setItemParaDispararTeste(null);
      setDisparandoId(item.id);
      setMensagemErro(null);
      setMensagemSucesso(null);

      let tokenAcc = getCachedAccessToken() || "";
      const servidorPronto = Boolean(
        statusServidor?.autenticacao?.smtpConfigurado ||
        statusServidor?.autenticacao?.gmailTokenAtivo
      );

      // Se não há token em memória nem método ativo no servidor, solicita o token IMEDIATAMENTE
      // no clique do usuário (antes de qualquer await de rede) para que o navegador não bloqueie o popup
      if (!tokenAcc && !servidorPronto) {
        tokenAcc = (await obterTokenAcessoGoogle(false, true)) || "";
        if (tokenAcc) {
          setGmailAutorizado(true);
        }
      }

      const resServidor = await dispararAgendamentoNoServidor(item.id, tokenAcc || undefined, usuario?.email);
      if (resServidor && resServidor.sucesso) {
        setMensagemSucesso(`Disparo de teste executado com sucesso! ${resServidor.mensagem || ""}`);
        carregarStatusServidor();
        return;
      }

      // Se o servidor retornou que o token expirou e já temos ou podemos obter um token no cliente:
      if (!tokenAcc) {
        tokenAcc = (await obterTokenAcessoGoogle(false, true)) || "";
      }
      if (tokenAcc) {
        setGmailAutorizado(true);
        await notificarTokenGmailAoServidor(tokenAcc, usuario?.email);
        const res = await executarDisparoAgendamento(item, tokenAcc, usuario?.email);
        if (res.sucesso) {
          setMensagemSucesso(`Disparo de teste concluído com sucesso! E-mails enviados para: ${item.destinatarios.join(", ")}`);
          carregarStatusServidor();
          return;
        } else {
          setMensagemErro(`Falha ao disparar e-mails de teste: ${res.mensagem || "Verifique a autorização do Gmail ou configure o Servidor SMTP."}`);
          return;
        }
      }

      setMensagemErro(resServidor?.mensagem || "Autorize o envio via Gmail OAuth ou configure a aba Servidor SMTP.");
    } catch (err: any) {
      setMensagemErro(`Erro ao executar teste de envio: ${err.message || "Erro de execução"}`);
    } finally {
      setDisparandoId(null);
    }
  };

  const handleAutorizarGmail = async () => {
    try {
      setAutorizandoGmail(true);
      setMensagemErro(null);
      setMensagemSucesso(null);
      const token = await obterTokenAcessoGoogle(true, true);
      if (token) {
        setGmailAutorizado(true);
        setMensagemSucesso("Acesso ao Gmail autorizado com sucesso! O token foi sincronizado para envio dos relatórios.");
        await notificarTokenGmailAoServidor(token, usuario?.email);
        await carregarStatusServidor();
      } else {
        setMensagemErro("Não foi possível obter o token de acesso do Gmail. Você também pode configurar o envio contínuo na aba 'Servidor SMTP'.");
      }
    } catch (err: any) {
      setMensagemErro(`${err.message || "Falha ao autorizar o Gmail via OAuth."}`);
    } finally {
      setAutorizandoGmail(false);
    }
  };

  const handleSalvarSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagemErro(null);
    setMensagemSucesso(null);
    try {
      setSalvandoSmtp(true);
      const res = await salvarConfigSmtpNoServidor({
        host: smtpHost,
        port: Number(smtpPort),
        user: smtpUser,
        pass: smtpPass,
        from: smtpFrom
      });

      if (res && res.sucesso) {
        setMensagemSucesso("Configuração SMTP salva com sucesso no servidor!");
        carregarStatusServidor();
      } else {
        setMensagemErro(res?.mensagem || "Falha ao salvar configuração SMTP.");
      }
    } catch (err: any) {
      setMensagemErro(`Erro ao salvar SMTP: ${err.message}`);
    } finally {
      setSalvandoSmtp(false);
    }
  };

  const handleTestarSmtp = async () => {
    try {
      setTestandoSmtp(true);
      setMensagemErro(null);
      setMensagemSucesso(null);
      const res = await testarSmtpNoServidor({
        host: smtpHost,
        port: Number(smtpPort),
        user: smtpUser,
        pass: smtpPass
      });

      if (res && res.sucesso) {
        setMensagemSucesso("Conexão SMTP testada e validada com sucesso!");
      } else {
        setMensagemErro(res?.mensagem || "Falha ao autenticar no servidor SMTP.");
      }
    } catch (err: any) {
      setMensagemErro(`Erro ao testar SMTP: ${err.message}`);
    } finally {
      setTestandoSmtp(false);
    }
  };

  const partesHorario = useMemo(() => {
    const [hStr, mStr] = (horario || "08:00").split(":");
    return {
      hora: parseInt(hStr, 10) || 8,
      minuto: parseInt(mStr, 10) || 0
    };
  }, [horario]);

  const atualizarHorario = (h: number, m: number) => {
    const hNorm = ((h % 24) + 24) % 24;
    const mNorm = ((m % 60) + 60) % 60;
    const hFormatted = String(hNorm).padStart(2, "0");
    const mFormatted = String(mNorm).padStart(2, "0");
    setHorario(`${hFormatted}:${mFormatted}`);
  };

  const ajustarHoras = (delta: number) => {
    atualizarHorario(partesHorario.hora + delta, partesHorario.minuto);
  };

  const ajustarMinutos = (delta: number) => {
    atualizarHorario(partesHorario.hora, partesHorario.minuto + delta);
  };

  const toggleDia = (idDia: number) => {
    setDiasSelecionados(prev => {
      if (prev.includes(idDia)) {
        return prev.length > 1 ? prev.filter(d => d !== idDia) : prev;
      } else {
        return [...prev, idDia].sort();
      }
    });
  };

  const selecionarDiasUteis = () => setDiasSelecionados([1, 2, 3, 4, 5]);
  const selecionarTodosDias = () => setDiasSelecionados([0, 1, 2, 3, 4, 5, 6]);

  const periodoDoDia = useMemo(() => {
    const h = partesHorario.hora;
    if (h >= 5 && h < 12) return { nome: "Manhã", icone: Sunrise, cor: "bg-amber-50 text-amber-800 border-amber-200" };
    if (h >= 12 && h < 18) return { nome: "Tarde", icone: Sun, cor: "bg-blue-50 text-blue-800 border-blue-200" };
    return { nome: "Noite", icone: Moon, cor: "bg-indigo-50 text-indigo-900 border-indigo-200" };
  }, [partesHorario.hora]);

  return (
    <div className="max-w-5xl mx-auto p-3 sm:p-5 space-y-3.5">
      {/* Top Bar Compacta */}
      <div className="bg-[#003366] text-white p-3 sm:p-4 rounded-xl shadow-md flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={onVoltar}
            className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white transition cursor-pointer"
            title="Voltar ao Painel Principal"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-amber-400" />
            <h1 className="text-base font-black text-white flex items-center gap-2">
              <span>Agendamento de E-mails</span>
              <span className="text-[11px] px-2 py-0.2 rounded-md bg-white/15 text-blue-200 font-semibold border border-white/20">
                E-mail Automático
              </span>
            </h1>
          </div>
        </div>

        {statusServidor?.horarioAtualBrasilia && (
          <div className="flex items-center gap-1.5 text-xs bg-white/10 px-3 py-1 rounded-lg border border-white/20 font-mono">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-blue-100 font-sans text-[11px]">Brasília:</span>
            <strong className="text-white font-bold">{statusServidor.horarioAtualBrasilia}</strong>
          </div>
        )}
      </div>

      {/* Painel de Comandos Compacto */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-2.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {/* Botão 1: Agendamentos */}
        <button
          onClick={() => setAbaAtiva("LISTA")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
            abaAtiva === "LISTA"
              ? "bg-[#003366] text-white border-[#002244] shadow-xs"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
          }`}
          title="Ver agendamentos cadastrados"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Agendamentos</span>
          {agendamentos.length > 0 && (
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
              abaAtiva === "LISTA" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
            }`}>
              {agendamentos.length}
            </span>
          )}
        </button>

        {/* Botão 2: Novo Agendamento */}
        <button
          onClick={iniciarNovoAgendamento}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
            abaAtiva === "FORMULARIO" && !idEdicao
              ? "bg-[#003366] text-white border-[#002244] shadow-xs"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
          }`}
          title="Cadastrar novo agendamento de e-mail"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Novo Agendamento</span>
        </button>

        {/* Botão 3: Servidor Central SMTP */}
        <button
          onClick={() => {
            setAbaAtiva("CONFIG_24H");
            carregarStatusServidor();
          }}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
            abaAtiva === "CONFIG_24H"
              ? "bg-[#003366] text-white border-[#002244] shadow-xs"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
          }`}
          title="Configuração SMTP de envio autônomo 24/7"
        >
          <Server className="w-3.5 h-3.5" />
          <span>Servidor SMTP</span>
          {statusServidor?.autenticacao?.smtpConfigurado && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" title="SMTP Configurado"></span>
          )}
        </button>

        {/* Botão 4: Autorização Gmail */}
        <button
          type="button"
          onClick={handleAutorizarGmail}
          disabled={autorizandoGmail}
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200 disabled:opacity-50"
          title={gmailAutorizado ? "Gmail API Autorizada" : "Clique para autorizar a API do Gmail"}
        >
          {autorizandoGmail ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#003366]" />
          ) : (
            <Mail className="w-3.5 h-3.5 text-slate-600" />
          )}
          <span>Gmail OAuth</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded font-black border ${
            gmailAutorizado ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-red-100 text-red-800 border-red-200"
          }`}>
            {gmailAutorizado ? "Ativo" : "Autorizar"}
          </span>
        </button>
      </div>

      {/* Banner Aviso Autorização Gmail (exibido apenas se nem OAuth nem SMTP estiverem ativos) */}
      {statusServidor && !gmailAutorizado && !statusServidor?.autenticacao?.smtpConfigurado && !statusServidor?.autenticacao?.gmailTokenAtivo && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 text-xs flex items-center justify-between gap-3 flex-wrap shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Conexão de Envio:</strong> Autorize sua conta via <strong>Gmail OAuth</strong> para esta sessão ou configure uma <strong>Senha de App (Servidor SMTP)</strong> para envios autônomos 24/7.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAbaAtiva("CONFIG_24H")}
              className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-lg text-xs transition cursor-pointer"
            >
              Configurar SMTP
            </button>
            <button
              type="button"
              onClick={handleAutorizarGmail}
              disabled={autorizandoGmail}
              className="px-3 py-1 bg-[#003366] hover:bg-[#002244] text-white font-bold rounded-lg text-xs transition cursor-pointer"
            >
              {autorizandoGmail ? "Autorizando..." : "Autorizar Gmail"}
            </button>
          </div>
        </div>
      )}

      {/* Mensagens de Notificação */}
      <AnimatePresence>
        {mensagemSucesso && (
          <motion.div 
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-xl flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{mensagemSucesso}</span>
            </div>
            <button onClick={() => setMensagemSucesso(null)} className="text-emerald-700 p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}

        {mensagemErro && (
          <motion.div 
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold rounded-xl flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{mensagemErro}</span>
            </div>
            <button onClick={() => setMensagemErro(null)} className="text-rose-700 p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Confirmação de Exclusão */}
      {itemParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-4 border border-slate-200 space-y-3 text-slate-800">
            <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
              <Trash2 className="w-4 h-4" />
              <span>Excluir Agendamento</span>
            </div>
            <p className="text-xs text-slate-600">
              Tem certeza que deseja excluir permanentemente o agendamento <strong className="text-slate-900">"{itemParaExcluir.titulo}"</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setItemParaExcluir(null)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarExclusao}
                disabled={excluindo}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg flex items-center gap-1.5"
              >
                {excluindo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Excluir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Envio de E-mail (Obrigatório antes de disparar e-mail em nome do usuário) */}
      {itemParaDispararTeste && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 border border-slate-200 space-y-3 text-slate-800">
            <div className="flex items-center gap-2 text-[#003366] font-bold text-sm">
              <Send className="w-4 h-4" />
              <span>Confirmar Envio de Relatório por E-mail</span>
            </div>
            <p className="text-xs text-slate-600">
              Deseja enviar agora o relatório <strong className="text-slate-900">"{itemParaDispararTeste.titulo}"</strong> para {itemParaDispararTeste.destinatarios.length} destinatário(s)?
            </p>
            <div className="text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-600 space-y-1">
              <div><strong>Destinatários:</strong> {itemParaDispararTeste.destinatarios.join(", ")}</div>
              <div><strong>Formatos Anexos:</strong> {(itemParaDispararTeste.formatosAnexo || ["HTML"]).join(", ")}</div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setItemParaDispararTeste(null)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDispararTeste(itemParaDispararTeste)}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#003366] hover:bg-[#002244] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Confirmar Envio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conteúdo da Aba Ativa */}
      {abaAtiva === "LISTA" ? (
        /* ABA 1: LISTAGEM DOS AGENDAMENTOS */
        <div className="space-y-3">
          {agendamentos.length === 0 ? (
            <div className="text-center py-10 px-4 border-2 border-dashed border-slate-200 rounded-2xl bg-white shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#003366] flex items-center justify-center mx-auto mb-2 border border-blue-100 shadow-2xs">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">Nenhum agendamento cadastrado</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                Configure envios automáticos por e-mail para receber relatórios analíticos de MPs ou Emendas periodicamente.
              </p>
              <button
                onClick={iniciarNovoAgendamento}
                className="px-4 py-2 bg-[#003366] text-white text-xs font-bold rounded-lg hover:bg-[#002244] transition flex items-center gap-1.5 mx-auto cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar Novo Agendamento</span>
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
                    className={`p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 relative shadow-2xs hover:shadow-xs ${
                      isRecemSalvo
                        ? "bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-300/40"
                        : item.ativo 
                        ? "bg-white border-slate-200 hover:border-blue-300" 
                        : "bg-slate-50/80 border-slate-200/60 opacity-80"
                    }`}
                  >
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isRecemSalvo && (
                          <span className="text-[9.5px] font-black uppercase px-2 py-0.2 rounded-md bg-emerald-600 text-white flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            Novo
                          </span>
                        )}
                        <span className={`text-[9.5px] font-black uppercase px-2 py-0.2 rounded-md ${
                          item.modulo === "mps" 
                            ? "bg-blue-100 text-[#003366]" 
                            : "bg-emerald-100 text-emerald-800"
                        }`}>
                          {item.modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares"}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.2 rounded-md flex items-center gap-1 border ${
                          item.ativo 
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${item.ativo ? "bg-emerald-500" : "bg-slate-400"}`}></span>
                          {item.ativo ? "Ativo" : "Pausado"}
                        </span>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {item.titulo}
                        </h3>
                      </div>

                      {/* Destinatários e Anexos */}
                      <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="font-bold text-slate-700">Para:</span>
                          {(item.destinatarios || []).map((email, idx) => (
                            <span key={idx} className="bg-slate-100 text-slate-700 text-[11px] px-2 py-0.2 rounded border border-slate-200 font-mono">
                              {email}
                            </span>
                          ))}
                        </div>

                        {/* Formatos de Anexo */}
                        <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                          {(item.formatosAnexo || ["HTML"]).includes("HTML") && (
                            <span className="px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              HTML
                            </span>
                          )}
                          {(item.formatosAnexo || []).includes("EXCEL") && (
                            <span className="px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                              Excel
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Horário e Dias */}
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                        <div className="flex items-center gap-1 bg-blue-50 text-blue-900 px-2 py-0.5 rounded border border-blue-200 font-bold">
                          <Clock className="w-3 h-3 text-blue-700" />
                          <span className="font-mono">{item.horario}</span>
                          <span className="text-[9.5px] text-blue-600 font-normal">(Brasília)</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-blue-600" />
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
                      <button
                        onClick={() => solicitarDisparoTeste(item)}
                        disabled={disparandoId === item.id}
                        className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003366] text-xs font-bold rounded-lg border border-blue-200 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Disparar e-mail de teste agora"
                      >
                        {disparandoId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#003366]" />
                        ) : (
                          <Send className="w-3.5 h-3.5 text-[#003366]" />
                        )}
                        <span>{disparandoId === item.id ? "Enviando..." : "Testar"}</span>
                      </button>

                      <button
                        onClick={() => carregarParaEdicao(item)}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer border border-slate-200"
                        title="Editar agendamento"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleToggleAtivo(item.id, item.ativo)}
                        className={`p-1.5 rounded-lg transition cursor-pointer border ${
                          item.ativo 
                            ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200" 
                            : "bg-slate-100 hover:bg-slate-200 text-slate-500 border-slate-200"
                        }`}
                        title={item.ativo ? "Pausar agendamento" : "Reativar agendamento"}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => solicitarExclusao(item)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition cursor-pointer border border-rose-200"
                        title="Excluir agendamento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : abaAtiva === "FORMULARIO" ? (
        /* ABA 2: FORMULÁRIO DE CADASTRO E EDIÇÃO COMPACTO */
        <form onSubmit={handleSalvar} className="space-y-4">
          {/* GRID 1: Identificação e Módulo */}
          <div className="p-4 sm:p-5 bg-white rounded-xl shadow-xs border border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#003366] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-600" />
                <span>Identificação e Módulo de Consulta</span>
              </h2>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer bg-slate-50 hover:bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 transition">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="rounded text-[#003366] focus:ring-[#003366] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Agendamento Ativo</span>
              </label>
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
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366] transition shadow-2xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Módulo da Base
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModulo("mps")}
                    className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 shadow-2xs ${
                      modulo === "mps"
                        ? "bg-[#003366] text-white border-[#002244]"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>MPs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModulo("emendas")}
                    className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 shadow-2xs ${
                      modulo === "emendas"
                        ? "bg-[#003366] text-white border-[#002244]"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Emendas</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Formatos dos Relatórios Anexados */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                  <span>Formatos do Relatório em Anexo:</span>
                </label>
                <button
                  type="button"
                  onClick={() => setFormatosAnexo(["HTML", "EXCEL"])}
                  className="text-[11px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer underline"
                >
                  Ambos (HTML + Excel)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormatosAnexo(prev => 
                      prev.includes("HTML") 
                        ? (prev.length > 1 ? prev.filter(f => f !== "HTML") : prev)
                        : [...prev, "HTML"]
                    );
                  }}
                  className={`p-2.5 rounded-lg border transition-all flex items-center justify-between cursor-pointer shadow-2xs ${
                    formatosAnexo.includes("HTML")
                      ? "bg-blue-50/80 border-[#003366] text-[#003366]"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#003366]" />
                    <div className="text-left">
                      <div className="text-xs font-bold">Relatório HTML Interativo (.html)</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formatosAnexo.includes("HTML")}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 text-[#003366] rounded cursor-pointer pointer-events-none"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormatosAnexo(prev => 
                      prev.includes("EXCEL") 
                        ? (prev.length > 1 ? prev.filter(f => f !== "EXCEL") : prev)
                        : [...prev, "EXCEL"]
                    );
                  }}
                  className={`p-2.5 rounded-lg border transition-all flex items-center justify-between cursor-pointer shadow-2xs ${
                    formatosAnexo.includes("EXCEL")
                      ? "bg-emerald-50/80 border-emerald-600 text-emerald-900"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-700" />
                    <div className="text-left">
                      <div className="text-xs font-bold">Planilha Excel (.xlsx)</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formatosAnexo.includes("EXCEL")}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 text-emerald-600 rounded cursor-pointer pointer-events-none"
                  />
                </button>
              </div>
            </div>

            {/* Destinatários de E-mail */}
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span>Endereços de E-mail dos Destinatários (separados por vírgula)</span>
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
                    className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                  >
                    + Meu e-mail ({usuario.email})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={destinatariosTexto}
                onChange={(e) => setDestinatariosTexto(e.target.value)}
                placeholder="ex: lideranca@senado.leg.br, assessor@senado.leg.br"
                required
                className="w-full px-3 py-1.5 text-xs bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366] font-mono transition shadow-2xs"
              />
            </div>
          </div>

          {/* GRID 2: Programação de Horários & Dias */}
          <div className="p-4 sm:p-5 bg-white rounded-xl shadow-xs border border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#003366] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span>Programação de Horário e Frequência</span>
              </h2>
              <span className="text-[11px] text-slate-500 font-medium">
                Horário de Brasília
              </span>
            </div>

            {/* Configuração Visual de Horário */}
            <div className="space-y-3 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                {/* Mostrador Digital */}
                <div className="flex items-center gap-3 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-xs">
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-bold uppercase text-slate-400 mb-0.5">Hora</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => ajustarHoras(-1)}
                        className="w-6 h-6 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center text-xs"
                      >
                        -
                      </button>
                      <div className="w-12 h-10 bg-[#003366] text-white font-mono text-lg font-bold rounded-lg flex items-center justify-center">
                        {String(partesHorario.hora).padStart(2, "0")}
                      </div>
                      <button
                        type="button"
                        onClick={() => ajustarHoras(1)}
                        className="w-6 h-6 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <span className="text-lg font-black text-slate-400 font-mono mt-3">:</span>

                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-bold uppercase text-slate-400 mb-0.5">Minuto</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => ajustarMinutos(-5)}
                        className="w-6 h-6 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center text-xs"
                      >
                        -
                      </button>
                      <div className="w-12 h-10 bg-[#003366] text-white font-mono text-lg font-bold rounded-lg flex items-center justify-center">
                        {String(partesHorario.minuto).padStart(2, "0")}
                      </div>
                      <button
                        type="button"
                        onClick={() => ajustarMinutos(5)}
                        className="w-6 h-6 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 font-bold flex items-center justify-center text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="ml-2 pl-3 border-l border-slate-200 hidden sm:flex flex-col justify-center">
                    <div className={`px-2 py-0.5 rounded border text-[11px] font-bold flex items-center gap-1 ${periodoDoDia.cor}`}>
                      <periodoDoDia.icone className="w-3 h-3" />
                      <span>{periodoDoDia.nome}</span>
                    </div>
                  </div>
                </div>

                {/* Horários Predefinidos */}
                <div className="flex-1 space-y-1">
                  <span className="text-[11px] font-bold text-slate-600 block">Atalhos Típicos:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {HORARIOS_PREDEFINIDOS.map((h) => {
                      const sel = horario === h.valor;
                      return (
                        <button
                          key={h.valor}
                          type="button"
                          onClick={() => setHorario(h.valor)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer ${
                            sel
                              ? "bg-[#003366] text-white border-[#002244]"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-blue-50"
                          }`}
                        >
                          {h.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Dias da Semana */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">
                  Dias da Semana
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selecionarDiasUteis}
                    className="text-blue-700 hover:underline font-bold cursor-pointer"
                  >
                    Dias úteis (Seg-Sex)
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={selecionarTodosDias}
                    className="text-blue-700 hover:underline font-bold cursor-pointer"
                  >
                    Todos os dias
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {DIAS_SEMANA_NOMES.map((d) => {
                  const sel = diasSelecionados.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDia(d.id)}
                      className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                        sel
                          ? "bg-[#003366] text-white border-[#002244]"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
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

          {/* GRID 3: Mensagem do E-mail */}
          <div className="p-4 sm:p-5 bg-white rounded-xl shadow-xs border border-slate-200 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#003366] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>Mensagem do Corpo do E-mail</span>
              </h2>
              <button
                type="button"
                onClick={() => setMensagemTexto(MENSAGEM_PADRAO_EMAIL)}
                className="text-[11px] font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Restaurar Padrão</span>
              </button>
            </div>

            <textarea
              value={mensagemTexto}
              onChange={(e) => setMensagemTexto(e.target.value)}
              rows={3}
              placeholder="Escreva a mensagem personalizada..."
              className="w-full px-3 py-2 text-xs bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366] font-sans leading-relaxed resize-y text-slate-800 shadow-2xs"
            />
          </div>

          {/* GRID 4: Grade de Filtros Replicada (MPs ou Emendas) */}
          <div className="p-4 sm:p-5 bg-white rounded-xl shadow-xs border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#003366] flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-blue-700" />
                <span>Filtros Replicados da Consulta ({modulo === "mps" ? "Medidas Provisórias" : "Emendas Parlamentares"})</span>
              </h2>
            </div>

            {modulo === "mps" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Ano da MP</label>
                  <select
                    value={filtroMpAno}
                    onChange={(e) => setFiltroMpAno(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  >
                    <option value="2026">2026 (Ano Corrente)</option>
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                    <option value="2023">2023</option>
                    <option value="TODOS">Todos os Anos</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Situação Legislativa</label>
                  <select
                    value={filtroMpStatus}
                    onChange={(e) => setFiltroMpStatus(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  >
                    <option value="TODOS">Todas as Situações</option>
                    <option value="TRAMITANDO">Tramitando</option>
                    <option value="CONVERTIDA">Convertida em Lei</option>
                    <option value="REJEITADA">Rejeitada / Prejudicada</option>
                    <option value="ENCERRADA">Encerrada / Perda Eficácia</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Tipo de Crédito</label>
                  <select
                    value={filtroMpTipoCredito}
                    onChange={(e) => setFiltroMpTipoCredito(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  >
                    <option value="TODOS">Todos os Tipos</option>
                    <option value="Extraordinário">Extraordinário</option>
                    <option value="Especial">Especial</option>
                    <option value="Suplementar">Suplementar</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Órgão Orçamentário</label>
                  <input
                    type="text"
                    value={filtroMpOrgao === "TODOS" ? "" : filtroMpOrgao}
                    onChange={(e) => setFiltroMpOrgao(e.target.value ? e.target.value : "TODOS")}
                    placeholder="Ex: Ministério Saúde ou TODOS"
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Número da MP</label>
                  <input
                    type="text"
                    value={filtroMpNumero === "TODOS" ? "" : filtroMpNumero}
                    onChange={(e) => setFiltroMpNumero(e.target.value ? e.target.value : "TODOS")}
                    placeholder="Ex: 1215 ou TODOS"
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Relator(a)</label>
                  <input
                    type="text"
                    value={filtroMpRelator === "TODOS" ? "" : filtroMpRelator}
                    onChange={(e) => setFiltroMpRelator(e.target.value ? e.target.value : "TODOS")}
                    placeholder="Nome relator ou TODOS"
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Busca Textual Livre</label>
                  <input
                    type="text"
                    value={filtroMpBusca}
                    onChange={(e) => setFiltroMpBusca(e.target.value)}
                    placeholder="Ementa ou dotação..."
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </div>

                <div className="space-y-1 flex flex-col justify-end">
                  <label className="text-[11px] font-bold text-slate-700 flex items-center gap-2 cursor-pointer p-1.5 bg-slate-50 rounded-lg border border-slate-200">
                    <input
                      type="checkbox"
                      checked={filtroMpIncluirReabertas}
                      onChange={(e) => setFiltroMpIncluirReabertas(e.target.checked)}
                      className="rounded text-[#003366] focus:ring-[#003366] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>Incluir MPs Reabertas</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Ano de Exercício</label>
                    <select
                      value={filtroEmendasAno}
                      onChange={(e) => setFiltroEmendasAno(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    >
                      <option value="2026">2026 (Corrente)</option>
                      <option value="2025">2025</option>
                      <option value="2024">2024</option>
                      <option value="2023">2023</option>
                      <option value="TODOS">Todos Exercícios</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Partido Político</label>
                    <input
                      type="text"
                      value={filtroEmendasPartido === "TODOS" ? "" : filtroEmendasPartido}
                      onChange={(e) => setFiltroEmendasPartido(e.target.value ? e.target.value : "TODOS")}
                      placeholder="Ex: PT, PSD ou TODOS"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Ação Orçamentária</label>
                    <input
                      type="text"
                      value={filtroEmendasAcao === "TODAS" ? "" : filtroEmendasAcao}
                      onChange={(e) => setFiltroEmendasAcao(e.target.value ? e.target.value : "TODAS")}
                      placeholder="Código ação ou TODAS"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Município / UF Favorecido</label>
                    <input
                      type="text"
                      value={filtroEmendasMunicipio === "TODOS" ? "" : filtroEmendasMunicipio}
                      onChange={(e) => setFiltroEmendasMunicipio(e.target.value ? e.target.value : "TODOS")}
                      placeholder="Nome cidade ou TODOS"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Autor / Parlamentar</label>
                    <input
                      type="text"
                      value={filtroEmendasAutor === "TODOS" ? "" : filtroEmendasAutor}
                      onChange={(e) => setFiltroEmendasAutor(e.target.value ? e.target.value : "TODOS")}
                      placeholder="Nome parlamentar ou TODOS"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Órgão Executor</label>
                    <input
                      type="text"
                      value={filtroEmendasOrgao === "TODOS" ? "" : filtroEmendasOrgao}
                      onChange={(e) => setFiltroEmendasOrgao(e.target.value ? e.target.value : "TODOS")}
                      placeholder="Ex: Ministério Saúde ou TODOS"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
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
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer border border-slate-200"
            >
              Voltar para Lista
            </button>

            <button
              type="submit"
              disabled={carregando}
              className="px-5 py-2 bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
            >
              {carregando ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Check className="w-3.5 h-3.5 text-white" />
              )}
              <span>{idEdicao ? "Atualizar Agendamento" : "Salvar Agendamento"}</span>
            </button>
          </div>
        </form>
      ) : (
        /* ABA 3: CONFIGURAÇÃO DE ENVIO 24/7 (SMTP / SERVIDOR CENTRAL) */
        <div className="space-y-4">
          <div className="p-4 bg-gradient-to-r from-slate-900 to-[#002244] text-white rounded-xl shadow-md border border-slate-700 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Server className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-2">
                  Envio Autônomo 24/7 (Servidor Central)
                  <span className="px-2 py-0.2 rounded-full text-[9.5px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    24/7 Ativo
                  </span>
                </h3>
                <p className="text-[11px] text-slate-300">
                  Garante o envio pontual dos relatórios de MPs e Emendas mesmo com o aplicativo fechado.
                </p>
              </div>
            </div>

            {statusServidor && (
              <div className="pt-3 border-t border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Hora Brasília:</span>
                  <strong className="text-white font-mono text-xs">{statusServidor.horarioAtualBrasilia || "--:--"}</strong>
                </div>
                <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Agendamentos:</span>
                  <strong className="text-white">{statusServidor.totalAgendamentos || agendamentos.length}</strong> ({statusServidor.totalAtivos || agendamentos.filter(a => a.ativo).length} ativos)
                </div>
                <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Método:</span>
                  <strong className={statusServidor.autenticacao?.smtpConfigurado ? "text-emerald-400" : "text-amber-300"}>
                    {statusServidor.autenticacao?.smtpConfigurado ? "SMTP Ativo" : (statusServidor.autenticacao?.gmailTokenAtivo ? "Gmail Ativo" : "Pendente")}
                  </strong>
                </div>
                <div className="bg-white/5 p-2 rounded-lg border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Próximo Envio:</span>
                  <strong className="text-white truncate block text-[11px]">
                    {statusServidor.proximoAgendamento ? `${statusServidor.proximoAgendamento.horario} (${statusServidor.proximoAgendamento.titulo})` : "Nenhum"}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Formulário SMTP */}
          <form onSubmit={handleSalvarSmtp} className="p-4 sm:p-5 bg-white rounded-xl shadow-xs border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-blue-600" />
                <span>Credenciais SMTP / Senha de App Google</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Servidor SMTP (Host)</label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.gmail.com ou smtp.senado.leg.br"
                  required
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Porta</label>
                <input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  placeholder="465 (SSL) ou 587 (TLS)"
                  required
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Usuário / E-mail Remetente</label>
                <input
                  type="text"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="usuario@dominio.com"
                  required
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Senha de Aplicativo</label>
                <input
                  type="password"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Senha de app de 16 letras"
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Endereço 'From' (De:)</label>
                <input
                  type="text"
                  value={smtpFrom}
                  onChange={(e) => setSmtpFrom(e.target.value)}
                  placeholder="relatorios@senado.leg.br"
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTestarSmtp}
                disabled={testandoSmtp || !smtpUser || !smtpPass}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border border-slate-200"
              >
                {testandoSmtp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Testar Conexão</span>
              </button>

              <button
                type="submit"
                disabled={salvandoSmtp}
                className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {salvandoSmtp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-white" />
                )}
                <span>Salvar Configuração SMTP</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
