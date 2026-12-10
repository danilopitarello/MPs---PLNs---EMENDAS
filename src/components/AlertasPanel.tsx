import React, { useState, useMemo } from 'react';
import { 
  AlertTriangle, 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  Filter, 
  ExternalLink, 
  Search, 
  AlertCircle, 
  FileText, 
  Calendar, 
  Layers, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw,
  Flag,
  Landmark,
  Trash2,
  AlertOctagon
} from 'lucide-react';
import { MedidaProvisoria, ErroValidacaoLegislativa } from '../types';
import { InconsistenciaEmenda } from '../utils/emendasValidadorConsistencia';
import { InconsistenciaMp } from '../utils/mpValidadorConsistencia';

export interface AlertaItem {
  id: string;
  mpId: string;
  mpNumero: string;
  mpAno: number;
  ementa: string;
  erro: ErroValidacaoLegislativa;
  dataHora: string;
  severidade: 'alta' | 'media' | 'baixa';
}

interface AlertasPanelProps {
  mps: MedidaProvisoria[];
  alertasEmendas?: InconsistenciaEmenda[];
  inconsistenciasEmendas?: InconsistenciaEmenda[];
  alertasMpsInconsistencia?: InconsistenciaMp[];
  inconsistenciasMps?: InconsistenciaMp[];
  moduloAtivo?: 'TODOS' | 'EMENDAS' | 'MPS';
  onSelectMp?: (mp: MedidaProvisoria) => void;
  onRefreshValidation?: () => void;
  onLimparAlertasEmendas?: () => void;
  onLimparAlertasMps?: () => void;
}

export const AlertasPanel: React.FC<AlertasPanelProps> = ({
  mps,
  alertasEmendas = [],
  inconsistenciasEmendas,
  alertasMpsInconsistencia,
  inconsistenciasMps,
  moduloAtivo = 'TODOS',
  onSelectMp,
  onRefreshValidation,
  onLimparAlertasEmendas,
  onLimparAlertasMps,
}) => {
  const [busca, setBusca] = useState('');
  const [filtroModulo, setFiltroModulo] = useState<'TODOS' | 'EMENDAS' | 'MPS'>(moduloAtivo);
  const [filtroRegra, setFiltroRegra] = useState<string>('todas');
  const [filtroAno, setFiltroAno] = useState<string>('todos');
  const [expandidoId, setExpandidoId] = useState<string | null>(null);

  // Lista consolidada de inconsistências de emendas e MPs
  const emendasListaEfetiva = useMemo(() => {
    return inconsistenciasEmendas && inconsistenciasEmendas.length > 0 ? inconsistenciasEmendas : alertasEmendas;
  }, [inconsistenciasEmendas, alertasEmendas]);

  const mpsInconsistenciasEfetiva = useMemo(() => {
    return inconsistenciasMps && inconsistenciasMps.length > 0 ? inconsistenciasMps : (alertasMpsInconsistencia || []);
  }, [inconsistenciasMps, alertasMpsInconsistencia]);

  // Alertas de MPs
  const alertasMps = useMemo<AlertaItem[]>(() => {
    const lista: AlertaItem[] = [];

    mps.forEach((mp) => {
      if (mp.errosValidacaoLegislativa && mp.errosValidacaoLegislativa.length > 0) {
        mp.errosValidacaoLegislativa.forEach((err, idx) => {
          let severidade: 'alta' | 'media' | 'baixa' = 'media';
          if (err.regra.includes('SEM_EFICACIA') || err.regra.includes('TRAMITANDO_DECISAO') || err.regra.includes('CONVERSAO')) {
            severidade = 'alta';
          }

          lista.push({
            id: `${mp.id}-err-${idx}-${err.regra}`,
            mpId: mp.id,
            mpNumero: mp.numero,
            mpAno: mp.ano,
            ementa: mp.ementa,
            erro: err,
            dataHora: err.dataHora || new Date().toISOString(),
            severidade,
          });
        });
      }

      if (mp.auditoriaSenado && mp.auditoriaSenado.length > 0) {
        mp.auditoriaSenado.forEach((audit) => {
          if (audit.errosValidacao && audit.errosValidacao.length > 0) {
            audit.errosValidacao.forEach((err, idx) => {
              const jaExiste = lista.some(
                (item) => item.mpId === mp.id && item.erro.regra === err.regra
              );
              if (!jaExiste) {
                let severidade: 'alta' | 'media' | 'baixa' = 'media';
                if (err.regra.includes('SEM_EFICACIA') || err.regra.includes('TRAMITANDO_DECISAO') || err.regra.includes('CONVERSAO')) {
                  severidade = 'alta';
                }

                lista.push({
                  id: `${mp.id}-audit-${idx}-${err.regra}`,
                  mpId: mp.id,
                  mpNumero: mp.numero,
                  mpAno: mp.ano,
                  ementa: mp.ementa,
                  erro: err,
                  dataHora: err.dataHora || audit.timestamp || new Date().toISOString(),
                  severidade,
                });
              }
            });
          }
        });
      }
    });

    return lista.sort((a, b) => (b.severidade === 'alta' ? 1 : -1));
  }, [mps]);

  // Filtragem das inconsistências críticas de MPs (Execução Orçamentária / Senado)
  const mpsInconsistenciasFiltrados = useMemo(() => {
    if (filtroModulo === 'EMENDAS') return [];
    return mpsInconsistenciasEfetiva.filter((inc) => {
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const tituloMatch = inc.titulo.toLowerCase().includes(termo);
        const descMatch = inc.descricao.toLowerCase().includes(termo);
        const regraMatch = inc.regra.toLowerCase().includes(termo);
        if (!tituloMatch && !descMatch && !regraMatch) return false;
      }
      return true;
    });
  }, [mpsInconsistenciasEfetiva, filtroModulo, busca]);

  const totalGeralAlertas = alertasMps.length + emendasListaEfetiva.length + mpsInconsistenciasEfetiva.length;
  const totalCriticos = emendasListaEfetiva.length + mpsInconsistenciasEfetiva.length + alertasMps.filter(a => a.severidade === 'alta').length;

  // Filtragem dos alertas de Emendas
  const alertasEmendasFiltrados = useMemo(() => {
    if (filtroModulo === 'MPS') return [];
    return emendasListaEfetiva.filter((inc) => {
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const tituloMatch = inc.titulo.toLowerCase().includes(termo);
        const descMatch = inc.descricao.toLowerCase().includes(termo);
        const regraMatch = inc.regra.toLowerCase().includes(termo);
        if (!tituloMatch && !descMatch && !regraMatch) return false;
      }
      return true;
    });
  }, [emendasListaEfetiva, filtroModulo, busca]);

  // Filtragem dos alertas de MPs
  const alertasMpsFiltrados = useMemo(() => {
    if (filtroModulo === 'EMENDAS') return [];
    return alertasMps.filter((a) => {
      if (filtroRegra !== 'todas' && a.erro.regra !== filtroRegra) {
        return false;
      }
      if (filtroAno !== 'todos' && String(a.mpAno) !== filtroAno) {
        return false;
      }
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const numMatch = a.mpNumero.toLowerCase().includes(termo);
        const ementaMatch = a.ementa?.toLowerCase().includes(termo);
        const descMatch = a.erro.descricao.toLowerCase().includes(termo);
        const regraMatch = a.erro.regra.toLowerCase().includes(termo);
        if (!numMatch && !ementaMatch && !descMatch && !regraMatch) {
          return false;
        }
      }
      return true;
    });
  }, [alertasMps, filtroModulo, filtroRegra, filtroAno, busca]);

  const toggleExpandir = (id: string) => {
    setExpandidoId((prev) => (prev === id ? null : id));
  };

  // Regras de MPs para o select
  const regrasDisponiveis = useMemo(() => {
    const setRegras = new Set<string>();
    alertasMps.forEach((a) => setRegras.add(a.erro.regra));
    return Array.from(setRegras);
  }, [alertasMps]);

  // Anos de MPs
  const anosDisponiveis = useMemo(() => {
    const setAnos = new Set<number>();
    mps.forEach((m) => setAnos.add(m.ano));
    return Array.from(setAnos).sort((a, b) => b - a);
  }, [mps]);

  const totalExibido = alertasEmendasFiltrados.length + mpsInconsistenciasFiltrados.length + alertasMpsFiltrados.length;

  return (
    <div id="painel-alertas-validacao" className="space-y-6 animate-fade-in">
      
      {/* Header com resumo */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`p-2.5 rounded-xl mt-0.5 shrink-0 ${
              totalCriticos > 0 
                ? "bg-rose-100 text-rose-700 border border-rose-200" 
                : "bg-emerald-100 text-emerald-700 border border-emerald-200"
            }`}>
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-slate-800 tracking-tight">
                  Central de Alertas & Validações de Integridade
                </h2>
                {totalGeralAlertas > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-200">
                    <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse"></span>
                    {totalGeralAlertas} {totalGeralAlertas === 1 ? 'alerta ativo' : 'alertas ativos'}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Base 100% íntegra
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 mt-1 max-w-3xl">
                Auditoria contínua e pré-validação de consistência orçamentária (LOA) e constitucional (Senado Federal, Câmara dos Deputados). Dados com inconsistências críticas são bloqueados preventivamente antes da exibição.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start md:self-auto flex-wrap">
            {emendasListaEfetiva.length > 0 && onLimparAlertasEmendas && (
              <button
                id="btn-limpar-alertas-emendas"
                onClick={onLimparAlertasEmendas}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold text-xs rounded-xl transition-colors border border-slate-200 shrink-0 cursor-pointer"
                title="Limpar alertas resolvidos de emendas"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar Alertas de Emendas
              </button>
            )}

            {mpsInconsistenciasEfetiva.length > 0 && onLimparAlertasMps && (
              <button
                id="btn-limpar-alertas-mps"
                onClick={onLimparAlertasMps}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-900 font-bold text-xs rounded-xl transition-colors border border-slate-200 shrink-0 cursor-pointer"
                title="Limpar alertas resolvidos de MPs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar Inconsistências MPs
              </button>
            )}

            {onRefreshValidation && (
              <button
                id="btn-revalidar-alertas"
                onClick={onRefreshValidation}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#003366] hover:bg-[#002244] text-white font-bold text-xs rounded-xl transition-colors shadow-xs shrink-0 cursor-pointer"
                title="Executar novamente as regras de validação"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Revalidar Dados
              </button>
            )}
          </div>
        </div>

        {/* Indicadores rápidos de severidade */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-600 font-medium">Total de Inconsistências:</span>
            <span className="text-sm font-bold text-slate-800">{totalGeralAlertas}</span>
          </div>

          <div className="bg-rose-50/70 rounded-xl p-3 border border-rose-200 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
              <span className="text-xs text-rose-800 font-bold">Erros em Emendas:</span>
            </div>
            <span className="text-sm font-black text-rose-900">{emendasListaEfetiva.length}</span>
          </div>

          <div className="bg-amber-50/70 rounded-xl p-3 border border-amber-200 flex items-center justify-between">
            <span className="text-xs text-amber-800 font-medium">Alertas de MPs:</span>
            <span className="text-sm font-bold text-amber-900">{alertasMps.length + mpsInconsistenciasEfetiva.length}</span>
          </div>

          <div className="bg-red-900/10 rounded-xl p-3 border border-red-800/30 flex items-center justify-between">
            <span className="text-xs text-red-900 font-black">Erros Críticos:</span>
            <span className="text-sm font-black text-red-950">{totalCriticos}</span>
          </div>
        </div>
      </div>

      {/* Seletor de Módulo e Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        
        {/* Abas por Módulo */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 flex-wrap">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Layers className="w-3 h-3" /> Módulo:
          </span>

          <button
            id="tab-alertas-todos"
            type="button"
            onClick={() => setFiltroModulo('TODOS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              filtroModulo === 'TODOS'
                ? 'bg-[#003366] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todos os Módulos ({totalGeralAlertas})
          </button>

          <button
            id="tab-alertas-emendas"
            type="button"
            onClick={() => setFiltroModulo('EMENDAS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filtroModulo === 'EMENDAS'
                ? 'bg-rose-700 text-white shadow-xs'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <Flag className="w-3 h-3 fill-current" />
            Emendas Orçamentárias ({emendasListaEfetiva.length})
            {emendasListaEfetiva.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
            )}
          </button>

          <button
            id="tab-alertas-mps"
            type="button"
            onClick={() => setFiltroModulo('MPS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filtroModulo === 'MPS'
                ? 'bg-[#003366] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Landmark className="w-3 h-3" />
            Medidas Provisórias ({alertasMps.length + mpsInconsistenciasEfetiva.length})
            {mpsInconsistenciasEfetiva.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-red-900 animate-pulse"></span>
            )}
          </button>
        </div>

        {/* Linha de Busca e Filtros Complementares */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Busca textual */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
            <input
              id="input-busca-alertas"
              type="text"
              placeholder="Buscar por descrição, regra, título ou valores divergentes..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all text-slate-700"
            />
          </div>

          {/* Filtro por Regra de MP (quando aplicável) */}
          {filtroModulo !== 'EMENDAS' && regrasDisponiveis.length > 0 && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                id="select-filtro-regra-alertas"
                value={filtroRegra}
                onChange={(e) => setFiltroRegra(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer w-full sm:w-auto"
              >
                <option value="todas">Todas as Regras de MPs ({alertasMps.length})</option>
                {regrasDisponiveis.map((regra) => (
                  <option key={regra} value={regra}>
                    {regra} ({alertasMps.filter((a) => a.erro.regra === regra).length})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Filtro por Ano */}
          {filtroModulo !== 'EMENDAS' && anosDisponiveis.length > 0 && (
            <div className="w-full sm:w-auto">
              <select
                id="select-filtro-ano-alertas"
                value={filtroAno}
                onChange={(e) => setFiltroAno(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer w-full sm:w-auto"
              >
                <option value="todos">Todos os Anos</option>
                {anosDisponiveis.map((ano) => (
                  <option key={ano} value={String(ano)}>
                    Ano {ano}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Seção 1: Alertas de Erro de Consistência das Emendas Orçamentárias */}
      {alertasEmendasFiltrados.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-rose-900 font-black text-sm uppercase tracking-wide">
              <Flag className="w-4 h-4 text-rose-600 fill-rose-600" />
              <span>Erros Críticos de Consistência Orçamentária • Módulo de Emendas</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-bold">
                {alertasEmendasFiltrados.length}
              </span>
            </div>
            <span className="text-xs text-rose-700 font-semibold hidden sm:inline">
              Dados bloqueados preventivamente antes da apresentação
            </span>
          </div>

          <div className="space-y-3">
            {alertasEmendasFiltrados.map((inc) => {
              const isExpandido = expandidoId === inc.id;

              return (
                <div
                  key={inc.id}
                  id={`card-inconsistencia-emenda-${inc.id}`}
                  className="bg-white rounded-2xl border-2 border-rose-400 hover:border-rose-500 transition-all duration-200 shadow-sm overflow-hidden"
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-rose-50/40">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-rose-600 text-white shadow-xs shrink-0 mt-0.5">
                        <AlertOctagon className="w-5 h-5" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-rose-700 text-white shadow-2xs">
                            ERRO CRÍTICO
                          </span>
                          <span className="font-extrabold text-sm text-rose-950">
                            {inc.titulo}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800">
                            {inc.regra}
                          </span>
                          <span className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {inc.dataHora ? new Date(inc.dataHora).toLocaleString('pt-BR') : 'Agora'}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-slate-700 leading-relaxed pt-1">
                          {inc.descricao}
                        </p>

                        <div className="flex items-center gap-2 pt-1 text-[11px] text-rose-700 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                          <span>Ação: Exibição vetada • Retorno à tela inicial • Flag vermelha erguida no grid</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                      <button
                        id={`btn-toggle-detalhes-emenda-${inc.id}`}
                        onClick={() => toggleExpandir(inc.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white hover:bg-rose-50 text-rose-800 rounded-xl transition border border-rose-300 cursor-pointer shadow-2xs"
                      >
                        <span>{isExpandido ? 'Ocultar' : 'Auditoria Técnica'}</span>
                        {isExpandido ? (
                          <ChevronUp className="w-3.5 h-3.5 text-rose-600" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-rose-600" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Painel de Auditoria Técnica das Inconsistências de Emendas */}
                  {isExpandido && (
                    <div className="p-4 border-t border-rose-200 bg-white space-y-3 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-bold text-slate-500 uppercase block mb-1">
                            Valores Aferidos na Resposta
                          </span>
                          <div className="text-slate-800 font-mono text-xs">
                            <strong>Valor Encontrado:</strong>{" "}
                            <span className="font-bold text-rose-700">{String(inc.valorEncontrado || 'Não informado / 0')}</span>
                          </div>
                          {inc.valorEsperado && (
                            <div className="text-slate-700 font-mono text-xs mt-1">
                              <strong>Regra / Esperado:</strong>{" "}
                              <span className="font-bold text-emerald-700">{String(inc.valorEsperado)}</span>
                            </div>
                          )}
                          {inc.diferenca !== undefined && (
                            <div className="text-slate-700 font-mono text-xs mt-1">
                              <strong>Divergência Calculada:</strong>{" "}
                              <span className="font-bold text-red-900">R$ {Number(inc.diferenca).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            </div>
                          )}
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-bold text-slate-500 uppercase block mb-1">
                            Enquadramento Legal & Resguardo
                          </span>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            Art. 166 da Constituição Federal de 1988 e Art. 59 da Lei 4.320/64. O sistema rejeita e bloqueia a renderização de dados que contenham dotações zeradas, desequilíbrio aritmético ou empenhos que superem a autorização legislativa.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Seção Crítica: Inconsistências de Dados das Medidas Provisórias (Execução Orçamentária / Senado) */}
      {mpsInconsistenciasFiltrados.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-red-950 font-black text-sm uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4 text-red-900" />
              <span>Erros Críticos de Consistência Orçamentária • Medidas Provisórias</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-900 text-white font-bold">
                {mpsInconsistenciasFiltrados.length}
              </span>
            </div>
            <span className="text-xs text-red-900 font-semibold hidden sm:inline">
              Grid Bloqueado • Regra Sagrada: Nenhuma divergência tolerada
            </span>
          </div>

          <div className="space-y-3">
            {mpsInconsistenciasFiltrados.map((inc) => {
              const isExpandido = expandidoId === inc.id;

              return (
                <div
                  key={inc.id}
                  id={`card-inconsistencia-mp-${inc.id}`}
                  className="bg-white rounded-2xl border-2 border-red-800 hover:border-red-900 transition-all duration-200 shadow-sm overflow-hidden"
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-red-50/40">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-red-900 text-white shadow-xs shrink-0 mt-0.5">
                        <AlertOctagon className="w-5 h-5" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-red-900 text-white shadow-2xs">
                            ERRO CRÍTICO
                          </span>
                          <span className="font-extrabold text-sm text-red-950">
                            {inc.titulo}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-red-200 text-red-900">
                            {inc.regra}
                          </span>
                          <span className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {inc.dataHora ? new Date(inc.dataHora).toLocaleString('pt-BR') : 'Agora'}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-slate-700 leading-relaxed pt-1">
                          {inc.descricao}
                        </p>

                        <div className="flex items-center gap-2 pt-1 text-[11px] text-red-900 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-900"></span>
                          <span>Ação: Apresentação Vetada • Bloqueio no Grid • Flag Vermelha Erguida</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                      <button
                        id={`btn-toggle-detalhes-mp-${inc.id}`}
                        onClick={() => toggleExpandir(inc.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white hover:bg-red-50 text-red-900 rounded-xl transition border border-red-300 cursor-pointer shadow-2xs"
                      >
                        <span>{isExpandido ? 'Ocultar' : 'Auditoria Técnica'}</span>
                        {isExpandido ? (
                          <ChevronUp className="w-3.5 h-3.5 text-red-900" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-red-900" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Painel de Auditoria Técnica das Inconsistências de MPs */}
                  {isExpandido && (
                    <div className="p-4 border-t border-red-200 bg-white space-y-3 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-bold text-slate-500 uppercase block mb-1">
                            Valores Aferidos na Resposta
                          </span>
                          <div className="text-slate-800 font-mono text-xs">
                            <strong>Valor Encontrado:</strong>{" "}
                            <span className="font-bold text-red-900">{String(inc.valorEncontrado || 'Não informado / 0')}</span>
                          </div>
                          {inc.valorEsperado && (
                            <div className="text-slate-700 font-mono text-xs mt-1">
                              <strong>Regra / Esperado:</strong>{" "}
                              <span className="font-bold text-emerald-700">{String(inc.valorEsperado)}</span>
                            </div>
                          )}
                          {inc.diferenca !== undefined && (
                            <div className="text-slate-700 font-mono text-xs mt-1">
                              <strong>Divergência Calculada:</strong>{" "}
                              <span className="font-bold text-red-900">R$ {Number(inc.diferenca).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            </div>
                          )}
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-bold text-slate-500 uppercase block mb-1">
                            Regra Sagrada & Conformidade Orçamentária
                          </span>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            Art. 62 e Art. 167 da CF/88 e Lei 4.320/64. O aplicativo proíbe veementemente qualquer dado desatualizado, inventado, simulado ou discrepante com as bases oficiais do Orçamento e do Senado Federal.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Seção 2: Alertas de Medidas Provisórias */}
      {alertasMpsFiltrados.length > 0 && (
        <div className="space-y-3">
          {alertasEmendasFiltrados.length > 0 && (
            <div className="flex items-center gap-2 text-slate-700 font-black text-sm uppercase tracking-wide pt-4 border-t border-slate-200">
              <Landmark className="w-4 h-4 text-[#003366]" />
              <span>Validações Legislativas • Medidas Provisórias</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-800 font-bold">
                {alertasMpsFiltrados.length}
              </span>
            </div>
          )}

          <div className="space-y-3">
            {alertasMpsFiltrados.map((alerta) => {
              const isExpandido = expandidoId === alerta.id;
              const mpCompleta = mps.find((m) => m.id === alerta.mpId);

              return (
                <div
                  key={alerta.id}
                  id={`card-alerta-${alerta.id}`}
                  className={`bg-white rounded-2xl border transition-all duration-200 shadow-xs ${
                    alerta.severidade === 'alta'
                      ? 'border-rose-200 hover:border-rose-300'
                      : 'border-amber-200 hover:border-amber-300'
                  }`}
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                          alerta.severidade === 'alta'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">
                            MPV {alerta.mpNumero}/{alerta.mpAno}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                              alerta.severidade === 'alta'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {alerta.erro.regra}
                          </span>
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {alerta.dataHora
                              ? new Date(alerta.dataHora).toLocaleString('pt-BR')
                              : 'Registro da sincronização'}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-slate-800 mt-1.5 leading-relaxed">
                          {alerta.erro.descricao}
                        </p>

                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                          <span className="font-medium text-slate-600">Ementa:</span> {alerta.ementa}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                      {mpCompleta && onSelectMp && (
                        <button
                          id={`btn-ver-mp-${alerta.mpNumero}-${alerta.mpAno}`}
                          onClick={() => onSelectMp(mpCompleta)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors border border-blue-200 cursor-pointer"
                          title="Ver detalhes da MP na tabela"
                        >
                          <FileText className="w-3 h-3" />
                          Ver MP
                        </button>
                      )}

                      <button
                        id={`btn-toggle-detalhes-${alerta.id}`}
                        onClick={() => toggleExpandir(alerta.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg transition-colors border border-slate-200 cursor-pointer"
                      >
                        <span>{isExpandido ? 'Ocultar' : 'Detalhes Técnicos'}</span>
                        {isExpandido ? (
                          <ChevronUp className="w-3 h-3 text-slate-500" />
                        ) : (
                          <ChevronDown className="w-3 h-3 text-slate-500" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpandido && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl text-xs space-y-2.5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-semibold text-slate-500 block mb-1">
                            Campo Auditado & Endpoint:
                          </span>
                          <div className="text-slate-800 font-mono text-[11px] break-all">
                            <strong>Campo:</strong> {alerta.erro.campo || 'N/A'}
                          </div>
                          <div className="text-slate-600 font-mono text-[10.5px] mt-0.5 break-all">
                            <strong>Endpoint:</strong> {alerta.erro.endpoint || 'API Senado Federal'}
                          </div>
                        </div>

                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10.5px] font-semibold text-slate-500 block mb-1">
                            Valores Divergentes no Retorno da API:
                          </span>
                          <pre className="text-[10.5px] font-mono text-slate-700 overflow-x-auto bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                            {JSON.stringify(alerta.erro.valores || {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Caso sem nenhum alerta */}
      {totalExibido === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 border border-emerald-100">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            {totalGeralAlertas === 0
              ? 'Nenhuma inconsistência detectada'
              : 'Nenhum alerta encontrado com os filtros selecionados'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {totalGeralAlertas === 0
              ? 'Todas as consultas às APIs oficiais passaram com sucesso nas verificações rigorosas de consistência e conformidade legal.'
              : 'Tente alterar os termos de busca ou selecionar outro módulo no seletor acima.'}
          </p>
        </div>
      )}
    </div>
  );
};
