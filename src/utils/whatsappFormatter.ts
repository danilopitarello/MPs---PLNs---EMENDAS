import { MedidaProvisoria } from "../types";
import { obterUltimaAtualizacaoMps } from "./periodoAtualizacaoUtils";
import { obterPartesDataHoraBrasilia } from "./dateUtils";

/**
 * Obtém a data de atualização dos dados de MPs formatada no padrão DD/MM/AAAA
 */
function obterDataAtualizacaoMpsFormatada(dataManual?: string): string {
  if (dataManual && dataManual.trim().length > 0) {
    return dataManual.trim();
  }
  try {
    const ts = obterUltimaAtualizacaoMps();
    if (ts > 0) {
      const { dia, mes, ano } = obterPartesDataHoraBrasilia(new Date(ts));
      return `${dia}/${mes}/${ano}`;
    }
  } catch {
    // fallback
  }
  const { dia, mes, ano } = obterPartesDataHoraBrasilia(new Date());
  return `${dia}/${mes}/${ano}`;
}

/**
 * Formata um valor numérico para o padrão monetário brasileiro (R$ X.XXX,XX)
 */
export function formatarMoeda(valor: number | undefined | null): string {
  if (valor === undefined || valor === null || isNaN(valor)) return "R$ 0,00";
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formata percentual com uma casa decimal (ex: 75,4%)
 */
export function formatarPercentual(valor: number | undefined | null): string {
  if (valor === undefined || valor === null || isNaN(valor)) return "0,0%";
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + "%";
}

/**
 * Remove todos os caracteres não numéricos
 */
export function limparDigitosTelefone(tel: string): string {
  return tel ? tel.replace(/\D/g, "") : "";
}

/**
 * Normaliza o telefone para o padrão internacional do WhatsApp (ex: 5561999998888)
 */
export function normalizarTelefoneWhatsapp(tel: string): string {
  const digitos = limparDigitosTelefone(tel);
  if (!digitos) return "";
  // Se já possui o DDI 55 com 12 ou 13 dígitos
  if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
    return digitos;
  }
  // Se for número nacional com DDD (10 ou 11 dígitos)
  if (digitos.length === 10 || digitos.length === 11) {
    return `55${digitos}`;
  }
  return digitos;
}

/**
 * Formata visualmente o telefone no formato brasileiro: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
 */
export function formatarTelefoneVisual(tel: string): string {
  if (!tel) return "";
  let digitos = limparDigitosTelefone(tel);
  if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
    digitos = digitos.slice(2);
  }
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return tel;
}

/**
 * Gera o texto formatado para envio no WhatsApp:
 * - Número e ano da MP em negrito: *MP 1215/2024*
 * - Linha abaixo: Dotação Atual: R$ X | Empenhado: R$ Y (Z%)
 * - Opcional: Ementa da MP
 * - Espaçamento de uma linha em branco entre cada MP
 */
export function gerarTextoMpsWhatsapp(
  mps: MedidaProvisoria[],
  opcoes?: { 
    incluirCabecalho?: boolean; 
    exercicio?: number; 
    incluirEmentas?: boolean;
    dataAtualizacao?: string;
  }
): string {
  if (!mps || mps.length === 0) {
    return "Nenhuma Medida Provisória selecionada.";
  }

  const blocosMps = mps.map((mp) => {
    // Número limpo sem pontuações internas
    const numLimpo = (mp.numero || "").replace(/\./g, "").trim();
    const tituloMp = `*MP ${numLimpo}/${mp.ano}*`;

    // Dotação atual, empenhado e percentual
    const dotacaoAtual = mp.dotacaoAnoConsultado ?? mp.dotacaoTotalOriginal ?? 0;
    const empenhado = mp.empenhado ?? 0;
    const percentual =
      mp.percentualEmpenhado ??
      (dotacaoAtual > 0 ? (empenhado / dotacaoAtual) * 100 : 0);

    const linhaValores = `Dotação Atual: ${formatarMoeda(
      dotacaoAtual
    )} | Empenhado: ${formatarMoeda(empenhado)} (${formatarPercentual(percentual)})`;

    let bloco = `${tituloMp}\n${linhaValores}`;

    if (opcoes?.incluirEmentas && mp.ementa && mp.ementa.trim().length > 0) {
      bloco += `\n_Ementa: ${mp.ementa.trim()}_`;
    }

    return bloco;
  });

  const textoPrincipal = blocosMps.join("\n\n");

  if (opcoes?.incluirCabecalho) {
    const anoExercicio = opcoes.exercicio || 2026;
    const dataAtualizacao = obterDataAtualizacaoMpsFormatada(opcoes.dataAtualizacao);
    const cabecalho = `*Medidas Provisórias - ${anoExercicio}*\n_Dados atualizados em ${dataAtualizacao}_\nhttps://ptsenado.ai.studio/\n\n`;
    return cabecalho + textoPrincipal;
  }

  return textoPrincipal;
}
