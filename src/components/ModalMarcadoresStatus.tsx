import React, { useState } from 'react';
import { 
  X, 
  Search, 
  RotateCcw, 
  Check, 
  Copy, 
  Info, 
  Sparkles,
  Layers,
  BookOpen
} from 'lucide-react';
import { 
  useMarcadoresStatus, 
  StatusSvgMarker, 
  ItemMarcadorSituacao 
} from '../utils/marcadoresStatusManager';

interface ModalMarcadoresStatusProps {
  aberto: boolean;
  aoFechar: () => void;
}

export const ModalMarcadoresStatus: React.FC<ModalMarcadoresStatusProps> = ({
  aberto,
  aoFechar
}) => {
  const { marcadores, restaurar } = useMarcadoresStatus();
  const [busca, setBusca] = useState('');
  const [copiadoHex, setCopiadoHex] = useState<string | null>(null);

  if (!aberto) return null;

  const copiarHex = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiadoHex(hex);
    setTimeout(() => setCopiadoHex(null), 1800);
  };

  const termoBusca = busca.trim().toLowerCase();
  const listaFiltrada = marcadores.filter(m => {
    if (!termoBusca) return true;
    return (
      m.situacao.toLowerCase().includes(termoBusca) ||
      (m.rotuloCurto && m.rotuloCurto.toLowerCase().includes(termoBusca)) ||
      m.faseProcesso.toLowerCase().includes(termoBusca) ||
      m.descricaoFase.toLowerCase().includes(termoBusca) ||
      m.corHex.toLowerCase().includes(termoBusca)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-marcadores-titulo"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="modal-marcadores-titulo" className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 truncate">
                <span>Marcadores de Status do Processo Legislativo</span>
                <span className="text-[11px] font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full border border-blue-200">
                  {marcadores.length} situações
                </span>
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Lista oficial gravada no aplicativo. Cada situação possui um ícone e uma cor dedicados.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (window.confirm('Deseja restaurar a lista oficial de marcadores e cores para os padrões originais?')) {
                  restaurar();
                }
              }}
              title="Restaurar padrões oficiais"
              className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-200/60 rounded-md transition-colors text-xs font-medium flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restaurar</span>
            </button>
            <button
              onClick={aoFechar}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-md transition-colors"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Filtro e Informação */}
        <div className="p-4 bg-slate-50/50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por situação, cor ou fase..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
            />
          </div>

          <div className="text-[11px] text-slate-600 flex items-center gap-1.5 bg-blue-50/80 border border-blue-200/80 px-3 py-1.5 rounded-lg w-full sm:w-auto">
            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Exibidos diretamente na coluna <strong>Status</strong> da tabela de resultados.</span>
          </div>
        </div>

        {/* Lista de Situações com Marcadores */}
        <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-100">
          {listaFiltrada.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              Nenhuma situação legislativa encontrada para &quot;{busca}&quot;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {listaFiltrada.map((item: ItemMarcadorSituacao) => (
                <div 
                  key={item.id}
                  className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 transition-all shadow-xs flex flex-col justify-between gap-2.5 hover:shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    {/* Marcador Visual: SVG Oficial com Cor HEX do PDF */}
                    <div 
                      className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center border shadow-xs transition-transform hover:scale-105"
                      style={{ 
                        backgroundColor: `${item.corHex}15`,
                        borderColor: `${item.corHex}40`
                      }}
                      title={`Cor oficial: ${item.corHex}`}
                    >
                      <StatusSvgMarker marcador={item} size={22} corStroke={item.corHex} />
                    </div>

                    {/* Informações da Situação */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="text-xs font-bold text-slate-900 leading-snug">
                          {item.situacao}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                          {item.faseProcesso}
                        </span>
                        {item.rotuloCurto && (
                          <span className="text-[9.5px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                            Badge: {item.rotuloCurto}
                          </span>
                        )}
                        {item.codigo && (
                          <span className="text-[9.5px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                            Cód. {item.codigo}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                        {item.descricaoFase}
                      </p>
                    </div>
                  </div>

                  {/* Rodapé do Card: Amostra da Cor e Botão de Copiar Hex */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span 
                        className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-2xs" 
                        style={{ backgroundColor: item.corHex }} 
                      />
                      <span className="font-mono font-bold text-slate-700">{item.corHex}</span>
                    </div>

                    <button
                      onClick={() => copiarHex(item.corHex)}
                      className="flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-500 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 px-2 py-0.5 rounded border border-slate-200 transition-colors"
                      title="Copiar código HEX"
                    >
                      {copiadoHex === item.corHex ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-2.5 h-2.5" />
                          <span>{item.corHex}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé com Informações Normativas */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Processo legislativo conforme o Art. 62 da Constituição Federal e Resolução nº 1/2002-CN.</span>
          </div>
          <button
            onClick={aoFechar}
            className="w-full sm:w-auto px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
