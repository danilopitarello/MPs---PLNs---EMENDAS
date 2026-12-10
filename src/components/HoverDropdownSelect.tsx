import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, Check, Search, X } from "lucide-react";

export interface OpcaoDropdown {
  valor: string;
  label: string;
  qtdItens?: number;
  subtexto?: string;
}

export interface HoverDropdownSelectProps {
  id: string;
  valor: string;
  onChange: (novoValor: string) => void;
  opcoes: OpcaoDropdown[];
  placeholder?: string;
  variante?: "azul" | "verde" | "padrao";
  icone?: React.ReactNode;
  disabled?: boolean;
}

export const HoverDropdownSelect: React.FC<HoverDropdownSelectProps> = ({
  id,
  valor,
  onChange,
  opcoes,
  placeholder = "Selecione...",
  variante = "padrao",
  icone,
  disabled = false
}) => {
  const [aberto, setAberto] = useState<boolean>(false);
  const [termoBusca, setTermoBusca] = useState<string>("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Localiza a opção selecionada atual
  const opcaoSelecionada = useMemo(() => {
    return opcoes.find(op => op.valor === valor) || opcoes[0];
  }, [opcoes, valor]);

  // Filtra opções na busca rápida interna
  const opcoesFiltradas = useMemo(() => {
    if (!termoBusca.trim()) return opcoes;
    const termo = termoBusca.toLowerCase().trim();
    return opcoes.filter(op => 
      op.label.toLowerCase().includes(termo) ||
      (op.subtexto && op.subtexto.toLowerCase().includes(termo)) ||
      op.valor.toLowerCase().includes(termo)
    );
  }, [opcoes, termoBusca]);

  // Abertura com o cursor posicionado acima (onMouseEnter)
  const handleMouseEnter = () => {
    if (disabled) return;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setAberto(true);
  };

  // Fechamento suave ao retirar o cursor (onMouseLeave com pequeno delay para evitar fechamento acidental)
  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      setAberto(false);
      setTermoBusca("");
    }, 150);
  };

  // Alternância por clique
  const handleClickToggle = () => {
    if (disabled) return;
    setAberto(prev => {
      const proximo = !prev;
      if (!proximo) setTermoBusca("");
      return proximo;
    });
  };

  const handleSelecionar = (val: string) => {
    onChange(val);
    setAberto(false);
    setTermoBusca("");
  };

  // Fecha se clicar fora do container
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false);
        setTermoBusca("");
      }
    };
    document.addEventListener("mousedown", handleDocumentClick);
    return () => {
      document.removeEventListener("mousedown", handleDocumentClick);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Foca o campo de busca quando aberto e houver mais de 7 opções
  useEffect(() => {
    if (aberto && opcoes.length > 7 && searchInputRef.current) {
      // Timeout minúsculo para garantir animação
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [aberto, opcoes.length]);

  // Estilos conforme a variante temática
  const getEstilosTrigger = () => {
    if (disabled) {
      return "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed";
    }
    switch (variante) {
      case "azul":
        return "bg-blue-50/80 hover:bg-blue-50 border-blue-200/90 hover:border-blue-400 text-[#003366] shadow-sm hover:shadow-md";
      case "verde":
        return "bg-emerald-50/80 hover:bg-emerald-50 border-emerald-200/90 hover:border-emerald-400 text-emerald-950 shadow-sm hover:shadow-md";
      default:
        return "bg-white hover:bg-slate-50 border-slate-300 hover:border-slate-400 text-slate-800 shadow-sm hover:shadow-md";
    }
  };

  return (
    <div
      ref={containerRef}
      id={`container-dropdown-${id}`}
      className="relative w-full text-left"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Botão de Trigger (Gatilho) da Lista Suspensa */}
      <button
        type="button"
        id={id}
        onClick={handleClickToggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        title="Passe o cursor para expandir as opções"
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all duration-150 cursor-pointer select-none ${getEstilosTrigger()} ${
          aberto ? "ring-2 ring-blue-600/30 border-blue-400" : ""
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {icone && <span className="shrink-0 text-slate-500">{icone}</span>}
          <span className="truncate font-semibold">
            {opcaoSelecionada ? opcaoSelecionada.label : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {opcaoSelecionada?.qtdItens !== undefined && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-black/5 text-slate-700">
              {opcaoSelecionada.qtdItens}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
              aberto ? "rotate-180 text-blue-800" : ""
            }`}
          />
        </div>
      </button>

      {/* Popover Suspenso - Expande-se assim que o cursor estiver posicionado acima */}
      <AnimatePresence>
        {aberto && (
          <motion.div
            id={`popover-${id}`}
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden min-w-[240px] max-w-[420px]"
          >
            {/* Campo de Busca Rápida se houver muitas opções */}
            {opcoes.length > 7 && (
              <div className="p-2 border-b border-slate-100 bg-slate-50/80">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={termoBusca}
                    onChange={(e) => setTermoBusca(e.target.value)}
                    placeholder="Filtrar nesta lista..."
                    className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-7 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600"
                    onClick={(e) => e.stopPropagation()}
                  />
                  {termoBusca && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTermoBusca("");
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Lista de Opções Rolável */}
            <div className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-50">
              {opcoesFiltradas.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-400 font-medium">
                  Nenhuma opção encontrada
                </div>
              ) : (
                opcoesFiltradas.map((op) => {
                  const estaSelecionado = op.valor === valor;
                  return (
                    <button
                      key={op.valor}
                      type="button"
                      role="option"
                      aria-selected={estaSelecionado}
                      onClick={() => handleSelecionar(op.valor)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                        estaSelecionado
                          ? "bg-blue-50/90 text-[#003366] font-bold"
                          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{op.label}</div>
                        {op.subtexto && (
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {op.subtexto}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {op.qtdItens !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                              estaSelecionado
                                ? "bg-blue-200/80 text-blue-900"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {op.qtdItens}
                          </span>
                        )}
                        {estaSelecionado && (
                          <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
