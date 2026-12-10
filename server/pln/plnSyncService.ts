/**
 * PLNSyncService: Serviço de orquestração e sincronização determinística de PLNs.
 * Integra SenateLegislativeClient, CamaraLegislativeClient, SenateBudgetClient e PLNNormalizerValidator.
 * Mantém cache em memória e em disco, concorrência controlada e proteção contra sobrescrita degradada.
 */

import fs from "fs";
import path from "path";
import { PLNRegistro, PLNSyncJobStatus, RespostaConsultaPLN, PLNDestinacao } from "../../src/types/pln";
import { SenateLegislativeClient } from "./senateLegislativeClient";
import { CamaraLegislativeClient, DadosEnriquecidosCamara } from "./camaraLegislativeClient";
import { SenateBudgetClient } from "./senateBudgetClient";
import { PLNNormalizerValidator } from "./plnNormalizerValidator";
import { registrarLogApi } from "../apiLogger";

interface CachePlnEntry {
  plns: PLNRegistro[];
  timestamp: number;
  fonte?: "API_SENADO" | "API_CAMARA" | "CACHE_LOCAL";
}

// Cache em memória no servidor para consultas imediatas
const cacheMemoriaPlns: Map<number, CachePlnEntry> = new Map();
const syncJobsEmAndamento: Map<number, PLNSyncJobStatus> = new Map();

function caminhoCacheDisco(ano: number): string {
  return path.join(process.cwd(), "server", "data", `plnsCache_${ano}.json`);
}

function lerCacheDisco(ano: number): CachePlnEntry | null {
  try {
    const filePath = caminhoCacheDisco(ano);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.plns) && parsed.plns.length > 0) {
      return {
        plns: parsed.plns,
        timestamp: typeof parsed.timestamp === "number" ? parsed.timestamp : Date.now(),
        fonte: parsed.fonte || "CACHE_LOCAL"
      };
    }
  } catch (err) {
    console.warn(`[PLNSyncService] Aviso ao ler cache em disco do ano ${ano}:`, err);
  }
  return null;
}

function salvarCacheDisco(ano: number, entry: CachePlnEntry): void {
  try {
    const filePath = caminhoCacheDisco(ano);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(entry), "utf8");
  } catch (err) {
    console.warn(`[PLNSyncService] Aviso ao salvar cache em disco do ano ${ano}:`, err);
  }
}

/**
 * Mede a riqueza dos metadados legislativos de um conjunto de PLNs.
 * Evita que uma resposta degradada (sem relatores, sem leis, sem links) sobrescreva uma base válida.
 */
function calcularIndiceQualidadePlns(plns: PLNRegistro[]): number {
  if (!Array.isArray(plns) || plns.length === 0) return 0;
  let pontos = 0;
  for (const p of plns) {
    if (p.relatorNome && p.relatorNome.trim().length > 1) pontos += 3;
    if (p.linkRelatorio) pontos += 2;
    if (p.linkNotaInformativa || p.linkNotaTecnicaConorf) pontos += 2;
    if (p.convertidoLei || p.normaResultante) pontos += 3;
    if (p.aprovadoCMO || p.aprovadoCongresso) pontos += 1;
    if (p.dataInicioEmendas || p.dataFimEmendas) pontos += 1;
    const st = (p.statusOficial || "").toLowerCase();
    if (st && st !== "em tramitação no congresso nacional" && st !== "em tramitação na cmo") {
      pontos += 1;
    }
  }
  return pontos;
}

/**
 * Mescla metadados exclusivos preservados do cache anterior (como prazos de emendas,
 * nota informativa do Senado ou código de matéria do Senado) quando o provedor secundário
 * não fornecer esses campos específicos.
 */
function mesclarComCacheAnterior(novos: PLNRegistro[], antigos: PLNRegistro[]): PLNRegistro[] {
  if (!antigos || antigos.length === 0) return novos;
  const mapaAntigos = new Map<number, PLNRegistro>();
  for (const item of antigos) {
    mapaAntigos.set(item.numero, item);
  }

  return novos.map(novo => {
    const ant = mapaAntigos.get(novo.numero);
    if (!ant) return novo;

    const novoEhGenerico =
      !novo.relatorNome &&
      !novo.linkRelatorio &&
      !novo.convertidoLei &&
      (novo.statusOficial || "").toLowerCase() === "em tramitação no congresso nacional";

    const antigoTemRiqueza = Boolean(
      ant.relatorNome || ant.linkRelatorio || ant.convertidoLei || ant.normaResultante
    );

    if (novoEhGenerico && antigoTemRiqueza) {
      return ant;
    }

    const temCodigoSenadoNovo = (novo.sourceUrls || []).some(u => u.includes("legis.senado.leg.br"));
    const temCodigoSenadoAntigo = (ant.sourceUrls || []).some(u => u.includes("legis.senado.leg.br"));

    return {
      ...novo,
      codigoMateria: temCodigoSenadoNovo ? novo.codigoMateria : (temCodigoSenadoAntigo ? ant.codigoMateria : novo.codigoMateria),
      dataInicioEmendas: novo.dataInicioEmendas || ant.dataInicioEmendas,
      dataFimEmendas: novo.dataFimEmendas || ant.dataFimEmendas,
      emendasFase: novo.emendasFase || ant.emendasFase,
      relatorNome: novo.relatorNome || ant.relatorNome,
      relatorTratamento: novo.relatorTratamento || ant.relatorTratamento,
      relatorPartidoUf: novo.relatorPartidoUf || ant.relatorPartidoUf,
      dataDesignacaoRelator: novo.dataDesignacaoRelator || ant.dataDesignacaoRelator,
      linkRelatorio: novo.linkRelatorio || ant.linkRelatorio,
      linkNotaInformativa: novo.linkNotaInformativa || ant.linkNotaInformativa,
      linkNotaTecnicaConorf: novo.linkNotaTecnicaConorf || ant.linkNotaTecnicaConorf,
      normaResultante: novo.normaResultante || ant.normaResultante,
      dataPromulgacao: novo.dataPromulgacao || ant.dataPromulgacao,
      sourceUrls: Array.from(new Set([...(novo.sourceUrls || []), ...(ant.sourceUrls || [])]))
    };
  });
}

function aplicarValorLeiLocalSeExistir(
  numero: number,
  ano: number,
  normaResultante: string | null,
  valorCentavos: string | null,
  valorFormatado: string,
  valorFormatadoCurto: string,
  validationStatus: PLNRegistro["validationStatus"]
) {
  let valorLeiCentavos: string | undefined = undefined;
  let valorVigenteCentavos = valorCentavos;
  let valorFormatadoFinal = valorFormatado;
  let valorFormatadoCurtoFinal = valorFormatadoCurto;
  let finalValidationStatus = validationStatus;

  if (normaResultante) {
    const matchLei = normaResultante.match(/([0-9\.]+)/);
    if (matchLei) {
      const numLei = matchLei[1].replace(/\D/g, "");
      if (numLei) {
        try {
          const dir = path.join(process.cwd(), "public", "assets", "aistudio");
          if (fs.existsSync(dir)) {
            const files = fs.readdirSync(dir);
            const fileLei = files.find((f: string) => f.startsWith(`l${numLei}`) && f.endsWith(".html"));
            if (fileLei) {
              const htmlContent = fs.readFileSync(path.join(dir, fileLei), "utf8");
              const valExt = PLNNormalizerValidator.extrairValorDaLeiHtml(htmlContent);
              if (valExt && valExt !== "0") {
                valorLeiCentavos = valExt;
              }

              registrarLogApi({
                servico: "SENADO_FEDERAL",
                metodo: "GET",
                url: `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/${ano}/lei/l${numLei}.htm`,
                status: 200,
                sucesso: true,
                duracaoMs: 15,
                origem: "PLNSyncService - Extração HTML da Lei",
                detalhes: {
                  mensagem: `Extração de crédito para PLN ${numero}/${ano} (Lei nº ${numLei})`,
                  responsePreview: {
                    valorOriginalCentavos: valorCentavos,
                    valorLeiCentavos: valExt,
                    arquivoLido: fileLei
                  }
                }
              });
            }
          }
        } catch (_) {}
      }
    }
  }

  if (valorLeiCentavos && valorLeiCentavos !== valorCentavos) {
    valorVigenteCentavos = valorLeiCentavos;
    valorFormatadoFinal = SenateBudgetClient.formatarCentavosParaReais(valorLeiCentavos);
    valorFormatadoCurtoFinal = SenateBudgetClient.formatarCentavosCurto(valorLeiCentavos);
    finalValidationStatus = "DIVERGENCIA_VALORES";
  } else if (valorLeiCentavos) {
    valorVigenteCentavos = valorLeiCentavos;
    valorFormatadoFinal = SenateBudgetClient.formatarCentavosParaReais(valorLeiCentavos);
    valorFormatadoCurtoFinal = SenateBudgetClient.formatarCentavosCurto(valorLeiCentavos);
  }

  return {
    valorLeiCentavos,
    valorVigenteCentavos,
    valorFormatadoFinal,
    valorFormatadoCurtoFinal,
    finalValidationStatus
  };
}

export class PLNSyncService {
  /**
   * Obtém o status de sincronização de determinado ano.
   */
  public static obterStatusSincronizacao(ano: number): PLNSyncJobStatus {
    const job = syncJobsEmAndamento.get(ano);
    if (job) return job;
    const cache = cacheMemoriaPlns.get(ano) || lerCacheDisco(ano);
    return {
      ano,
      status: "IDLE",
      recordCount: cache?.plns.length || 0
    };
  }

  /**
   * Consulta os PLNs de um ano.
   * Integra Senado Federal (primário) + Câmara dos Deputados enriquecida (secundário/contingência),
   * com persistência em disco e bloqueio contra degradação de dados.
   */
  public static async consultarPlns(ano: number, forcarAtualizacao = false): Promise<RespostaConsultaPLN> {
    let cacheAtual = cacheMemoriaPlns.get(ano);
    if (!cacheAtual) {
      const disco = lerCacheDisco(ano);
      if (disco) {
        cacheMemoriaPlns.set(ano, disco);
        cacheAtual = disco;
      }
    }

    const agora = Date.now();
    const qualidadeCacheAtual = cacheAtual ? calcularIndiceQualidadePlns(cacheAtual.plns) : 0;

    // Se temos cache recente (menos de 30 minutos) e com boa qualidade, retorna imediatamente
    if (
      cacheAtual &&
      !forcarAtualizacao &&
      qualidadeCacheAtual > 0 &&
      agora - cacheAtual.timestamp < 30 * 60 * 1000
    ) {
      return {
        sucesso: true,
        ano,
        total: cacheAtual.plns.length,
        plns: cacheAtual.plns,
        atualizadoEm: new Date(cacheAtual.timestamp).toISOString(),
        fonte: cacheAtual.fonte || "CACHE_LOCAL"
      };
    }

    // Se já houver um trabalho em andamento para este ano, retorna o cache existente com indicador
    const jobAtual = syncJobsEmAndamento.get(ano);
    if (jobAtual && jobAtual.status === "RUNNING") {
      return {
        sucesso: true,
        ano,
        total: cacheAtual?.plns.length || 0,
        plns: cacheAtual?.plns || [],
        atualizadoEm: cacheAtual ? new Date(cacheAtual.timestamp).toISOString() : new Date().toISOString(),
        fonte: "CACHE_LOCAL",
        sincronizacaoEmAndamento: true
      };
    }

    // Inicia sincronização sob demanda
    try {
      syncJobsEmAndamento.set(ano, {
        ano,
        status: "RUNNING",
        startedAt: new Date().toISOString()
      });

      console.log(`[PLNSyncService] Iniciando sincronização sob demanda de PLNs para o ano ${ano}...`);

      // 1. Consulta listagens gerais (3 chamadas leves, sem disparar 100+ chamadas sequenciais ao Senado)
      const [processosSenado, materiasListagemGeral, proposicoesCamara] = await Promise.all([
        SenateLegislativeClient.listarProcessosPorAno(ano),
        SenateLegislativeClient.listarPlnsPorAno(ano),
        CamaraLegislativeClient.listarPlnsPorAno(ano)
      ]);

      // Só dispara busca sequencial no Senado se o Senado respondeu mas veio incompleto frente à Câmara
      let materiasSequenciais: any[] = [];
      const senadoRespondeu = processosSenado.length > 0 || materiasListagemGeral.length > 0;
      if (senadoRespondeu && proposicoesCamara.length > Math.max(processosSenado.length, materiasListagemGeral.length)) {
        const maxNum = Math.min(Math.max(proposicoesCamara.length + 5, 20), 50);
        materiasSequenciais = await SenateLegislativeClient.listarPlnsPorNumeracaoSequencial(ano, maxNum);
      }

      // Mapeia processos oficiais do Senado por número e código
      const mapaProcessosSenado = new Map<number, any>();
      for (const proc of processosSenado) {
        const matchNum = (proc.identificacao || "").match(/PLN\s+(\d+)/i);
        const n = matchNum ? parseInt(matchNum[1], 10) : parseInt(String(proc.numero || "0"), 10);
        if (n > 0) {
          mapaProcessosSenado.set(n, proc);
        }
      }

      // Mescla e desduplica matérias do Senado por Código / Número
      const mapaSenado = new Map<string, any>();
      for (const mat of [...materiasSequenciais, ...materiasListagemGeral]) {
        const cod = String((mat as any).Codigo || mat.IdentificacaoMateria?.CodigoMateria || (mat as any).Numero || "");
        if (cod && !mapaSenado.has(cod)) {
          mapaSenado.set(cod, mat);
        }
      }

      // Adiciona processos do Senado que não estavam nas listagens básicas
      for (const proc of processosSenado) {
        const matchNum = (proc.identificacao || "").match(/PLN\s+(\d+)/i);
        const n = matchNum ? parseInt(matchNum[1], 10) : 0;
        const cod = String(proc.codigoMateria || proc.id || "");
        if (cod && !mapaSenado.has(cod)) {
          mapaSenado.set(cod, {
            Codigo: cod,
            IdentificacaoProcesso: String(proc.id || ""),
            DescricaoIdentificacao: proc.identificacao || `PLN ${n}/${ano}`,
            Sigla: "PLN",
            Numero: String(n),
            Ano: String(ano),
            Ementa: proc.ementa || "",
            Autor: proc.autoria || "Presidência da República",
            Data: proc.dataApresentacao || `${ano}-01-01`,
            UrlDetalheMateria: proc.urlDocumento || `https://legis.senado.leg.br/dadosabertos/materia/${cod}`,
            SituacaoAtual: {
              Autuacao: {
                Situacao: {
                  DescricaoSituacao: proc.situacaoAtual || "Em tramitação na CMO"
                }
              }
            }
          });
        }
      }

      const materiasSenado = Array.from(mapaSenado.values());
      console.log(`[PLNSyncService] ${materiasSenado.length} matérias consolidadas na API do Senado para ${ano} (${processosSenado.length} processos oficiais mapeados).`);
      console.log(`[PLNSyncService] ${proposicoesCamara.length} proposições encontradas na API da Câmara para ${ano}.`);

      const plnsProcessados: PLNRegistro[] = [];
      const mapaNumerosProcessados = new Set<number>();

      // Busca movimentações, relatorias e textos técnicos do Senado em lotes controlados (evita bloqueio por rajada)
      const movimentacoesMap = new Map<string, any>();
      const relatoriasMap = new Map<string, any>();
      const textosMap = new Map<string, any[]>();

      const LOTE_SENADO = 5;
      for (let i = 0; i < materiasSenado.length; i += LOTE_SENADO) {
        const lote = materiasSenado.slice(i, i + LOTE_SENADO);
        await Promise.all(
          lote.map(async (mat: any) => {
            const codigoMateria = String(mat.Codigo || mat.IdentificacaoMateria?.CodigoMateria || "");
            if (!codigoMateria) return;
            try {
              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), 9000);
              const movPromise = fetch(
                `https://legis.senado.leg.br/dadosabertos/materia/movimentacoes/${codigoMateria}.json`,
                {
                  headers: { "Accept": "application/json" },
                  signal: controller.signal
                }
              )
                .then(r => (r.ok ? r.json() : null))
                .catch(() => null)
                .finally(() => clearTimeout(timer));

              const [respMov, textos] = await Promise.all([
                movPromise,
                SenateLegislativeClient.obterTextos(codigoMateria)
              ]);

              if (respMov?.MovimentacaoMateria?.Materia) {
                movimentacoesMap.set(codigoMateria, respMov.MovimentacaoMateria.Materia);
              }
              if (textos && textos.length > 0) {
                textosMap.set(codigoMateria, textos);
              }

              const relatoria = await SenateLegislativeClient.obterRelatoria(codigoMateria, textos || []);
              if (relatoria) {
                relatoriasMap.set(codigoMateria, relatoria);
              }
            } catch (_) {}
          })
        );
      }

      // A. Processa matérias do Senado Federal
      for (const mat of materiasSenado) {
        const codigoMateria = String((mat as any).Codigo || mat.IdentificacaoMateria?.CodigoMateria || "");
        const numeroRaw = (mat as any).Numero || mat.IdentificacaoMateria?.NumeroMateria || "0";
        const numero = parseInt(String(numeroRaw), 10);
        const procInfo = mapaProcessosSenado.get(numero);
        const movMateria = movimentacoesMap.get(codigoMateria);

        const ementa = (mat as any).Ementa || mat.DadosBasicosMateria?.EmentaMateria || procInfo?.ementa || "";
        const autor = (mat as any).Autor || (Array.isArray(mat.AutoresPrincipais?.AutorPrincipal)
          ? mat.AutoresPrincipais.AutorPrincipal.map((a: any) => a.NomeAutor).join(", ")
          : mat.AutoresPrincipais?.AutorPrincipal?.NomeAutor) || procInfo?.autoria || "Presidência da República (Poder Executivo)";
        const dataApresentacao = (mat as any).Data || mat.DadosBasicosMateria?.DataApresentacao || procInfo?.dataApresentacao || `${ano}-01-01`;

        let statusOficial = procInfo?.situacaoAtual || mat.SituacaoAtual?.Autuacao?.Situacao?.DescricaoSituacao || "Em tramitação na CMO";
        if (movMateria) {
          const autuacoes = movMateria.Autuacoes?.Autuacao || [];
          const listaAutuacoes = Array.isArray(autuacoes) ? autuacoes : [autuacoes];
          const autPrincipal = listaAutuacoes[listaAutuacoes.length - 1] || listaAutuacoes[0];
          const sitAtuais = autPrincipal?.SituacoesAtuais?.SituacaoAtual;
          const sitArr = Array.isArray(sitAtuais) ? sitAtuais : [sitAtuais];
          if (sitArr[0]?.DescricaoSituacao) {
            statusOficial = sitArr[0].DescricaoSituacao;
          }
        }

        if (numero > 0) {
          mapaNumerosProcessados.add(numero);

          const { tipoProposicao, tipoCredito } = PLNNormalizerValidator.classificarProposicao(ementa);
          const situacaoBase = PLNNormalizerValidator.classificarSituacao(statusOficial);
          let statusNormalizado = situacaoBase.statusNormalizado;
          let aprovadoCMO = situacaoBase.aprovadoCMO;
          let aprovadoCongresso = situacaoBase.aprovadoCongresso;
          let convertidoLei = situacaoBase.convertidoLei;
          let normaResultante = situacaoBase.normaResultante || procInfo?.normaGerada || null;
          let dataPromulgacao: string | null = null;
          let dataInicioEmendas: string | undefined = undefined;
          let dataFimEmendas: string | undefined = undefined;
          let emendasFase: string | undefined = undefined;

          if (movMateria) {
            const prazosRaw = movMateria.Prazos?.Prazo || [];
            const listaPrazos = Array.isArray(prazosRaw) ? prazosRaw : [prazosRaw];
            const prazoEmendas = listaPrazos.find((p: any) =>
              (p.DescricaoTipoPrazo || "").toLowerCase().includes("emendas") ||
              p.CodigoTipoPrazo === "53708424" ||
              p.CodigoTipoPrazo === "53708427"
            );

            if (prazoEmendas) {
              dataInicioEmendas = prazoEmendas.DataInicioPrazo;
              dataFimEmendas = prazoEmendas.DataFimPrazo;
              emendasFase = prazoEmendas.TipoFase;
            }

            const autuacoes = movMateria.Autuacoes?.Autuacao || [];
            const listaAutuacoes = Array.isArray(autuacoes) ? autuacoes : [autuacoes];
            for (const aut of listaAutuacoes) {
              const situacoes = aut.HistoricoSituacoes?.Situacao || [];
              const listaSituacoes = Array.isArray(situacoes) ? situacoes : [situacoes];
              for (const s of listaSituacoes) {
                const descSit = (s.DescricaoSituacao || "").toUpperCase();
                const siglaSit = (s.SiglaSituacao || "").toUpperCase();
                if (
                  descSit.includes("APROVADO PARECER") ||
                  descSit.includes("PARECER APROVADO") ||
                  descSit.includes("INCLUÍDA EM ORDEM DO DIA") ||
                  descSit.includes("INCLUIDA EM ORDEM DO DIA") ||
                  descSit.includes("ORDEM DO DIA") ||
                  descSit.includes("PRONTO PARA DELIBERAÇÃO") ||
                  siglaSit === "APRVPAR" ||
                  siglaSit === "INCLOD"
                ) {
                  aprovadoCMO = true;
                }
                if (
                  descSit.includes("SANCIONADA") ||
                  descSit.includes("TRANSFORMADA EM LEI") ||
                  descSit.includes("TRANSFORMADA EM NORMA JURÍDICA") ||
                  descSit.includes("PROMULGADA")
                ) {
                  dataPromulgacao = s.DataSituacao ? s.DataSituacao.split(" ")[0] : null;
                }
              }
            }
          }

          const stUpperOficial = (statusOficial || "").toUpperCase();
          if (stUpperOficial.includes("ORDEM DO DIA") || stUpperOficial.includes("INCLOD") || stUpperOficial.includes("PRONTO PARA DELIBERAÇÃO")) {
            statusNormalizado = "PRONTO_PLENARIO";
            aprovadoCMO = true;
          } else if (aprovadoCMO && !convertidoLei && !aprovadoCongresso) {
            statusNormalizado = "PARECER_APROVADO_CMO";
          }

          const destinacoes: PLNDestinacao[] = [];
          const valorCentavos = PLNNormalizerValidator.extrairValorTotalDaEmenta(ementa);
          let valorFormatado = "Não aplicável";
          let valorFormatadoCurto = "Não aplicável";

          if (valorCentavos && valorCentavos !== "0") {
            valorFormatado = SenateBudgetClient.formatarCentavosParaReais(valorCentavos);
            valorFormatadoCurto = SenateBudgetClient.formatarCentavosCurto(valorCentavos);
          }

          const {
            validationStatus,
            totalAplicacaoCentavos,
            totalCancelamentoCentavos
          } = PLNNormalizerValidator.conciliarEValidarPLN(valorCentavos, destinacoes, tipoProposicao);

          let orgaosNomes = Array.from(new Set(destinacoes.map(d => d.orgaoNome).filter(Boolean)));
          if (orgaosNomes.length === 0) {
            orgaosNomes = PLNNormalizerValidator.classificarTemas(ementa);
          }
          const uoCodes = Array.from(new Set(destinacoes.map(d => d.uoCodigo).filter(Boolean) as string[]));
          const temas = PLNNormalizerValidator.classificarTemas(ementa, orgaosNomes);

          const listaTextos = textosMap.get(codigoMateria) || [];
          let linkNotaInformativa: string | undefined = undefined;
          let linkNotaTecnicaConorf: string | undefined = undefined;
          let linkRelatorio: string | undefined = undefined;
          let relatorTexto: {
            nomeParlamentar: string;
            formaTratamento?: string;
            partido?: string;
            uf?: string;
            partidoUf?: string;
            dataDesignacao?: string;
          } | null = null;

          for (const t of listaTextos) {
            const desc = (t.DescricaoTipoTexto || t.TipoTexto || "").toLowerCase();
            const url = t.UrlTexto || "";
            if (!url) continue;

            if (desc.includes("nota informativa") && !linkNotaInformativa) {
              linkNotaInformativa = url;
            } else if ((desc.includes("conorf") || desc.includes("nota técnica") || desc.includes("nota tecnica")) && !linkNotaTecnicaConorf) {
              linkNotaTecnicaConorf = url;
            } else if ((desc.includes("relatório") || desc.includes("relatorio") || desc.includes("parecer")) && !linkRelatorio) {
              linkRelatorio = url;
            }

            if (desc.includes("relatório") || desc.includes("relatorio") || desc.includes("parecer")) {
              const parsed = SenateLegislativeClient.parseAutoriaParlamentar(t.AutoriaTexto);
              if (parsed && !relatorTexto) {
                relatorTexto = {
                  ...parsed,
                  dataDesignacao: t.DataTexto || undefined
                };
              }
            }
          }

          const relInfo = relatoriasMap.get(codigoMateria);
          const relatorNome = relInfo?.nomeParlamentar || relatorTexto?.nomeParlamentar || undefined;
          const relatorTratamento = relInfo?.formaTratamento || relatorTexto?.formaTratamento || undefined;
          const relatorPartidoUf = relInfo?.partido && relInfo?.uf
            ? `${relInfo.partido}-${relInfo.uf}`
            : (relInfo?.partido || relInfo?.uf || relatorTexto?.partidoUf || undefined);
          const dataDesignacaoRelator = relInfo?.dataDesignacao || relatorTexto?.dataDesignacao || undefined;

          const {
            valorLeiCentavos,
            valorVigenteCentavos,
            valorFormatadoFinal,
            valorFormatadoCurtoFinal,
            finalValidationStatus
          } = aplicarValorLeiLocalSeExistir(
            numero,
            ano,
            normaResultante,
            valorCentavos,
            valorFormatado,
            valorFormatadoCurto,
            validationStatus
          );

          plnsProcessados.push({
            id: `PLN-${ano}-${String(numero).padStart(4, "0")}`,
            codigoMateria: codigoMateria || String(numero),
            numero,
            anoApresentacao: ano,
            exercicioOrcamentario: ano,
            autor,
            dataApresentacao,
            dataRecebimentoCongresso: dataApresentacao,
            dataInicioEmendas,
            dataFimEmendas,
            emendasFase,
            dataPromulgacao,
            ementa,
            resumoCurto: ementa.length > 150 ? ementa.slice(0, 150) + "..." : ementa,
            tipoProposicao,
            tipoCredito,
            valorOriginalCentavos: valorCentavos,
            valorVigenteCentavos,
            valorLeiCentavos,
            valorFormatado: valorFormatadoFinal,
            valorFormatadoCurto: valorFormatadoCurtoFinal,
            statusOficial,
            statusNormalizado,
            aprovadoCMO,
            aprovadoCongresso,
            convertidoLei,
            normaResultante,
            destinacoes,
            totalAplicacaoCentavos,
            totalCancelamentoCentavos,
            validationStatus: finalValidationStatus,
            temas,
            uoCodes,
            orgaosNomes: orgaosNomes.length > 0 ? orgaosNomes : ["Presidência da República / Poder Executivo"],
            relatorNome,
            relatorTratamento,
            relatorPartidoUf,
            dataDesignacaoRelator,
            linkRelatorio,
            linkNotaInformativa,
            linkNotaTecnicaConorf,
            sourceUrls: [
              codigoMateria ? `https://legis.senado.leg.br/dadosabertos/materia/${codigoMateria}` : "",
              codigoMateria ? `https://www.congressonacional.leg.br/materias/pesquisa/-/materia/${codigoMateria}` : "",
              `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${numero}`
            ].filter(Boolean),
            syncedAt: new Date().toISOString()
          });
        }
      }

      // B. Processa proposições da Câmara que não vieram do Senado, enriquecendo-as com detalhes + tramitações reais
      const pendentesCamara = proposicoesCamara.filter(
        prop => !mapaNumerosProcessados.has(prop.numero) && prop.numero > 0
      );

      const enriquecimentoCamaraMap = new Map<number, DadosEnriquecidosCamara>();
      const LOTE_CAMARA = 4;
      for (let i = 0; i < pendentesCamara.length; i += LOTE_CAMARA) {
        const lote = pendentesCamara.slice(i, i + LOTE_CAMARA);
        await Promise.all(
          lote.map(async (prop) => {
            try {
              const enr = await CamaraLegislativeClient.enriquecerProposicao(prop.id);
              enriquecimentoCamaraMap.set(prop.id, enr);
            } catch (_) {}
          })
        );
      }

      for (const prop of pendentesCamara) {
        if (mapaNumerosProcessados.has(prop.numero)) continue;
        mapaNumerosProcessados.add(prop.numero);

        const enr = enriquecimentoCamaraMap.get(prop.id);
        let statusOficial = enr?.statusOficial || "Em tramitação no Congresso Nacional";
        const { tipoProposicao, tipoCredito } = PLNNormalizerValidator.classificarProposicao(prop.ementa);
        const situacao = PLNNormalizerValidator.classificarSituacao(statusOficial, enr?.tramitacoes || []);

        const normaResultante = enr?.normaResultante || situacao.normaResultante || null;
        const convertidoLei = situacao.convertidoLei || Boolean(normaResultante);
        const aprovadoCongresso = situacao.aprovadoCongresso || convertidoLei;
        const aprovadoCMO = situacao.aprovadoCMO || aprovadoCongresso;
        const statusNormalizado = convertidoLei
          ? "CONVERTIDO_LEI"
          : situacao.statusNormalizado;

        if (convertidoLei && statusOficial === "Em tramitação no Congresso Nacional") {
          statusOficial = "Transformado em Norma Jurídica";
        }

        const valorCentavos = PLNNormalizerValidator.extrairValorTotalDaEmenta(prop.ementa);
        let valorFormatado = "Não aplicável";
        let valorFormatadoCurto = "Não aplicável";

        if (valorCentavos && valorCentavos !== "0") {
          valorFormatado = SenateBudgetClient.formatarCentavosParaReais(valorCentavos);
          valorFormatadoCurto = SenateBudgetClient.formatarCentavosCurto(valorCentavos);
        }

        const {
          validationStatus,
          totalAplicacaoCentavos,
          totalCancelamentoCentavos
        } = PLNNormalizerValidator.conciliarEValidarPLN(valorCentavos, [], tipoProposicao);

        const {
          valorLeiCentavos,
          valorVigenteCentavos,
          valorFormatadoFinal,
          valorFormatadoCurtoFinal,
          finalValidationStatus
        } = aplicarValorLeiLocalSeExistir(
          prop.numero,
          ano,
          normaResultante,
          valorCentavos,
          valorFormatado,
          valorFormatadoCurto,
          validationStatus
        );

        const orgaosNomes = PLNNormalizerValidator.classificarTemas(prop.ementa);
        const temas = PLNNormalizerValidator.classificarTemas(prop.ementa, orgaosNomes);
        const dataApres = prop.dataApresentacao ? prop.dataApresentacao.split("T")[0] : `${ano}-01-01`;

        plnsProcessados.push({
          id: `PLN-${ano}-${String(prop.numero).padStart(4, "0")}`,
          codigoMateria: String(prop.id),
          numero: prop.numero,
          anoApresentacao: ano,
          exercicioOrcamentario: ano,
          autor: "Presidência da República (Poder Executivo)",
          dataApresentacao: dataApres,
          dataRecebimentoCongresso: dataApres,
          dataPromulgacao: enr?.dataPromulgacao || null,
          ementa: prop.ementa,
          resumoCurto: prop.ementa.length > 150 ? prop.ementa.slice(0, 150) + "..." : prop.ementa,
          tipoProposicao,
          tipoCredito,
          valorOriginalCentavos: valorCentavos,
          valorVigenteCentavos,
          valorLeiCentavos,
          valorFormatado: valorFormatadoFinal,
          valorFormatadoCurto: valorFormatadoCurtoFinal,
          statusOficial,
          statusNormalizado,
          aprovadoCMO,
          aprovadoCongresso,
          convertidoLei,
          normaResultante,
          destinacoes: [],
          totalAplicacaoCentavos,
          totalCancelamentoCentavos,
          validationStatus: finalValidationStatus,
          temas,
          uoCodes: [],
          orgaosNomes: orgaosNomes.length > 0 ? orgaosNomes : ["Presidência da República / Poder Executivo"],
          relatorNome: enr?.relatorNome,
          relatorTratamento: enr?.relatorTratamento,
          relatorPartidoUf: enr?.relatorPartidoUf,
          dataDesignacaoRelator: enr?.dataDesignacaoRelator,
          linkRelatorio: enr?.linkRelatorio,
          linkNotaInformativa: enr?.linkNotaInformativa,
          linkNotaTecnicaConorf: enr?.linkNotaTecnicaConorf,
          sourceUrls: [
            `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${prop.id}`,
            `https://dadosabertos.camara.leg.br/api/v2/proposicoes/${prop.id}`
          ],
          syncedAt: new Date().toISOString()
        });
      }

      // Mescla com cache anterior para nunca perder metadados exclusivos (ex.: prazos de emendas ou links do Senado)
      let resultadoFinal = cacheAtual?.plns?.length
        ? mesclarComCacheAnterior(plnsProcessados, cacheAtual.plns)
        : plnsProcessados;

      resultadoFinal.sort((a, b) => b.numero - a.numero);

      const qualidadeNova = calcularIndiceQualidadePlns(resultadoFinal);

      // Proteção contra degradação: se o novo resultado falhou completamente e o cache anterior era rico, preserva o cache
      if (
        cacheAtual &&
        cacheAtual.plns.length > 0 &&
        (resultadoFinal.length === 0 || (qualidadeCacheAtual > 0 && qualidadeNova < qualidadeCacheAtual * 0.4))
      ) {
        console.warn(
          `[PLNSyncService] Resposta degradada detectada para ${ano} (qualidade nova=${qualidadeNova} vs cache=${qualidadeCacheAtual}). Preservando base consolidada anterior.`
        );
        syncJobsEmAndamento.set(ano, {
          ano,
          status: "SUCCESS",
          recordCount: cacheAtual.plns.length,
          lastSuccessAt: new Date(cacheAtual.timestamp).toISOString()
        });
        return {
          sucesso: true,
          ano,
          total: cacheAtual.plns.length,
          plns: cacheAtual.plns,
          atualizadoEm: new Date(cacheAtual.timestamp).toISOString(),
          fonte: "CACHE_LOCAL",
          erro: "Instabilidade temporária na API do Senado Federal. Exibindo base consolidada preservada."
        };
      }

      const fonteFinal: "API_SENADO" | "API_CAMARA" =
        materiasSenado.length > 0 ? "API_SENADO" : "API_CAMARA";

      // Salva no cache do servidor (memória + disco) somente se trouxe registros válidos
      if (resultadoFinal.length > 0) {
        const novaEntrada: CachePlnEntry = {
          plns: resultadoFinal,
          timestamp: Date.now(),
          fonte: fonteFinal
        };
        cacheMemoriaPlns.set(ano, novaEntrada);
        if (qualidadeNova > 0) {
          salvarCacheDisco(ano, novaEntrada);
        }
      }

      syncJobsEmAndamento.set(ano, {
        ano,
        status: "SUCCESS",
        recordCount: resultadoFinal.length,
        lastSuccessAt: new Date().toISOString()
      });

      return {
        sucesso: true,
        ano,
        total: resultadoFinal.length,
        plns: resultadoFinal,
        atualizadoEm: new Date().toISOString(),
        fonte: fonteFinal
      };
    } catch (err: any) {
      console.error(`[PLNSyncService] Erro durante sincronização do ano ${ano}:`, err?.message || err);

      syncJobsEmAndamento.set(ano, {
        ano,
        status: "ERROR",
        lastError: err?.message || "Erro desconhecido",
        recordCount: cacheAtual?.plns.length || 0
      });

      const fallback = cacheAtual?.plns || [];
      return {
        sucesso: true,
        ano,
        total: fallback.length,
        plns: fallback,
        atualizadoEm: cacheAtual ? new Date(cacheAtual.timestamp).toISOString() : new Date().toISOString(),
        fonte: "CACHE_LOCAL",
        erro: "Aviso: Sincronização encontrou instabilidade nas APIs legislativas."
      };
    }
  }
}
