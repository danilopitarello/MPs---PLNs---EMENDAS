import fs from "fs";
import path from "path";
import crypto from "crypto";
import { isEmailAdministrador } from "./usuariosService";

export interface AnexoErro {
  nome: string;
  tipo: string;
  tamanhoBytes: number;
  conteudoBase64?: string;
}

export type PrioridadeErro = "Baixa" | "Média" | "Alta" | "Crítica";
export type CategoriaErro = "Erro de dado" | "Erro de interface" | "Erro de sistema" | "Erro de cálculo orçamentário" | "Outro";

export interface RelatoErroServidor {
  id: string;
  dataHora: string;
  timestamp: number;
  autorNome: string;
  autorEmail: string;
  modulo: "MPS" | "EMENDAS" | "GERAL";
  titulo: string;
  descricao: string;
  prioridade: PrioridadeErro;
  categoria: CategoriaErro;
  anexos: AnexoErro[];
  status: "Pendente" | "Resolvido";
  resolvidoEm?: string;
  resolvidoPor?: string;
}

const CAMINHO_ARQUIVO_ERROS = path.join(process.cwd(), "server", "data", "errosReportados.json");

function garantirDiretorio(): void {
  const dir = path.dirname(CAMINHO_ARQUIVO_ERROS);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function listarErrosReportados(solicitanteEmail?: string): RelatoErroServidor[] {
  garantirDiretorio();
  if (solicitanteEmail && !isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem consultar erros reportados.");
  }

  if (!fs.existsSync(CAMINHO_ARQUIVO_ERROS)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(CAMINHO_ARQUIVO_ERROS, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("[errosService] Erro ao ler errosReportados.json:", e);
    return [];
  }
}

export function salvarErrosReportados(erros: RelatoErroServidor[]): void {
  garantirDiretorio();
  try {
    fs.writeFileSync(CAMINHO_ARQUIVO_ERROS, JSON.stringify(erros, null, 2), "utf-8");
  } catch (e) {
    console.error("[errosService] Erro ao gravar errosReportados.json:", e);
  }
}

export function reportarNovoErro(dados: {
  id?: string;
  titulo: string;
  modulo?: "MPS" | "EMENDAS" | "GERAL";
  descricao: string;
  prioridade?: PrioridadeErro;
  categoria?: CategoriaErro;
  anexo?: AnexoErro | AnexoErro[];
  anexos?: AnexoErro[];
  autorEmail?: string;
  autorNome?: string;
}): RelatoErroServidor {
  if (!dados.titulo || !dados.titulo.trim()) {
    throw new Error("O título do relato de erro é obrigatório.");
  }
  if (!dados.descricao || !dados.descricao.trim()) {
    throw new Error("A descrição do erro é obrigatória.");
  }

  const erros = listarErrosReportados();
  const id = dados.id || `erro_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const agora = new Date();

  let listaAnexos: AnexoErro[] = [];
  if (Array.isArray(dados.anexos)) {
    listaAnexos = dados.anexos;
  } else if (Array.isArray(dados.anexo)) {
    listaAnexos = dados.anexo;
  } else if (dados.anexo && typeof dados.anexo === "object") {
    listaAnexos = [dados.anexo];
  }

  const prioridadePadrao: PrioridadeErro = dados.prioridade && ["Baixa", "Média", "Alta", "Crítica"].includes(dados.prioridade)
    ? dados.prioridade
    : "Média";

  const categoriaPadrao: CategoriaErro = dados.categoria || "Erro de sistema";

  const novoRelato: RelatoErroServidor = {
    id,
    dataHora: agora.toLocaleDateString("pt-BR") + " às " + agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    timestamp: agora.getTime(),
    autorNome: dados.autorNome || "Usuário",
    autorEmail: dados.autorEmail || "desconhecido@ptsenado.leg.br",
    modulo: dados.modulo || "GERAL",
    titulo: dados.titulo.trim(),
    descricao: dados.descricao.trim(),
    prioridade: prioridadePadrao,
    categoria: categoriaPadrao,
    anexos: listaAnexos,
    status: "Pendente"
  };

  erros.unshift(novoRelato);
  salvarErrosReportados(erros);
  return novoRelato;
}

export const criarNovoRelatoErro = reportarNovoErro;

export function atualizarStatusRelatoErro(
  id: string,
  novoStatus: "Pendente" | "Resolvido",
  solicitanteEmail: string
): RelatoErroServidor {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem alterar o status do relato de erro.");
  }

  const erros = listarErrosReportados();
  const index = erros.findIndex(e => e.id === id);
  if (index === -1) {
    throw new Error("Relato de erro não encontrado.");
  }

  erros[index].status = novoStatus;
  if (novoStatus === "Resolvido") {
    erros[index].resolvidoEm = new Date().toLocaleString("pt-BR");
    erros[index].resolvidoPor = solicitanteEmail;
  } else {
    delete erros[index].resolvidoEm;
    delete erros[index].resolvidoPor;
  }

  salvarErrosReportados(erros);
  return erros[index];
}

export function excluirRelatoErro(id: string, solicitanteEmail: string): void {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem excluir relatos.");
  }

  const erros = listarErrosReportados();
  const filtrados = erros.filter(e => e.id !== id);
  salvarErrosReportados(filtrados);
}
