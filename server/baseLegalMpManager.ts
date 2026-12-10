/**
 * Gerenciador do Ciclo de Vida e Atualização Diária da Base Legal das Medidas Provisórias
 * 
 * Regra Sagrada:
 * - A base legal das MPs (processos legislativos, prazos, relatorias e tramitações do Senado Federal)
 *   deve ser atualizada apenas 1 vez por dia.
 * - Passado da data X para a data Y (ex: de 06/09 para 07/09), o sistema detecta que o arquivo/registro
 *   não tem data do dia corrente e dispara a sincronização.
 * - Novas consultas realizadas no mesmo dia reutilizam a base local ativa do disco/memória
 *   SEM disparar chamadas repetidas às APIs externas.
 */

import fs from "fs";
import path from "path";
import { sincronizarMpvAnoSenado } from "./senadoService";

export interface StatusBaseLegalMp {
  existe: boolean;
  ultimaAtualizacao: string | null;
  dataAtualizacaoFormatada: string;
  dataAtualizacaoDia: string;
  foiAtualizadoHoje: boolean;
  origem: string;
  totalMps?: number;
  emDownload: boolean;
  mensagem: string;
  timestampCargaProvedor?: number;
}

const CAMINHO_META_MP = path.join(process.cwd(), "server", "baseAtualizacaoMpMeta.json");
const CAMINHO_SENADO_MPV = path.join(process.cwd(), "server", "senadoMpvData.json");

/**
 * Retorna a data corrente no fuso de Brasília no formato YYYY-MM-DD
 */
export function obterDataHojeBrasilia(): string {
  const agora = new Date();
  const formatador = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatador.format(agora); // YYYY-MM-DD
}

/**
 * Retorna a data e hora formatada em PT-BR (DD/MM/AAAA às HH:mm)
 */
export function formatarDataHoraBrasilia(data: Date): string {
  const formatadorData = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
  const formatadorHora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit"
  });
  return `${formatadorData.format(data)} às ${formatadorHora.format(data)}`;
}

/**
 * Obtém o status da base legal das MPs
 */
export function obterStatusBaseLegalMp(): StatusBaseLegalMp {
  const hoje = obterDataHojeBrasilia();
  
  if (fs.existsSync(CAMINHO_META_MP)) {
    try {
      const conteudo = fs.readFileSync(CAMINHO_META_MP, "utf-8");
      const meta = JSON.parse(conteudo);
      const dataMetaDia = meta.dataAtualizacaoDia || "";
      const foiAtualizadoHoje = dataMetaDia === hoje;

      return {
        existe: true,
        ultimaAtualizacao: meta.ultimaAtualizacao || null,
        dataAtualizacaoFormatada: meta.dataAtualizacaoFormatada || "Data desconhecida",
        dataAtualizacaoDia: dataMetaDia,
        foiAtualizadoHoje,
        origem: "Senado Federal (API Oficial de Processos) e SIOP",
        totalMps: meta.totalMps,
        emDownload: Boolean(meta.emDownload),
        mensagem: foiAtualizadoHoje
          ? "Base legal das MPs atualizada hoje. Utilizando dados locais da base ativa."
          : "Base legal desatualizada (data anterior à data corrente). Sincronização necessária.",
        timestampCargaProvedor: meta.ultimaAtualizacao ? new Date(meta.ultimaAtualizacao).getTime() : 0
      };
    } catch (e) {
      console.warn("[BaseLegalMpManager] Erro ao ler baseAtualizacaoMpMeta.json:", e);
    }
  }

  // Se não existir meta, checa a data de modificação do arquivo senadoMpvData.json
  if (fs.existsSync(CAMINHO_SENADO_MPV)) {
    try {
      const stats = fs.statSync(CAMINHO_SENADO_MPV);
      const dataModificacao = stats.mtime;
      const formatadorDia = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
      const dataModDia = formatadorDia.format(dataModificacao);
      const foiHoje = dataModDia === hoje;

      return {
        existe: true,
        ultimaAtualizacao: dataModificacao.toISOString(),
        dataAtualizacaoFormatada: formatarDataHoraBrasilia(dataModificacao),
        dataAtualizacaoDia: dataModDia,
        foiAtualizadoHoje: foiHoje,
        origem: "Senado Federal e SIOP",
        emDownload: false,
        mensagem: foiHoje
          ? "Base legal das MPs verificada para o dia corrente."
          : "Base legal com data anterior. Sincronização requerida."
      };
    } catch (e) {}
  }

  return {
    existe: false,
    ultimaAtualizacao: null,
    dataAtualizacaoFormatada: "Nunca atualizado",
    dataAtualizacaoDia: "",
    foiAtualizadoHoje: false,
    origem: "Senado Federal e SIOP",
    emDownload: false,
    mensagem: "Base legal ainda não sincronizada."
  };
}

/**
 * Salva metadados da atualização da base legal das MPs
 */
export function salvarMetaBaseLegalMp(totalMps?: number, mensagemCustom?: string): void {
  const agora = new Date();
  const hoje = obterDataHojeBrasilia();
  const formatada = formatarDataHoraBrasilia(agora);

  const meta = {
    existe: true,
    ultimaAtualizacao: agora.toISOString(),
    dataAtualizacaoFormatada: formatada,
    dataAtualizacaoDia: hoje,
    foiAtualizadoHoje: true,
    origem: "Senado Federal (API Oficial de Processos) e SIOP",
    totalMps: totalMps ?? 0,
    emDownload: false,
    mensagem: mensagemCustom || "Base legal atualizada com êxito na data corrente.",
    gravadoEm: agora.toISOString()
  };

  try {
    fs.writeFileSync(CAMINHO_META_MP, JSON.stringify(meta, null, 2), "utf-8");
    console.log(`[BaseLegalMpManager] Metadados de MPs gravados com sucesso para o dia ${hoje}.`);
  } catch (e) {
    console.error("[BaseLegalMpManager] Falha ao gravar baseAtualizacaoMpMeta.json:", e);
  }
}

/**
 * Verifica se a base legal precisa ser atualizada e executa a sincronização se necessário.
 * Retorna se houve ou não sincronização de rede.
 */
export async function verificarESincronizarBaseLegalMpSeNecessario(
  anos: number[],
  incluirReabertas: boolean = true,
  forcar: boolean = false
): Promise<{ atualizou: boolean; status: StatusBaseLegalMp }> {
  const statusAtual = obterStatusBaseLegalMp();

  // Se já foi atualizado hoje e NÃO foi requisitado forçar atualização:
  // Reutiliza a base local e NÃO faz chamadas de rede ao Senado
  if (statusAtual.existe && statusAtual.foiAtualizadoHoje && !forcar) {
    console.log(`[BaseLegalMpManager] Base legal das MPs já atualizada hoje (${statusAtual.dataAtualizacaoDia}). Sincronização dispensada.`);
    return { atualizou: false, status: statusAtual };
  }

  // Se já foi atualizado com sucesso há menos de 1 minuto, mesmo com 'forcar' (ex: chamadas encadeadas na interface),
  // reutiliza a base para evitar travar a resposta HTTP
  const agoraMs = Date.now();
  const ultimaMs = statusAtual.ultimaAtualizacao ? new Date(statusAtual.ultimaAtualizacao).getTime() : 0;
  if (statusAtual.existe && statusAtual.foiAtualizadoHoje && (agoraMs - ultimaMs < 60000)) {
    console.log(`[BaseLegalMpManager] Base legal das MPs sincronizada recentemente (< 1 min). Reutilizando base.`);
    return { atualizou: false, status: statusAtual };
  }

  console.log(`[BaseLegalMpManager] Iniciando sincronização da base legal das MPs (hoje=${obterDataHojeBrasilia()}, dataAnterior=${statusAtual.dataAtualizacaoDia}, forcar=${forcar})...`);

  try {
    const anoPrincipal = anos[0] || new Date().getFullYear();
    const anosParaSincronizar = new Set<number>(anos);
    if (incluirReabertas) {
      anosParaSincronizar.add(anoPrincipal - 1);
    }

    const promessas = Array.from(anosParaSincronizar).map(ano => sincronizarMpvAnoSenado(ano));
    await Promise.allSettled(promessas);

    salvarMetaBaseLegalMp(undefined, "Sincronização diária com o Senado Federal concluída.");
    const novoStatus = obterStatusBaseLegalMp();
    return { atualizou: true, status: novoStatus };
  } catch (erro) {
    console.error("[BaseLegalMpManager] Erro durante a sincronização da base legal:", erro);
    return { atualizou: false, status: obterStatusBaseLegalMp() };
  }
}
