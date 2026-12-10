/**
 * CamaraLegislativeClient: Cliente determinístico para a API de Dados Abertos da Câmara dos Deputados.
 * Como o PLN e as MPVs são matérias mistas do Congresso Nacional apreciadas pela CMO (Comissão Mista de Orçamento),
 * a Câmara dos Deputados mantém espelho completo e tramitação detalhada (situação, relator, parecer/relatório e norma gerada).
 * Zero dependência de modelos de IA.
 */

const CAMARA_API_BASE = "https://dadosabertos.camara.leg.br/api/v2";
const TIMEOUT_MS = 12000;

export interface ProposicaoResumoCamara {
  id: number;
  uri: string;
  siglaTipo: string;
  codTipo: number;
  numero: number;
  ano: number;
  ementa: string;
  dataApresentacao?: string;
}

export interface TramitacaoCamara {
  dataHora?: string;
  sequencia?: number;
  siglaOrgao?: string;
  uriUltimoRelator?: string | null;
  descricaoTramitacao?: string;
  descricaoSituacao?: string;
  despacho?: string;
  url?: string | null;
}

export interface DadosEnriquecidosCamara {
  statusOficial: string;
  tramitacoes: TramitacaoCamara[];
  relatorNome?: string;
  relatorTratamento?: string;
  relatorPartidoUf?: string;
  dataDesignacaoRelator?: string;
  linkRelatorio?: string;
  descricaoRelatorio?: string;
  dataRelatorio?: string;
  linkNotaInformativa?: string;
  linkNotaTecnicaConorf?: string;
  dataPromulgacao?: string | null;
  normaResultante?: string | null;
}

interface DeputadoCacheInfo {
  nome: string;
  partido: string;
  uf: string;
}

const cacheDeputados = new Map<string, DeputadoCacheInfo>();

function parseRelatorDoDespacho(texto?: string): {
  nome: string;
  tratamento: string;
  partidoUf?: string;
} | null {
  if (!texto) return null;
  const limpo = texto.replace(/\s+/g, " ").trim();

  // Padrões oficiais da CMO/Câmara:
  // "Designado Relator, Dep. AJ Albuquerque (PP-CE)."
  // "Designado Relator, Sen. Carlos Portinho (PL-RJ)"
  // "Distribuído ao Deputado Tadeu Veneri, para emitir relatório."
  // "Apresentação do Parecer do Relator, PRL 1 CMO, pelo Sen. Carlos Portinho"
  // "pelo relator, Dep. Ricardo Barros (PP/PR)."
  const padroes = [
    /(?:Designad[oa]\s+Relator[a]?,?\s*|relator[a]?,?\s+)(Dep\.?|Deputad[oa](?:\s+Federal)?|Sen\.?|Senador[a]?)\s+([A-ZÀ-Ý][^,(.;\n]+?)(?:\s*\(([A-Z0-9À-Ý\s.]+?)\s*[/-]\s*([A-Z]{2})\))?(?:[.,;]|$)/i,
    /pelo\s+(Dep\.?|Deputad[oa](?:\s+Federal)?|Sen\.?|Senador[a]?)\s+([A-ZÀ-Ý][^,(.;\n]+?)(?:\s*\(([A-Z0-9À-Ý\s.]+?)\s*[/-]\s*([A-Z]{2})\))?(?:[.,;]|$)/i,
    /Distribu[íi]d[oa]\s+a[oa]\s+(Deputad[oa](?:\s+Federal)?|Senador[a]?)\s+([A-ZÀ-Ý][^,(.;\n]+?)(?:\s*\(([A-Z0-9À-Ý\s.]+?)\s*[/-]\s*([A-Z]{2})\))?(?:,|\s+para\s+|$)/i
  ];

  for (const regex of padroes) {
    const m = limpo.match(regex);
    if (m && m[2]) {
      const cargoRaw = (m[1] || "").trim().toLowerCase();
      const nome = m[2].trim();
      if (!nome || /comiss[ãa]o|mesa|congresso|presid[êe]ncia/i.test(nome)) {
        continue;
      }
      const tratamento = cargoRaw.startsWith("sen") ? "Senador" : "Deputado";
      const partido = (m[3] || "").trim();
      const uf = (m[4] || "").trim();
      return {
        nome,
        tratamento,
        partidoUf: partido && uf ? `${partido}-${uf}` : undefined
      };
    }
  }
  return null;
}

export class CamaraLegislativeClient {
  private static async fetchComTimeout(url: string, timeout = TIMEOUT_MS, tentativas = 2): Promise<Response> {
    let ultimoErro: unknown;
    for (let tentativa = 0; tentativa < tentativas; tentativa++) {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      try {
        const res = await fetch(url, {
          headers: {
            "Accept": "application/json",
            "User-Agent": "PainelPT-Senado-PLN/2.0 (Consultoria Legislativa Orçamentária)"
          },
          signal: controller.signal
        });
        clearTimeout(id);
        if ((res.status === 429 || res.status >= 500) && tentativa + 1 < tentativas) {
          await new Promise(r => setTimeout(r, 350 * (tentativa + 1)));
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(id);
        ultimoErro = err;
        if (tentativa + 1 < tentativas) {
          await new Promise(r => setTimeout(r, 350 * (tentativa + 1)));
          continue;
        }
      }
    }
    throw ultimoErro instanceof Error ? ultimoErro : new Error("Falha ao consultar API da Câmara");
  }

  /**
   * Consulta todos os PLNs do ano na API de Dados Abertos da Câmara dos Deputados.
   */
  public static async listarPlnsPorAno(ano: number): Promise<ProposicaoResumoCamara[]> {
    const url = `${CAMARA_API_BASE}/proposicoes?siglaTipo=PLN&ano=${ano}&itens=100&ordem=ASC&ordenarPor=id`;
    try {
      const resp = await this.fetchComTimeout(url);
      if (!resp.ok) {
        console.warn(`[CamaraLegislativeClient] Resposta não OK ao listar PLNs ${ano}: ${resp.status}`);
        return [];
      }
      const json = await resp.json();
      const dados = json?.dados;
      if (!dados || !Array.isArray(dados)) return [];
      return dados;
    } catch (err: any) {
      console.warn(`[CamaraLegislativeClient] Erro ao consultar lista PLN ${ano}:`, err?.message || err);
      return [];
    }
  }

  /**
   * Obtém detalhes adicionais de uma proposição pelo ID da Câmara.
   */
  public static async obterDetalhes(idProposicao: number): Promise<any | null> {
    const url = `${CAMARA_API_BASE}/proposicoes/${idProposicao}`;
    try {
      const resp = await this.fetchComTimeout(url, 10000);
      if (!resp.ok) return null;
      const json = await resp.json();
      return json?.dados || null;
    } catch (err: any) {
      console.warn(`[CamaraLegislativeClient] Erro ao detalhar proposição ${idProposicao}:`, err?.message);
      return null;
    }
  }

  /**
   * Obtém a lista de tramitações oficiais de uma proposição na Câmara/CMO.
   */
  public static async obterTramitacoes(idProposicao: number): Promise<TramitacaoCamara[]> {
    const url = `${CAMARA_API_BASE}/proposicoes/${idProposicao}/tramitacoes`;
    try {
      const resp = await this.fetchComTimeout(url, 10000);
      if (!resp.ok) return [];
      const json = await resp.json();
      return Array.isArray(json?.dados) ? json.dados : [];
    } catch (err: any) {
      console.warn(`[CamaraLegislativeClient] Erro ao buscar tramitações ${idProposicao}:`, err?.message);
      return [];
    }
  }

  /**
   * Consulta nome, partido e UF de um deputado via URI da Câmara (com cache em memória).
   */
  public static async obterDeputadoPorUri(uri?: string | null): Promise<DeputadoCacheInfo | null> {
    if (!uri) return null;
    const matchId = uri.match(/\/deputados\/(\d+)/);
    if (!matchId) return null;
    const depId = matchId[1];
    const cached = cacheDeputados.get(depId);
    if (cached) return cached;

    try {
      const resp = await this.fetchComTimeout(`${CAMARA_API_BASE}/deputados/${depId}`, 7000);
      if (!resp.ok) return null;
      const json = await resp.json();
      const st = json?.dados?.ultimoStatus;
      const nome = st?.nome || json?.dados?.nomeCivil;
      if (!nome) return null;
      const info: DeputadoCacheInfo = {
        nome: String(nome).trim(),
        partido: String(st?.siglaPartido || "").trim(),
        uf: String(st?.siglaUf || "").trim()
      };
      cacheDeputados.set(depId, info);
      return info;
    } catch {
      return null;
    }
  }

  /**
   * Enriquece um PLN (ou MPV) usando detalhes + tramitações oficiais da API da Câmara dos Deputados.
   * Recupera situação real, relator (Deputado ou Senador), partido/UF, link do relatório, lei gerada e data de promulgação.
   */
  public static async enriquecerProposicao(idProposicao: number): Promise<DadosEnriquecidosCamara> {
    const [detalhes, tramitacoes] = await Promise.all([
      this.obterDetalhes(idProposicao),
      this.obterTramitacoes(idProposicao)
    ]);

    const tramsOrdenadas = [...tramitacoes].sort((a, b) => {
      const seqDiff = (b.sequencia || 0) - (a.sequencia || 0);
      if (seqDiff !== 0) return seqDiff;
      return String(b.dataHora || "").localeCompare(String(a.dataHora || ""));
    });

    const statusProposicao = detalhes?.statusProposicao;
    let statusOficial =
      String(statusProposicao?.descricaoSituacao || "").trim() ||
      String(tramsOrdenadas.find(t => t.descricaoSituacao)?.descricaoSituacao || "").trim() ||
      "Em tramitação no Congresso Nacional";

    let relatorNome: string | undefined;
    let relatorTratamento: string | undefined;
    let relatorPartidoUf: string | undefined;
    let dataDesignacaoRelator: string | undefined;
    let linkRelatorio: string | undefined;
    let descricaoRelatorio: string | undefined;
    let dataRelatorio: string | undefined;
    let linkNotaInformativa: string | undefined;
    let linkNotaTecnicaConorf: string | undefined;
    let dataPromulgacao: string | null = null;
    let normaResultante: string | null = null;

    // Percorre tramitações do mais recente para o mais antigo para capturar último relator, parecer e lei
    for (const t of tramsOrdenadas) {
      const descTram = String(t.descricaoTramitacao || "");
      const despacho = String(t.despacho || "");
      const textoCombinado = `${descTram} ${despacho}`;
      const textoLower = textoCombinado.toLowerCase();
      const dataIso = t.dataHora ? String(t.dataHora).split("T")[0] : undefined;

      // 1. Norma jurídica resultante e data de promulgação/sanção
      if (!normaResultante) {
        const matchLei =
          textoCombinado.match(/Lei\s+Ordin[áa]ria\s+(?:n[º°.]*\s*)?([0-9.]+(?:\/[0-9]+)?)/i) ||
          textoCombinado.match(/Lei\s+n[º°.]*\s*([0-9.]+(?:\/[0-9]+)?)/i);
        if (matchLei && matchLei[1]) {
          const [numParte, anoParte] = matchLei[1].split(/[\/-]/);
          const numDigitos = numParte.replace(/\D/g, "");
          const numFmt =
            numDigitos.length >= 4
              ? `${numDigitos.slice(0, -3)}.${numDigitos.slice(-3)}`
              : numParte;
          normaResultante = anoParte ? `Lei nº ${numFmt}/${anoParte}` : `Lei nº ${numFmt}`;
          if (dataIso && !dataPromulgacao) {
            dataPromulgacao = dataIso;
          }
        }
      }

      if (
        !dataPromulgacao &&
        (textoLower.includes("transformação em norma jurídica") ||
          textoLower.includes("transformacao em norma juridica") ||
          textoLower.includes("transformado na lei") ||
          textoLower.includes("sancionad"))
      ) {
        dataPromulgacao = dataIso || null;
      }

      // 2. Relatório / Parecer do Relator na CMO ou Plenário (último com URL)
      if (
        !linkRelatorio &&
        t.url &&
        (textoLower.includes("relatório do relator") ||
          textoLower.includes("relatorio do relator") ||
          textoLower.includes("parecer do relator") ||
          textoLower.includes("parecer do(a) relator") ||
          textoLower.includes("parecer (cn)") ||
          /\b(?:prl|rrl)\s*\d+/i.test(textoCombinado))
      ) {
        linkRelatorio = String(t.url).trim();
        descricaoRelatorio = descTram || "Relatório Legislativo";
        dataRelatorio = dataIso;
      }

      // 3. Notas técnicas / informativas (quando anexadas na tramitação)
      if (!linkNotaInformativa && t.url && textoLower.includes("nota informativa")) {
        linkNotaInformativa = String(t.url).trim();
      }
      if (
        !linkNotaTecnicaConorf &&
        t.url &&
        (textoLower.includes("nota técnica") ||
          textoLower.includes("nota tecnica") ||
          textoLower.includes("conorf") ||
          textoLower.includes("conof"))
      ) {
        linkNotaTecnicaConorf = String(t.url).trim();
      }

      // 4. Relator (funciona tanto para Deputado quanto para Senador)
      if (!relatorNome || !relatorPartidoUf) {
        const parsed = parseRelatorDoDespacho(despacho);
        if (parsed) {
          if (!relatorNome) {
            relatorNome = parsed.nome;
            relatorTratamento = parsed.tratamento;
            dataDesignacaoRelator = dataIso;
          }
          if (!relatorPartidoUf && parsed.partidoUf) {
            relatorPartidoUf = parsed.partidoUf;
          }
        }
      }
    }

    // Fallback via uriUltimoRelator (quando o relator é Deputado Federal e o despacho não trouxe partido/UF ou nome)
    const uriRelator =
      statusProposicao?.uriUltimoRelator ||
      tramsOrdenadas.find(t => Boolean(t.uriUltimoRelator))?.uriUltimoRelator ||
      null;

    if (uriRelator && (!relatorNome || !relatorPartidoUf)) {
      const depInfo = await this.obterDeputadoPorUri(uriRelator);
      if (depInfo) {
        if (!relatorNome) {
          relatorNome = depInfo.nome;
          relatorTratamento = "Deputado";
        }
        if (!relatorPartidoUf && (depInfo.partido || depInfo.uf)) {
          relatorPartidoUf =
            depInfo.partido && depInfo.uf
              ? `${depInfo.partido}-${depInfo.uf}`
              : depInfo.partido || depInfo.uf;
        }
      }
    }

    // Normaliza status "Pronta para Pauta" / "Aguardando Parecer" para ficar claro no painel
    if (statusOficial.toLowerCase() === "aguardando parecer" && relatorNome) {
      statusOficial = "Matéria com a relatoria";
    }

    return {
      statusOficial,
      tramitacoes,
      relatorNome,
      relatorTratamento,
      relatorPartidoUf,
      dataDesignacaoRelator,
      linkRelatorio,
      descricaoRelatorio,
      dataRelatorio,
      linkNotaInformativa,
      linkNotaTecnicaConorf,
      dataPromulgacao,
      normaResultante
    };
  }

  /**
   * Busca informações de relatório legislativo e relator de uma Medida Provisória na API da Câmara
   * (fallback resiliente quando a API do Senado estiver temporariamente indisponível).
   */
  public static async buscarRelatorioMp(numero: string, ano: number): Promise<{
    linkRelatorio?: string;
    descricaoRelatorio?: string;
    dataRelatorio?: string;
    linkNotaTecnica?: string;
    relator?: string;
    relatorPartidoUf?: string;
  } | null> {
    const numLimpo = String(numero || "").replace(/\D/g, "");
    if (!numLimpo || !ano) return null;

    try {
      const resp = await this.fetchComTimeout(
        `${CAMARA_API_BASE}/proposicoes?siglaTipo=MPV&numero=${encodeURIComponent(numLimpo)}&ano=${ano}`,
        8000
      );
      if (!resp.ok) return null;
      const json = await resp.json();
      const item = Array.isArray(json?.dados) ? json.dados[0] : null;
      if (!item?.id) return null;

      const enr = await this.enriquecerProposicao(item.id);
      if (!enr.linkRelatorio && !enr.relatorNome && !enr.linkNotaTecnicaConorf) {
        return null;
      }

      const dataRelBr = enr.dataRelatorio && /^\d{4}-\d{2}-\d{2}$/.test(enr.dataRelatorio)
        ? enr.dataRelatorio.split("-").reverse().join("/")
        : enr.dataRelatorio;

      return {
        linkRelatorio: enr.linkRelatorio,
        descricaoRelatorio: enr.descricaoRelatorio,
        dataRelatorio: dataRelBr,
        linkNotaTecnica: enr.linkNotaTecnicaConorf || enr.linkNotaInformativa,
        relator: enr.relatorNome,
        relatorPartidoUf: enr.relatorPartidoUf
      };
    } catch {
      return null;
    }
  }
}
