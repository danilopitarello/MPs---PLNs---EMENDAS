import { useState, useRef, useLayoutEffect, useEffect, useCallback } from "react";

interface UseTituloModuloResponsivoOptions {
  textoCompleto: string;
  textoAbreviado: string;
  temFlagVermelha?: boolean;
}

/**
 * Hook para alternar dinamicamente o título do módulo entre a forma completa e abreviada
 * quando o espaço disponível no card/grid não for suficiente para exibir o texto completo sem truncar.
 * 
 * Regra: Quando não couber no grid (mesmo em telas grandes em layout de 2 colunas ou com flag vermelha):
 * - Medidas Provisórias -> "MPs" (com 's' minúsculo)
 * - Emendas Parlamentares -> "Emendas"
 */
export function useTituloModuloResponsivo({
  textoCompleto,
  textoAbreviado,
  temFlagVermelha = false
}: UseTituloModuloResponsivoOptions) {
  const [deveAbreviar, setDeveAbreviar] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const fullTextRef = useRef<HTMLSpanElement>(null);
  const flagRef = useRef<HTMLButtonElement | HTMLDivElement>(null);

  const checarAjuste = useCallback(() => {
    if (!containerRef.current) return;

    const larguraContainer = containerRef.current.clientWidth;
    if (larguraContainer <= 0) return;

    // 1. Em telas móveis (< 640px, como no smartphone), o título completo não comporta
    // a fonte destacada sem competir ou ficar menor que os badges do PAINEL (text-xs).
    // Nesses casos, a regra exige exibir a forma abreviada ("MPs" ou "Emendas") com fonte maior.
    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    if (isMobile) {
      setDeveAbreviar(true);
      return;
    }

    // 2. Em telas maiores, mede a largura real necessária para o texto completo com a fonte destacada
    let larguraTexto = 0;
    if (fullTextRef.current) {
      larguraTexto = fullTextRef.current.getBoundingClientRect().width;
    }
    // Fallback caso a medição dê 0 antes do primeiro ciclo (estimativa para text-lg/xl em bold)
    if (larguraTexto <= 0) {
      larguraTexto = textoCompleto.length * 15;
    }

    // Mede a flag vermelha se estiver ativa
    let larguraFlag = 0;
    if (temFlagVermelha && flagRef.current) {
      larguraFlag = flagRef.current.getBoundingClientRect().width + 12; // gap
    } else if (temFlagVermelha) {
      larguraFlag = 150; // estimativa segura da flag vermelha + gap
    }

    // Margem de segurança de 20px para garantir folga visual sem encostar no limite do card
    const larguraNecessaria = larguraTexto + larguraFlag + 20;

    const precisaAbreviar = larguraContainer < larguraNecessaria;
    setDeveAbreviar(precisaAbreviar);
  }, [textoCompleto, temFlagVermelha]);

  useLayoutEffect(() => {
    checarAjuste();
  }, [checarAjuste]);

  useEffect(() => {
    checarAjuste();

    const container = containerRef.current;
    if (!container) return;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        checarAjuste();
      });
      ro.observe(container);

      // Também observa o elemento pai do grid para capturar alterações no layout
      const cardPai = container.closest("#grid-titulo-modulo-mps, #grid-titulo-modulo-emendas, div.grid, section");
      if (cardPai) {
        ro.observe(cardPai);
      }
    }

    window.addEventListener("resize", checarAjuste);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", checarAjuste);
    };
  }, [checarAjuste]);

  return {
    deveAbreviar,
    containerRef,
    fullTextRef,
    flagRef,
    tituloExibido: deveAbreviar ? textoAbreviado : textoCompleto
  };
}
