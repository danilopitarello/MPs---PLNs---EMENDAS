import fs from "fs";
import path from "path";
import crypto from "crypto";
import { MedidaProvisoria, RespostaConsultaSiop } from "../src/types";
import { 
  processarArquivoConsultaSiopCSV, 
  definirBaseDadosAtiva,
  obterBaseDadosAtiva
} from "./siopService";
import { 
  sincronizarMpvAnoSenado, 
  obterDataPublicacao, 
  obterEmentaOficial,
  obterDadosPrazosEPromulgacao,
  obterDescricaoSituacaoSenado,
  gerarLinkCongressoNacional,
  gerarLinkPlanalto,
  classificarTipoCreditoMp
} from "./senadoService";
import { formatarNumeroMP } from "./siopParser";

const DIRETORIO_BRUTO = path.join(process.cwd(), "server", "data", "siop_bruto");
const ARQUIVO_BASE_CONSOLIDADA = path.join(process.cwd(), "server", "data", "mpsConsolidadasAtivas.json");
const ARQUIVO_METRICAS_INFERENCIAS = path.join(process.cwd(), "server", "data", "inferenciasUltimaIngestao.json");
const CAMINHO_BASE_OFICIAL_EMENDAS = path.join(process.cwd(), "server", "emendasBaseOficial.csv");
const CAMINHO_META_EMENDAS = path.join(process.cwd(), "server", "baseAtualizacaoMeta.json");
const CAMINHO_META_MPS = path.join(process.cwd(), "server", "baseAtualizacaoMpMeta.json");

export interface MetadadosArquivoBruto {
  id: string;
  modulo?: "mps" | "emendas";
  nomeArquivoOriginal: string;
  nomeArquivoSalvo: string;
  caminhoAbsoluto: string;
  tamanhoBytes: number;
  hashSha256: string;
  dataUpload: string;
  usuarioUpload: string;
  totalLinhasLidas: number;
}

export interface ResultadoIngestaoSiop {
  sucesso: boolean;
  mensagem: string;
  metadadosArquivo: MetadadosArquivoBruto;
  totalLinhasProcessadas: number;
  totalMpsConsolidadas: number;
  totalMpsSiop: number;
  totalMpsAguardandoSiop: number;
  exerciciosIdentificados: number[];
  inferencias: {
    valorTotalDotacao: number;
    valorTotalEmpenhado: number;
    valorTotalLiquidado: number;
    valorTotalPago: number;
    percentualExecucaoPago: number;
    percentualExecucaoEmpenhado: number;
    mpsDetectadasApenasSenado: Array<{
      numero: string;
      ano: number;
      ementa: string;
      dataPublicacao: string;
      situacao: string;
    }>;
    orgaosMaisRelevantes: Array<{
      orgao: string;
      dotacao: number;
      pago: number;
    }>;
  };
  dadosConsolidados: RespostaConsultaSiop;
}

function garantirDiretorioBruto(): void {
  if (!fs.existsSync(DIRETORIO_BRUTO)) {
    fs.mkdirSync(DIRETORIO_BRUTO, { recursive: true });
  }
}

/**
 * Remove qualquer arquivo carregado anteriormente no módulo correspondente
 * para manter no provedor estritamente o último arquivo carregado pelo administrador.
 */
export function limparArquivosAnterioresModulo(modulo: "mps" | "emendas"): number {
  garantirDiretorioBruto();
  let removidos = 0;
  try {
    const arquivos = fs.readdirSync(DIRETORIO_BRUTO);
    for (const arq of arquivos) {
      if (
        arq.startsWith(`${modulo}_`) || 
        arq.startsWith(`${modulo}-`) ||
        arq.startsWith(`ultimo_${modulo}_`) ||
        arq.includes(`_${modulo}_`) ||
        arq.toLowerCase().includes(modulo.toLowerCase())
      ) {
        const fullPath = path.join(DIRETORIO_BRUTO, arq);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          removidos++;
        }
      }
    }
    if (removidos > 0) {
      console.log(`[Provedor] ${removidos} arquivo(s) anterior(es) do módulo '${modulo}' removido(s) do servidor para liberar espaço.`);
    }
  } catch (err) {
    console.warn(`[Provedor] Aviso ao limpar arquivos anteriores do módulo ${modulo}:`, err);
  }
  return removidos;
}

/**
 * 1. Armazena o arquivo CSV bruto no servidor mantendo SOMENTE o último arquivo carregado do módulo.
 * Qualquer arquivo anterior é excluído para não ocupar espaço no provedor.
 */
export function armazenarArquivoBrutoNoServidor(
  conteudoCSV: string,
  nomeArquivoOriginal: string,
  usuarioEmail: string = "sistema",
  modulo: "mps" | "emendas" = "mps"
): MetadadosArquivoBruto {
  garantirDiretorioBruto();

  // Limpa estritamente arquivos anteriores deste módulo no provedor
  limparArquivosAnterioresModulo(modulo);

  const timestamp = Date.now();
  const id = `${modulo}_${timestamp}_${crypto.randomBytes(4).toString("hex")}`;
  const nomeSanitizado = (nomeArquivoOriginal || `${modulo}_relatorio.csv`).replace(/[^a-zA-Z0-9._-]/g, "_");
  
  // Nome fixo padronizado para o último arquivo carregado do módulo
  const nomeArquivoSalvo = `${modulo}_ultimo_upload_${nomeSanitizado}`;
  const caminhoAbsoluto = path.join(DIRETORIO_BRUTO, nomeArquivoSalvo);

  // Grava o arquivo bruto no servidor
  fs.writeFileSync(caminhoAbsoluto, conteudoCSV, "utf-8");

  const hashSha256 = crypto.createHash("sha256").update(conteudoCSV).digest("hex");
  const totalLinhasLidas = conteudoCSV.split(/\r?\n/).length;
  const tamanhoBytes = Buffer.byteLength(conteudoCSV, "utf-8");
  const dataUploadIso = new Date().toISOString();

  const metadados: MetadadosArquivoBruto = {
    id,
    modulo,
    nomeArquivoOriginal: nomeArquivoOriginal || `${modulo}_relatorio.csv`,
    nomeArquivoSalvo,
    caminhoAbsoluto,
    tamanhoBytes,
    hashSha256,
    dataUpload: dataUploadIso,
    usuarioUpload: usuarioEmail,
    totalLinhasLidas
  };

  // Grava o manifesto exclusivo do último arquivo do módulo
  const caminhoManifesto = path.join(DIRETORIO_BRUTO, `${modulo}_manifesto.json`);
  fs.writeFileSync(caminhoManifesto, JSON.stringify(metadados, null, 2), "utf-8");

  // Se for módulo de emendas, atualiza também a base oficial ativa
  if (modulo === "emendas") {
    try {
      fs.writeFileSync(CAMINHO_BASE_OFICIAL_EMENDAS, conteudoCSV, "utf-8");
      const agora = new Date();
      const metaEmendas = {
        existe: true,
        ultimaAtualizacao: agora.toISOString(),
        dataAtualizacaoFormatada: agora.toLocaleDateString("pt-BR") + " às " + agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        dataAtualizacaoDia: agora.toISOString().slice(0, 10),
        foiAtualizadoHoje: true,
        tamanhoBytes,
        tamanhoFormatado: (tamanhoBytes / (1024 * 1024)).toFixed(2) + " MB",
        totalRegistros: totalLinhasLidas,
        origem: `Upload pelo Administrador (${nomeArquivoOriginal || "SIOP"})`,
        usuarioUpload: usuarioEmail,
        timestampCargaAdministrador: agora.getTime(),
        gravadoEm: agora.toISOString()
      };
      fs.writeFileSync(CAMINHO_META_EMENDAS, JSON.stringify(metaEmendas, null, 2), "utf-8");
    } catch (errEmendas) {
      console.warn("[Provedor] Aviso ao atualizar base oficial de emendas:", errEmendas);
    }
  } else if (modulo === "mps") {
    try {
      const agora = new Date();
      const metaMps = {
        existe: true,
        ultimaAtualizacao: agora.toISOString(),
        dataAtualizacaoFormatada: agora.toLocaleDateString("pt-BR") + " às " + agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        dataAtualizacaoDia: agora.toISOString().slice(0, 10),
        foiAtualizadoHoje: true,
        tamanhoBytes,
        totalLinhasLidas,
        nomeArquivoOriginal: nomeArquivoOriginal || "consulta_siop.csv",
        origem: `Upload pelo Administrador (${nomeArquivoOriginal || "SIOP"})`,
        usuarioUpload: usuarioEmail,
        mensagem: "Último arquivo de MPs carregado e ativo no provedor.",
        timestampCargaAdministrador: agora.getTime(),
        gravadoEm: agora.toISOString()
      };
      fs.writeFileSync(CAMINHO_META_MPS, JSON.stringify(metaMps, null, 2), "utf-8");
    } catch (errMps) {
      console.warn("[Provedor] Aviso ao atualizar meta da base de MPs:", errMps);
    }
  }

  return metadados;
}

/**
 * Obtém o timestamp exato de quando o administrador realizou a carga dos arquivos de consulta do SIOP no app.
 */
export function obterTimestampCargaAdministrador(modulo: "mps" | "emendas"): number {
  try {
    const caminhoMeta = modulo === "emendas" ? CAMINHO_META_EMENDAS : CAMINHO_META_MPS;
    if (fs.existsSync(caminhoMeta)) {
      const raw = fs.readFileSync(caminhoMeta, "utf-8");
      const meta = JSON.parse(raw);
      if (meta?.timestampCargaAdministrador) {
        return Number(meta.timestampCargaAdministrador);
      }
      if (meta?.ultimaAtualizacao) {
        return new Date(meta.ultimaAtualizacao).getTime();
      }
    }
    const caminhoManifesto = path.join(DIRETORIO_BRUTO, `${modulo}_manifesto.json`);
    if (fs.existsSync(caminhoManifesto)) {
      const raw = fs.readFileSync(caminhoManifesto, "utf-8");
      const man = JSON.parse(raw);
      if (man?.dataUpload) {
        return new Date(man.dataUpload).getTime();
      }
    }
    if (modulo === "mps" && fs.existsSync(ARQUIVO_BASE_CONSOLIDADA)) {
      return fs.statSync(ARQUIVO_BASE_CONSOLIDADA).mtime.getTime();
    }
    if (modulo === "emendas" && fs.existsSync(CAMINHO_BASE_OFICIAL_EMENDAS)) {
      return fs.statSync(CAMINHO_BASE_OFICIAL_EMENDAS).mtime.getTime();
    }
  } catch (e) {
    console.warn(`[siopCsvIngestionService] Erro ao obter timestamp de carga do administrador para ${modulo}:`, e);
  }
  return 0;
}

/**
 * Obtém os metadados do último arquivo carregado para o módulo
 */
export function obterUltimoArquivoCarregadoModulo(modulo: "mps" | "emendas"): MetadadosArquivoBruto | null {
  garantirDiretorioBruto();
  try {
    const caminhoManifesto = path.join(DIRETORIO_BRUTO, `${modulo}_manifesto.json`);
    if (fs.existsSync(caminhoManifesto)) {
      const raw = fs.readFileSync(caminhoManifesto, "utf-8");
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn(`[Provedor] Erro ao ler manifesto do módulo ${modulo}:`, e);
  }
  return null;
}

/**
 * Limpa todos os arquivos brutos, manifestos e bases consolidadas gravadas no provedor
 */
export function limparTodosArquivosProvedor(): { sucesso: boolean; mensagem: string; totalRemovidos: number } {
  garantirDiretorioBruto();
  let removidos = 0;
  try {
    const arquivos = fs.readdirSync(DIRETORIO_BRUTO);
    for (const arq of arquivos) {
      const fullPath = path.join(DIRETORIO_BRUTO, arq);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        removidos++;
      }
    }
    if (fs.existsSync(ARQUIVO_BASE_CONSOLIDADA)) {
      fs.unlinkSync(ARQUIVO_BASE_CONSOLIDADA);
      removidos++;
    }
    if (fs.existsSync(ARQUIVO_METRICAS_INFERENCIAS)) {
      fs.unlinkSync(ARQUIVO_METRICAS_INFERENCIAS);
      removidos++;
    }
    return {
      sucesso: true,
      mensagem: "Todos os arquivos e dados gravados no provedor foram excluídos com sucesso.",
      totalRemovidos: removidos
    };
  } catch (err: any) {
    console.error("Erro ao limpar arquivos do provedor:", err);
    return {
      sucesso: false,
      mensagem: "Erro ao excluir arquivos do provedor: " + (err.message || String(err)),
      totalRemovidos: removidos
    };
  }
}

/**
 * 2. Processa o arquivo bruto, consolida por MP, enriquece via APIs do Senado e CGU,
 * detecta MPs publicadas ainda ausentes no SIOP e grava as informações para cruzamentos.
 */
export async function processarEEnriquecerCsvSiop(
  conteudoCSV: string,
  nomeArquivo: string,
  usuarioEmail: string = "sistema",
  dataHoraLocal?: string,
  salvarNoProvedor: boolean = true
): Promise<ResultadoIngestaoSiop> {
  // 1. Sincronizar primeiramente a lista de MPs mais atualizada junto às APIs do Senado Federal
  try {
    const anoAtual = new Date().getFullYear();
    await Promise.allSettled([
      sincronizarMpvAnoSenado(anoAtual),
      sincronizarMpvAnoSenado(anoAtual - 1),
      sincronizarMpvAnoSenado(anoAtual - 2)
    ]);
  } catch (errSenado) {
    console.warn("[Ingestão] Aviso ao consultar API do Senado antes da carga:", errSenado);
  }

  // 2. Gravar arquivo bruto no servidor se solicitado persistência no provedor
  const metadadosArquivo: MetadadosArquivoBruto = salvarNoProvedor
    ? armazenarArquivoBrutoNoServidor(conteudoCSV, nomeArquivo, usuarioEmail)
    : {
        id: `local_${Date.now()}`,
        nomeArquivoOriginal: nomeArquivo || "consulta_siop.csv",
        nomeArquivoSalvo: nomeArquivo || "consulta_siop.csv",
        caminhoAbsoluto: "",
        tamanhoBytes: Buffer.byteLength(conteudoCSV, "utf-8"),
        hashSha256: crypto.createHash("sha256").update(conteudoCSV).digest("hex"),
        dataUpload: new Date().toISOString(),
        usuarioUpload: usuarioEmail,
        totalLinhasLidas: conteudoCSV.split(/\r?\n/).length
      };

  // 3. Processar e consolidar por MP com cálculo orçamentário e cruzamento com a lista do Senado
  const dadosConsolidados = await processarArquivoConsultaSiopCSV(
    conteudoCSV,
    metadadosArquivo.nomeArquivoOriginal,
    true,
    dataHoraLocal
  );

  // Identificar os anos de exercício
  const anosExercicios: number[] = Array.from(new Set(dadosConsolidados.medidas.map(m => Number(m.ano))))
    .filter(a => !isNaN(a) && a > 2000)
    .sort((a, b) => b - a);
  const anoPrincipal = anosExercicios[0] || new Date().getFullYear();
  const mpsDetectadasApenasSenado: Array<{
    numero: string;
    ano: number;
    ementa: string;
    dataPublicacao: string;
    situacao: string;
  }> = [];

  // Reordenar a lista de MPs: ano decrescente, número decrescente
  dadosConsolidados.medidas.sort((a, b) => {
    if (b.ano !== a.ano) return b.ano - a.ano;
    const numA = parseInt(String(a.numero).replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(String(b.numero).replace(/\D/g, ''), 10) || 0;
    return numB - numA;
  });

  // 5. Calcular Inferências e Cruzamentos Analíticos
  const valorTotalDotacao = dadosConsolidados.medidas.reduce((acc, mp) => acc + (mp.dotacaoTotalOriginal || 0), 0);
  const valorTotalEmpenhado = dadosConsolidados.medidas.reduce((acc, mp) => acc + (mp.empenhadoAcumuladoTotal || 0), 0);
  const valorTotalLiquidado = dadosConsolidados.medidas.reduce((acc, mp) => acc + (mp.empenholiquidado || 0), 0);
  const valorTotalPago = dadosConsolidados.medidas.reduce((acc, mp) => acc + (mp.pagoAcumuladoTotal || 0), 0);

  const percentualExecucaoPago = valorTotalDotacao > 0 ? Number(((valorTotalPago / valorTotalDotacao) * 100).toFixed(2)) : 0;
  const percentualExecucaoEmpenhado = valorTotalDotacao > 0 ? Number(((valorTotalEmpenhado / valorTotalDotacao) * 100).toFixed(2)) : 0;

  // Órgãos mais relevantes
  const mapaOrgaosValores = new Map<string, { dotacao: number; pago: number }>();
  dadosConsolidados.medidas.forEach(mp => {
    mp.linhasSiop?.forEach(l => {
      const org = l.descricaoorgao || "Outros Órgãos";
      const atual = mapaOrgaosValores.get(org) || { dotacao: 0, pago: 0 };
      atual.dotacao += Number(l.dotacaoatual) || 0;
      atual.pago += Number(l.pago) || 0;
      mapaOrgaosValores.set(org, atual);
    });
  });

  const orgaosMaisRelevantes = Array.from(mapaOrgaosValores.entries())
    .map(([orgao, val]) => ({ orgao, dotacao: val.dotacao, pago: val.pago }))
    .sort((a, b) => b.dotacao - a.dotacao)
    .slice(0, 8);

  const inferencias = {
    valorTotalDotacao,
    valorTotalEmpenhado,
    valorTotalLiquidado,
    valorTotalPago,
    percentualExecucaoPago,
    percentualExecucaoEmpenhado,
    mpsDetectadasApenasSenado,
    orgaosMaisRelevantes
  };

  // 6. Atualizar a base de dados ativa no servidor apenas se solicitado persistência no provedor
  if (salvarNoProvedor) {
    definirBaseDadosAtiva(dadosConsolidados);

    // 7. Persistir a base consolidada e as inferências no disco
    try {
      const dirData = path.dirname(ARQUIVO_BASE_CONSOLIDADA);
      if (!fs.existsSync(dirData)) {
        fs.mkdirSync(dirData, { recursive: true });
      }
      fs.writeFileSync(ARQUIVO_BASE_CONSOLIDADA, JSON.stringify(dadosConsolidados, null, 2), "utf-8");
      fs.writeFileSync(ARQUIVO_METRICAS_INFERENCIAS, JSON.stringify({
        metadadosArquivo,
        inferencias,
        dataProcessamento: new Date().toISOString()
      }, null, 2), "utf-8");
    } catch (err) {
      console.error("Erro ao salvar base consolidada no disco:", err);
    }
  }

  return {
    sucesso: true,
    mensagem: salvarNoProvedor 
      ? `Arquivo SIOP processado e gravado com sucesso. ${dadosConsolidados.medidas.length} Medidas Provisórias consolidadas fielmente a partir do CSV.`
      : `Arquivo SIOP processado localmente com sucesso. ${dadosConsolidados.medidas.length} Medidas Provisórias consolidadas.`,
    metadadosArquivo,
    totalLinhasProcessadas: dadosConsolidados.linhasSiopDetalhadas?.length || 0,
    totalMpsConsolidadas: dadosConsolidados.medidas.length,
    totalMpsSiop: dadosConsolidados.medidas.length,
    totalMpsAguardandoSiop: 0,
    exerciciosIdentificados: anosExercicios,
    inferencias,
    dadosConsolidados
  };
}

export async function obterBaseConsolidadaSalva(): Promise<RespostaConsultaSiop | null> {
  try {
    const ativa = obterBaseDadosAtiva();
    if (ativa && ativa.medidas && ativa.medidas.length > 0) return ativa;

    if (fs.existsSync(ARQUIVO_BASE_CONSOLIDADA)) {
      const raw = fs.readFileSync(ARQUIVO_BASE_CONSOLIDADA, "utf-8");
      const dados = JSON.parse(raw);
      if (dados && dados.medidas && dados.medidas.length > 0) {
        definirBaseDadosAtiva(dados);
        return dados;
      }
    }

    // Fallback: carregar a partir de base_oficial_mps.csv se existir
    const caminhoCsvOficial = path.join(process.cwd(), "server", "data", "base_oficial_mps.csv");
    if (fs.existsSync(caminhoCsvOficial)) {
      const csvConteudo = fs.readFileSync(caminhoCsvOficial, "utf-8");
      const dados = await processarArquivoConsultaSiopCSV(csvConteudo, "base_oficial_mps.csv", true);
      if (dados && dados.medidas && dados.medidas.length > 0) {
        definirBaseDadosAtiva(dados);
        try {
          fs.writeFileSync(ARQUIVO_BASE_CONSOLIDADA, JSON.stringify(dados, null, 2), "utf-8");
        } catch (_) {}
        return dados;
      }
    }
  } catch (e) {
    console.error("Erro ao ler base consolidada salva:", e);
  }
  return null;
}

export function obterInferenciasUltimaIngestao(): any | null {
  try {
    if (fs.existsSync(ARQUIVO_METRICAS_INFERENCIAS)) {
      const raw = fs.readFileSync(ARQUIVO_METRICAS_INFERENCIAS, "utf-8");
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error("Erro ao ler inferências de ingestão:", e);
  }
  return null;
}

export function listarArquivosBrutosSalvos(): MetadadosArquivoBruto[] {
  garantirDiretorioBruto();
  try {
    const arquivos = fs.readdirSync(DIRETORIO_BRUTO);
    const manifestos = arquivos.filter(a => a.startsWith("manifesto_") && a.endsWith(".json"));
    const resultado: MetadadosArquivoBruto[] = [];

    manifestos.forEach(m => {
      try {
        const conteudo = fs.readFileSync(path.join(DIRETORIO_BRUTO, m), "utf-8");
        resultado.push(JSON.parse(conteudo));
      } catch (err) {
        // ignora manifesto com problema
      }
    });

    return resultado.sort((a, b) => new Date(b.dataUpload).getTime() - new Date(a.dataUpload).getTime());
  } catch (err) {
    console.error("Erro ao listar arquivos brutos salvos:", err);
    return [];
  }
}
