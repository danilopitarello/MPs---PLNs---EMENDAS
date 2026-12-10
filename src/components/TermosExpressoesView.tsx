import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft, 
  RotateCcw, 
  Save, 
  CheckCircle2, 
  BookOpen, 
  Info, 
  Database,
  Tag,
  Eye,
  Edit3,
  Search,
  Filter,
  Layers,
  ChevronLeft,
  ChevronRight,
  Building2
} from 'lucide-react';
import { 
  LISTA_STATUS_BASE_API, 
  obterMapaDeParaCustomizado, 
  salvarMapaDeParaCustomizado, 
  restaurarPadroesDePara,
  ItemStatusDePara,
  useStatusMapping
} from '../utils/statusMappingUtils';

interface TermosExpressoesViewProps {
  onVoltar: () => void;
}

export const TermosExpressoesView: React.FC<TermosExpressoesViewProps> = ({ onVoltar }) => {
  const [mapaEdicao, setMapaEdicao] = useState<Record<string, string>>(() => obterMapaDeParaCustomizado());
  const [toastSucesso, setToastSucesso] = useState<string | null>(null);
  const [filtroBusca, setFiltroBusca] = useState<string>('');
  const [filtroFase, setFiltroFase] = useState<string>('TODAS');
  const [paginaAtual, setPaginaAtual] = useState(1);
  const ITENS_POR_PAGINA = 20;

  useEffect(() => {
    setMapaEdicao(obterMapaDeParaCustomizado());
  }, []);

  const handleAlterarTermoCurto = (id: string, novoValor: string) => {
    const atualizado = {
      ...mapaEdicao,
      [id]: novoValor
    };
    setMapaEdicao(atualizado);
    salvarMapaDeParaCustomizado(atualizado);
  };

  const handleSalvarTudo = () => {
    salvarMapaDeParaCustomizado(mapaEdicao);
    setToastSucesso('Todas as formas curtas personalizadas foram salvas e aplicadas!');
    setTimeout(() => setToastSucesso(null), 4000);
  };

  const handleRestaurarPadroes = () => {
    const padroes = restaurarPadroesDePara();
    setMapaEdicao(padroes);
    setToastSucesso('Todas as 109 situações de MP foram restauradas para as formas curtas padrão.');
    setTimeout(() => setToastSucesso(null), 4000);
  };

  const handleResetarItem = (item: ItemStatusDePara) => {
    const atualizado = {
      ...mapaEdicao,
      [item.id]: item.termoCurtoDefault
    };
    setMapaEdicao(atualizado);
    salvarMapaDeParaCustomizado(atualizado);
  };

  // Lista única de fases
  const fasesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    LISTA_STATUS_BASE_API.forEach(s => {
      if (s.fase) set.add(s.fase);
    });
    return Array.from(set);
  }, []);

  const itensFiltrados = useMemo(() => {
    return LISTA_STATUS_BASE_API.filter(item => {
      // Filtro por fase
      if (filtroFase !== 'TODAS' && item.fase !== filtroFase) {
        return false;
      }

      if (!filtroBusca.trim()) return true;
      const termo = filtroBusca.toLowerCase().trim();
      const termoApi = item.termoApiOficial.toLowerCase();
      const termoCurto = (mapaEdicao[item.id] || item.termoCurtoDefault).toLowerCase();
      const cod = (item.codigo || '').toLowerCase();
      const sigla = (item.sigla || '').toLowerCase();
      const fase = (item.fase || '').toLowerCase();
      return (
        termoApi.includes(termo) || 
        termoCurto.includes(termo) || 
        cod.includes(termo) || 
        sigla.includes(termo) ||
        fase.includes(termo)
      );
    });
  }, [filtroBusca, filtroFase, mapaEdicao]);

  // Paginação
  const totalPaginas = Math.max(1, Math.ceil(itensFiltrados.length / ITENS_POR_PAGINA));
  const paginaCorrigida = Math.min(paginaAtual, totalPaginas);
  const inicio = (paginaCorrigida - 1) * ITENS_POR_PAGINA;
  const itensExibidos = itensFiltrados.slice(inicio, inicio + ITENS_POR_PAGINA);

  // Total de itens modificados pelo usuário
  const totalModificados = useMemo(() => {
    let count = 0;
    LISTA_STATUS_BASE_API.forEach(item => {
      const valor = mapaEdicao[item.id];
      if (valor !== undefined && valor !== item.termoCurtoDefault) {
        count++;
      }
    });
    return count;
  }, [mapaEdicao]);

  // Função auxiliar para renderizar o estilo do badge com tooltip da descrição oficial
  const renderBadgePreview = (corTipo: ItemStatusDePara['corTipo'], texto: string, descricaoCompleta: string) => {
    const estilos: Record<string, string> = {
      emerald: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      rose: 'bg-rose-100 text-rose-900 border-rose-300',
      orange: 'bg-orange-100 text-orange-900 border-orange-300',
      blue: 'bg-blue-100 text-blue-900 border-blue-300',
      purple: 'bg-purple-100 text-purple-900 border-purple-300',
      fuchsia: 'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300',
      indigo: 'bg-indigo-100 text-indigo-900 border-indigo-300',
      cyan: 'bg-cyan-100 text-cyan-900 border-cyan-300',
      amber: 'bg-amber-100 text-amber-900 border-amber-300',
      slate: 'bg-slate-100 text-slate-800 border-slate-300'
    };

    const dotEstilos: Record<string, string> = {
      emerald: 'bg-emerald-600',
      rose: 'bg-rose-600',
      orange: 'bg-orange-600',
      blue: 'bg-blue-600',
      purple: 'bg-purple-600',
      fuchsia: 'bg-fuchsia-600',
      indigo: 'bg-indigo-600',
      cyan: 'bg-cyan-600',
      amber: 'bg-amber-600',
      slate: 'bg-slate-600'
    };

    return (
      <span 
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border shadow-2xs cursor-help ${estilos[corTipo] || estilos.slate}`}
        title={`Situação Oficial: ${descricaoCompleta}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotEstilos[corTipo] || dotEstilos.slate}`} />
        <span className="truncate max-w-[150px]">{texto || 'Sem texto'}</span>
      </span>
    );
  };

  return (
    <div id="view-termos-expressoes" className="space-y-6 animate-in fade-in duration-200">
      
      {/* Toast de Sucesso */}
      {toastSucesso && (
        <div className="fixed bottom-5 right-5 z-50 bg-emerald-800 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastSucesso}</span>
        </div>
      )}

      {/* Cabeçalho da Tela com Ações */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            id="btn-voltar-tabela-termos"
            onClick={onVoltar}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-[#003366] rounded-xl font-bold transition flex items-center justify-center cursor-pointer shadow-xs"
            title="Voltar para a visualização da Tabela"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#003366] text-white flex items-center justify-center shadow-xs">
                <BookOpen className="w-4 h-4 text-emerald-300" />
              </div>
              <h2 className="text-base sm:text-lg font-black text-[#003366] tracking-tight uppercase">
                Termos & Expressões (De / Para de Status)
              </h2>
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Situações Ativas ({LISTA_STATUS_BASE_API.length})
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Edite as formas curtas (1 a 2 palavras) de cada situação do rito de MPs de Crédito. O detalhamento completo da situação permanece disponível nos balões de tooltip.
            </p>
          </div>
        </div>

        {/* Botões de Ação do Topo */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <button
            id="btn-restaurar-padroes-termos"
            onClick={handleRestaurarPadroes}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs border border-slate-300"
            title="Restaurar todas as formas curtas para os padrões originais elaborados"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
            <span>Restaurar Padrões</span>
          </button>

          <button
            id="btn-salvar-termos-customizados"
            onClick={handleSalvarTudo}
            className="px-4 py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer shadow-md"
            title="Salvar alterações de forma permanente"
          >
            <Save className="w-3.5 h-3.5 text-emerald-300" />
            <span>Salvar Alterações</span>
          </button>
        </div>
      </div>

      {/* Card Informativo de Funcionamento do De/Para */}
      <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 text-xs text-slate-800 flex items-start gap-3 shadow-2xs">
        <Info className="w-5 h-5 text-[#003366] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-extrabold text-[#003366] text-xs uppercase tracking-wide">
            Convenção de Situações e Formas Curtas:
          </h3>
          <p className="text-slate-700 leading-relaxed">
            <strong>Status Geral vs. Situação da Tramitação:</strong> Uma MP de Crédito possui status geral <em>"Em tramitação"</em> ou <em>"Finalizada"</em>. Para não confundir, nenhuma forma curta adota o termo genérico "Tramitação". Em vez disso, cada uma diz objetivamente em 1 ou 2 palavras em que pé está o rito (ex: <em>Ordem do Dia, Desig. Relator, Parecer Aprovado, Aguardando CD, Convertida Lei</em>).
          </p>
          <p className="text-slate-700 leading-relaxed">
            <strong>Tooltips com Título Completo:</strong> O nome oficial e detalhado de cada situação permanece sempre acessível ao passar o mouse sobre o badge na tabela ou na legenda.
          </p>
        </div>
      </div>

      {/* Tabela Interativa de Mapeamento De/Para */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        
        {/* Barra de Filtros Rápidos */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#003366]" />
            <span className="text-xs font-black text-slate-800 uppercase tracking-tight">
              Correspondência De / Para ({itensFiltrados.length} situações)
            </span>
            {totalModificados > 0 && (
              <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-300">
                {totalModificados} personalizada(s)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Seletor por Fase */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                id="select-filtro-fase-termos"
                value={filtroFase}
                onChange={(e) => {
                  setFiltroFase(e.target.value);
                  setPaginaAtual(1);
                }}
                className="text-xs bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#003366]"
              >
                <option value="TODAS">Todas as Fases / Casas ({LISTA_STATUS_BASE_API.length})</option>
                {fasesDisponiveis.map((fase) => {
                  const qtd = LISTA_STATUS_BASE_API.filter(s => s.fase === fase).length;
                  return (
                    <option key={fase} value={fase}>
                      {fase} ({qtd})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Input de Busca */}
            <div className="w-full sm:w-64 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar código, sigla ou nome..."
                value={filtroBusca}
                onChange={(e) => {
                  setFiltroBusca(e.target.value);
                  setPaginaAtual(1);
                }}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003366]"
              />
              {filtroBusca && (
                <button
                  onClick={() => {
                    setFiltroBusca('');
                    setPaginaAtual(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 uppercase tracking-wider text-[11px] font-black">
                <th className="py-3.5 px-3 w-16 text-center">Cód.</th>
                <th className="py-3.5 px-3 w-24">Sigla</th>
                <th className="py-3.5 px-4 min-w-[240px]">
                  <div className="flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#003366]" />
                    <span>Descrição Oficial na API (Senado Federal)</span>
                  </div>
                </th>
                <th className="py-3.5 px-3 min-w-[170px]">Fase / Rito da MP</th>
                <th className="py-3.5 px-4 min-w-[220px]">
                  <div className="flex items-center gap-1.5">
                    <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Forma Curta (Editável)</span>
                  </div>
                </th>
                <th className="py-3.5 px-4 min-w-[160px] text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Pré-visualização</span>
                  </div>
                </th>
                <th className="py-3.5 px-3 w-20 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itensExibidos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 font-medium">
                    Nenhuma situação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                itensExibidos.map((item) => {
                  const valorAtual = mapaEdicao[item.id] !== undefined ? mapaEdicao[item.id] : item.termoCurtoDefault;
                  const foiModificado = valorAtual !== item.termoCurtoDefault;

                  let faseBadgeClass = "bg-slate-100 text-slate-700 border-slate-200";
                  if (item.fase?.includes("Câmara")) {
                    faseBadgeClass = "bg-blue-50 text-blue-800 border-blue-200";
                  } else if (item.fase?.includes("Senado")) {
                    faseBadgeClass = "bg-teal-50 text-teal-800 border-teal-200";
                  } else if (item.fase?.includes("Comissão Mista")) {
                    faseBadgeClass = "bg-purple-50 text-purple-800 border-purple-200";
                  } else if (item.fase?.includes("Sanção")) {
                    faseBadgeClass = "bg-emerald-50 text-emerald-800 border-emerald-200";
                  } else if (item.fase?.includes("Perda de Eficácia") || item.fase?.includes("Rejeição") || item.fase?.includes("Encerramento")) {
                    faseBadgeClass = "bg-rose-50 text-rose-800 border-rose-200";
                  }

                  return (
                    <tr 
                      key={item.id} 
                      className={`hover:bg-slate-50/80 transition-colors ${foiModificado ? 'bg-amber-50/30' : ''}`}
                    >
                      {/* Código */}
                      <td className="py-3 px-3 text-center font-mono text-[11px] font-bold text-slate-600 bg-slate-50/50">
                        {item.codigo || '-'}
                      </td>

                      {/* Sigla */}
                      <td className="py-3 px-3 font-mono text-[11px] font-bold text-[#003366]">
                        {item.sigla ? (
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">
                            {item.sigla}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Descrição Oficial na API */}
                      <td className="py-3 px-4">
                        <div 
                          className="font-bold text-slate-900 text-xs leading-snug cursor-help"
                          title={`Descrição Oficial completa: ${item.termoApiOficial}`}
                        >
                          {item.termoApiOficial}
                        </div>
                      </td>

                      {/* Fase / Rito */}
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-semibold border ${faseBadgeClass}`}>
                          {item.fase}
                        </span>
                      </td>

                      {/* Forma Curta Editável pelo Usuário */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <input
                            id={`input-termo-curto-${item.id}`}
                            type="text"
                            value={valorAtual}
                            onChange={(e) => handleAlterarTermoCurto(item.id, e.target.value)}
                            placeholder={item.termoCurtoDefault}
                            className={`w-full px-3 py-1.5 text-xs font-bold rounded-xl border focus:outline-none focus:ring-2 transition shadow-2xs ${
                              foiModificado 
                                ? 'bg-amber-50 border-amber-300 text-amber-900 focus:ring-amber-500' 
                                : 'bg-white border-slate-300 text-slate-800 focus:ring-[#003366]'
                            }`}
                          />
                          {foiModificado && (
                            <div className="text-[10px] text-amber-700 font-semibold flex items-center gap-1">
                              <span>Padrão do sistema: <em>"{item.termoCurtoDefault}"</em></span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Pré-visualização do Badge com Tooltip do Título Completo */}
                      <td className="py-3 px-4 text-center align-middle">
                        {renderBadgePreview(item.corTipo, valorAtual, item.termoApiOficial)}
                      </td>

                      {/* Ações (Restaurar individual) */}
                      <td className="py-3 px-3 text-center align-middle">
                        {foiModificado ? (
                          <button
                            id={`btn-reset-item-${item.id}`}
                            onClick={() => handleResetarItem(item)}
                            className="p-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold transition cursor-pointer"
                            title="Restaurar padrão desta linha"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium">Padrão</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Tabela com Paginação */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            <span>Exibindo <strong>{itensExibidos.length}</strong> de <strong>{itensFiltrados.length}</strong> situações ativas ({LISTA_STATUS_BASE_API.length} no total)</span>
          </div>

          {totalPaginas > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPaginaAtual(prev => Math.max(1, prev - 1))}
                disabled={paginaCorrigida === 1}
                className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-2 text-[11px] font-bold text-slate-700">
                Página {paginaCorrigida} de {totalPaginas}
              </span>

              <button
                onClick={() => setPaginaAtual(prev => Math.min(totalPaginas, prev + 1))}
                disabled={paginaCorrigida === totalPaginas}
                className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Próxima página"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={handleSalvarTudo}
              className="px-4 py-2 bg-[#003366] hover:bg-[#002244] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Save className="w-3.5 h-3.5 text-emerald-300" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
