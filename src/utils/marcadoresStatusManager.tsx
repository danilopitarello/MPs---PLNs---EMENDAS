/**
 * Gerenciador de Marcadores e Ícones SVG das Situações Legislativas de Medidas Provisórias
 * Conforme códigos, cores HEX e SVGs oficiais do PDF de referência.
 */

import React, { useState, useEffect, useCallback } from 'react';
import situacoesPadraoJson from '../data/situacoesLegislativasMarcadores.json';

export interface ItemMarcadorSituacao {
  id: string;
  codigo?: string;
  situacao: string;
  rotuloCurto: string;
  padroes: string[];
  corHex: string;
  strokeWidth?: number;
  innerSvg: string;
  faseProcesso: string;
  descricaoFase: string;
}

export const STORAGE_KEY_MARCADORES = 'senado_mps_marcadores_status_v3';

/**
 * Lista padrão oficial de acordo com o PDF fornecido
 */
export const LISTA_MARCADORES_PADRAO: ItemMarcadorSituacao[] = situacoesPadraoJson as ItemMarcadorSituacao[];

/**
 * Obtém a lista gravada no aplicativo (localStorage com fallback para a base padrão do PDF)
 */
export function obterListaMarcadoresGravada(): ItemMarcadorSituacao[] {
  if (typeof window === 'undefined') {
    return LISTA_MARCADORES_PADRAO;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY_MARCADORES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Erro ao ler marcadores salvos:', e);
  }

  return LISTA_MARCADORES_PADRAO;
}

/**
 * Grava a lista de marcadores no armazenamento local do aplicativo
 */
export function salvarListaMarcadores(lista: ItemMarcadorSituacao[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_MARCADORES, JSON.stringify(lista));
    window.dispatchEvent(new CustomEvent('mps_marcadores_status_atualizados', { detail: lista }));
  } catch (e) {
    console.error('Erro ao salvar marcadores de status no localStorage:', e);
  }
}

/**
 * Restaura a lista gravada para os padrões oficiais originais do PDF
 */
export function restaurarMarcadoresPadrao(): ItemMarcadorSituacao[] {
  salvarListaMarcadores(LISTA_MARCADORES_PADRAO);
  return LISTA_MARCADORES_PADRAO;
}

/**
 * Normaliza uma string para comparação sem acentos e em caixa alta
 */
function normalizar(texto: string = ''): string {
  return texto
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Identifica o marcador visual correspondente (ícone SVG oficial + cor HEX)
 * para qualquer descrição de situação do processo legislativo
 */
export function encontrarMarcadorSituacao(
  descricao: string = '',
  listaCustomizada?: ItemMarcadorSituacao[]
): ItemMarcadorSituacao {
  const lista = listaCustomizada || obterListaMarcadoresGravada();
  const d = normalizar(descricao);

  // 1. Busca por padrões prioritários na ordem oficial do PDF
  for (const item of lista) {
    for (const padrao of item.padroes) {
      const pNorm = normalizar(padrao);
      if (pNorm && d.includes(pNorm)) {
        return item;
      }
    }
  }

  // 2. Lei / conversão / aprovação final
  if (d.includes('LEI') || d.includes('PROMULGAD') || d.includes('CONVERTID') || d.includes('SANCAO')) {
    const itemLei = lista.find(i => i.id === 'TRANSFORMADA_NORMA_JURIDICA');
    if (itemLei) return itemLei;
  }

  // 3. Rejeição
  if (d.includes('REJEITAD') || d.includes('INADMITID') || d.includes('IMPUGNAD')) {
    const itemRej = lista.find(i => i.id === 'REJEITADA');
    if (itemRej) return itemRej;
  }

  // 4. Perda de eficácia
  if (d.includes('EFICACIA') || d.includes('PERDA') || d.includes('VENCID') || d.includes('EXPIRAD')) {
    const itemEfic = lista.find(i => i.id === 'PERDA_EFICACIA');
    if (itemEfic) return itemEfic;
  }

  // 5. Fallback padrão: Em Tramitação Geral
  const fallback = lista.find(i => i.id === 'EM_TRAMITACAO') || lista[lista.length - 1];
  return fallback;
}

/**
 * Hook do React para sincronização dos marcadores
 */
export function useMarcadoresStatus() {
  const [marcadores, setMarcadores] = useState<ItemMarcadorSituacao[]>(() => obterListaMarcadoresGravada());

  useEffect(() => {
    const handleUpdate = () => {
      setMarcadores(obterListaMarcadoresGravada());
    };

    window.addEventListener('mps_marcadores_status_atualizados', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('mps_marcadores_status_atualizados', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const salvar = useCallback((novaLista: ItemMarcadorSituacao[]) => {
    salvarListaMarcadores(novaLista);
    setMarcadores(novaLista);
  }, []);

  const restaurar = useCallback(() => {
    const padrao = restaurarMarcadoresPadrao();
    setMarcadores(padrao);
  }, []);

  return {
    marcadores,
    salvar,
    restaurar,
    obterMarcador: (desc: string) => encontrarMarcadorSituacao(desc, marcadores)
  };
}

/**
 * Componente React que renderiza o SVG oficial conforme as especificações do PDF
 */
export const StatusSvgMarker: React.FC<{
  marcador: ItemMarcadorSituacao;
  className?: string;
  size?: number;
  corStroke?: string;
  showDropShadow?: boolean;
}> = ({ 
  marcador, 
  className = "w-5 h-5 shrink-0", 
  size = 24, 
  corStroke,
  showDropShadow = false 
}) => {
  const stroke = corStroke || marcador.corHex;
  const strokeWidth = marcador.strokeWidth || 2;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={showDropShadow ? { filter: "drop-shadow(0 0 1.5px rgba(0,0,0,0.5))" } : undefined}
      dangerouslySetInnerHTML={{ __html: marcador.innerSvg }}
    />
  );
};

/**
 * Componente de compatibilidade para renderizar o ícone do status
 */
export const StatusIcon: React.FC<{
  nome?: string;
  marcador?: ItemMarcadorSituacao;
  className?: string;
  size?: number;
  corStroke?: string;
}> = ({ nome, marcador, className = "w-4 h-4", size = 18, corStroke }) => {
  const m = marcador || (nome ? LISTA_MARCADORES_PADRAO.find(i => i.id === nome || i.rotuloCurto === nome) : undefined) || LISTA_MARCADORES_PADRAO[0];
  return <StatusSvgMarker marcador={m} className={className} size={size} corStroke={corStroke} />;
};

/**
 * Retorna o SVG bruto oficial conforme o PDF (para exportações HTML e relatórios autônomos)
 */
export function obterSvgOficialCompleto(
  marcador: ItemMarcadorSituacao, 
  width = 24, 
  height = 24, 
  corOverride?: string
): string {
  const stroke = corOverride || marcador.corHex;
  const sw = marcador.strokeWidth || 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${marcador.innerSvg}</svg>`;
}

/**
 * Retorna apenas o conteúdo interno do SVG para injeção
 */
export function obterSvgIconeMarcador(marcadorOuId: string | ItemMarcadorSituacao): string {
  if (typeof marcadorOuId === 'object' && marcadorOuId?.innerSvg) {
    return marcadorOuId.innerSvg;
  }
  const idStr = String(marcadorOuId || '');
  const m = LISTA_MARCADORES_PADRAO.find(i => i.id === idStr) || LISTA_MARCADORES_PADRAO.find(i => i.rotuloCurto === idStr) || LISTA_MARCADORES_PADRAO[0];
  return m.innerSvg;
}
