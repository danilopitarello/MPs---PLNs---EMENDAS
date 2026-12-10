/**
 * PROVEDOR: Congresso Nacional e Senado Federal (Dados Abertos)
 * 
 * Responsabilidade:
 * - Identidade jurídica da Medida Provisória (número, ano, ementa, autor, data)
 * - Valor de crédito extraordinário autorizado (credito_aberto_mp)
 * - Tramitação legislativa, conversão em lei e prazos
 * - Cadastro legislativo de emendas orçamentárias (LOA / Lexor)
 * 
 * Fontes:
 * - https://legis.senado.leg.br/dadosabertos/materia/pesquisa/lista
 * - https://www.congressonacional.leg.br/comissoes-mistas/cmo/quadro-de-tramitacao/-/quadro/MPV
 */

import fs from 'fs';
import path from 'path';
import { 
  obterInfoMateriaSenado, 
  obterDescricaoSituacaoSenado, 
  buscarProcessosMpvPorAno,
  extrairNumeroEAnoProcesso 
} from '../senadoService';

export interface MpJuridicaLegislativa {
  mp_id: string; // Ex: MPV-1365-2026
  numero: string; // "1365"
  numeroFormatado: string; // "1.365"
  ano: number;
  data_publicacao: string;
  data_apresentacao: string;
  ementa: string;
  apelido: string;
  tipo_credito: 'Extraordinário' | 'Especial' | 'Suplementar';
  credito_aberto_mp: number; // Valor jurídico inicial fixado no ato legal
  orgaos_beneficiados: string[];
  unidades_orcamentarias: string[];
  situacao_legislativa: string;
  tramitando: boolean;
  link_materia: string;
  fonte_valor_autorizado: string;
}

export interface EmendaLegislativaLexor {
  codigo_emenda: string; // 12 dígitos: AAAANNNNNNNN
  numero_emenda: string;
  ano_emenda: number;
  autor_nome: string;
  autor_tipo: 'Deputado' | 'Senador' | 'Bancada' | 'Comissão';
  partido_no_exercicio: string;
  uf: string;
  tipo_emenda: 'Individual' | 'Individual - Transferência Especial' | 'Individual - Finalidade Definida' | 'Bancada' | 'Comissão' | 'Relator';
  valor_apresentado: number;
  valor_aprovado: number; // valor autorizado
  programa: string;
  acao: string;
  fonte_origem: string;
}

// Cache em memória para resiliência e alta performance
let cacheMpsLegislativo: Map<number, MpJuridicaLegislativa[]> = new Map();

/**
 * Normaliza número de MP removendo pontuação de milhar e zeros à esquerda
 */
export function normalizarNumeroMp(texto: string): string {
  if (!texto) return '';
  const semPontos = texto.replace(/\./g, '').trim();
  const numInt = parseInt(semPontos, 10);
  return isNaN(numInt) ? semPontos : String(numInt);
}

/**
 * Consulta o cadastro oficial do Congresso/Senado para MPs de Crédito
 */
function formatarDataIsoParaBr(dataIso?: string): string {
  if (!dataIso) return '';
  if (dataIso.includes('/')) return dataIso;
  const match = dataIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return dataIso;
}

export async function obterCadastroLegislativoMPs(ano: number = 2026): Promise<MpJuridicaLegislativa[]> {
  if (cacheMpsLegislativo.has(ano) && cacheMpsLegislativo.get(ano)!.length > 0) {
    return cacheMpsLegislativo.get(ano)!;
  }

  try {
    const listaArray = await buscarProcessosMpvPorAno(ano);

    if (Array.isArray(listaArray) && listaArray.length > 0) {
      const catalogoRef = obterCatalogoLegislativoReferencia(ano);
      const mpsCredito: MpJuridicaLegislativa[] = [];

      for (const m of listaArray) {
        const ementa = m?.ementa || m?.Ementa || m?.ExplicacaoEmenta || '';
        const lowerEmenta = ementa.toLowerCase();
        
        const extraido = extrairNumeroEAnoProcesso(m);
        const numLimpo = extraido ? extraido.numero : normalizarNumeroMp(m?.numero || m?.Numero || '');
        if (!numLimpo) continue;

        const numFmt = Number(numLimpo).toLocaleString('pt-BR');
        
        // Extrai valor do texto legal se presente
        const valorExtraido = extrairValorEmenta(ementa);
        const ehCredito = lowerEmenta.includes('crédito') || lowerEmenta.includes('credito') || lowerEmenta.includes('abre crédito') || valorExtraido > 0;

        const refItem = catalogoRef.find(r => r.numero === numLimpo);
        const dataPubOficial = formatarDataIsoParaBr(m?.dataApresentacao || m?.Data || m?.DataPublicacao || m?.DataApresentacao) || refItem?.data_publicacao || '';

        const infoMat = obterInfoMateriaSenado(numLimpo, ano);
        const sitSenado = m?.situacaoAtual
          ? m.situacaoAtual.trim()
          : ((infoMat?.situacaoAtual && infoMat.situacaoAtual.trim())
            ? infoMat.situacaoAtual.trim()
            : (infoMat?.status_descricao && infoMat.status_descricao.trim())
              ? infoMat.status_descricao.trim()
              : (obterDescricaoSituacaoSenado(numLimpo, ano) !== 'SEM REGISTRO' ? obterDescricaoSituacaoSenado(numLimpo, ano) : null));

        const situacaoFinal = sitSenado 
          || (m?.DescricaoSituacao && m.DescricaoSituacao.trim())
          || (refItem?.situacao_legislativa && refItem.situacao_legislativa !== 'Em tramitação' ? refItem.situacao_legislativa : 'AGUARDANDO DESIGNAÇÃO DO RELATOR');

        mpsCredito.push({
          mp_id: `MPV-${numLimpo}-${ano}`,
          numero: numLimpo,
          numeroFormatado: numFmt,
          ano: ano,
          data_publicacao: dataPubOficial,
          data_apresentacao: m?.dataApresentacao || m?.Data || m?.DataApresentacao || refItem?.data_apresentacao || '',
          ementa: ementa,
          apelido: m?.apelido || m?.Apelido || refItem?.apelido || (ehCredito ? `Crédito Extraordinário MP ${numFmt}/${ano}` : `MP ${numFmt}/${ano}`),
          tipo_credito: (ehCredito ? 'Extraordinário' : 'Matéria Temática') as any,
          credito_aberto_mp: valorExtraido,
          orgaos_beneficiados: refItem?.orgaos_beneficiados && refItem.orgaos_beneficiados.length > 0 ? refItem.orgaos_beneficiados : extrairOrgaosDeEmenta(ementa),
          unidades_orcamentarias: refItem?.unidades_orcamentarias || [],
          situacao_legislativa: situacaoFinal,
          tramitando: m?.tramitando === 'Sim' || m?.tramitando === 'S' || m?.tramitando === true || m?.Tramitando === 'Sim' || m?.Tramitando === true,
          link_materia: (m?.codigoMateria || m?.Codigo || m?.id)
            ? `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${m?.codigoMateria || m?.Codigo || m?.id}`
            : `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${numFmt}-${ano}`,
          fonte_valor_autorizado: 'Senado Federal / Lexor / Congresso Nacional (Dados Abertos /processo)'
        });
      }

      if (mpsCredito.length > 0) {
        cacheMpsLegislativo.set(ano, mpsCredito);
        return mpsCredito;
      }
    }
  } catch (err) {
    console.warn(`[congressoProvider] Aviso: Falha na requisição ao vivo do Senado: ${(err as Error).message}. Usando catálogo legislativo de referência.`);
  }

  // Catálogo de referência legislativa oficial (espelho dos atos publicados no Diário Oficial e Senado)
  const fallback = obterCatalogoLegislativoReferencia(ano);
  cacheMpsLegislativo.set(ano, fallback);
  return fallback;
}

function extrairValorEmenta(ementa: string): number {
  if (!ementa) return 0;
  const match = ementa.match(/R\$\s*([\d\.,]+)/i);
  if (match) {
    let rawNum = match[1].trim();
    while (rawNum.endsWith(".") || rawNum.endsWith(",")) {
      rawNum = rawNum.slice(0, -1);
    }
    const clean = rawNum.replace(/\./g, "").replace(",", ".");
    const parsed = parseFloat(clean);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function extrairOrgaosDeEmenta(ementa: string): string[] {
  const orgaos: string[] = [];
  const regex = /favor d[oe]\s+([^,\.]+)/gi;
  let m;
  while ((m = regex.exec(ementa)) !== null) {
    const org = m[1].trim();
    if (org && !orgaos.includes(org)) {
      orgaos.push(org);
    }
  }
  return orgaos;
}

let baseSenadoMpvJsonCache: Record<string, any> | null = null;

function carregarBaseSenadoMpvCompleta(): Record<string, any> {
  if (baseSenadoMpvJsonCache) return baseSenadoMpvJsonCache;
  try {
    const possiveisCaminhos = [
      path.join(process.cwd(), "server", "senadoMpvData.json"),
      path.join(process.cwd(), "src", "data", "senadoMpvData.json"),
      path.join(process.cwd(), "server", "data", "senadoMpvData.json")
    ];
    for (const p of possiveisCaminhos) {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, "utf-8");
        baseSenadoMpvJsonCache = JSON.parse(raw);
        return baseSenadoMpvJsonCache || {};
      }
    }
  } catch (err) {
    console.error("Erro ao ler base oficial do Senado Federal:", err);
  }
  return {};
}

const cacheCatalogoPorAno = new Map<number, MpJuridicaLegislativa[]>();

/**
 * Catálogo Legislativo Oficial Dinâmico para qualquer exercício (2021 a 2026+)
 * Extraído diretamente da base oficial de Dados Abertos do Senado Federal (senadoMpvData.json)
 */
export function obterCatalogoLegislativoReferencia(ano: number): MpJuridicaLegislativa[] {
  if (cacheCatalogoPorAno.has(ano)) {
    return cacheCatalogoPorAno.get(ano)!;
  }

  const base = carregarBaseSenadoMpvCompleta();
  const mpsDoAno: any[] = Object.values(base).filter((m: any) => Number(m.ano) === Number(ano));

  const catalogo: MpJuridicaLegislativa[] = [];

  for (const m of mpsDoAno) {
    const ementa = m.ementa || "";
    const lowerEmenta = ementa.toLowerCase();

    const valorExtraido = extrairValorEmenta(ementa);
    const ehCredito = lowerEmenta.includes("crédito") || lowerEmenta.includes("credito") || lowerEmenta.includes("abre crédito") || valorExtraido > 0;

    const numLimpo = normalizarNumeroMp(String(m.numero || ""));
    if (!numLimpo) continue;

    const numFmt = Number(numLimpo).toLocaleString("pt-BR");
    const dataPub = m.dataPublicacao || formatarDataIsoParaBr(m.dataApresentacao) || "";

    // Situação legislativa oficial padronizada (conforme tramitação real)
    let situacao = (m.situacaoAtual || m.status_descricao || "AGUARDANDO DESIGNAÇÃO DO RELATOR").trim();
    if (m.promulgada || situacao.toUpperCase().includes("TRANSFORMADA")) {
      situacao = "Transformada em Norma Jurídica";
    } else if (situacao.toUpperCase().includes("SEM EFICÁCIA")) {
      situacao = "Sem Eficácia";
    } else if (situacao.toUpperCase().includes("REVOGADA")) {
      situacao = "Revogada";
    }

    const orgaosExtraidos = extrairOrgaosDeEmenta(ementa);

    catalogo.push({
      mp_id: `MPV-${numLimpo}-${ano}`,
      numero: numLimpo,
      numeroFormatado: numFmt,
      ano: ano,
      data_publicacao: dataPub,
      data_apresentacao: m.dataApresentacao || "",
      ementa: ementa,
      apelido: m.apelido || (ehCredito ? `Crédito Extraordinário MP ${numFmt}/${ano}` : `MP ${numFmt}/${ano}`),
      tipo_credito: (ehCredito ? "Extraordinário" : "Matéria Temática") as any,
      credito_aberto_mp: valorExtraido,
      orgaos_beneficiados: orgaosExtraidos.length > 0 ? orgaosExtraidos : (ehCredito ? ["Governo Federal"] : ["Poder Executivo"]),
      unidades_orcamentarias: [],
      situacao_legislativa: situacao,
      tramitando: Boolean(m.tramitando === true || m.tramitando === 'Sim' || m.tramitando === 'S'),
      link_materia: (m.codigo ? `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${m.codigo}` : `https://www.congressonacional.leg.br/materias/medidas-provisorias/-/mpv/${numLimpo}-${ano}`),
      fonte_valor_autorizado: "Diário Oficial da União / Senado Federal (Base Oficial Dados Abertos)"
    });
  }

  // Ordena por número decrescente
  catalogo.sort((a, b) => Number(b.numero) - Number(a.numero));

  cacheCatalogoPorAno.set(ano, catalogo);
  return catalogo;
}
