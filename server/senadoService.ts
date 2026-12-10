/**
 * Serviço de Integração Exclusiva com as APIs de Dados Abertos do Senado Federal (/processo/*)
 * Documentação: https://legis.senado.leg.br/dadosabertos/v3/api-docs
 * Swagger: https://legis.senado.leg.br/dadosabertos/api-docs/swagger-ui/index.html
 *
 * Processa informações legislativas das Medidas Provisórias exclusivamente a partir dos
 * serviços estruturados /processo/*, prazos, relatorias, emendas, documentos e colegiados.
 */

import fs from 'fs';
import path from 'path';

import {
  InfoMateriaSenado,
  TipoSituacaoSenado,
  CACHE_MATERIAS,
  obterInfoMateriaSenado,
  obterDescricaoSituacaoSenado,
  obterEmentaOficial,
  obterDataPublicacao,
  calcularDataVencimento,
  obterDadosPrazosEPromulgacao,
  gerarLinkCongressoNacional,
  obterLinkCongressoOficial,
  gerarLinkPlanalto,
  gerarLinkLeiPromulgada
} from '../src/utils/senadoUtils';
import { 
  PrazoLegislativoSenado, 
  RelatoriaProcessoSenado, 
  ColegiadoSenado, 
  TipoPrazoSenado,
  ErroValidacaoLegislativa,
  RegistroAuditoriaSenado,
  ClassificacaoCreditoMp
} from '../src/types';
import {
  obterColegiadosSenado,
  obterTiposPrazoSenado,
  extrairNumeroEAnoProcesso,
  buscarProcessoMpvPorNumeroAno,
  buscarProcessosMpvTramitando,
  buscarProcessosMpvPorAno,
  buscarDetalhesProcesso,
  buscarPrazosProcesso,
  buscarRelatoriasProcesso,
  buscarDocumentosProcesso,
  buscarEmendasProcesso,
  buscarMateriaPorCodigo,
  classificarTipoCreditoMp,
  executarValidacaoIntegridadeLegislativa,
  processarMedidaProvisoriaOficial
} from '../src/utils/senadoApiClient';

export type { 
  InfoMateriaSenado, 
  TipoSituacaoSenado, 
  PrazoLegislativoSenado,
  RelatoriaProcessoSenado,
  ColegiadoSenado,
  TipoPrazoSenado,
  ErroValidacaoLegislativa,
  RegistroAuditoriaSenado,
  ClassificacaoCreditoMp
};

export {
  CACHE_MATERIAS,
  obterInfoMateriaSenado,
  obterDescricaoSituacaoSenado,
  obterEmentaOficial,
  obterDataPublicacao,
  calcularDataVencimento,
  obterDadosPrazosEPromulgacao,
  gerarLinkCongressoNacional,
  obterLinkCongressoOficial,
  gerarLinkPlanalto,
  gerarLinkLeiPromulgada,
  obterColegiadosSenado,
  obterTiposPrazoSenado,
  extrairNumeroEAnoProcesso,
  buscarProcessoMpvPorNumeroAno,
  buscarProcessosMpvTramitando,
  buscarProcessosMpvPorAno,
  buscarDetalhesProcesso,
  buscarPrazosProcesso,
  buscarRelatoriasProcesso,
  buscarDocumentosProcesso,
  buscarEmendasProcesso,
  buscarMateriaPorCodigo,
  classificarTipoCreditoMp,
  executarValidacaoIntegridadeLegislativa,
  processarMedidaProvisoriaOficial
};

// Cache de Tipos de Situações Oficiais do Senado Federal
export const CACHE_TIPOS_SITUACAO: Record<string, TipoSituacaoSenado> = {};
let tiposSituacaoCarregados = false;

// Registro estruturado de auditoria e logs de validação
export const REGISTROS_AUDITORIA_SENADO: RegistroAuditoriaSenado[] = [];

/**
 * Consulta e sincroniza detalhadamente uma MP específica através do endpoint oficial /processo
 */
export async function sincronizarProcessoMpvIndividual(numero: string | number, ano: number): Promise<InfoMateriaSenado | null> {
  const numLimpo = String(numero).replace(/\D/g, '');
  const chave = `${numLimpo}/${ano}`;

  try {
    const itemProcesso = await buscarProcessoMpvPorNumeroAno(numLimpo, ano);
    if (!itemProcesso) {
      return CACHE_MATERIAS[chave] || null;
    }

    const dadosProcessados = await processarMedidaProvisoriaOficial(itemProcesso, numLimpo, ano);
    
    // Atualizar cache com informações estruturadas oficiais
    const atual: InfoMateriaSenado = {
      codigo: String(dadosProcessados.codigoMateria || itemProcesso.codigoMateria || itemProcesso.id || ''),
      codigoProcesso: String(dadosProcessados.idProcesso || itemProcesso.id || ''),
      numero: numLimpo,
      ano: ano,
      identificacao: itemProcesso.identificacao || `MPV ${numLimpo}/${ano}`,
      dataPublicacao: dadosProcessados.dataPublicacao || `01/01/${ano}`,
      ementa: dadosProcessados.ementa || itemProcesso.ementa,
      apelido: itemProcesso.apelido,
      autor: itemProcesso.autoria || 'Presidência da República',
      tramitando: dadosProcessados.tramitando,
      status_codigo: dadosProcessados.status_codigo,
      status_descricao: dadosProcessados.status_descricao,
      status_exibicao: dadosProcessados.status_exibicao,
      situacaoAtual: dadosProcessados.situacaoAtual,
      siglaSituacaoAtual: dadosProcessados.siglaSituacaoAtual,
      dataSituacaoAtual: dadosProcessados.dataSituacaoAtual,
      data_status: dadosProcessados.data_status,
      orgaoLocalAtual: dadosProcessados.orgaoLocalAtual,
      relator: dadosProcessados.relator,
      tipo_prazo: dadosProcessados.tipo_prazo,
      codigo_tipo_prazo: dadosProcessados.codigo_tipo_prazo,
      data_inicio_prazo: dadosProcessados.data_inicio_prazo,
      data_fim_prazo: dadosProcessados.data_fim_prazo,
      descricao_prazo: dadosProcessados.descricao_prazo,
      fundamento_prazo: dadosProcessados.fundamento_prazo,
      orgao_prazo: dadosProcessados.orgao_prazo,
      comissao_prazo: dadosProcessados.comissao_prazo,
      prazos: dadosProcessados.prazos,
      prazoEmendas: dadosProcessados.prazoEmendas,
      emendas: dadosProcessados.emendas,
      totalEmendas: dadosProcessados.totalEmendas,
      prorrogado: dadosProcessados.prazoProrrogado,
      dataVencimento: dadosProcessados.dataVencimento,
      fasePrazo: dadosProcessados.fasePrazo,
      promulgada: dadosProcessados.isPromulgada,
      normaPromulgada: dadosProcessados.normaPromulgada,
      normaGerada: dadosProcessados.normaGerada,
      dataPromulgacao: dadosProcessados.dataPromulgacao
    };

    CACHE_MATERIAS[chave] = atual;

    // Registrar auditoria
    REGISTROS_AUDITORIA_SENADO.push({
      idProcesso: dadosProcessados.idProcesso,
      codigoMateria: dadosProcessados.codigoMateria,
      endpoint: `/processo?sigla=MPV&numero=${numLimpo}&ano=${ano}`,
      timestamp: new Date().toISOString(),
      regraProcessamento: 'PROCESSAMENTO_COMPLETO_PROCESSO_SENADO',
      valoresProcessados: atual,
      errosValidacao: dadosProcessados.errosValidacaoLegislativa
    });

    return atual;
  } catch (error) {
    console.warn(`[SenadoService] Falha ao sincronizar MPV ${numLimpo}/${ano}:`, error);
    return CACHE_MATERIAS[chave] || null;
  }
}

/**
 * Enriquece o objeto InfoMateriaSenado com todos os prazos constitucionais e regimentais do processo
 */
async function enriquecerPrazosProcesso(idProcesso: string | number, atual: InfoMateriaSenado): Promise<void> {
  if (!idProcesso) return;
  try {
    const prazos = await buscarPrazosProcesso(idProcesso);
    if (Array.isArray(prazos) && prazos.length > 0) {
      atual.prazos = prazos;
      const isProrrogado = prazos.some(p => p.prorrogado);
      atual.prorrogado = isProrrogado;
      atual.prazoProrrogado = isProrrogado;

      const prazoDelib = prazos.find(p => /delibera[cç][aã]o|constitucional/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));
      const prazoEmendas = prazos.find(p => /emenda/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));

      if (prazoDelib && prazoDelib.dataFimPrazo) {
        atual.dataVencimento = prazoDelib.dataFimPrazo;
        atual.dataInicioPrazoConstitucional = prazoDelib.dataInicioPrazo;
        atual.tipo_prazo = prazoDelib.descricaoTipoPrazo;
        atual.fundamento_prazo = prazoDelib.descricaoTipoFundamento || prazoDelib.fundamentoLegal;
      } else if (!atual.dataVencimento || atual.dataVencimento === "N/D") {
        atual.dataVencimento = calcularDataVencimento(atual.dataPublicacao, isProrrogado);
      }

      if (prazoEmendas) {
        atual.prazoEmendas = {
          idTipoPrazo: prazoEmendas.idTipoPrazo,
          codigoTipoPrazo: prazoEmendas.codigoTipoPrazo,
          descricaoTipoPrazo: prazoEmendas.descricaoTipoPrazo,
          descricaoTipoFundamento: prazoEmendas.descricaoTipoFundamento || prazoEmendas.fundamentoLegal,
          dataInicioPrazo: prazoEmendas.dataInicioPrazo,
          dataFimPrazo: prazoEmendas.dataFimPrazo,
          situacao: prazoEmendas.descricaoTipoFase,
          comissao: prazoEmendas.comissao || prazoEmendas.siglaColegiado
        };
      }

      const prazoDecreto = prazos.find(p => /decreto legislativo/i.test(p.descricaoTipoPrazo || p.tipoPrazo || ''));
      if (prazoDecreto) {
        (atual as any).prazoDecretoLegislativo = {
          descricaoTipoPrazo: prazoDecreto.descricaoTipoPrazo,
          fundamentoLegal: prazoDecreto.descricaoTipoFundamento || prazoDecreto.fundamentoLegal,
          dataInicioPrazo: prazoDecreto.dataInicioPrazo,
          dataFimPrazo: prazoDecreto.dataFimPrazo,
          situacao: prazoDecreto.descricaoTipoFase
        };
      }
    }
  } catch (e) {
    // Silencioso em caso de indisponibilidade passageira do endpoint de prazos
  }
}

/**
 * Persiste o cache de matérias atualizado em disco tanto no servidor quanto no src para sincronização permanente
 */
export function salvarCacheMateriasEmDisco(): void {
  try {
    const jsonStr = JSON.stringify(CACHE_MATERIAS, null, 2);
    const caminhoServer = path.join(process.cwd(), 'server', 'senadoMpvData.json');
    const caminhoSrc = path.join(process.cwd(), 'src', 'data', 'senadoMpvData.json');
    
    fs.writeFileSync(caminhoServer, jsonStr, 'utf-8');
    fs.writeFileSync(caminhoSrc, jsonStr, 'utf-8');
    console.log(`[SenadoService] Cache oficial do Senado persistido com sucesso (${Object.keys(CACHE_MATERIAS).length} MPs).`);
  } catch (err) {
    console.warn('[SenadoService] Aviso: Falha ao persistir senadoMpvData.json:', err);
  }
}

/**
 * Consulta e sincroniza todas as Medidas Provisórias em tramitação diretamente na API de Processos do Senado
 * Endpoint oficial: GET /processo?sigla=MPV&tramitando=S
 */
export async function sincronizarMpvTramitandoSenado(): Promise<void> {
  try {
    const lista = await buscarProcessosMpvTramitando();
    if (!Array.isArray(lista)) return;

    let alterou = false;
    for (const item of lista) {
      const extraido = extrairNumeroEAnoProcesso(item);
      if (extraido) {
        const numLimpo = extraido.numero;
        const anoInt = extraido.ano;
        if (numLimpo && anoInt) {
          const chave = `${numLimpo}/${anoInt}`;
          const atual = CACHE_MATERIAS[chave] || {
            codigo: String(item.codigoMateria || item.id || ''),
            dataPublicacao: `01/01/${anoInt}`
          };

          atual.codigo = String(item.codigoMateria || atual.codigo || item.id || '');
          atual.codigoProcesso = String(item.id || '');
          atual.numero = numLimpo;
          atual.ano = anoInt;
          atual.identificacao = item.identificacao || `MPV ${numLimpo}/${anoInt}`;
          atual.ementa = item.ementa ? item.ementa.trim() : atual.ementa;
          atual.tramitando = 'Sim';
          atual.situacaoAtual = item.situacaoAtual ? item.situacaoAtual.trim() : atual.situacaoAtual;
          atual.siglaSituacaoAtual = item.siglaSituacaoAtual;
          atual.orgaoLocalAtual = item.siglaEnteIdentificador || item.enteIdentificador || item.casaIdentificadora || undefined;

          if (item.dataSituacaoAtual) {
            const d = item.dataSituacaoAtual.split('T')[0].split('-');
            if (d.length === 3) atual.dataSituacaoAtual = `${d[2]}/${d[1]}/${d[0]}`;
          }

          // Enriquecer com os prazos constitucionais e regimentais oficiais do processo
          await enriquecerPrazosProcesso(item.id, atual);

          CACHE_MATERIAS[chave] = atual;
          alterou = true;
        }
      }
    }

    if (alterou) {
      salvarCacheMateriasEmDisco();
    }
  } catch (error) {
    console.warn('[SenadoService] Erro ao sincronizar MPs em tramitação:', error);
  }
}

/**
 * Consulta as MPs de um ano específico exclusivamente pela API de Processos do Senado
 * Endpoint oficial: GET /processo?sigla=MPV&ano={ano}
 */
export async function sincronizarMpvAnoSenado(ano: number): Promise<void> {
  try {
    // 1. Carregar Colegiados e Tipos de Prazo
    await Promise.all([
      obterColegiadosSenado(),
      obterTiposPrazoSenado()
    ]);

    // 2. Consultar processos do ano
    const processos = await buscarProcessosMpvPorAno(ano);
    
    let alterou = false;
    // Processar individualmente os dados estruturados de cada processo retornado
    for (const p of processos) {
      const extraido = extrairNumeroEAnoProcesso(p);
      if (extraido) {
        const numLimpo = extraido.numero;
        const anoInt = extraido.ano;
        if (numLimpo && anoInt) {
          const chave = `${numLimpo}/${anoInt}`;
          const isTramitando = p.tramitando === 'S' || p.tramitando === 'Sim' || p.tramitando === true;

          const atual = CACHE_MATERIAS[chave] || {
            codigo: String(p.codigoMateria || p.id || ''),
            dataPublicacao: `01/01/${anoInt}`
          };

          atual.codigo = String(p.codigoMateria || atual.codigo || p.id || '');
          atual.codigoProcesso = String(p.id || '');
          atual.numero = numLimpo;
          atual.ano = anoInt;
          atual.identificacao = p.identificacao || `MPV ${numLimpo}/${anoInt}`;
          if (p.ementa) atual.ementa = p.ementa.trim();
          if (p.autoria) atual.autor = p.autoria;
          atual.tramitando = isTramitando ? 'Sim' : 'Não';
          if (p.situacaoAtual) atual.situacaoAtual = p.situacaoAtual.trim();
          if (p.siglaSituacaoAtual) atual.siglaSituacaoAtual = p.siglaSituacaoAtual.trim();
          atual.orgaoLocalAtual = isTramitando ? (p.siglaEnteIdentificador || p.enteIdentificador || p.casaIdentificadora || undefined) : 'Tramitação encerrada';

          if (p.dataSituacaoAtual) {
            const d = p.dataSituacaoAtual.split('T')[0].split('-');
            if (d.length === 3) atual.dataSituacaoAtual = `${d[2]}/${d[1]}/${d[0]}`;
          }

          if (p.dataApresentacao) {
            const d = p.dataApresentacao.split('T')[0].split('-');
            if (d.length === 3) atual.dataPublicacao = `${d[2]}/${d[1]}/${d[0]}`;
          }

          if (p.normaGerada && p.normaGerada.identificacao) {
            atual.normaGerada = p.normaGerada.identificacao;
            atual.normaPromulgada = p.normaGerada.identificacao;
            atual.promulgada = true;
          }

          // Enriquecer com os prazos constitucionais e regimentais oficiais se ainda não possuir ou se estiver tramitando
          if (!atual.prazos || atual.prazos.length === 0 || isTramitando) {
            await enriquecerPrazosProcesso(p.id, atual);
          }

          CACHE_MATERIAS[chave] = atual;
          alterou = true;
        }
      }
    }

    // 3. Sincronizar as MPs ativas em tramitação
    await sincronizarMpvTramitandoSenado();

    if (alterou) {
      salvarCacheMateriasEmDisco();
    }

  } catch (error) {
    console.warn(`[SenadoService] Não foi possível atualizar lista do ano ${ano} via API /processo:`, error);
  }
}
