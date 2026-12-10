/**
 * CLIENTE DA API PÚBLICA DO TRANSFEREGOV.BR
 * Em conformidade estrita com a Nota de Implementação Técnica (Seção 10).
 * 
 * Regras Obrigatórias:
 * 1. Base oficial: https://api-publica.transferegov.gestao.gov.br
 * 2. Módulo Especial (Art. 166-A CF): /especiais/
 * 3. valorInstrumento / valorGlobal NÃO é sinônimo de dotação, empenho, liquidação ou pagamento.
 * 4. valorLiberado NÃO deve cair para valorGlobal via operador ||. Zero é válido.
 * 5. NUNCA fazer pago = valorLiberado || valorGlobal. Preservar null se a fonte não definir pagamento.
 * 6. Município e UF do ente recebedor mantidos em campos próprios.
 */

import { registrarLogApi } from './apiLogger';
import { parseValorMonetarioSeguro } from './portalTransparenciaHttpClient';
import { extrairENormalizarMunicipio } from './municipioNormalizer';

export interface InstrumentoTransferegovItem {
  idInstrumento: string;
  anoExercicio: number;
  codigoEmenda?: string;
  numeroEmenda?: string;
  nomeParlamentar?: string;
  codigoParlamentar?: string | number;
  enteRecebedor: string;
  cnpjRecebedor: string | null;
  ufRecebedor: string | null;
  municipioRecebedor: string | null;
  objetoTransferencia: string;
  valorInstrumento: number | null;
  valorLiberado: number | null;
  valorPago: number | null;
  situacaoExecucao: string;
  dataAssinatura?: string;
  idBeneficiario?: number;
  source: 'TRANSFEREGOV';
  collectedAt: string;
}

export interface BeneficiarioEspecialTransferegov {
  idBeneficiario: number;
  nomeBeneficiario: string;
  cnpjBeneficiario: string | null;
  ufBeneficiario: string | null;
  municipioBeneficiario?: string | null;
  idEnte?: number;
}

const TRANSFEREGOV_API_BASE = 'https://api-publica.transferegov.gestao.gov.br';

const CACHE_BENEFICIARIOS = new Map<number, BeneficiarioEspecialTransferegov>();

/**
 * Consulta um beneficiário específico pelo ID no Transferegov
 * Rota: GET /especiais/beneficiarios-especiais?id_beneficiario={id}
 */
export async function consultarBeneficiarioTransferegov(
  idBeneficiario: number | string
): Promise<BeneficiarioEspecialTransferegov | null> {
  const idNum = Number(idBeneficiario);
  if (!idNum || isNaN(idNum)) return null;

  if (CACHE_BENEFICIARIOS.has(idNum)) {
    return CACHE_BENEFICIARIOS.get(idNum)!;
  }

  const inicioReq = Date.now();
  const url = `${TRANSFEREGOV_API_BASE}/especiais/beneficiarios-especiais?id_beneficiario=${idNum}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const resp = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal
    });
    clearTimeout(timeout);

    const duracao = Date.now() - inicioReq;

    if (resp.ok) {
      const json = await resp.json();
      const item = Array.isArray(json?.data) ? json.data[0] : null;
      if (item) {
        let munBeneficiario = item.municipio_beneficiario || item.nome_municipio || null;
        let ufBeneficiario = item.uf_beneficiario ? String(item.uf_beneficiario).trim().toUpperCase() : null;
        if (!munBeneficiario && item.nome_beneficiario) {
          const norm = extrairENormalizarMunicipio(null, null, item.nome_beneficiario, ufBeneficiario);
          if (norm.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
            munBeneficiario = norm.nomeMunicipio;
            if (norm.uf) ufBeneficiario = norm.uf;
          }
        }

        const obj: BeneficiarioEspecialTransferegov = {
          idBeneficiario: item.id_beneficiario || idNum,
          nomeBeneficiario: item.nome_beneficiario || 'Não informado pela fonte',
          cnpjBeneficiario: item.cnpj_beneficiario ? String(item.cnpj_beneficiario).trim() : null,
          ufBeneficiario: ufBeneficiario,
          municipioBeneficiario: munBeneficiario,
          idEnte: item.id_ente
        };
        CACHE_BENEFICIARIOS.set(idNum, obj);

        registrarLogApi({
          servico: 'TRANSFEREGOV',
          nomeServico: 'Transferegov.br - Beneficiário Especial (Pix)',
          metodo: 'GET',
          url,
          parametros: { idBeneficiario: idNum },
          status: 200,
          sucesso: true,
          duracaoMs: duracao,
          origem: 'consultarBeneficiarioTransferegov',
          detalhes: { responsePreview: obj }
        });

        return obj;
      }
    }

    registrarLogApi({
      servico: 'TRANSFEREGOV',
      nomeServico: 'Transferegov.br - Beneficiário Especial (Pix)',
      metodo: 'GET',
      url,
      parametros: { idBeneficiario: idNum },
      status: resp.status,
      sucesso: false,
      duracaoMs: duracao,
      origem: 'consultarBeneficiarioTransferegov'
    });
  } catch (err: any) {
    registrarLogApi({
      servico: 'TRANSFEREGOV',
      nomeServico: 'Transferegov.br - Beneficiário Especial (Pix)',
      metodo: 'GET',
      url,
      parametros: { idBeneficiario: idNum },
      status: 500,
      sucesso: false,
      duracaoMs: Date.now() - inicioReq,
      origem: 'consultarBeneficiarioTransferegov',
      detalhes: { mensagem: err.message }
    });
  }

  return null;
}

/**
 * Consulta planos de ação de emendas especiais (Pix) no Transferegov
 * Rota: GET /especiais/planos-acao-especiais
 */
export async function consultarPlanosAcaoEspeciaisTransferegov(filtros: {
  ano?: number;
  codigoParlamentar?: number | string;
  nomeParlamentar?: string;
  tamanhoPagina?: number;
  pagina?: number;
}): Promise<InstrumentoTransferegovItem[]> {
  const inicioReq = Date.now();
  const params = new URLSearchParams();

  if (filtros.ano) {
    params.append('ano_emenda_parlamentar_plano_acao', String(filtros.ano));
  }
  if (filtros.codigoParlamentar) {
    const codLimpo = String(filtros.codigoParlamentar).replace(/\D/g, '');
    if (codLimpo) params.append('codigo_parlamentar_emenda_plano_acao', codLimpo);
  }
  if (filtros.nomeParlamentar && !filtros.codigoParlamentar) {
    params.append('nome_parlamentar_emenda_plano_acao', filtros.nomeParlamentar);
  }

  params.append('tamanho_da_pagina', String(filtros.tamanhoPagina || 50));
  params.append('pagina', String(filtros.pagina || 1));

  const url = `${TRANSFEREGOV_API_BASE}/especiais/planos-acao-especiais?${params.toString()}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const resp = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal
    });
    clearTimeout(timeout);

    const duracao = Date.now() - inicioReq;

    if (resp.ok) {
      const json = await resp.json();
      const lista: any[] = Array.isArray(json?.data) ? json.data : [];
      const coletadoEm = new Date().toISOString();
      const resultados: InstrumentoTransferegovItem[] = [];

      for (const d of lista) {
        let nomeEnte = d.nome_objeto || 'Não informado pela fonte';
        let cnpjEnte: string | null = null;
        let ufEnte: string | null = null;
        let munEnte: string | null = null;

        if (d.id_beneficiario) {
          const ben = await consultarBeneficiarioTransferegov(d.id_beneficiario);
          if (ben) {
            nomeEnte = ben.nomeBeneficiario;
            cnpjEnte = ben.cnpjBeneficiario;
            ufEnte = ben.ufBeneficiario;
            munEnte = ben.municipioBeneficiario || null;
          }
        }

        if (!munEnte && nomeEnte) {
          const norm = extrairENormalizarMunicipio(null, null, nomeEnte, ufEnte);
          if (norm.tipoClassificacao === 'MUNICIPIO_ESPECIFICO') {
            munEnte = norm.nomeMunicipio;
            if (norm.uf) ufEnte = norm.uf;
          }
        }

        // Semântica Correta da Seção 10:
        // valorInstrumento = soma de custeio e investimento do plano de ação
        const valCusteio = parseValorMonetarioSeguro(d.valor_custeio_plano_acao);
        const valInvest = parseValorMonetarioSeguro(d.valor_investimento_plano_acao);
        let valorInstrumento: number | null = null;
        if (valCusteio !== null || valInvest !== null) {
          valorInstrumento = (valCusteio || 0) + (valInvest || 0);
        }

        // NUNCA fazer valorLiberado = valorInstrumento ou pago = valorLiberado
        const valorLiberado = parseValorMonetarioSeguro(d.valor_liberado);
        const valorPago = parseValorMonetarioSeguro(d.valor_pago);

        resultados.push({
          idInstrumento: String(d.codigo_plano_acao || d.id_plano_acao || ''),
          anoExercicio: d.ano_emenda_parlamentar_plano_acao || filtros.ano || 2026,
          codigoEmenda: d.numero_emenda_parlamentar_plano_acao ? String(d.numero_emenda_parlamentar_plano_acao) : undefined,
          numeroEmenda: d.sequencial_emenda_parlamentar_plano_acao ? String(d.sequencial_emenda_parlamentar_plano_acao) : undefined,
          nomeParlamentar: d.nome_parlamentar_emenda_plano_acao,
          codigoParlamentar: d.codigo_parlamentar_emenda_plano_acao,
          enteRecebedor: nomeEnte,
          cnpjRecebedor: cnpjEnte,
          ufRecebedor: ufEnte,
          municipioRecebedor: munEnte,
          objetoTransferencia: d.codigo_descricao_areas_politicas_publicas_plano_acao || 'Transferência Especial (Art. 166-A CF)',
          valorInstrumento,
          valorLiberado,
          valorPago,
          situacaoExecucao: d.situacao_plano_acao || 'Registrado no Transferegov',
          dataAssinatura: d.data_aceite_plano_acao,
          idBeneficiario: d.id_beneficiario,
          source: 'TRANSFEREGOV',
          collectedAt: coletadoEm
        });
      }

      registrarLogApi({
        servico: 'TRANSFEREGOV',
        nomeServico: 'Transferegov.br - Planos de Ação Especiais (Pix)',
        metodo: 'GET',
        url,
        parametros: Object.fromEntries(params.entries()),
        status: 200,
        sucesso: true,
        duracaoMs: duracao,
        origem: 'consultarPlanosAcaoEspeciaisTransferegov',
        detalhes: {
          totalRegistros: resultados.length,
          responsePreview: resultados.slice(0, 3)
        }
      });

      return resultados;
    }

    registrarLogApi({
      servico: 'TRANSFEREGOV',
      nomeServico: 'Transferegov.br - Planos de Ação Especiais (Pix)',
      metodo: 'GET',
      url,
      parametros: Object.fromEntries(params.entries()),
      status: resp.status,
      sucesso: false,
      duracaoMs: duracao,
      origem: 'consultarPlanosAcaoEspeciaisTransferegov'
    });
  } catch (err: any) {
    registrarLogApi({
      servico: 'TRANSFEREGOV',
      nomeServico: 'Transferegov.br - Planos de Ação Especiais (Pix)',
      metodo: 'GET',
      url,
      parametros: Object.fromEntries(params.entries()),
      status: 500,
      sucesso: false,
      duracaoMs: Date.now() - inicioReq,
      origem: 'consultarPlanosAcaoEspeciaisTransferegov',
      detalhes: { mensagem: err.message }
    });
  }

  return [];
}

export const consultarTransferenciasEspeciaisTransferegov = consultarPlanosAcaoEspeciaisTransferegov;
