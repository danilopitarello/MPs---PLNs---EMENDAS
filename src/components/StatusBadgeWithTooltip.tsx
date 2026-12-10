import React from 'react';
import { MedidaProvisoria, PrazoLegislativoSenado } from '../types';
import { Tooltip } from './Tooltip';
import { Calendar, Clock, CheckCircle2, ExternalLink } from 'lucide-react';
import { gerarLinkLeiPromulgada, obterInfoMateriaSenado, obterDescricaoSituacaoSenado } from '../utils/senadoUtils';
import { encontrarMarcadorSituacao, StatusSvgMarker, ItemMarcadorSituacao } from '../utils/marcadoresStatusManager';

interface StatusBadgeWithTooltipProps {
  mp: MedidaProvisoria;
  className?: string;
  compact?: boolean;
}

/**
 * Formata strings de data oficiais (YYYY-MM-DD ou DD/MM/AAAA)
 * Utiliza estritamente os valores retornados pela API oficial, sem qualquer cálculo.
 */
function formatarDataOficial(dataStr?: string): string {
  if (!dataStr || dataStr === 'N/D') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    const [ano, mes, dia] = dataStr.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  return dataStr;
}

export interface MarcadorStatusInfo {
  corClass: string;
  corBg: string;
  hex: string;
  nomeCor: string;
  situacaoOficial: string;
  rotuloCurto: string;
  faseProcesso: string;
  descricaoFase: string;
  itemOficial: ItemMarcadorSituacao;
}

/**
 * Retorna as configurações do marcador visual oficial com ícone SVG e cor específicos do PDF
 */
export function obterMarcadorStatus(descricao: string = ''): MarcadorStatusInfo {
  const item = encontrarMarcadorSituacao(descricao);
  return {
    corClass: '',
    corBg: '',
    hex: item.corHex,
    nomeCor: `${item.situacao} (${item.corHex})`,
    situacaoOficial: item.situacao,
    rotuloCurto: item.rotuloCurto,
    faseProcesso: item.faseProcesso,
    descricaoFase: item.descricaoFase,
    itemOficial: item
  };
}

/**
 * Retorna as classes CSS de estilo para o badge com fundo transparente, borda e fonte grafite escuro
 */
export function obterEstiloBadgePorDescricao(descricao: string = ''): {
  bgClass: string;
  isTransformada: boolean;
  marcador: MarcadorStatusInfo;
} {
  const isTransformada = /transformada|convertida|promulgada|aprovada/i.test(descricao);
  const marcador = obterMarcadorStatus(descricao);

  return {
    // Fundo transparente, borda grafite escuro e fonte grafite escuro
    bgClass: 'bg-transparent text-slate-800 border-slate-700 hover:border-slate-900 hover:bg-slate-50/40',
    isTransformada,
    marcador
  };
}

export function obterDescricaoStatusBadge(mp: MedidaProvisoria): string {
  const infoMateria = obterInfoMateriaSenado(mp.numero, mp.ano);
  const descricaoSenado = obterDescricaoSituacaoSenado(mp.numero, mp.ano);
  
  // Situação oficial direta da MP (recebida da consulta em tempo real ao vivo)
  const situacaoDiretaMp = (mp.situacaoAtual && mp.situacaoAtual.trim() && mp.situacaoAtual.trim() !== 'Em tramitação' && mp.situacaoAtual.trim() !== 'SEM REGISTRO')
    ? mp.situacaoAtual.trim()
    : (mp.status_descricao && mp.status_descricao.trim() && mp.status_descricao.trim() !== 'Em tramitação' && mp.status_descricao.trim() !== 'SEM REGISTRO')
      ? mp.status_descricao.trim()
      : null;

  // Situação enriquecida do cache do Senado Federal
  const situacaoSenadoReal = (infoMateria?.situacaoAtual && infoMateria.situacaoAtual.trim() && infoMateria.situacaoAtual.trim() !== 'Em tramitação')
    ? infoMateria.situacaoAtual.trim()
    : (infoMateria?.status_descricao && infoMateria.status_descricao.trim() && infoMateria.status_descricao.trim() !== 'Em tramitação')
      ? infoMateria.status_descricao.trim()
      : (descricaoSenado && descricaoSenado !== 'SEM REGISTRO' && descricaoSenado !== 'Em tramitação')
        ? descricaoSenado.trim()
        : null;

  return situacaoDiretaMp
    || situacaoSenadoReal
    || (mp.status && mp.status.trim() && mp.status.trim() !== 'Em tramitação' ? mp.status.trim() : null)
    || (mp.situacaoAtual && mp.situacaoAtual.trim() ? mp.situacaoAtual.trim() : null)
    || (infoMateria?.situacaoAtual && infoMateria.situacaoAtual.trim() ? infoMateria.situacaoAtual.trim() : null)
    || 'AGUARDANDO DESIGNAÇÃO DO RELATOR';
}

export const StatusBadgeWithTooltip: React.FC<StatusBadgeWithTooltipProps> = ({
  mp,
  className = '',
  compact = false
}) => {
  // 1. Obter dados oficiais enriquecidos do Senado Federal
  const infoMateria = obterInfoMateriaSenado(mp.numero, mp.ano);
  const descricaoCompleta = obterDescricaoStatusBadge(mp);

  const normaPromulgada = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || infoMateria?.normaPromulgada || infoMateria?.normaGerada;
  const dataPromulgacao = mp.dataPromulgacao || infoMateria?.dataPromulgacao;

  const normalizado = descricaoCompleta
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  const isPromulgada = Boolean(
    mp.isPromulgada || 
    dataPromulgacao || 
    normaPromulgada || 
    normalizado.includes('TRANSFORMADA') ||
    normalizado.includes('CONVERTIDA') ||
    normalizado.includes('PROMULGADA')
  );

  const isPerdaEficacia = normalizado.includes('PERDA') || normalizado.includes('EFICACIA') || normalizado.includes('SEM EFICACIA');
  const isRejeitada = normalizado.includes('REJEITADA') || normalizado.includes('INADMITIDA') || normalizado.includes('IMPUGNADA') || normalizado.includes('PREJUDICADA');
  const isRevogada = normalizado.includes('REVOGAD');
  const isEncerrada = normalizado.includes('ENCERRAD') || normalizado.includes('ARQUIVAD') || normalizado.includes('DEVOLVID');

  const isTerminal = isPromulgada || isPerdaEficacia || isRejeitada || isRevogada || isEncerrada;
  const isEmTramitacao = !isTerminal;

  const linkLei = isPromulgada
    ? gerarLinkLeiPromulgada(normaPromulgada, dataPromulgacao, mp.ano, mp.numero)
    : null;

  const dataStatusOficial = formatarDataOficial(mp.data_status || mp.dataSituacaoAtual || (isPromulgada ? dataPromulgacao : undefined));
  const codigoStatusOficial = mp.status_codigo || mp.siglaSituacaoAtual || infoMateria?.status_codigo || infoMateria?.siglaSituacaoAtual;

  const { bgClass, marcador } = obterEstiloBadgePorDescricao(descricaoCompleta);

  // Lista de prazos oficiais da matéria
  const prazosLista: PrazoLegislativoSenado[] = Array.isArray(mp.prazos) && mp.prazos.length > 0
    ? mp.prazos
    : (infoMateria?.prazos && infoMateria.prazos.length > 0)
      ? infoMateria.prazos
      : (mp.data_inicio_prazo || mp.data_fim_prazo)
        ? [{
            codigoMateria: String(mp.codigoMateria || infoMateria?.codigo || ''),
            codigoTipoPrazo: mp.codigo_tipo_prazo,
            descricaoTipoPrazo: mp.tipo_prazo || 'Deliberação da Medida Provisória',
            descricaoTipoFundamento: mp.fundamento_prazo,
            dataInicioPrazo: mp.data_inicio_prazo,
            dataFimPrazo: mp.data_fim_prazo,
            descricaoPrazo: mp.descricao_prazo || mp.tipo_prazo,
            comissao: mp.comissao_prazo || mp.orgao_prazo
          }]
        : [];

  const prazoEmendas = mp.prazoEmendas || infoMateria?.prazoEmendas;

  // Conteúdo do Tooltip compacto: Situação oficial e prazos sem textos extensos de fase, cor PDF ou fundamentação legal
  const tooltipContent = (
    <div className="w-full min-w-0 box-border text-left space-y-1.5 text-slate-700">
      {/* Situação Oficial Completa e Data */}
      <div className="w-full min-w-0 box-border bg-slate-50/90 rounded-md p-2 border border-slate-200">
        <div className="text-[10.5px] font-bold text-slate-900 leading-tight break-words uppercase flex items-center gap-1.5">
          <span
            className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center border"
            style={{
              backgroundColor: `${marcador.hex}18`,
              borderColor: `${marcador.hex}40`
            }}
          >
            <StatusSvgMarker marcador={marcador.itemOficial} size={13} corStroke={marcador.hex} />
          </span>
          <span>{descricaoCompleta}</span>
        </div>

        <div className="mt-1.5 pt-1.5 border-t border-slate-200/80 space-y-0.5 text-[10px] leading-tight text-slate-600">
          {codigoStatusOficial && (
            <div className="font-mono text-[9.5px] text-slate-500">
              Código: <strong className="text-slate-800 font-semibold">{codigoStatusOficial}</strong>
            </div>
          )}
          <div className="flex items-center gap-1">
            <span className="font-semibold text-blue-700">Status:</span>
            <span className="text-slate-900 font-bold">{isEmTramitacao ? 'Em tramitação' : 'Finalizada'}</span>
          </div>
          {marcador.faseProcesso && (
            <div className="flex items-baseline gap-1">
              <span className="font-semibold text-slate-700 shrink-0">Fase:</span>
              <span className="text-slate-900 font-medium">{marcador.faseProcesso}</span>
            </div>
          )}
          {dataStatusOficial && (
            <div className="flex items-center gap-1 pt-0.5">
              <Clock className="w-3 h-3 text-blue-600 shrink-0" />
              <span>Data: <strong className="text-slate-900 font-bold">{dataStatusOficial}</strong></span>
            </div>
          )}
        </div>
      </div>

      {/* Norma Promulgada em Destaque Especial Verde */}
      {isPromulgada && (
        <div className="w-full min-w-0 box-border bg-emerald-50/95 border border-emerald-300 p-2 rounded-md text-[10px] space-y-1">
          <div className="font-bold text-emerald-950 flex items-center gap-1.5 leading-tight">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="break-words">{normaPromulgada || 'Transformada em Lei Ordinária'}</span>
          </div>
          {dataPromulgacao && (
            <div className="text-[9.5px] text-emerald-900">
              Publicada em: <strong className="text-slate-950 font-bold">{formatarDataOficial(dataPromulgacao)}</strong>
            </div>
          )}
          {linkLei && (
            <div className="pt-1 border-t border-emerald-200">
              <a
                href={linkLei}
                target="_blank"
                rel="noreferrer noopener"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-white hover:bg-emerald-700 bg-emerald-600 px-2 py-0.5 rounded border border-emerald-600 transition-colors group"
              >
                <span>Texto da Lei no Planalto</span>
                <ExternalLink className="w-2.5 h-2.5 text-emerald-100 group-hover:text-white shrink-0" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Prazos Oficiais da Matéria */}
      {prazosLista.length > 0 ? (
        <div className="w-full min-w-0 box-border space-y-1">
          <div className="text-[9.5px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1 px-0.5">
            <Calendar className="w-2.5 h-2.5 text-blue-600 shrink-0" />
            Prazos Registrados
          </div>
          <div className="w-full min-w-0 box-border space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {prazosLista.map((pz, idx) => {
              const dInicio = formatarDataOficial(pz.dataInicioPrazo);
              const dFim = formatarDataOficial(pz.dataFimPrazo);
              const isEncerrado = pz.descricaoTipoFase === 'Encerrado' || pz.tipoFase === 'E';

              return (
                <div
                  key={idx}
                  className="w-full min-w-0 box-border bg-slate-50/90 px-2 py-1.5 rounded-md border border-slate-200 text-[10px] space-y-0.5"
                >
                  <div className="flex items-start justify-between gap-1 font-semibold text-slate-900">
                    <span className="leading-tight text-slate-900 break-words">{pz.descricaoTipoPrazo || pz.descricaoPrazo}</span>
                    {pz.descricaoTipoFase && (
                      <span className={`text-[8.5px] px-1 py-0.5 rounded font-bold shrink-0 leading-none ${
                        isEncerrado
                          ? 'bg-slate-200 text-slate-700 border border-slate-300'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      }`}>
                        {pz.descricaoTipoFase}
                      </span>
                    )}
                  </div>
                  {(dInicio || dFim) && (
                    <div className="text-[9.5px] text-slate-600 font-mono leading-tight">
                      {dInicio || 'Início'} a <strong className="text-blue-700 font-bold">{dFim || 'Fim'}</strong>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : prazoEmendas ? (
        <div className="w-full min-w-0 box-border bg-slate-50/90 px-2 py-1.5 rounded-md border border-slate-200 text-[10px] space-y-0.5">
          <div className="font-semibold text-slate-900 truncate">
            {prazoEmendas.descricaoTipoPrazo || 'Emendas'}
          </div>
          <div className="text-[9.5px] text-slate-600 font-mono leading-tight">
            {formatarDataOficial(prazoEmendas.dataInicioPrazo)} a <strong className="text-blue-700 font-bold">{formatarDataOficial(prazoEmendas.dataFimPrazo)}</strong>
          </div>
        </div>
      ) : null}
    </div>
  );

  // Renderização do Badge da Tabela: Exibe a Descrição Completa em 2 linhas com fonte reduzida e dimensões estritamente fixas e iguais
  return (
    <div className={`inline-flex justify-center items-center w-full ${className}`}>
      <Tooltip
        content={tooltipContent}
        position="bottom"
        animation="blind"
        paddingClass="p-2"
        widthClass="w-[244px] sm:w-[260px]"
        maxWidthClass="max-w-[calc(100vw-24px)]"
        align="center"
        variant="light"
      >
        <span
          id={`badge-status-mp-${mp.numero.replace('.', '-')}-${mp.ano}`}
          aria-label={`Situação Oficial: ${descricaoCompleta.toUpperCase()}`}
          className={`${
            compact
              ? 'text-[7.5px] sm:text-[8px] px-1.5 py-0.5 w-[130px] min-w-[130px] max-w-[130px] h-[31px] min-h-[31px] max-h-[31px]'
              : 'text-[9px] sm:text-[9.5px] px-2 py-0.5 w-[165px] min-w-[165px] max-w-[165px] h-[38px] min-h-[38px] max-h-[38px]'
          } font-bold rounded-md border flex items-center justify-between text-left leading-[1.12] transition-all shadow-xs box-border cursor-help overflow-hidden uppercase ${bgClass}`}
        >
          {/* Marcador oficial com ícone SVG e cor específicos de acordo com o PDF */}
          <span
            className={`${compact ? 'w-[18px] h-[18px] mr-1' : 'w-6 h-6 mr-1.5'} rounded-full shrink-0 flex items-center justify-center border`}
            style={{
              backgroundColor: `${marcador.hex}14`,
              borderColor: `${marcador.hex}38`
            }}
            aria-hidden="true"
          >
            <StatusSvgMarker marcador={marcador.itemOficial} size={compact ? 11 : 15} corStroke={marcador.hex} />
          </span>

          <span className="line-clamp-2 break-words text-left flex-1 uppercase tracking-tight text-slate-800 font-bold">
            {descricaoCompleta}
          </span>

          {linkLei && (
            <ExternalLink className={`${compact ? 'w-2 h-2 ml-0.5' : 'w-2.5 h-2.5 ml-1'} text-slate-600 shrink-0 inline-block`} />
          )}
        </span>
      </Tooltip>
    </div>
  );
};
