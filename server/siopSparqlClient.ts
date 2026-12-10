/**
 * Cliente de Integração com o Endpoint SPARQL do SIOP (Dados Abertos - SOF/Planejamento)
 * Conforme documentação oficial: https://www1.siop.planejamento.gov.br/sparql/
 */

import { registrarLogApi } from "./apiLogger";

const SIOP_SPARQL_ENDPOINT = "https://www1.siop.planejamento.gov.br/sparql/";
const TIMEOUT_SPARQL_MS = 6000;

export interface RespostaSparqlSiop {
  sucesso: boolean;
  endpoint: string;
  tempoMs: number;
  totalLinhas: number;
  dados: any[];
  erro?: string;
  rawPayload?: any;
}

/**
 * Executa uma consulta SPARQL contra o endpoint de Dados Abertos do SIOP
 */
export async function executarConsultaSparqlSiop(
  querySparql: string,
  rotuloOperacao: string = "Consulta Geral SIOP"
): Promise<RespostaSparqlSiop> {
  const inicio = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_SPARQL_MS);

    const bodyParams = new URLSearchParams();
    bodyParams.append("query", querySparql);
    bodyParams.append("format", "application/sparql-results+json");

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Timeout de conexão (6s) no endpoint SPARQL do SIOP")), TIMEOUT_SPARQL_MS);
    });

    const fetchPromise = fetch(SIOP_SPARQL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/sparql-results+json, application/json, text/plain, */*",
        "User-Agent": "PT-Senado-Orcamento-App/2.0 (Consulta Oficial)"
      },
      body: bodyParams.toString(),
      signal: controller.signal
    });

    const resp = await Promise.race([fetchPromise, timeoutPromise]);
    clearTimeout(timeoutId);
    const duracao = Date.now() - inicio;

    if (!resp.ok) {
      const textoErro = await resp.text().catch(() => "");
      const msg = `Endpoint SPARQL retornou HTTP ${resp.status}: ${textoErro.substring(0, 200)}`;
      registrarLogApi({
        servico: "SIOP_SOF",
        nomeServico: "SIOP SPARQL",
        origem: "SIOP_SPARQL",
        metodo: "POST",
        url: SIOP_SPARQL_ENDPOINT,
        sucesso: false,
        status: resp.status,
        duracaoMs: duracao,
        detalhes: {
          mensagem: `${rotuloOperacao} - ${msg}`
        }
      });

      return {
        sucesso: false,
        endpoint: SIOP_SPARQL_ENDPOINT,
        tempoMs: duracao,
        totalLinhas: 0,
        dados: [],
        erro: msg
      };
    }

    const json = await resp.json();
    const bindings = json?.results?.bindings || [];

    registrarLogApi({
      servico: "SIOP_SOF",
      nomeServico: "SIOP SPARQL",
      origem: "SIOP_SPARQL",
      metodo: "POST",
      url: SIOP_SPARQL_ENDPOINT,
      sucesso: true,
      status: resp.status,
      duracaoMs: duracao,
      detalhes: {
        totalRegistros: bindings.length,
        mensagem: `${rotuloOperacao} - Sucesso: ${bindings.length} triplas/linhas retornadas`
      }
    });

    return {
      sucesso: true,
      endpoint: SIOP_SPARQL_ENDPOINT,
      tempoMs: duracao,
      totalLinhas: bindings.length,
      dados: bindings,
      rawPayload: json
    };
  } catch (error: any) {
    const duracao = Date.now() - inicio;
    const ehTimeout = error.name === "AbortError" || error.message?.includes("aborted");
    const msgErro = ehTimeout 
      ? `Timeout de ${TIMEOUT_SPARQL_MS / 1000}s atingido no SPARQL do SIOP (servidor ocupado)`
      : (error.message || "Erro desconhecido ao conectar com endpoint SPARQL");

    registrarLogApi({
      servico: "SIOP_SOF",
      nomeServico: "SIOP SPARQL",
      origem: "SIOP_SPARQL",
      metodo: "POST",
      url: SIOP_SPARQL_ENDPOINT,
      sucesso: false,
      status: ehTimeout ? 408 : 500,
      duracaoMs: duracao,
      detalhes: {
        mensagem: `${rotuloOperacao} - Falha: ${msgErro}`
      }
    });

    return {
      sucesso: false,
      endpoint: SIOP_SPARQL_ENDPOINT,
      tempoMs: duracao,
      totalLinhas: 0,
      dados: [],
      erro: msgErro
    };
  }
}

/**
 * Consulta dotação e execução das ações vinculadas a Medidas Provisórias e Créditos Extraordinários no SIOP
 */
export async function consultarMpsSparqlSiop(ano: number): Promise<RespostaSparqlSiop> {
  const query = `
    PREFIX sof: <http://dados.gov.br/def/orcamento-federal#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

    SELECT ?exercicio ?orgao ?uo ?acao ?subtitulo ?dotacaoInicial ?dotacaoAtualizada ?empenhado ?liquidado ?pago
    WHERE {
      ?item sof:exercicio ?exercicio .
      FILTER(?exercicio = ${ano})
      OPTIONAL { ?item sof:orgao ?orgao }
      OPTIONAL { ?item sof:unidadeOrcamentaria ?uo }
      OPTIONAL { ?item sof:acao ?acao }
      OPTIONAL { ?item sof:planoOrcamentario ?subtitulo }
      OPTIONAL { ?item sof:valorDotacaoInicial ?dotacaoInicial }
      OPTIONAL { ?item sof:valorDotacaoAtualizada ?dotacaoAtualizada }
      OPTIONAL { ?item sof:valorEmpenhado ?empenhado }
      OPTIONAL { ?item sof:valorLiquidado ?liquidado }
      OPTIONAL { ?item sof:valorPago ?pago }
    }
    LIMIT 2000
  `;

  return executarConsultaSparqlSiop(query, `Consulta MPs Exercício ${ano}`);
}
