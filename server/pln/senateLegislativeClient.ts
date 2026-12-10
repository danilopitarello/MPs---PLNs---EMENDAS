/**
 * SenateLegislativeClient: Cliente determinístico para a API de Dados Abertos do Senado Federal.
 * Consulta matérias legislativas com sigla PLN, tramitações, relatorias e textos.
 * Suporta busca por ano e pesquisa sequencial número a número (1 ao 50) com detalhamento por código.
 * Zero dependência de modelos de IA.
 */

const SENADO_API_BASE = "https://legis.senado.leg.br/dadosabertos";
const TIMEOUT_MS = 9000;

export interface MateriaResumoSenado {
  Codigo?: string;
  IdentificacaoProcesso?: string;
  DescricaoIdentificacao?: string;
  Sigla?: string;
  Numero?: string;
  Ano?: string;
  Ementa?: string;
  Autor?: string;
  Data?: string;
  UrlDetalheMateria?: string;

  // Formato aninhado alternativo
  IdentificacaoMateria?: {
    CodigoMateria?: string;
    SiglaSubtipoMateria?: string;
    NumeroMateria?: string;
    AnoMateria?: string;
    DescricaoSubtipoMateria?: string;
  };
  DadosBasicosMateria?: {
    EmentaMateria?: string;
    DataApresentacao?: string;
    DataLeitura?: string;
    NaturezaMateria?: {
      CodigoNatureza?: string;
      NomeNatureza?: string;
      DescricaoNatureza?: string;
    };
  };
  AutoresPrincipais?: {
    AutorPrincipal?: Array<{
      NomeAutor?: string;
      SiglaTipoAutor?: string;
      DescricaoTipoAutor?: string;
    }> | {
      NomeAutor?: string;
      SiglaTipoAutor?: string;
      DescricaoTipoAutor?: string;
    };
  };
  SituacaoAtual?: {
    Autuacao?: {
      NumeroAutuacao?: string;
      Situacao?: {
        DataSituacao?: string;
        CodigoSituacao?: string;
        SiglaSituacao?: string;
        DescricaoSituacao?: string;
      };
      Local?: {
        CodigoLocal?: string;
        SiglaLocal?: string;
        NomeLocal?: string;
      };
    };
  };
}

export class SenateLegislativeClient {
  private static async fetchComTimeout(url: string, timeout = TIMEOUT_MS): Promise<Response> {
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
      return res;
    } finally {
      clearTimeout(id);
    }
  }

  /**
   * Consulta todos os processos legislativos de PLN do ano no endpoint /processo?sigla=PLN&ano=${ano}.
   * Retorna diretamente a situacaoAtual e metadados cadastrais oficiais mais recentes.
   */
  public static async listarProcessosPorAno(ano: number): Promise<any[]> {
    const url = `${SENADO_API_BASE}/processo?sigla=PLN&ano=${ano}`;
    try {
      const resp = await this.fetchComTimeout(url, 9000);
      if (!resp.ok) {
        console.warn(`[SenateLegislativeClient] Resposta não OK ao listar processos PLN ${ano}: ${resp.status}`);
        return [];
      }
      const data = await resp.json();
      if (!Array.isArray(data)) return [];
      return data;
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao consultar processos PLN ${ano}:`, err?.message || err);
      return [];
    }
  }

  /**
   * Consulta a lista de matérias PLN para o ano especificado na API do Senado (/materia/pesquisa/lista.json e /processo).
   */
  public static async listarPlnsPorAno(ano: number): Promise<MateriaResumoSenado[]> {
    const url = `${SENADO_API_BASE}/materia/pesquisa/lista.json?sigla=PLN&ano=${ano}`;
    try {
      const resp = await this.fetchComTimeout(url, 9000);
      if (!resp.ok) {
        console.warn(`[SenateLegislativeClient] Resposta não OK ao listar PLNs ${ano}: ${resp.status}`);
        return [];
      }
      const json = await resp.json();
      const listaMaterias = json?.PesquisaBasicaMateria?.Materias?.Materia;
      if (!listaMaterias) return [];
      
      return Array.isArray(listaMaterias) ? listaMaterias : [listaMaterias];
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao consultar lista PLN ${ano}:`, err?.message || err);
      return [];
    }
  }

  /**
   * Consulta matérias PLN uma a uma por numeração (do 1 ao 50) na API do Senado,
   * captura o código de cada matéria e busca os detalhes completos via /materia/{codigo}.
   */
  public static async listarPlnsPorNumeracaoSequencial(ano: number, maxNumero = 50): Promise<MateriaResumoSenado[]> {
    const resultados: MateriaResumoSenado[] = [];
    const codigosCapturados = new Set<string>();
    let nulosConsecutivos = 0;

    for (let inicio = 1; inicio <= maxNumero; inicio += 5) {
      const lote: number[] = [];
      for (let i = 0; i < 5 && (inicio + i) <= maxNumero; i++) {
        lote.push(inicio + i);
      }

      const respostasLote = await Promise.all(lote.map(async (num) => {
        try {
          // 1. Tenta endpoint /processo (família v3 preferencial do Senado)
          const urlProc = `${SENADO_API_BASE}/processo?sigla=PLN&numero=${num}&ano=${ano}`;
          const respProc = await this.fetchComTimeout(urlProc, 7000);
          if (respProc.ok) {
            const dataProc = await respProc.json();
            if (Array.isArray(dataProc) && dataProc.length > 0) {
              const proc = dataProc[0];
              const codigoMateria = String(proc.codigoMateria || "");
              return { num, proc, codigoMateria };
            }
          }

          // 2. Fallback para /materia/pesquisa/lista.json
          const urlLista = `${SENADO_API_BASE}/materia/pesquisa/lista.json?sigla=PLN&numero=${num}&ano=${ano}`;
          const respLista = await this.fetchComTimeout(urlLista, 7000);
          if (respLista.ok) {
            const dataLista = await respLista.json();
            const mat = dataLista?.PesquisaBasicaMateria?.Materias?.Materia;
            const item = Array.isArray(mat) ? mat[0] : mat;
            if (item) {
              const codigoMateria = String(item.Codigo || item.IdentificacaoMateria?.CodigoMateria || "");
              return { num, listaItem: item, codigoMateria };
            }
          }

          return null;
        } catch (_) {
          return null;
        }
      }));

      let encontrouAlgumNoLote = false;
      for (const res of respostasLote) {
        if (res && res.codigoMateria) {
          encontrouAlgumNoLote = true;
          nulosConsecutivos = 0;

          if (!codigosCapturados.has(res.codigoMateria)) {
            codigosCapturados.add(res.codigoMateria);

            if (res.proc) {
              const proc = res.proc;
              // Detalhamento adicional por código da matéria
              let detalhes: any = null;
              if (res.codigoMateria) {
                detalhes = await this.obterDetalhesMateria(res.codigoMateria);
              }

              const ementaFinal = detalhes?.DadosBasicosMateria?.EmentaMateria || proc.ementa || "";
              const autorFinal = detalhes?.DadosBasicosMateria?.Autor || proc.autoria || "Presidência da República";

              const matResumo: MateriaResumoSenado = {
                Codigo: res.codigoMateria,
                IdentificacaoProcesso: String(proc.id || ""),
                DescricaoIdentificacao: proc.identificacao || `PLN ${res.num}/${ano}`,
                Sigla: "PLN",
                Numero: String(res.num),
                Ano: String(ano),
                Ementa: ementaFinal,
                Autor: autorFinal,
                Data: proc.dataApresentacao || detalhes?.DadosBasicosMateria?.DataApresentacao || `${ano}-01-01`,
                UrlDetalheMateria: proc.urlDocumento || `https://legis.senado.leg.br/dadosabertos/materia/${res.codigoMateria}`,
                SituacaoAtual: {
                  Autuacao: {
                    Situacao: {
                      DescricaoSituacao: proc.situacaoAtual || "Em tramitação na CMO"
                    }
                  }
                }
              };
              resultados.push(matResumo);
            } else if (res.listaItem) {
              resultados.push(res.listaItem);
            }
          }
        } else {
          nulosConsecutivos++;
        }
      }

      if (!encontrouAlgumNoLote && nulosConsecutivos >= 5 && inicio > 10) {
        console.log(`[SenateLegislativeClient] Interrompendo busca sequencial para ${ano} no número ${inicio} (sem novos registros).`);
        break;
      }
    }

    return resultados;
  }

  /**
   * Obtém detalhes completos de uma matéria pelo código interno do Senado.
   */
  public static async obterDetalhesMateria(codigoMateria: string): Promise<any | null> {
    const url = `${SENADO_API_BASE}/materia/${codigoMateria}.json`;
    try {
      const resp = await this.fetchComTimeout(url);
      if (!resp.ok) return null;
      const json = await resp.json();
      return json?.DetalheMateria?.Materia || null;
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao detalhar matéria ${codigoMateria}:`, err?.message);
      return null;
    }
  }

  /**
   * Obtém a lista de movimentações legislativas (tramitações).
   */
  public static async obterMovimentacoes(codigoMateria: string): Promise<any[]> {
    const url = `${SENADO_API_BASE}/materia/movimentacoes/${codigoMateria}.json`;
    try {
      const resp = await this.fetchComTimeout(url);
      if (!resp.ok) return [];
      const json = await resp.json();
      const movs = json?.MovimentacaoMateria?.Materia?.Movimentacoes?.Movimentacao;
      if (!movs) return [];
      return Array.isArray(movs) ? movs : [movs];
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao buscar movimentações ${codigoMateria}:`, err?.message);
      return [];
    }
  }

  /**
   * Obtém textos e documentos anexados à matéria.
   */
  public static async obterTextos(codigoMateria: string): Promise<any[]> {
    const url = `${SENADO_API_BASE}/materia/textos/${codigoMateria}.json`;
    try {
      const resp = await this.fetchComTimeout(url);
      if (!resp.ok) return [];
      const json = await resp.json();
      const textos = json?.TextoMateria?.Materia?.Textos?.Texto;
      if (!textos) return [];
      return Array.isArray(textos) ? textos : [textos];
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao buscar textos ${codigoMateria}:`, err?.message);
      return [];
    }
  }

  /**
   * Analisa a string de autoria oficial do Senado Federal para extrair nome parlamentar, cargo e partido/UF.
   * Totalmente determinístico. Ignora autorias institucionais como comissões, mesas ou órgãos governamentais.
   */
  public static parseAutoriaParlamentar(str?: string): {
    nomeParlamentar: string;
    formaTratamento?: string;
    partido?: string;
    uf?: string;
    partidoUf?: string;
    casa?: "SENADO" | "CAMARA";
  } | null {
    if (!str) return null;
    const s = str.trim();
    const lower = s.toLowerCase();
    if (
      lower.includes("comissão") ||
      lower.includes("comissao") ||
      lower.includes("mesa") ||
      lower.includes("senado federal") ||
      lower.includes("câmara dos") ||
      lower.includes("camara dos") ||
      lower.includes("presidência") ||
      lower.includes("presidencia") ||
      lower.includes("ministério") ||
      lower.includes("ministerio") ||
      lower.includes("congresso nacional")
    ) {
      return null;
    }

    // Ex: "Deputado Federal Luiz Gastão (PSD/CE)" ou "Senador Rogério Carvalho (PT/SE)"
    const m = s.match(/^(?:(Deputad[oa](?:\s+Federal)?|Senador[a]?)\s+)?([^(]+?)(?:\s*\(([^/)-]+)[/-]([^)]+)\))?$/i);
    if (m) {
      const cargo = (m[1] || "").trim();
      const nome = (m[2] || "").trim();
      const partido = (m[3] || "").trim();
      const uf = (m[4] || "").trim();
      const tratamento = cargo || (lower.includes("senad") ? "Senador" : "Deputado");
      const casa = tratamento.toLowerCase().includes("senad") ? "SENADO" : "CAMARA";
      return {
        nomeParlamentar: nome,
        formaTratamento: tratamento,
        partido,
        uf,
        partidoUf: partido && uf ? `${partido}/${uf}` : (partido || uf || undefined),
        casa
      };
    }

    return {
      nomeParlamentar: s,
      formaTratamento: "Relator"
    };
  }

  /**
   * Obtém informações de relatoria na CMO / Congresso Nacional.
   * Consulta os endpoints oficiais do Senado (/processo/relatoria, /materia/relatorias)
   * e, em matérias onde a relatoria está atrelada ao Parecer/Relatório Legislativo protocolado,
   * analisa deterministicamente os textos oficiais vinculados.
   */
  public static async obterRelatoria(codigoMateria: string, textosPreviamenteCarregados?: any[]): Promise<any | null> {
    // 1. Tenta /processo/relatoria (API de processos legislativos do Senado)
    const urlProc = `${SENADO_API_BASE}/processo/relatoria?codigoMateria=${codigoMateria}`;
    try {
      const respProc = await this.fetchComTimeout(urlProc, 6000);
      if (respProc.ok) {
        const dataProc = await respProc.json();
        if (Array.isArray(dataProc) && dataProc.length > 0) {
          const relatorAtivo = dataProc.find((r: any) => !r.dataDestituicao) || dataProc[dataProc.length - 1];
          if (relatorAtivo?.nomeParlamentar) {
            return {
              nomeParlamentar: relatorAtivo.nomeParlamentar,
              formaTratamento: relatorAtivo.formaTratamento || (relatorAtivo.casaRelator === "CD" ? "Deputado" : "Senador"),
              partido: relatorAtivo.siglaPartidoParlamentar || relatorAtivo.partido || "",
              uf: relatorAtivo.ufParlamentar || relatorAtivo.uf || "",
              casa: relatorAtivo.casaRelator === "CD" ? "CAMARA" : "SENADO",
              dataDesignacao: relatorAtivo.dataDesignacao
            };
          }
        }
      }
    } catch (_) {}

    // 2. Fallback para /materia/relatorias/{codigo}.json
    const urlRel = `${SENADO_API_BASE}/materia/relatorias/${codigoMateria}.json`;
    try {
      const respRel = await this.fetchComTimeout(urlRel, 6000);
      if (respRel.ok) {
        const json = await respRel.json();
        const rels = json?.RelatoriaMateria?.Materia?.HistoricoRelatoria?.Relator;
        if (rels) {
          const arr = Array.isArray(rels) ? rels : [rels];
          const relatorAtivo = arr.find((r: any) => !r.DataDestituicao) || arr[arr.length - 1];
          const idParl = relatorAtivo?.IdentificacaoParlamentar;
          if (idParl?.NomeParlamentar) {
            return {
              nomeParlamentar: idParl.NomeParlamentar,
              formaTratamento: idParl.FormaTratamento || "Relator",
              partido: idParl.SiglaPartidoParlamentar || "",
              uf: idParl.UfParlamentar || "",
              casa: idParl.FormaTratamento === "Deputado" || idParl.FormaTratamento === "Deputada" ? "CAMARA" : "SENADO",
              dataDesignacao: relatorAtivo.DataDesignacao
            };
          }
        }
      }
    } catch (err: any) {
      console.warn(`[SenateLegislativeClient] Erro ao buscar relatoria ${codigoMateria}:`, err?.message);
    }

    // 3. Fallback determinístico por Textos/Relatórios anexos à Matéria
    const textos = textosPreviamenteCarregados || await this.obterTextos(codigoMateria);
    if (Array.isArray(textos) && textos.length > 0) {
      for (const t of textos) {
        const desc = (t.DescricaoTipoTexto || t.TipoTexto || "").toLowerCase();
        if (desc.includes("relatório") || desc.includes("relatorio") || desc.includes("parecer")) {
          const parsed = this.parseAutoriaParlamentar(t.AutoriaTexto);
          if (parsed && parsed.nomeParlamentar) {
            return {
              nomeParlamentar: parsed.nomeParlamentar,
              formaTratamento: parsed.formaTratamento || "Relator",
              partido: parsed.partido || "",
              uf: parsed.uf || "",
              casa: parsed.casa || "CAMARA",
              dataDesignacao: t.DataTexto || undefined,
              autoriaTextoOriginal: t.AutoriaTexto
            };
          }
        }
      }
    }

    return null;
  }
}
