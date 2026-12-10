/**
 * CLIENTE DA API DO PORTAL DA TRANSPARÊNCIA (CGU)
 * Em conformidade estrita com a Nota de Implementação Técnica (Seção 2.2).
 * 
 * Regras Obrigatórias:
 * 1. Centralização no cliente HTTP compartilhado (portalTransparenciaHttpClient).
 * 2. Uso estrito de parseValorMonetarioSeguro.
 * 3. NUNCA assumir fase = "EMPENHO" silenciosamente se a API não trouxer a fase.
 * 4. NUNCA preencher nome de favorecido genérico. Se ausente, salvar null.
 * 5. Paginação completa disponível em consultarTodasEmendasPortal.
 * 6. Preservação de metadados de auditoria (collectedAt, sourceRecordId, rawPayload).
 */

import { 
  parseValorMonetarioSeguro, 
  requisitarPortalTransparencia,
  obterTokenPortalTransparencia 
} from './portalTransparenciaHttpClient';
import { extrairENormalizarMunicipio } from './municipioNormalizer';

export interface DocumentoVinculadoEmendaPortal {
  fase: 'EMPENHO' | 'LIQUIDACAO' | 'PAGAMENTO' | string | null;
  documento: string;          // Ex: 2024NE000123 ou 2024OB800456
  data: string | null;        // DD/MM/AAAA ou ISO
  favorecido: string | null;  // Razão Social ou null se ausente na fonte
  cnpjCpfFavorecido: string | null;
  valor: number;
  codigoDocumento?: string;
  municipio?: string | null;
  uf?: string | null;
  justificativa?: string | null;
  sourceRecordId: string;
  collectedAt: string;
  rawPayload?: any;
}

export interface DetalheDocumentoDespesaPortal {
  codigoDocumento: string;
  fase: string | null;
  dataEmissao: string | null;
  favorecidoNome: string | null;
  favorecidoCnpjCpf: string | null;
  valor: number;
  municipioFavorecido?: string | null;
  ufFavorecido?: string | null;
  enderecoFavorecido?: string | null;
  justificativa?: string | null;
  orgaoSuperior?: string | null;
  orgaoVinculado?: string | null;
  unidadeGestora?: string | null;
  sourceRecordId: string;
  collectedAt: string;
  rawPayload?: any;
}

/**
 * Consulta documentos vinculados a uma emenda parlamentar no Portal da Transparência (CGU)
 * Rota: GET /api-de-dados/emendas/documentos/{codigo}
 */
export async function consultarDocumentosEmendaPortal(
  codigoEmenda: string,
  chaveFornecida?: string
): Promise<DocumentoVinculadoEmendaPortal[]> {
  const codLimpo = encodeURIComponent(String(codigoEmenda).trim());
  const resposta = await requisitarPortalTransparencia<any[]>(
    `/emendas/documentos/${codLimpo}`,
    {
      chaveApi: chaveFornecida,
      origem: 'consultarDocumentosEmendaPortal',
      nomeServico: 'Portal da Transparência (CGU) - Documentos de Emendas',
      parametros: { codigoEmenda }
    }
  );

  if (!resposta.sucesso || !resposta.dados) {
    return [];
  }

  const coletadoEm = new Date().toISOString();
  const lista: any[] = Array.isArray(resposta.dados) 
    ? resposta.dados 
    : ((resposta.dados as any)?.documentos || []);

  return lista.map((item, idx) => {
    // Regra da Nota Técnica: NÃO assumir 'EMPENHO' por padrão; preservar null
    const faseNormalizada = item.fase 
      ? String(item.fase).trim().toUpperCase() 
      : (item.descricaoFase ? String(item.descricaoFase).trim().toUpperCase() : null);

    const docNumero = String(item.documento || item.codigoDocumento || item.numero || '').trim();
    const favNome = item.favorecido || item.nomeFavorecido;
    const valorNumerico = parseValorMonetarioSeguro(item.valor) ?? 0;
    let munDoc = item.municipio || item.municipioFavorecido || null;
    let ufDoc = item.uf || item.ufFavorecido || null;

    if (!munDoc && favNome) {
      const norm = extrairENormalizarMunicipio(null, null, favNome, ufDoc);
      if (norm.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
        munDoc = norm.nomeMunicipio;
        if (norm.uf) ufDoc = norm.uf;
      }
    }

    return {
      fase: faseNormalizada,
      documento: docNumero,
      data: item.data || item.dataEmissao || null,
      favorecido: favNome ? String(favNome).trim() : null,
      cnpjCpfFavorecido: item.cnpjCpfFavorecido || item.cnpjFavorecido || item.cpfFavorecido || null,
      valor: valorNumerico,
      codigoDocumento: item.codigoDocumento || docNumero,
      municipio: munDoc,
      uf: ufDoc,
      justificativa: item.justificativa || item.observacao || null,
      sourceRecordId: `CGU_DOC_${codigoEmenda}_${docNumero || idx}`,
      collectedAt: coletadoEm,
      rawPayload: item
    };
  });
}

/**
 * Consulta detalhe de um documento específico no SIAFI
 * Rota: GET /api-de-dados/despesas/documentos/{codigoDocumento}
 */
export async function consultarDetalhesDocumentoDespesaPortal(
  codigoDocumento: string,
  chaveFornecida?: string
): Promise<DetalheDocumentoDespesaPortal | null> {
  const codLimpo = encodeURIComponent(String(codigoDocumento).trim());
  const resposta = await requisitarPortalTransparencia<any>(
    `/despesas/documentos/${codLimpo}`,
    {
      chaveApi: chaveFornecida,
      origem: 'consultarDetalhesDocumentoDespesaPortal',
      nomeServico: 'Portal da Transparência (CGU) - Detalhe Documento Despesa SIAFI',
      parametros: { codigoDocumento }
    }
  );

  if (!resposta.sucesso || !resposta.dados) {
    return null;
  }

  const data = resposta.dados;
  const coletadoEm = new Date().toISOString();
  const favorecido = data.favorecido || {};
  let munFav = favorecido.municipio || data.municipioFavorecido || null;
  let ufFav = favorecido.uf || data.ufFavorecido || null;
  const nomeFav = favorecido.nome || data.nomeFavorecido || null;

  if (!munFav && nomeFav) {
    const norm = extrairENormalizarMunicipio(null, null, nomeFav, ufFav);
    if (norm.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
      munFav = norm.nomeMunicipio;
      if (norm.uf) ufFav = norm.uf;
    }
  }

  return {
    codigoDocumento: data.codigoDocumento || codigoDocumento,
    fase: data.fase ? String(data.fase).toUpperCase() : (data.descricaoFase ? String(data.descricaoFase).toUpperCase() : null),
    dataEmissao: data.dataEmissao || data.data || null,
    favorecidoNome: nomeFav,
    favorecidoCnpjCpf: favorecido.cnpjFormatado || favorecido.cpfCnpj || data.cnpjCpfFavorecido || null,
    valor: parseValorMonetarioSeguro(data.valor) ?? 0,
    municipioFavorecido: munFav,
    ufFavorecido: ufFav,
    enderecoFavorecido: favorecido.endereco || null,
    justificativa: data.observacao || data.justificativa || null,
    orgaoSuperior: data.orgaoSuperior?.nome || null,
    orgaoVinculado: data.orgaoVinculado?.nome || null,
    unidadeGestora: data.unidadeGestora?.nome || null,
    sourceRecordId: `CGU_DETALHE_${codigoDocumento}`,
    collectedAt: coletadoEm,
    rawPayload: data
  };
}

/**
 * Consulta uma página da lista de emendas no Portal da Transparência
 */
export async function consultarEmendasPortal(
  ano: number,
  pagina: number = 1,
  chaveFornecida?: string
): Promise<any[]> {
  const resposta = await requisitarPortalTransparencia<any[]>(
    `/emendas`,
    {
      chaveApi: chaveFornecida,
      origem: 'consultarEmendasPortal',
      nomeServico: 'Portal da Transparência (CGU) - Lista Emendas',
      parametros: { ano, pagina }
    }
  );

  return resposta.sucesso && Array.isArray(resposta.dados) ? resposta.dados : [];
}

/**
 * Percorre todas as páginas de emendas no Portal da Transparência até o fim
 * Conforme Seção 2.2 da Nota Técnica
 */
export async function consultarTodasEmendasPortal(
  ano: number,
  maxPaginas: number = 20,
  chaveFornecida?: string
): Promise<any[]> {
  const todas: any[] = [];
  let pagina = 1;

  while (pagina <= maxPaginas) {
    const itens = await consultarEmendasPortal(ano, pagina, chaveFornecida);
    if (!itens || itens.length === 0) {
      break;
    }
    todas.push(...itens);
    if (itens.length < 15) {
      break; // Última página
    }
    pagina++;
  }

  return todas;
}
