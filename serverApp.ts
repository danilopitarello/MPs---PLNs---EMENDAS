import express from "express";
import compression from "compression";
import fs from "fs";
import path from "path";
import http from "http";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { 
  obterDadosOrcamentariosPublicos,
  obterEmendasParlamentaresPublicas,
  executarAuditoriaMultiFontes
} from "./server/publicBudgetService";
import { 
  consultarSiopMedidasProvisorias, 
  processarArquivoConsultaSiopCSV,
  importarLinhasSiopCSV, 
  limparLinhasCustomizadas,
  limparBaseDados,
  obterBaseDadosAtiva,
  definirBaseDadosAtiva,
  obterHistoricoConsultas,
  obterConsultaHistoricoPorId,
  deletarConsultaHistoricoPorId,
  carregarConsultaHistoricoComoAtiva,
  limparHistoricoConsultas
} from "./server/siopService";
import { analisarCruzamentoLegislativoIA, responderPerguntaOrcamentariaIA } from "./server/geminiService";
import { setupGeminiLiveWebSocket } from "./server/geminiLiveService";
import { consultarEmendasBancadaPt, consultarEmendasParlamentares, limparCacheEmendas } from "./server/emendasService";
import { sincronizarDadosApiSiop, processarRelatorioOficialSiop, baixarEAtualizarBasePublicaCgu } from "./server/siopApiClient";
import { 
  iniciarAgendadorDiario, 
  pararAgendador, 
  executarSincronizacaoServidor, 
  obterDiagnosticoAdmin, 
  limparHistoricoLogs, 
  limparTodosOsCaches 
} from "./server/siopScheduler";
import { 
  obterConfigAgenteIa, 
  validarAutenticacaoAgente, 
  executarCargaAgenteIa 
} from "./server/agenteIaService";
import { 
  testarTodasConexoesApis, 
  registrarLogApi,
  obterLogsApis,
  limparLogsApis
} from "./server/apiLogger";
import { 
  obterStatusBaseOficial, 
  verificarEAtualizarBaseSeNecessario 
} from "./server/baseOficialManager";
import { 
  obterStatusBaseLegalMp, 
  verificarESincronizarBaseLegalMpSeNecessario 
} from "./server/baseLegalMpManager";
import { consultarRelatoriosLoteMps } from "./server/senadoMpRelatoriosService";
import {
  sincronizarEmpenhosMpsComPortalTransparencia,
  obterStatusSincronizacaoPortalTransparencia,
  validarChaveApiPortalTransparencia
} from "./server/portalTransparenciaDespesasService";
import { 
  consultarDocumentosEmendaPortal, 
  consultarDetalhesDocumentoDespesaPortal 
} from "./server/portalTransparenciaClient";
import { 
  consultarTransferenciasEspeciaisTransferegov,
  consultarPlanosAcaoEspeciaisTransferegov 
} from "./server/transferegovClient";
import { enriquecerDestinosComExecucaoReal } from "./server/emendasExecucaoDestinosService";
import { buscarDadosOficiaisEmendaCgu } from "./server/cguArquivosAbertosService";
import { 
  listarDocumentosDestinos, 
  consolidarPorMunicipio 
} from "./server/emendasDocumentosDestinosService";
import { 
  sincronizarMpvAnoSenado, 
  sincronizarMpvTramitandoSenado, 
  buscarProcessosMpvPorAno 
} from "./server/senadoService";
import {
  obterHistoricoAtualizacoes,
  executarSincronizacaoDual
} from "./server/dualSyncService";
import { RespostaConsultaSiop } from "./src/types";
import { 
  autenticarPorCredenciais,
  autenticarPorGoogleSSO,
  autocadastrarUsuario,
  listarUsuarios,
  cadastrarNovoUsuario,
  excluirUsuarioCadastrado,
  atualizarStatusUsuario,
  atualizarNivelAcessoUsuario,
  isEmailAdministrador,
  sincronizarUsuariosEmLote
} from "./server/usuariosService";
import { 
  processarEEnriquecerCsvSiop,
  obterBaseConsolidadaSalva,
  obterInferenciasUltimaIngestao,
  listarArquivosBrutosSalvos,
  armazenarArquivoBrutoNoServidor,
  limparTodosArquivosProvedor,
  obterTimestampCargaAdministrador
} from "./server/siopCsvIngestionService";
import {
  reportarNovoErro,
  listarErrosReportados,
  atualizarStatusRelatoErro,
  excluirRelatoErro
} from "./server/errosService";
import {
  iniciarAgendadorEmailServidor,
  obterAgendamentosServidor,
  salvarAgendamentoServidor,
  sincronizarListaAgendamentosServidor,
  excluirAgendamentoServidor,
  alternarStatusAgendamentoServidor,
  salvarTokenGmailServidor,
  salvarConfigSmtpServidor,
  obterConfigSmtpServidor,
  testarConexaoSmtp,
  dispararAgendamentoServidor,
  obterStatusSchedulerServidor
} from "./server/emailSchedulerServer";
import {
  obterStatusWhatsApp,
  gerarNovoQrCodeWhatsApp,
  confirmarPareamentoWhatsApp,
  desconectarWhatsApp,
  enviarMensagemComAnexosWhatsApp,
  normalizarTelefone
} from "./server/whatsappService";
import { PLNSyncService } from "./server/pln/plnSyncService";


dotenv.config();

export async function startServer() {
  const app = express();
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArgv =
    portArgIndex !== -1 && process.argv[portArgIndex + 1]
      ? Number(process.argv[portArgIndex + 1])
      : NaN;
  const PORT = process.env.NODE_ENV === "production"
    ? (Number.isFinite(portFromArgv) && portFromArgv > 0 ? portFromArgv : (Number(process.env.PORT) || 3000))
    : (Number.isFinite(portFromArgv) && portFromArgv > 0 ? portFromArgv : (Number(process.env.DEFAULT_APP_PORT) || 3000));
  const server = http.createServer(app);

  app.use(compression());
  app.use(express.json({ limit: "150mb" }));
  app.use(express.urlencoded({ limit: "150mb", extended: true }));

  // Configurar WebSocket para Chat de Voz ao Vivo em Tempo Real (Gemini Live API)
  setupGeminiLiveWebSocket(server);

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // ============================================================
  // ROTAS DO MÓDULO DE PROJETOS DE LEI DO CONGRESSO NACIONAL (PLN)
  // Totalmente determinístico, zero inteligência artificial.
  // ============================================================
  app.get("/api/pln/consultar", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const forcar = req.query.forcar === "true";
      const resultado = await PLNSyncService.consultarPlns(ano, forcar);
      res.json(resultado);
    } catch (err: any) {
      console.error("[API PLN] Erro ao consultar PLNs:", err);
      res.status(500).json({ sucesso: false, erro: err?.message || "Erro interno ao consultar PLNs" });
    }
  });

  app.get("/api/pln/status", (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const status = PLNSyncService.obterStatusSincronizacao(ano);
      res.json({ sucesso: true, status });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err?.message });
    }
  });

  app.post("/api/pln/sincronizar", async (req, res) => {
    try {
      const ano = req.body.ano ? parseInt(String(req.body.ano), 10) : 2026;
      const resultado = await PLNSyncService.consultarPlns(ano, true);
      res.json(resultado);
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err?.message });
    }
  });



  // ============================================================
  // ROTAS DA NOVA ARQUITETURA PÚBLICA OFICIAL (SEM QUALQUER SIOP)
  // Fontes: Congresso Nacional / Portal da Transparência / SIAFI / Transferegov / Tesouro
  // ============================================================
  
  // 1. Consulta pública de Medidas Provisórias consolidadas por fontes públicas
  app.get("/api/publico/mps", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const resultado = await obterDadosOrcamentariosPublicos(ano);
      res.json({ sucesso: true, dados: resultado });
    } catch (error: any) {
      console.error("Erro na consulta pública de MPs:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro ao consultar dados públicos de MPs" });
    }
  });

  // 2. Consulta pública de Emendas Parlamentares estruturadas por codigo_emenda (12 dígitos)
  app.get("/api/publico/emendas", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const filtros = {
        parlamentar: req.query.parlamentar ? String(req.query.parlamentar) : undefined,
        partido: req.query.partido ? String(req.query.partido) : undefined,
        uf: req.query.uf ? String(req.query.uf) : undefined,
        tipoEmenda: req.query.tipoEmenda ? String(req.query.tipoEmenda) : undefined,
        codigoEmenda: req.query.codigoEmenda ? String(req.query.codigoEmenda) : undefined,
      };
      const resultado = await obterEmendasParlamentaresPublicas(ano, filtros);
      res.json({ sucesso: true, dados: resultado });
    } catch (error: any) {
      console.error("Erro na consulta pública de Emendas:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro ao consultar emendas públicas" });
    }
  });

  // 3. Auditoria e Reconciliação Multi-Fontes (regras automáticas de integridade)
  app.get("/api/publico/auditoria", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const resultado = await executarAuditoriaMultiFontes(ano);
      res.json({ sucesso: true, dados: resultado });
    } catch (error: any) {
      console.error("Erro na auditoria pública:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro na auditoria pública multi-fontes" });
    }
  });

  // Rota 1: Consulta SIOP Medidas Provisórias (Chama APIs Oficiais em tempo real - Suporta GET e POST)
  const handlerConsultaSiop = async (req: express.Request, res: express.Response) => {
    try {
      const params = req.method === "POST" ? { ...req.query, ...req.body } : req.query;
      let anos: number[] = [];
      if (params.anos) {
        const rawAnos = Array.isArray(params.anos) 
          ? params.anos 
          : String(params.anos).split(",");
        anos = rawAnos
          .map((a: any) => parseInt(String(a).trim(), 10))
          .filter((a: number) => !isNaN(a) && a > 2000);
      } else if (params.ano) {
        const rawAnos = Array.isArray(params.ano)
          ? params.ano
          : String(params.ano).split(",");
        anos = rawAnos
          .map((a: any) => parseInt(String(a).trim(), 10))
          .filter((a: number) => !isNaN(a) && a > 2000);
      }

      if (anos.length === 0) {
        anos = [new Date().getFullYear()];
      }

      const incluirReabertas = params.incluirReabertas !== "false" && params.incluirReabertas !== false;
      const dataHoraLocal = typeof params.dataHoraLocal === "string" ? params.dataHoraLocal : undefined;
      const forcarAtualizacao = params.forcarAtualizacao === "true" || params.forcarAtualizacao === true || params.forcarDownload === "true" || params.forcarDownload === true;
      const chaveApiDados = (req.headers['chave-api-dados'] as string) || (params.chave as string) || (params.chaveApiDados as string);
      const resultado = await consultarSiopMedidasProvisorias(anos, incluirReabertas, dataHoraLocal, forcarAtualizacao, chaveApiDados);
      res.json(resultado);
    } catch (error: any) {
      console.error("Erro ao consultar APIs Oficiais do SIOP/Senado:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro na consulta às APIs Oficiais" });
    }
  };

  app.get("/api/siop/consultar", handlerConsultaSiop);
  app.post("/api/siop/consultar", handlerConsultaSiop);

  // Rota MPs: Status e data da última atualização da base legal oficial
  app.get("/api/siop/status-base", (req, res) => {
    try {
      const status = obterStatusBaseLegalMp();
      res.json({ sucesso: true, ...status });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota MPs: Sincronização explícita da base legal do Senado
  app.post("/api/siop/verificar-atualizacao-base", async (req, res) => {
    try {
      const forcar = req.body?.forcar === true;
      const anos = Array.isArray(req.body?.anos) ? req.body.anos : [2026];
      const resultado = await verificarESincronizarBaseLegalMpSeNecessario(anos, true, forcar);
      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota MPs: Consulta em lote de Relatórios Legislativos, Notas Técnicas e Relatores no Senado Federal
  app.post("/api/senado/mps-relatorios", async (req, res) => {
    try {
      const materiasRaw = Array.isArray(req.body?.materias) ? req.body.materias : [];
      if (materiasRaw.length === 0) {
        return res.json({ sucesso: true, dados: {} });
      }
      const forcar = req.body?.forcar === true;
      const materiasValidadas = materiasRaw
        .slice(0, 100)
        .filter((m: any) => m && typeof m === "object")
        .map((m: any) => ({
          chave: typeof m.chave === "string" ? m.chave.slice(0, 40) : undefined,
          numero: m.numero !== undefined ? String(m.numero).replace(/\D/g, "").slice(0, 10) : undefined,
          ano: m.ano !== undefined ? Number(m.ano) : undefined,
          codigoMateria: m.codigoMateria !== undefined ? String(m.codigoMateria).replace(/\D/g, "").slice(0, 15) : undefined
        }));

      const dados = await consultarRelatoriosLoteMps(materiasValidadas, forcar);
      res.json({ sucesso: true, dados });
    } catch (error: any) {
      console.error("[API Senado MPs Relatórios] Erro:", error);
      res.status(500).json({ sucesso: false, erro: error?.message || "Erro ao consultar relatórios das MPs no Senado" });
    }
  });

  // Rota MPs: Status da integração com a API do Portal da Transparência (CGU)
  app.get("/api/portal-transparencia/mps/status", (req, res) => {
    try {
      const chaveHeader = (req.headers['chave-api-dados'] as string) || (req.query.chave as string) || (req.query.chaveApiDados as string);
      const status = obterStatusSincronizacaoPortalTransparencia(chaveHeader);
      res.json({ sucesso: true, ...status });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota para testar e validar a chave cadastrada pelo usuário na API da CGU
  app.post("/api/portal-transparencia/validar-chave", async (req, res) => {
    try {
      const chave = (req.headers['chave-api-dados'] as string) || req.body?.chave || req.body?.chaveApiDados;
      const resultado = await validarChaveApiPortalTransparencia(chave);
      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({
        valido: false,
        status: 500,
        erro: error.message || "Erro inesperado ao validar chave de API."
      });
    }
  });

  // Rota MPs: Sincronizar empenhos de MPs via API de Despesas do Portal da Transparência (CGU)
  // Utiliza GET /api-de-dados/despesas/plano-orcamentario + GET /api-de-dados/despesas/por-funcional-programatica/movimentacao-liquida
  app.post("/api/portal-transparencia/mps/sincronizar", async (req, res) => {
    try {
      const chave = (req.headers['chave-api-dados'] as string) || req.body?.chaveApiDados || req.body?.chave;
      const ano = req.body?.ano ? parseInt(String(req.body.ano), 10) : 2026;
      const mpFiltro = req.body?.mp ? String(req.body.mp).trim() : undefined;
      const forcarTotal = req.body?.forcarTotal === true;
      const resultado = await sincronizarEmpenhosMpsComPortalTransparencia(isNaN(ano) ? 2026 : ano, mpFiltro, chave, { forcarTotal });
      res.json(resultado);
    } catch (error: any) {
      console.error("Erro na sincronização de MPs com o Portal da Transparência:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro na sincronização" });
    }
  });

  // =========================================================================
  // ROTAS: HISTÓRICO DE ATUALIZAÇÕES & CONSULTA DUAL (SIOP + PORTAL TRANSPARÊNCIA)
  // =========================================================================

  // 1. Obter Histórico de Atualizações (Provedor e Locais)
  app.get("/api/atualizacoes/historico", (req, res) => {
    try {
      const modulo = req.query.modulo ? String(req.query.modulo).toUpperCase() : undefined;
      const historico = obterHistoricoAtualizacoes(modulo);
      res.json({ sucesso: true, historico });
    } catch (error: any) {
      console.error("Erro ao obter histórico de atualizações:", error);
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // 2. Disparar Sincronização Dual Imediata (SIOP + Portal da Transparência + Senado)
  app.post("/api/atualizacoes/sincronizar-dual", async (req, res) => {
    try {
      const anos = Array.isArray(req.body?.anos) ? req.body.anos.map(Number) : [req.body?.ano ? Number(req.body.ano) : 2026];
      const modulo = req.body?.modulo === "EMENDAS" ? "EMENDAS" : "MPS";
      const origem = req.body?.origem || "PROVEDOR_MANUAL";
      const usuario = req.body?.usuario || "Operador do Sistema";
      const chaveApiDados = (req.headers["chave-api-dados"] as string) || req.body?.chaveApiDados;

      const resultado = await executarSincronizacaoDual(anos, modulo, origem, usuario, chaveApiDados);
      res.json(resultado);
    } catch (error: any) {
      console.error("Erro na execução da sincronização dual:", error);
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // 3. Download/Visualização de Arquivo Bruto Gerado
  app.get("/api/atualizacoes/arquivo-bruto/:nome", (req, res) => {
    try {
      const nomeSanitizado = path.basename(req.params.nome);
      const caminhoArquivo = path.join(process.cwd(), "server", "data", "raw", nomeSanitizado);

      if (!fs.existsSync(caminhoArquivo)) {
        return res.status(404).json({ sucesso: false, erro: "Arquivo bruto não encontrado." });
      }

      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", `attachment; filename="${nomeSanitizado}"`);
      const fileStream = fs.createReadStream(caminhoArquivo);
      fileStream.pipe(res);
    } catch (error: any) {
      console.error("Erro ao ler arquivo bruto:", error);
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // =========================================================================
  // ROTAS: API DO AGENTE DE IA (CARGA AUTOMÁTICA DE DADOS DUAIS E CSV)
  // =========================================================================

  // 1. Endpoint Principal: Carga de Arquivos efetuada por Agente de IA
  app.post("/api/agente-ia/carga", async (req, res) => {
    try {
      const authVal = validarAutenticacaoAgente(req.headers);
      if (!authVal.autenticado) {
        return res.status(401).json({
          sucesso: false,
          erro: authVal.motivoErro || "Acesso negado. Autenticação do Agente de IA inválida."
        });
      }

      const moduloRaw = String(req.body?.modulo || req.body?.module || "MPS").toUpperCase();
      const modulo = moduloRaw.includes("EMENDA") ? "EMENDAS" : "MPS";
      const conteudo = req.body?.conteudo || req.body?.content || req.body?.csvConteudo || req.body?.csv;
      const nomeArquivo = req.body?.nomeArquivo || req.body?.filename || `carga_agente_${modulo.toLowerCase()}.csv`;
      const anoExercicio = req.body?.ano ? Number(req.body.ano) : 2026;

      const resultado = await executarCargaAgenteIa({
        modulo,
        conteudo,
        nomeArquivo,
        usuarioEmail: authVal.usuarioEmail,
        anoExercicio
      });

      res.json(resultado);
    } catch (error: any) {
      console.error("Erro na rota /api/agente-ia/carga:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Falha na execução da carga pelo Agente de IA." });
    }
  });

  // 2. Status e Validação de Conectividade do Agente de IA
  app.get("/api/agente-ia/status", (req, res) => {
    try {
      const authVal = validarAutenticacaoAgente(req.headers);
      const config = obterConfigAgenteIa();
      res.json({
        sucesso: true,
        autenticado: authVal.autenticado,
        usuarioAutorizado: config.usuarioEmailAutorizado,
        permissoes: config.permissoes,
        statusSistema: "Online - Pronto para receber cargas do Agente de IA"
      });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // 3. Obter Configurações, Chave e Documentação do Agente de IA
  app.get("/api/agente-ia/config", (req, res) => {
    try {
      const config = obterConfigAgenteIa();
      res.json({
        sucesso: true,
        config
      });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Consulta de Emendas Parlamentares (Senado e Câmara dos Deputados)
  app.get("/api/emendas/consultar", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const casasQuery = req.query.casas ? String(req.query.casas).split(",") : ["SENADO"];
      const casasValidas: Array<'SENADO' | 'CAMARA'> = [];
      if (casasQuery.includes("SENADO")) casasValidas.push("SENADO");
      if (casasQuery.includes("CAMARA")) casasValidas.push("CAMARA");
      const casasFinais = casasValidas.length > 0 ? casasValidas : (["SENADO"] as Array<'SENADO' | 'CAMARA'>);
      const partido = req.query.partido ? String(req.query.partido).trim() : "TODOS";

      // Marcadores de Resultado Primário: RP6 (Individuais), RP7 (Bancada), RP8 (Comissão)
      const rpsQuery = req.query.rps ? String(req.query.rps).split(",") : ["RP6"];
      const rpsValidos: Array<'RP6' | 'RP7' | 'RP8'> = [];
      if (rpsQuery.includes("RP6") || rpsQuery.includes("6")) rpsValidos.push("RP6");
      if (rpsQuery.includes("RP7") || rpsQuery.includes("7")) rpsValidos.push("RP7");
      if (rpsQuery.includes("RP8") || rpsQuery.includes("8")) rpsValidos.push("RP8");
      const rpsFinais = rpsValidos.length > 0 ? rpsValidos : (["RP6"] as Array<'RP6' | 'RP7' | 'RP8'>);

      // Ao clicar em "Iniciar consulta", o app verifica se o arquivo está atualizado.
      // Se não houve atualização no dia, faz o download das informações e grava o arquivo atualizado.
      // Se a base já foi atualizada na data de hoje, reaproveita o arquivo local sem novo download.
      const forcarDownload = req.query.forcarDownload === "true";
      try {
        await verificarEAtualizarBaseSeNecessario(forcarDownload);
      } catch (eVerif: any) {
        console.warn("[Emendas] Aviso na verificação de atualização:", eVerif.message);
      }

      if (forcarDownload) {
        limparCacheEmendas();
      }

      const resultado = await consultarEmendasParlamentares(
        isNaN(ano) ? 2026 : ano,
        casasFinais,
        partido,
        rpsFinais
      );
      
      const statusBase = obterStatusBaseOficial();
      res.json({
        ...resultado,
        statusBaseOficial: statusBase
      });
    } catch (error: any) {
      console.error("Erro ao consultar Emendas Parlamentares:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro ao consultar emendas parlamentares" });
    }
  });

  // Rota Emendas: Status e data da última atualização da base oficial
  app.get("/api/emendas/status-base", (req, res) => {
    try {
      const status = obterStatusBaseOficial();
      res.json({ sucesso: true, ...status });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Re-hidratar base/timestamp do provedor no container após republicação
  app.post("/api/emendas/sincronizar-base-provedor", (req, res) => {
    try {
      const { timestampCargaProvedor, csvConteudo, nomeArquivo, ano } = req.body || {};
      const tsNovo = Number(timestampCargaProvedor) || 0;
      const tsAtual = obterTimestampCargaAdministrador("emendas");

      if (typeof csvConteudo === "string" && csvConteudo.trim().length > 100 && tsNovo >= tsAtual) {
        try {
          const caminhoCsv = path.join(process.cwd(), "server", "emendasBaseOficial.csv");
          fs.writeFileSync(caminhoCsv, csvConteudo, "utf-8");
          processarRelatorioOficialSiop(csvConteudo, ano ? Number(ano) : 2026);
          limparCacheEmendas();
        } catch (eCsv) {
          console.warn("[Emendas] Aviso ao re-hidratar CSV de emendas:", eCsv);
        }
      }

      if (tsNovo > 0 && tsNovo >= tsAtual) {
        const caminhoMeta = path.join(process.cwd(), "server", "baseAtualizacaoMeta.json");
        let metaAtual: Record<string, any> = {};
        if (fs.existsSync(caminhoMeta)) {
          try {
            metaAtual = JSON.parse(fs.readFileSync(caminhoMeta, "utf-8"));
          } catch (_) {}
        }
        const dataRef = new Date(tsNovo);
        const novoMeta = {
          ...metaAtual,
          existe: true,
          ultimaAtualizacao: dataRef.toISOString(),
          dataAtualizacaoFormatada:
            dataRef.toLocaleDateString("pt-BR") +
            " às " +
            dataRef.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          dataAtualizacaoDia: dataRef.toISOString().slice(0, 10),
          foiAtualizadoHoje: dataRef.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10),
          origem: metaAtual.origem || `Upload pelo Administrador (${nomeArquivo || "SIOP"})`,
          timestampCargaAdministrador: tsNovo,
          gravadoEm: dataRef.toISOString()
        };
        fs.writeFileSync(caminhoMeta, JSON.stringify(novoMeta, null, 2), "utf-8");
      }

      res.json({ sucesso: true, status: obterStatusBaseOficial() });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Verificar atualização diária e baixar se necessário
  app.post("/api/emendas/verificar-atualizacao", async (req, res) => {
    try {
      const forcar = req.body?.forcar === true;
      const resultado = await verificarEAtualizarBaseSeNecessario(forcar);
      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/emendas/limpar-cache", (req, res) => {
    limparCacheEmendas();
    res.json({ sucesso: true, mensagem: "Cache de emendas parlamentares limpo com sucesso." });
  });

  // Rota Emendas: Sincronizar em tempo real com a API do SIOP
  app.post("/api/emendas/sincronizar-siop", async (req, res) => {
    try {
      const ano = req.body?.ano ? parseInt(String(req.body.ano), 10) : 2026;
      const resp = await sincronizarDadosApiSiop(ano);
      limparCacheEmendas();
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Consulta de Documentos de Despesa SIAFI Vinculados a uma Emenda
  // Rota: GET https://api.portaldatransparencia.gov.br/api-de-dados/emendas/documentos/{codigo}
  app.get("/api/emendas/documentos/:codigo", async (req, res) => {
    try {
      const codigoEmenda = req.params.codigo;
      const chave = (req.headers['chave-api-dados'] as string) || (req.query.chave as string);
      const docs = await consultarDocumentosEmendaPortal(codigoEmenda, chave);
      res.json({ sucesso: true, codigoEmenda, total: docs.length, documentos: docs });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Detalhes Completos do Documento de Despesa SIAFI (endereço, município favorecido, justificativa)
  // Rota: GET https://api.portaldatransparencia.gov.br/api-de-dados/despesas/documentos/{codigoDocumento}
  app.get("/api/emendas/despesas/documentos/:codigoDocumento", async (req, res) => {
    try {
      const codigoDocumento = req.params.codigoDocumento;
      const chave = (req.headers['chave-api-dados'] as string) || (req.query.chave as string);
      const detalhe = await consultarDetalhesDocumentoDespesaPortal(codigoDocumento, chave);
      if (!detalhe) {
        return res.status(404).json({ sucesso: false, erro: "Documento de despesa não localizado ou chave não configurada." });
      }
      res.json({ sucesso: true, documento: detalhe });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota de proxy de fotos oficiais de parlamentares com cache em memória e tratamento de redirecionamento
  const cacheFotosParlamentares = new Map<string, { buffer: Buffer; contentType: string; timestamp: number }>();
  app.get("/api/parlamentares/foto", async (req, res) => {
    try {
      const urlQuery = String(req.query.url || "").trim();
      const idQuery = String(req.query.id || "").trim();

      let targetUrl = urlQuery;
      if (!targetUrl && idQuery) {
        targetUrl = `https://legis.senado.leg.br/senadores/fotos-oficiais/${idQuery}`;
      }

      if (!targetUrl) {
        return res.status(400).send("URL da foto não fornecida.");
      }

      if (targetUrl.startsWith("http://")) {
        targetUrl = targetUrl.replace("http://", "https://");
      }

      // Normaliza URLs legadas do Senado
      if (targetUrl.includes("www.senado.leg.br/senadores/img/fotos-oficiais/senador")) {
        const match = targetUrl.match(/senador(\d+)\.jpg/);
        if (match && match[1]) {
          targetUrl = `https://legis.senado.leg.br/senadores/fotos-oficiais/${match[1]}`;
        }
      }

      const agora = Date.now();
      const emCache = cacheFotosParlamentares.get(targetUrl);
      if (emCache && agora - emCache.timestamp < 24 * 60 * 60 * 1000) {
        res.setHeader("Content-Type", emCache.contentType);
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.setHeader("Access-Control-Allow-Origin", "*");
        return res.send(emCache.buffer);
      }

      let resp = await fetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
        }
      });

      if (!resp.ok && targetUrl.includes("legis.senado.leg.br")) {
        // Tenta endpoint alternativo do Senado
        const matchId = targetUrl.match(/\/(\d+)$/);
        if (matchId && matchId[1]) {
          const altUrl = `https://www.senado.leg.br/senadores/img/fotos-oficiais/senador${matchId[1]}.jpg`;
          try {
            const respAlt = await fetch(altUrl, {
              headers: { "User-Agent": "Mozilla/5.0" }
            });
            if (respAlt.ok) {
              resp = respAlt;
              targetUrl = altUrl;
            }
          } catch {}
        }
      }

      if (!resp.ok) {
        return res.status(resp.status).send("Foto não encontrada");
      }

      const contentType = resp.headers.get("content-type") || "image/jpeg";
      const arrayBuffer = await resp.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      cacheFotosParlamentares.set(targetUrl, { buffer, contentType, timestamp: agora });

      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.send(buffer);
    } catch (e: any) {
      console.warn("[FotoProxy] Falha ao carregar foto do parlamentar:", e.message);
      res.status(502).send("Falha ao carregar foto do parlamentar");
    }
  });

  // Rota Emendas: Transferências Especiais (Transferegov.br / Emendas Pix - Art. 166-A)
  // Endpoints: /especiais/planos-acao-especiais e /transferencias-especiais?ano={ano}&uf={uf}
  app.get("/api/emendas/transferencias-especiais", async (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : 2026;
      const uf = req.query.uf ? String(req.query.uf).trim().toUpperCase() : undefined;
      const codParlamentar = req.query.codigoParlamentar ? String(req.query.codigoParlamentar).trim() : undefined;
      const nomeParlamentar = req.query.nomeParlamentar ? String(req.query.nomeParlamentar).trim() : undefined;

      let resultados = await consultarPlanosAcaoEspeciaisTransferegov({
        ano,
        codigoParlamentar: codParlamentar,
        nomeParlamentar
      });

      if (resultados.length === 0) {
        resultados = await consultarTransferenciasEspeciaisTransferegov({ ano });
      }

      res.json({ sucesso: true, ano, uf, total: resultados.length, transferencias: resultados });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Enriquecimento de Destinos com Execução Real (SIAFI / Transferegov)
  // Desce ao nível da despesa (NE/OB e Pix) e assegura a preservação da dotação na LOA
  app.post("/api/emendas/enriquecer-destinos-autor", async (req, res) => {
    try {
      const { autor, ano, chave } = req.body;
      if (!autor || !autor.destinos) {
        return res.status(400).json({ sucesso: false, erro: "Autor e lista de destinos são obrigatórios." });
      }

      const chaveFinal = (req.headers['chave-api-dados'] as string) || chave;
      const resultado = await enriquecerDestinosComExecucaoReal(
        autor.destinos,
        {
          codigoAutorOrcamento: autor.codigoAutorOrcamento || autor.codigoParlamentar,
          codigoParlamentar: autor.codigoParlamentar || autor.codigoAutorOrcamento,
          nomeParlamentar: autor.nomeParlamentar,
          nomeCompleto: autor.nomeCompleto || autor.nomeParlamentar,
          uf: autor.uf,
          partido: autor.partido || '',
          foto: autor.foto || '',
          email: autor.email || '',
          quantidadeEmendas: autor.quantidadeEmendas || 1,
          tipoEmenda: autor.tipoEmenda,
          dotacaoTotal: autor.dotacaoTotal,
          valorEmpenhado: autor.valorEmpenhado,
          percentualEmpenhado: autor.percentualEmpenhado || 0,
          valorLiquidado: autor.valorLiquidado || 0,
          valorPago: autor.valorPago,
          percentualPago: autor.percentualPago || 0,
          saldoAEmpenhar: autor.saldoAEmpenhar || 0,
          saldoAPagar: autor.saldoAPagar || 0,
          destinos: autor.destinos,
          lotesLoa: autor.lotesLoa || []
        },
        chaveFinal
      );

      res.json({
        sucesso: true,
        destinos: resultado.destinos,
        localidadesAplicacao: resultado.localidadesAplicacao,
        favorecidosFinanceiros: resultado.favorecidosFinanceiros,
        transferenciasInstrumentos: resultado.transferenciasInstrumentos,
        documentosDespesa: resultado.documentosDespesa,
        resumoFinanceiro: resultado.resumoFinanceiro,
        statusQualidade: resultado.statusQualidade,
        fonteUtilizada: resultado.fonteUtilizada,
        totalEnriquecidos: resultado.totalEnriquecidos
      });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Consulta Dados Abertos Oficiais da CGU por Código de Emenda (12 Dígitos)
  app.get("/api/emendas/cgu/:codigoEmenda", (req, res) => {
    try {
      const codigo = req.params.codigoEmenda;
      const dados = buscarDadosOficiaisEmendaCgu(codigo);
      res.json({ sucesso: true, dados });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Listagem analítica de Documentos de Despesa e Destinos (Emendas -> NE -> Município Aplicação -> Favorecido)
  app.get("/api/emendas/documentos-destinos", (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : undefined;
      const filtros = {
        codigoAutor: req.query.codigoAutor ? String(req.query.codigoAutor) : undefined,
        uf: req.query.uf ? String(req.query.uf) : undefined,
        municipio: req.query.municipio ? String(req.query.municipio) : undefined,
        fase: req.query.fase ? String(req.query.fase) : undefined,
      };
      const resultado = listarDocumentosDestinos(ano, filtros);
      res.json({ sucesso: true, total: resultado.length, dados: resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Consolidação Territorial por Município (Chave: codigoIbgeDestino)
  app.get("/api/emendas/consolidado-municipios", (req, res) => {
    try {
      const ano = req.query.ano ? parseInt(String(req.query.ano), 10) : undefined;
      const filtros = {
        uf: req.query.uf ? String(req.query.uf) : undefined,
        autor: req.query.autor ? String(req.query.autor) : undefined,
      };
      const resultado = consolidarPorMunicipio(ano, filtros);
      res.json({ sucesso: true, total: resultado.length, dados: resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Emendas: Ingestão de Relatório Oficial Exportado do Painel do Orçamento / SIOP (CSV, TSV, JSON)
  const handlerUploadEmendas = (req: any, res: any) => {
    try {
      const { conteudo, ano, nomeArquivo, usuarioEmail, salvarNoProvedor } = req.body;
      if (!conteudo || typeof conteudo !== "string") {
        return res.status(400).json({ sucesso: false, erro: "Conteúdo do relatório do SIOP é obrigatório." });
      }

      const deveSalvarNoProvedor = salvarNoProvedor !== false;

      // Persiste arquivo bruto no provedor mantendo estritamente o último arquivo de emendas
      if (deveSalvarNoProvedor) {
        try {
          armazenarArquivoBrutoNoServidor(
            conteudo, 
            nomeArquivo || "relatorio_emendas_siop.csv", 
            usuarioEmail || "administrador",
            "emendas"
          );
        } catch (errBruto) {
          console.warn("[Provedor] Aviso ao arquivar arquivo bruto de emendas:", errBruto);
        }
      }

      const resultado = processarRelatorioOficialSiop(conteudo, ano ? parseInt(String(ano), 10) : 2026);
      if (deveSalvarNoProvedor) {
        limparCacheEmendas();
      }
      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  };

  app.post("/api/emendas/upload-relatorio-siop", handlerUploadEmendas);
  app.post("/api/emendas/upload", handlerUploadEmendas);

  // Rota Emendas: Ingestão e Atualização Direta da Base Pública Oficial da CGU / Portal da Transparência
  app.post("/api/emendas/atualizar-base-publica", async (req, res) => {
    try {
      const resp = await baixarEAtualizarBasePublicaCgu();
      limparCacheEmendas();
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // ============================================================
  // ROTAS DO MÓDULO DE APIS E INTEGRAÇÕES EXTERNAS
  // ============================================================

  // Obter logs de requisições de APIs com filtros e métricas
  app.get("/api/apis/logs", (req, res) => {
    try {
      const servico = req.query.servico ? String(req.query.servico) : undefined;
      const metodo = req.query.metodo ? String(req.query.metodo) : undefined;
      const status = req.query.status ? String(req.query.status) : undefined;
      const busca = req.query.busca ? String(req.query.busca) : undefined;
      const limite = req.query.limite ? parseInt(String(req.query.limite), 10) : 150;

      const resultado = obterLogsApis({ servico, metodo, status, busca, limite });
      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Testar todas as conexões de APIs e registrar novos logs em tempo real
  app.post("/api/apis/testar-todas", async (req, res) => {
    try {
      const resultados = await testarTodasConexoesApis();
      const logsAtualizados = obterLogsApis({ limite: 150 });
      res.json({ sucesso: true, resultados, ...logsAtualizados });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Limpar histórico de logs de APIs
  app.delete("/api/apis/logs", (req, res) => {
    try {
      limparLogsApis();
      const resultado = obterLogsApis({ limite: 150 });
      res.json({ sucesso: true, mensagem: "Histórico de logs de APIs reiniciado com sucesso.", ...resultado });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Registrar um novo log via frontend ou serviço
  app.post("/api/apis/logs", (req, res) => {
    try {
      const log = registrarLogApi(req.body);
      res.json({ sucesso: true, log });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // ============================================================
  // ROTAS ADMINISTRATIVAS: AGENDADOR DIÁRIO E PAINEL DE CONTROLE SIOP
  // ============================================================

  // Rota Admin: Obter Status e Diagnóstico Completo da Ingestão e Agendador
  app.get("/api/admin/siop/status", (req, res) => {
    try {
      const diagnostico = obterDiagnosticoAdmin();
      res.json({ sucesso: true, diagnostico });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Admin: Executar Sincronização Sob Demanda (Manual)
  app.post("/api/admin/siop/sincronizar", async (req, res) => {
    try {
      const ano = req.body?.ano ? parseInt(String(req.body.ano), 10) : 2026;
      const tipo = req.body?.tipo === "AUTOMATICA" ? "AUTOMATICA" : "MANUAL";
      const resultado = await executarSincronizacaoServidor(tipo, isNaN(ano) ? 2026 : ano);
      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Admin: Configurar Parâmetros do Agendador (Ativo/Inativo, Intervalo em horas)
  app.post("/api/admin/siop/configurar-agendador", (req, res) => {
    try {
      const { ativo, intervaloHoras } = req.body;
      if (typeof ativo === "boolean") {
        if (ativo) {
          iniciarAgendadorDiario(intervaloHoras ? parseInt(String(intervaloHoras), 10) : 24);
        } else {
          pararAgendador();
        }
      } else if (intervaloHoras) {
        iniciarAgendadorDiario(parseInt(String(intervaloHoras), 10));
      }
      const diagnostico = obterDiagnosticoAdmin();
      res.json({ sucesso: true, diagnostico });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Admin: Limpar Caches em Memória
  app.post("/api/admin/siop/limpar-cache", (req, res) => {
    try {
      limparTodosOsCaches();
      res.json({ sucesso: true, mensagem: "Caches em memória do SIOP e de emendas limpos com sucesso." });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Admin: Limpar Histórico de Logs
  app.post("/api/admin/siop/limpar-logs", (req, res) => {
    try {
      limparHistoricoLogs();
      res.json({ sucesso: true, mensagem: "Histórico de logs de sincronização limpo com sucesso." });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.0: Obter Base de Dados Ativa em Memória
  app.get("/api/siop/base-ativa", (req, res) => {
    try {
      const ativa = obterBaseDadosAtiva();
      res.json({ sucesso: true, dados: ativa });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.1: Limpar Base de Dados de MPs
  app.post("/api/siop/limpar-base", (req, res) => {
    try {
      const resp = limparBaseDados();
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.2: Histórico de Consultas
  app.get("/api/siop/historico", (req, res) => {
    try {
      const historico = obterHistoricoConsultas();
      res.json({ sucesso: true, historico });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.3: Obter Consulta Específica do Histórico
  app.get("/api/siop/historico/:id", (req, res) => {
    try {
      const item = obterConsultaHistoricoPorId(req.params.id);
      if (!item) {
        return res.status(404).json({ sucesso: false, erro: "Consulta histórica não encontrada" });
      }
      res.json({ sucesso: true, item });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.4: Deletar Consulta Individual do Histórico
  app.delete("/api/siop/historico/:id", (req, res) => {
    try {
      const resp = deletarConsultaHistoricoPorId(req.params.id);
      if (!resp.sucesso) {
        return res.status(404).json(resp);
      }
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.5: Carregar/Restaurar Consulta do Histórico como Base Ativa
  app.post("/api/siop/historico/:id/carregar", (req, res) => {
    try {
      const resp = carregarConsultaHistoricoComoAtiva(req.params.id);
      if (!resp.sucesso) {
        return res.status(404).json(resp);
      }
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.6: Limpar Todo o Histórico de Consultas
  app.delete("/api/siop/historico", (req, res) => {
    try {
      const resp = limparHistoricoConsultas();
      res.json(resp);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 1.1: Upload de Consulta SIOP (Processamento de arquivo CSV exportado do SIOP online com consolidação por MP)
  app.post("/api/siop/upload-csv", async (req, res) => {
    try {
      const { csvConteudo, nomeArquivo, incluirReabertas, dataHoraLocal } = req.body;
      if (!csvConteudo || typeof csvConteudo !== "string") {
        return res.status(400).json({ sucesso: false, erro: "Conteúdo do arquivo CSV do SIOP é obrigatório." });
      }

      // Salva no provedor mantendo estritamente o último arquivo de MPs
      try {
        armazenarArquivoBrutoNoServidor(
          csvConteudo,
          nomeArquivo || "consulta_siop.csv",
          "administrador",
          "mps"
        );
      } catch (errBruto) {
        console.warn("[Provedor] Aviso ao arquivar arquivo bruto de MPs:", errBruto);
      }

      const resultado = await processarArquivoConsultaSiopCSV(
        csvConteudo,
        nomeArquivo || "consulta_siop.csv",
        incluirReabertas !== false,
        typeof dataHoraLocal === "string" ? dataHoraLocal : undefined
      );

      try {
        const dirData = path.join(process.cwd(), "server", "data");
        if (!fs.existsSync(dirData)) fs.mkdirSync(dirData, { recursive: true });
        const caminhoBase = path.join(dirData, "mpsConsolidadasAtivas.json");
        fs.writeFileSync(caminhoBase, JSON.stringify(resultado, null, 2), "utf-8");
      } catch (eSave) {
        console.warn("[Provedor] Aviso ao persistir mpsConsolidadasAtivas.json no upload-csv:", eSave);
      }

      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      console.error("Erro no processamento do upload SIOP CSV:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro ao processar arquivo CSV do SIOP" });
    }
  });

  // Rota 1.2: Importar Planilha CSV/Texto do SIOP em tempo real
  app.post("/api/siop/importar", (req, res) => {
    try {
      const { csvConteudo } = req.body;
      if (!csvConteudo || typeof csvConteudo !== "string") {
        return res.status(400).json({ sucesso: false, erro: "Conteúdo CSV/Texto do SIOP é obrigatório" });
      }
      const resultado = importarLinhasSiopCSV(csvConteudo);
      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      console.error("Erro ao importar planilha SIOP:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Falha ao processar arquivo do SIOP" });
    }
  });

  // Rota 1.2: Limpar Linhas Customizadas
  app.post("/api/siop/limpar-customizadas", (req, res) => {
    try {
      limparLinhasCustomizadas();
      res.json({ sucesso: true, mensagem: "Linhas customizadas removidas com sucesso" });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // =========================================================================
  // ROTAS DE AUTENTICAÇÃO E CONTROLE DE ACESSO (RBAC)
  // =========================================================================

  app.post("/api/auth/login-google", (req, res) => {
    try {
      const { email, nome, fotoUrl } = req.body;
      if (!email) {
        return res.status(400).json({ sucesso: false, erro: "E-mail Google obrigatório" });
      }
      const usuario = autenticarPorGoogleSSO(email, nome, fotoUrl);
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/auth/login-credenciais", (req, res) => {
    try {
      const { email, senha } = req.body;
      if (!email || !senha) {
        return res.status(400).json({ sucesso: false, erro: "E-mail e senha são obrigatórios" });
      }
      const usuario = autenticarPorCredenciais(email, senha);
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(401).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/auth/autocadastro", (req, res) => {
    try {
      const { email, celular, senha } = req.body;
      if (!email || !celular || !senha) {
        return res.status(400).json({ sucesso: false, erro: "E-mail, celular e senha de 4 dígitos são obrigatórios." });
      }
      const usuario = autocadastrarUsuario({ email, celular, senha });
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.get("/api/admin/usuarios", (req, res) => {
    try {
      const solicitanteEmail = (req.headers["x-usuario-email"] as string) || (req.query.solicitanteEmail as string);
      if (!solicitanteEmail) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do solicitante necessária." });
      }
      const usuarios = listarUsuarios(solicitanteEmail);
      res.json({ sucesso: true, usuarios });
    } catch (error: any) {
      res.status(403).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/admin/usuarios", (req, res) => {
    try {
      const { email, senha, nivelAcesso, nome, solicitanteEmail } = req.body;
      const solicitante = solicitanteEmail || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      const usuario = cadastrarNovoUsuario({
        email,
        nivelAcesso: "administrador",
        nome,
        criadoPor: solicitante
      });
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.delete("/api/admin/usuarios/:id", (req, res) => {
    try {
      const solicitante = (req.query.solicitanteEmail as string) || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      excluirUsuarioCadastrado(req.params.id, solicitante);
      res.json({ sucesso: true, mensagem: "Usuário excluído com sucesso." });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.patch("/api/admin/usuarios/:id/status", (req, res) => {
    try {
      const { novoStatus, solicitanteEmail } = req.body;
      const solicitante = solicitanteEmail || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      const usuario = atualizarStatusUsuario(req.params.id, novoStatus, solicitante);
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.patch("/api/admin/usuarios/:id/nivel", (req, res) => {
    try {
      const { novoNivel, solicitanteEmail } = req.body;
      const solicitante = solicitanteEmail || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      const usuario = atualizarNivelAcessoUsuario(req.params.id, novoNivel, solicitante);
      res.json({ sucesso: true, usuario });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/admin/usuarios/sincronizar", (req, res) => {
    try {
      const { usuarios, idsRemovidos } = req.body || {};
      const lista = sincronizarUsuariosEmLote(
        Array.isArray(usuarios) ? usuarios : [],
        Array.isArray(idsRemovidos) ? idsRemovidos : []
      );
      res.json({ sucesso: true, usuarios: lista });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  // =========================================================================
  // ROTAS DE REPORTE E GESTÃO DE ERROS E FALHAS
  // =========================================================================

  app.post("/api/erros/reportar", (req, res) => {
    try {
      const { titulo, modulo, descricao, prioridade, categoria, anexo, anexos, autorEmail, autorNome } = req.body;
      const relato = reportarNovoErro({
        titulo,
        modulo,
        descricao,
        prioridade,
        categoria,
        anexo,
        anexos,
        autorEmail: autorEmail || (req.headers["x-usuario-email"] as string),
        autorNome
      });
      res.json({ sucesso: true, relato });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.get("/api/erros/listar", (req, res) => {
    try {
      const solicitanteEmail = (req.headers["x-usuario-email"] as string) || (req.query.solicitanteEmail as string);
      if (!solicitanteEmail) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      const erros = listarErrosReportados(solicitanteEmail);
      res.json({ sucesso: true, erros });
    } catch (error: any) {
      res.status(403).json({ sucesso: false, erro: error.message });
    }
  });

  app.patch("/api/erros/:id/status", (req, res) => {
    try {
      const { novoStatus, solicitanteEmail } = req.body;
      const solicitante = solicitanteEmail || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      const relato = atualizarStatusRelatoErro(req.params.id, novoStatus, solicitante);
      res.json({ sucesso: true, relato });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  app.delete("/api/erros/:id", (req, res) => {
    try {
      const solicitante = (req.query.solicitanteEmail as string) || (req.headers["x-usuario-email"] as string);
      if (!solicitante) {
        return res.status(403).json({ sucesso: false, erro: "Identificação do administrador necessária." });
      }
      excluirRelatoErro(req.params.id, solicitante);
      res.json({ sucesso: true, mensagem: "Relato de erro excluído com sucesso." });
    } catch (error: any) {
      res.status(400).json({ sucesso: false, erro: error.message });
    }
  });

  // =========================================================================
  // ROTAS DE INGESTÃO DETALHADA DE CSV DO SIOP E ENRIQUECIMENTO COM APIS
  // =========================================================================

  app.post("/api/siop/ingestao-detalhada", async (req, res) => {
    try {
      const { csvConteudo, nomeArquivo, usuarioEmail, dataHoraLocal, salvarNoProvedor } = req.body;
      if (!csvConteudo || typeof csvConteudo !== "string") {
        return res.status(400).json({ sucesso: false, erro: "Conteúdo do arquivo CSV do SIOP é obrigatório." });
      }

      const deveSalvarNoProvedor = salvarNoProvedor !== false;

      const resultado = await processarEEnriquecerCsvSiop(
        csvConteudo,
        nomeArquivo || "consulta_detalhada_siop.csv",
        usuarioEmail || "sistema",
        typeof dataHoraLocal === "string" ? dataHoraLocal : undefined,
        deveSalvarNoProvedor
      );

      res.json(resultado);
    } catch (error: any) {
      console.error("Erro na ingestão detalhada do CSV SIOP:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro no processamento da planilha do SIOP." });
    }
  });

  app.get("/api/siop/sincronizar-senado", async (req, res) => {
    try {
      const ano = parseInt(req.query.ano as string, 10) || new Date().getFullYear();
      await Promise.allSettled([
        sincronizarMpvAnoSenado(ano),
        sincronizarMpvAnoSenado(ano - 1),
        sincronizarMpvTramitandoSenado()
      ]);
      const mps = await buscarProcessosMpvPorAno(ano);
      res.json({ sucesso: true, ano, totalMpsSenado: mps.length, mps });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.get("/api/siop/base-consolidada", async (req, res) => {
    try {
      const dados = await obterBaseConsolidadaSalva();
      if (!dados) {
        return res.json({ sucesso: false, dados: null, mensagem: "Nenhuma base consolidada encontrada ainda." });
      }
      let timestampCargaProvedor = obterTimestampCargaAdministrador("mps");
      if (!timestampCargaProvedor) {
        const caminhoBase = path.join(process.cwd(), "server", "data", "mpsConsolidadasAtivas.json");
        if (fs.existsSync(caminhoBase)) {
          try {
            timestampCargaProvedor = fs.statSync(caminhoBase).mtime.getTime();
          } catch (_) {}
        }
      }
      res.json({ sucesso: true, dados, timestampCargaProvedor: timestampCargaProvedor || Date.now() });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/siop/base-consolidada", async (req, res) => {
    try {
      const { dados, timestampCargaProvedor } = req.body;
      const tsRecebido = Number(timestampCargaProvedor) || Date.now();
      const tsServidorAtual = obterTimestampCargaAdministrador("mps");

      if (dados && Array.isArray(dados.medidas) && dados.medidas.length > 0) {
        // Somente atualiza o servidor se o timestamp recebido for igual ou mais recente que o do servidor
        if (!tsServidorAtual || tsRecebido >= tsServidorAtual) {
          definirBaseDadosAtiva(dados);
          const dirData = path.join(process.cwd(), "server", "data");
          if (!fs.existsSync(dirData)) fs.mkdirSync(dirData, { recursive: true });
          const caminhoBase = path.join(dirData, "mpsConsolidadasAtivas.json");
          fs.writeFileSync(caminhoBase, JSON.stringify(dados, null, 2), "utf-8");

          // Atualiza também o baseAtualizacaoMpMeta.json para que o servidor não retorne datas antigas (ex: 28 dias atrás)
          const caminhoMetaMp = path.join(process.cwd(), "server", "baseAtualizacaoMpMeta.json");
          const dataRef = new Date(tsRecebido);
          const metaMp = {
            existe: true,
            ultimaAtualizacao: dataRef.toISOString(),
            dataAtualizacaoFormatada:
              dataRef.toLocaleDateString("pt-BR") +
              " às " +
              dataRef.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
            dataAtualizacaoDia: dataRef.toISOString().slice(0, 10),
            foiAtualizadoHoje: dataRef.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10),
            origem: "Base Consolidada Sincronizada com o Provedor (Firestore / SIOP)",
            totalMps: dados.medidas.length,
            emDownload: false,
            mensagem: "Base consolidada sincronizada com a carga mais recente do provedor.",
            timestampCargaAdministrador: tsRecebido,
            gravadoEm: dataRef.toISOString()
          };
          fs.writeFileSync(caminhoMetaMp, JSON.stringify(metaMp, null, 2), "utf-8");
        }
      }
      res.json({ sucesso: true, mensagem: "Base consolidada sincronizada no servidor com sucesso." });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.get("/api/siop/inferencias", (req, res) => {
    try {
      const inf = obterInferenciasUltimaIngestao();
      res.json({ sucesso: true, inferencias: inf });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.get("/api/siop/arquivos-brutos", (req, res) => {
    try {
      const arquivos = listarArquivosBrutosSalvos();
      res.json({ sucesso: true, arquivos });
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota Admin: Excluir todos os arquivos gravados no provedor
  app.delete("/api/siop/arquivos-brutos", (req, res) => {
    try {
      const resultado = limparTodosArquivosProvedor();
      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  app.post("/api/siop/limpar-provedor", (req, res) => {
    try {
      const resultado = limparTodosArquivosProvedor();
      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({ sucesso: false, erro: error.message });
    }
  });

  // Rota 2: Análise e Cruzamento Inteligente com Planalto e Congresso Nacional (Gemini AI)
  app.post("/api/ai/analisar", async (req, res) => {
    try {
      const dadosConsulta: RespostaConsultaSiop = req.body.dadosConsulta;
      const termoEspecifico: string | undefined = req.body.termoEspecifico;

      if (!dadosConsulta) {
        return res.status(400).json({ erro: "dadosConsulta é obrigatório" });
      }

      const analise = await analisarCruzamentoLegislativoIA(dadosConsulta, termoEspecifico);
      res.json({ sucesso: true, analise });
    } catch (error: any) {
      console.error("Erro na análise IA:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro na análise da IA" });
    }
  });

  // Rota 3: Chat / Perguntas Orçamentárias
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { pergunta, dadosConsulta, historico, modo } = req.body;
      if (!pergunta) {
        return res.status(400).json({ erro: "pergunta é obrigatória" });
      }
      const resultado = await responderPerguntaOrcamentariaIA(pergunta, dadosConsulta, historico, modo);
      res.json({ sucesso: true, ...resultado });
    } catch (error: any) {
      console.error("Erro no chat IA:", error);
      res.status(500).json({ sucesso: false, erro: error.message || "Erro ao responder pergunta" });
    }
  });

  // Rota 4: Exportação para Word (.doc compatível) com estritamente as 6 informações solicitadas
  app.post("/api/export/word", (req, res) => {
    try {
      const dados: RespostaConsultaSiop = req.body.dados;
      if (!dados || !dados.medidas) {
        return res.status(400).json({ erro: "Dados inválidos para exportação" });
      }

      const formatBRL = (val: number) => {
        return "R$ " + (val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      };

      const obterDataVencimento = (m: any) => {
        if (m.dataVencimento && m.dataVencimento !== "N/D" && !m.dataVencimento.includes("120 dias")) {
          return m.dataVencimento;
        }
        if (!m.dataPublicacao) return "N/D";
        const partes = m.dataPublicacao.split("/");
        if (partes.length === 3) {
          const dia = parseInt(partes[0], 10);
          const mes = parseInt(partes[1], 10) - 1;
          const anoPub = parseInt(partes[2], 10);
          const d = new Date(anoPub, mes, dia);
          if (!isNaN(d.getTime())) {
            d.setDate(d.getDate() + 120);
            const dStr = String(d.getDate()).padStart(2, "0");
            const mStr = String(d.getMonth() + 1).padStart(2, "0");
            return `${dStr}/${mStr}/${d.getFullYear()}`;
          }
        }
        return "N/D";
      };

      const obterStatusValidacao = (m: any) => {
        if (m.validacaoConstitucional) {
          if (m.validacaoConstitucional.valido) {
            return m.isReaberta ? "Reabertura Conforme (Art. 167, § 2º CF)" : "Conforme";
          }
          return "Divergente";
        }
        return "Conforme";
      };

      const docContent = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
<meta charset="utf-8">
<title>Execução Orçamentária de Medidas Provisórias - ${dados.anoConsultado}</title>
<!--[if gte mso 9]>
<xml>
<w:WordDocument>
<w:View>Print</w:View>
<w:Zoom>100</w:Zoom>
<w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml>
<![endif]-->
<style>
  @page Section1 {
    size: 841.9pt 595.3pt; /* A4 Paisagem (Landscape): 297mm x 210mm */
    mso-page-orientation: landscape;
    margin: 20.0pt 25.0pt 20.0pt 25.0pt;
    mso-header-margin: 15.0pt;
    mso-footer-margin: 15.0pt;
    mso-paper-source: 0;
  }
  div.Section1 {
    page: Section1;
  }
  body { 
    font-family: 'Calibri', 'Segoe UI', Arial, sans-serif; 
    font-size: 10pt; 
    color: #1e293b; 
    line-height: 1.3; 
    padding: 10px; 
  }
  h1 { 
    font-size: 15pt; 
    color: #003366; 
    border-bottom: 2px solid #003366; 
    padding-bottom: 4px; 
    margin-bottom: 12px; 
    font-weight: bold; 
  }
  table { 
    width: 100%; 
    border-collapse: collapse; 
    margin-top: 10px; 
    margin-bottom: 14px; 
    font-size: 9.5pt; 
  }
  th { 
    background-color: #003366; 
    color: #ffffff; 
    padding: 7px 8px; 
    text-align: left; 
    border: 1px solid #002244; 
    font-weight: bold; 
  }
  td { 
    padding: 6px 8px; 
    border: 1px solid #cbd5e1; 
    vertical-align: middle; 
  }
  tr:nth-child(even) { background-color: #f8fafc; }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .badge-conforme { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 8.5pt; font-weight: bold; background-color: #dcfce7; color: #166534; }
</style>
</head>
<body>
<div class="Section1">
  <h1>Execução Orçamentária de Medidas Provisórias</h1>

  <table>
    <thead>
      <tr>
        <th style="width: 12%; text-align: center;">Número da MP</th>
        <th style="width: 7%; text-align: center;">Ano</th>
        <th style="width: 12%; text-align: center;">Data de Publicação</th>
        <th style="width: 17%; text-align: right;">Valor da Dotação</th>
        <th style="width: 17%; text-align: right;">Valor do Empenho</th>
        <th style="width: 10%; text-align: center;">% Empenhado</th>
        <th style="width: 12%; text-align: center;">Data de Vencimento</th>
        <th style="width: 13%; text-align: center;">Validação</th>
      </tr>
    </thead>
    <tbody>
      ${dados.medidas.map(m => `
        <tr>
          <td class="text-center font-bold">MP ${String(m.numero || "").replace(/\./g, "")}</td>
          <td class="text-center">${m.ano}</td>
          <td class="text-center">${m.dataPublicacao || "N/D"}</td>
          <td class="text-right">${formatBRL(m.dotacaoTotalOriginal)}</td>
          <td class="text-right">${formatBRL(m.empenhadoAcumuladoTotal)}</td>
          <td class="text-center font-bold">${Math.min(100, Math.max(0, m.percentualEmpenhado)).toFixed(2)}%</td>
          <td class="text-center">${obterDataVencimento(m)}</td>
          <td class="text-center">
            <span class="badge-conforme">${obterStatusValidacao(m)}</span>
          </td>
        </tr>
      `).join("")}
    </tbody>
  </table>
</div>
</body>
</html>
      `;

      res.setHeader("Content-Type", "application/msword; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="Execucao_Orcamentaria_MPs_${dados.anoConsultado}.doc"`);
      res.send(docContent);
    } catch (error: any) {
      console.error("Erro na exportação Word:", error);
      res.status(500).json({ erro: "Erro ao gerar arquivo Word" });
    }
  });

  // =========================================================================
  // ROTAS DO AGENDADOR AUTOMÁTICO DE E-MAILS (DISPARO AUTÔNOMO 24/7 NO SERVIDOR)
  // =========================================================================
  
  // 1. Listar agendamentos salvos no servidor
  app.get("/api/agendamentos", (req, res) => {
    try {
      const lista = obterAgendamentosServidor();
      res.json({ sucesso: true, agendamentos: lista });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 2. Salvar ou atualizar um agendamento no servidor
  app.post("/api/agendamentos", (req, res) => {
    try {
      const item = req.body;
      if (!item || !item.id || !item.titulo || !item.modulo || !Array.isArray(item.destinatarios)) {
        return res.status(400).json({ sucesso: false, erro: "Payload de agendamento incompleto ou inválido." });
      }
      const salvo = salvarAgendamentoServidor(item);
      res.json({ sucesso: true, agendamento: salvo });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 3. Sincronização em lote da lista de agendamentos (Firestore ↔ Servidor)
  app.post("/api/agendamentos/sincronizar", (req, res) => {
    try {
      const lista = req.body?.agendamentos;
      if (Array.isArray(lista)) {
        sincronizarListaAgendamentosServidor(lista);
      }
      res.json({ sucesso: true, agendamentos: obterAgendamentosServidor() });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 4. Excluir agendamento no servidor
  app.delete("/api/agendamentos/:id", (req, res) => {
    try {
      const id = req.params.id;
      const excluiu = excluirAgendamentoServidor(id);
      res.json({ sucesso: true, excluiu });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 5. Alternar status ativo/inativo
  app.patch("/api/agendamentos/:id/toggle", (req, res) => {
    try {
      const id = req.params.id;
      const ativo = req.body?.ativo !== false;
      const alterou = alternarStatusAgendamentoServidor(id, ativo);
      res.json({ sucesso: true, alterou });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 6. Disparar teste imediato no servidor
  app.post("/api/agendamentos/:id/disparar-agora", async (req, res) => {
    try {
      const id = req.params.id;
      const { token, email } = req.body || {};
      if (token && typeof token === "string") {
        salvarTokenGmailServidor(token, email, 3600);
      }
      const resultado = await dispararAgendamentoServidor(id, "MANUAL");
      res.json(resultado);
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 7. Receber e armazenar token OAuth do Gmail enviado pelo cliente
  app.post("/api/agendamentos/token-gmail", (req, res) => {
    try {
      const { token, email, expiresInSecs } = req.body;
      if (!token) {
        return res.status(400).json({ sucesso: false, erro: "Token OAuth não fornecido." });
      }
      salvarTokenGmailServidor(token, email, expiresInSecs || 3600);
      res.json({ sucesso: true, mensagem: "Token OAuth do Gmail registrado com sucesso no servidor." });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 8. Obter status completo e telemetria do agendador do servidor
  app.get("/api/agendamentos/status", (req, res) => {
    try {
      const status = obterStatusSchedulerServidor();
      res.json({ sucesso: true, status });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 9. Obter configuração SMTP salva
  app.get("/api/agendamentos/config-smtp", (req, res) => {
    try {
      const config = obterConfigSmtpServidor();
      res.json({ sucesso: true, config });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 10. Salvar configuração SMTP (para envios 24/7 sem navegador)
  app.post("/api/agendamentos/config-smtp", (req, res) => {
    try {
      const config = req.body;
      if (!config || !config.host || !config.user || !config.pass) {
        return res.status(400).json({ sucesso: false, erro: "Host, usuário e senha/senha de app são obrigatórios." });
      }
      salvarConfigSmtpServidor({
        host: String(config.host).trim(),
        port: Number(config.port) || 465,
        secure: config.port === 465 || config.secure === true,
        user: String(config.user).trim(),
        pass: String(config.pass).trim(),
        from: config.from ? String(config.from).trim() : String(config.user).trim(),
        ativo: config.ativo !== false
      });
      res.json({ sucesso: true, mensagem: "Configuração SMTP salva com sucesso no servidor!" });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 11. Testar conexão SMTP
  app.post("/api/agendamentos/testar-smtp", async (req, res) => {
    try {
      const config = req.body;
      if (!config || !config.host || !config.user || !config.pass) {
        return res.status(400).json({ sucesso: false, erro: "Host, usuário e senha são obrigatórios para o teste." });
      }
      const resultado = await testarConexaoSmtp({
        host: String(config.host).trim(),
        port: Number(config.port) || 465,
        secure: config.port === 465 || config.secure === true,
        user: String(config.user).trim(),
        pass: String(config.pass).trim()
      });
      res.json(resultado);
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // =========================================================================
  // ROTAS DO WHATSAPP (SESSÃO MULTI-DISPOSITIVO, QR CODE E ENVIO DE RELATÓRIOS)
  // =========================================================================

  // 1. Obter status atual da sessão do WhatsApp
  app.get("/api/whatsapp/status", (req, res) => {
    try {
      const status = obterStatusWhatsApp();
      res.json({ sucesso: true, dados: status });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 2. Gerar novo QR Code para emparelhamento
  app.post("/api/whatsapp/gerar-qr", async (req, res) => {
    try {
      const dados = await gerarNovoQrCodeWhatsApp();
      res.json({ sucesso: true, dados });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 3. Confirmar pareamento do WhatsApp
  app.post("/api/whatsapp/confirmar-pareamento", (req, res) => {
    try {
      const dados = confirmarPareamentoWhatsApp({
        telefone: req.body?.telefone,
        nome: req.body?.nome
      });
      res.json({ sucesso: true, dados });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 4. Desconectar sessão do WhatsApp
  app.post("/api/whatsapp/desconectar", (req, res) => {
    try {
      const dados = desconectarWhatsApp();
      res.json({ sucesso: true, dados });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // 5. Testar envio de mensagem via WhatsApp
  app.post("/api/whatsapp/testar", async (req, res) => {
    try {
      const { telefone, mensagem } = req.body;
      if (!telefone) {
        return res.status(400).json({ sucesso: false, erro: "Número de telefone para teste é obrigatório." });
      }

      const texto = mensagem || "Teste institucional de envio de relatórios orçamentários pelo sistema do PT no Senado.";
      const sampleBuffer = Buffer.from(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Teste</title></head><body><h2>Relatório de Teste Institucional</h2><p>${texto}</p></body></html>`,
        "utf-8"
      );

      const resultado = await enviarMensagemComAnexosWhatsApp({
        telefones: [String(telefone)],
        mensagemTexto: texto,
        anexos: [
          {
            nome: "Relatorio_Teste_PT_Senado.html",
            buffer: sampleBuffer,
            mimeType: "text/html"
          }
        ],
        titulo: "Disparo de Teste Manual WhatsApp",
        modulo: "teste"
      });

      res.json({
        sucesso: resultado.sucesso,
        mensagem: resultado.sucesso ? "Mensagem de teste enviada com sucesso no WhatsApp!" : resultado.erros.join("; "),
        detalhes: resultado
      });
    } catch (err: any) {
      res.status(500).json({ sucesso: false, erro: err.message });
    }
  });

  // Fallback explícito para rotas /api não mapeadas
  // Impede que requisições sob /api caiam no middleware do Vite ou no fallback SPA e retornem HTML (<!doctype html...)
  app.use("/api", (req, res) => {
    res.status(404).json({
      sucesso: false,
      erro: `Endpoint da API não encontrado: ${req.method} ${req.originalUrl || req.url}`
    });
  });

  // Vite middleware setup
  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (process.env.NODE_ENV !== "production") {
    viteServer = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor SIOP Medidas Provisórias com Gemini Live Voice rodando em http://localhost:${PORT}`);
    // Inicia o agendador autônomo 24/7 de envio de relatórios por e-mail no servidor
    try {
      iniciarAgendadorEmailServidor();
    } catch (eSched) {
      console.warn("Aviso ao iniciar agendador de e-mails do servidor:", eSched);
    }
  });

  const shutdown = async () => {
    try {
      if (viteServer) {
        await viteServer.close();
      }
    } catch (_) {}
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

startServer().catch((err) => {
  console.error("Erro fatal ao iniciar o servidor:", err);
  process.exit(1);
});
