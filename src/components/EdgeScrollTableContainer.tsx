import React, { useRef, useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface EdgeScrollTableContainerProps {
  id?: string;
  children: React.ReactNode;
  className?: string;
  maxHeight?: string;
  hideOverflowHint?: boolean;
  edgeThresholdX?: number; // Distância em px das bordas esquerda/direita para ativar a rolagem (padrão: 85)
  edgeThresholdY?: number; // Distância em px das bordas superior/inferior para ativar a rolagem (padrão: 55)
  minSpeed?: number; // Velocidade mínima em px/frame (padrão: 3)
  maxSpeed?: number; // Velocidade máxima em px/frame (padrão: 22)
}

/**
 * Container para tabelas que habilita a navegação fluida pelo grid
 * posicionando o cursor do mouse próximo às bordas internas do container.
 * Ativa automaticamente quando a tabela excede a largura da tela/janela em desktops.
 */
export const EdgeScrollTableContainer: React.FC<EdgeScrollTableContainerProps> = ({
  id,
  children,
  className = "",
  maxHeight,
  hideOverflowHint = false,
  edgeThresholdX = 85,
  edgeThresholdY = 55,
  minSpeed = 3,
  maxSpeed = 22,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  
  // Estado de overflow e limites
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activeEdge, setActiveEdge] = useState<"left" | "right" | null>(null);

  // Refs de controle de performance para o loop de rolagem contínua
  const animFrameIdRef = useRef<number | null>(null);
  const mousePosRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const isPointerFineRef = useRef<boolean>(true);

  // Detecta se o dispositivo possui cursor preciso (desktop)
  useEffect(() => {
    if (typeof window !== "undefined") {
      isPointerFineRef.current = window.matchMedia("(pointer: fine)").matches;
    }
  }, []);

  // Atualiza as métricas de rolagem do container
  const updateScrollStatus = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 4;
    setHasHorizontalOverflow(hasOverflow);

    if (hasOverflow) {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft < maxScroll - 4);
    } else {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      setActiveEdge(null);
    }
  }, []);

  // Monitora redimensionamentos de tela e da tabela
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    updateScrollStatus();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        updateScrollStatus();
      });
      resizeObserver.observe(el);
      if (el.firstElementChild) {
        resizeObserver.observe(el.firstElementChild);
      }
    }

    const handleWindowResize = () => {
      updateScrollStatus();
    };

    window.addEventListener("resize", handleWindowResize);

    return () => {
      window.removeEventListener("resize", handleWindowResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [updateScrollStatus]);

  // Calcula a velocidade de rolagem baseada na posição do mouse em relação às bordas internas
  const computeVelocity = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return { vx: 0, vy: 0, edge: null as "left" | "right" | null };

      const rect = el.getBoundingClientRect();
      const distLeft = clientX - rect.left;
      const distRight = rect.right - clientX;
      const distTop = clientY - rect.top;
      const distBottom = rect.bottom - clientY;

      // Cursor fora dos limites do container
      if (distLeft < 0 || distRight < 0 || distTop < 0 || distBottom < 0) {
        return { vx: 0, vy: 0, edge: null as "left" | "right" | null };
      }

      const maxScrollX = Math.max(0, el.scrollWidth - el.clientWidth);
      const hasOverflow = maxScrollX > 4;

      let vx = 0;
      let vy = 0;
      let edge: "left" | "right" | null = null;

      // 1. Proximidade da borda esquerda (rola para a esquerda se houver conteúdo)
      if (hasOverflow && distLeft <= edgeThresholdX && el.scrollLeft > 0) {
        const ratio = Math.max(0, Math.min(1, (edgeThresholdX - distLeft) / edgeThresholdX));
        vx = -(minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed));
        edge = "left";
      }
      // 2. Proximidade da borda direita (rola para a direita se houver conteúdo)
      else if (hasOverflow && distRight <= edgeThresholdX && el.scrollLeft < maxScrollX) {
        const ratio = Math.max(0, Math.min(1, (edgeThresholdX - distRight) / edgeThresholdX));
        vx = minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed);
        edge = "right";
      }

      // 3. Proximidade da borda superior (rola para cima)
      if (distTop <= edgeThresholdY) {
        if (el.scrollHeight > el.clientHeight + 4 && el.scrollTop > 0) {
          const ratio = Math.max(0, Math.min(1, (edgeThresholdY - distTop) / edgeThresholdY));
          vy = -(minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed));
        } else if (rect.top < 100 && window.scrollY > 0) {
          const ratio = Math.max(0, Math.min(1, (edgeThresholdY - distTop) / edgeThresholdY));
          vy = -(minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed));
        }
      }
      // 4. Proximidade da borda inferior (rola para baixo)
      else if (distBottom <= edgeThresholdY) {
        const maxScrollY = el.scrollHeight - el.clientHeight;
        if (el.scrollHeight > el.clientHeight + 4 && el.scrollTop < maxScrollY) {
          const ratio = Math.max(0, Math.min(1, (edgeThresholdY - distBottom) / edgeThresholdY));
          vy = minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed);
        } else if (rect.bottom > window.innerHeight - 80) {
          const ratio = Math.max(0, Math.min(1, (edgeThresholdY - distBottom) / edgeThresholdY));
          vy = minSpeed + Math.pow(ratio, 1.3) * (maxSpeed - minSpeed);
        }
      }

      return { vx, vy, edge };
    },
    [edgeThresholdX, edgeThresholdY, minSpeed, maxSpeed]
  );

  // Cancela o loop de animação
  const stopScrollLoop = useCallback(() => {
    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    setActiveEdge(null);
  }, []);

  // Inicia ou mantém o loop de rolagem fluida com requestAnimationFrame
  const startScrollLoop = useCallback(() => {
    if (animFrameIdRef.current !== null) return;

    const loop = () => {
      const el = containerRef.current;
      const mouse = mousePosRef.current;

      if (!el || !mouse) {
        stopScrollLoop();
        return;
      }

      const { vx, vy, edge } = computeVelocity(mouse.clientX, mouse.clientY);
      setActiveEdge(edge);

      if (vx === 0 && vy === 0) {
        stopScrollLoop();
        return;
      }

      // Executa a rolagem horizontal suave
      if (vx !== 0) {
        el.scrollLeft += vx;
      }

      // Executa a rolagem vertical
      if (vy !== 0) {
        if (el.scrollHeight > el.clientHeight + 4) {
          el.scrollTop += vy;
        } else {
          window.scrollBy(0, vy);
        }
      }

      updateScrollStatus();
      animFrameIdRef.current = requestAnimationFrame(loop);
    };

    animFrameIdRef.current = requestAnimationFrame(loop);
  }, [computeVelocity, stopScrollLoop, updateScrollStatus]);

  // Manipulador de movimento do mouse dentro do grid
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPointerFineRef.current) return;

    mousePosRef.current = { clientX: e.clientX, clientY: e.clientY };
    const { vx, vy, edge } = computeVelocity(e.clientX, e.clientY);
    setActiveEdge(edge);

    if (vx !== 0 || vy !== 0) {
      startScrollLoop();
    } else {
      stopScrollLoop();
    }
  };

  const handleMouseLeave = () => {
    mousePosRef.current = null;
    stopScrollLoop();
  };

  return (
    <div className="relative group/edgescroll">
      {/* Container principal de rolagem com detecção de proximidade às bordas */}
      <div
        id={id}
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onScroll={updateScrollStatus}
        style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}
        className={`overflow-x-auto relative ${className}`}
      >
        {children}
      </div>

      {/* Indicador Visual / Destaque na Borda Esquerda quando o cursor se aproxima da borda */}
      {hasHorizontalOverflow && canScrollLeft && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 bottom-0 w-14 z-20 flex items-center justify-start pl-1 transition-opacity duration-200 ${
            activeEdge === "left"
              ? "opacity-100 bg-gradient-to-r from-[#003366]/20 via-[#003366]/5 to-transparent"
              : "opacity-40 hover:opacity-80 bg-gradient-to-r from-slate-900/10 to-transparent"
          }`}
        >
          <div
            className={`w-7 h-12 rounded-r-xl flex items-center justify-center transition-all duration-200 ${
              activeEdge === "left"
                ? "bg-[#003366] text-white shadow-md scale-105"
                : "bg-white/80 text-slate-600 border border-slate-200/80 shadow-xs"
            }`}
          >
            <ChevronLeft className="w-5 h-5 animate-pulse" />
          </div>
        </div>
      )}

      {/* Indicador Visual / Destaque na Borda Direita quando o cursor se aproxima da borda */}
      {hasHorizontalOverflow && canScrollRight && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 top-0 bottom-0 w-14 z-20 flex items-center justify-end pr-1 transition-opacity duration-200 ${
            activeEdge === "right"
              ? "opacity-100 bg-gradient-to-l from-[#003366]/20 via-[#003366]/5 to-transparent"
              : "opacity-40 hover:opacity-80 bg-gradient-to-l from-slate-900/10 to-transparent"
          }`}
        >
          <div
            className={`w-7 h-12 rounded-l-xl flex items-center justify-center transition-all duration-200 ${
              activeEdge === "right"
                ? "bg-[#003366] text-white shadow-md scale-105"
                : "bg-white/80 text-slate-600 border border-slate-200/80 shadow-xs"
            }`}
          >
            <ChevronRight className="w-5 h-5 animate-pulse" />
          </div>
        </div>
      )}

      {/* Dica discreta ao usuário em desktop quando a tabela não couber inteira no grid */}
      {hasHorizontalOverflow && !hideOverflowHint && (
        <div className="hidden lg:flex items-center justify-between px-3 py-1 bg-slate-50 border-t border-slate-200/80 text-[10px] text-slate-500 font-medium select-none">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#003366] animate-ping" />
            <span>Navegação por aproximação: posicione o cursor próximo às bordas para navegar pelo grid.</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <span>{canScrollLeft ? "‹ Deslizar à esquerda" : "Início"}</span>
            <span>•</span>
            <span>{canScrollRight ? "Deslizar à direita ›" : "Fim"}</span>
          </div>
        </div>
      )}
    </div>
  );
};
