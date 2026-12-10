import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  className?: string;
  widthClass?: string;
  maxWidthClass?: string;
  paddingClass?: string;
  align?: 'center' | 'left' | 'right';
  variant?: 'light' | 'dark' | 'blue';
  animation?: 'default' | 'blind';
  delayHideMs?: number;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  className = '',
  widthClass = 'w-80 sm:w-[340px]',
  maxWidthClass = 'max-w-[calc(100vw-32px)]',
  paddingClass = 'p-3.5',
  align = 'center',
  variant = 'light',
  animation = 'default',
  delayHideMs = 200
}) => {
  const [visivel, setVisivel] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; actualPosition: 'top' | 'bottom'; arrowLeft: number } | null>(null);
  
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const showTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isBlind = animation === 'blind';

  const calcularPosicao = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    
    // Dimensões estimadas ou medidas do tooltip
    const tooltipEl = tooltipRef.current;
    const tooltipWidth = tooltipEl ? tooltipEl.offsetWidth : 260;
    const tooltipHeight = tooltipEl ? tooltipEl.offsetHeight : 160;

    const padding = 10;
    const gap = isBlind ? 2 : 8;

    // Decisão vertical (Flip inteligente se passar dos limites superior ou inferior)
    const espacoAcima = rect.top;
    const espacoAbaixo = window.innerHeight - rect.bottom;
    
    let actualPosition: 'top' | 'bottom' = position === 'bottom' ? 'bottom' : 'top';
    if (position === 'top' && espacoAcima < tooltipHeight + gap + padding && espacoAbaixo > espacoAcima) {
      actualPosition = 'bottom';
    } else if (position === 'bottom' && espacoAbaixo < tooltipHeight + gap + padding && espacoAcima > espacoAbaixo) {
      actualPosition = 'top';
    }

    let top = actualPosition === 'top'
      ? rect.top - tooltipHeight - gap
      : rect.bottom + gap;

    // Clamping vertical dentro da viewport visível
    top = Math.max(padding, Math.min(top, window.innerHeight - tooltipHeight - padding));

    // Posição horizontal centralizada no elemento gatilho com clamping para nunca passar dos limites da tela
    const triggerCenter = rect.left + rect.width / 2;
    let idealLeft = triggerCenter - tooltipWidth / 2;

    if (align === 'left') {
      idealLeft = rect.left;
    } else if (align === 'right') {
      idealLeft = rect.right - tooltipWidth;
    }

    const minLeft = padding;
    const maxLeft = Math.max(padding, window.innerWidth - tooltipWidth - padding);
    const left = Math.max(minLeft, Math.min(idealLeft, maxLeft));

    // Posição da seta em relação ao balão do tooltip
    const arrowLeft = Math.max(16, Math.min(triggerCenter - left, tooltipWidth - 16));

    setCoords({ top, left, actualPosition, arrowLeft });
  }, [position, align, isBlind]);

  const handleMouseEnter = () => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    if (showTimeoutRef.current) clearTimeout(showTimeoutRef.current);
    
    showTimeoutRef.current = setTimeout(() => {
      setVisivel(true);
    }, 60);
  };

  const handleMouseLeave = () => {
    if (showTimeoutRef.current) {
      clearTimeout(showTimeoutRef.current);
      showTimeoutRef.current = null;
    }
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    
    hideTimeoutRef.current = setTimeout(() => {
      setVisivel(false);
    }, delayHideMs);
  };

  // Recalcula coordenadas ao abrir e durante scroll/resize
  useLayoutEffect(() => {
    if (!visivel) {
      setCoords(null);
      return;
    }

    calcularPosicao();

    const handleScrollOrResize = () => {
      calcularPosicao();
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [visivel, calcularPosicao]);

  useEffect(() => {
    return () => {
      if (showTimeoutRef.current) clearTimeout(showTimeoutRef.current);
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const isLight = variant === 'light';
  const isBlue = variant === 'blue';

  const animationClass = !coords
    ? 'opacity-0 pointer-events-none'
    : isBlind
      ? coords.actualPosition === 'bottom'
        ? 'animate-tooltip-blind-down'
        : 'animate-tooltip-blind-up'
      : 'transition-opacity duration-150 ease-out animate-in fade-in zoom-in-95';

  const radiusClass = isBlind
    ? coords?.actualPosition === 'top'
      ? 'rounded-t-lg rounded-b-sm'
      : 'rounded-b-lg rounded-t-sm'
    : 'rounded-xl';

  return (
    <div
      ref={triggerRef}
      className={`relative inline-flex ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleMouseEnter}
      onBlur={handleMouseLeave}
    >
      {children}
      {visivel && typeof document !== 'undefined' && createPortal(
        <div
          ref={tooltipRef}
          role="tooltip"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          style={{
            position: 'fixed',
            top: coords ? `${coords.top}px` : '-9999px',
            left: coords ? `${coords.left}px` : '-9999px',
            zIndex: 9999,
          }}
          className={`pointer-events-auto ${paddingClass} text-[11px] font-normal leading-snug whitespace-normal box-border ${widthClass} ${maxWidthClass} text-left ${animationClass} ${radiusClass} ${
            isLight
              ? 'text-slate-800 bg-white/98 backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.16),0_3px_10px_rgba(0,0,0,0.08)] border border-slate-200 ring-1 ring-slate-900/5'
              : isBlue
              ? 'text-blue-50 bg-[#0c223f] backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.3),0_4px_12px_rgba(0,0,0,0.2)] border border-blue-500/40 ring-1 ring-blue-400/25'
              : 'text-white bg-slate-900/95 backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.5),0_4px_12px_rgba(0,0,0,0.3)] border border-slate-700/80'
          }`}
        >
          {content}
          {coords && !isBlind && (
            <div
              style={{ left: `${coords.arrowLeft}px`, transform: 'translateX(-50%)' }}
              className={`absolute w-0 h-0 border-x-4 border-x-transparent ${
                coords.actualPosition === 'top'
                  ? isLight
                    ? 'top-full border-t-4 border-t-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.08)]'
                    : isBlue
                    ? 'top-full border-t-4 border-t-[#0c223f]'
                    : 'top-full border-t-4 border-t-slate-900/95'
                  : isLight
                  ? 'bottom-full border-b-4 border-b-white drop-shadow-[0_-2px_2px_rgba(0,0,0,0.08)]'
                  : isBlue
                  ? 'bottom-full border-b-4 border-b-[#0c223f]'
                  : 'bottom-full border-b-4 border-b-slate-900/95'
              }`}
            />
          )}
        </div>,
        document.body
      )}
    </div>
  );
};
