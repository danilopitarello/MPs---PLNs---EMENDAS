import React, { useState, useEffect, useMemo } from 'react';
import { 
  Network, 
  RefreshCw, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Filter, 
  Download, 
  Clock, 
  Copy, 
  Check, 
  Zap, 
  X,
  Server,
  Database,
  Activity
} from 'lucide-react';
import { obterUsuarioLogado, isUsuarioAdministrador } from '../utils/googleAuthUtils';

export interface LogRequisicaoApi {
  id: string;
  timestamp: string;
  timestampFormatado?: string;
  servico: 'SIOP_SOF' | 'SENADO_DADOS_ABERTOS' | 'CAMARA_DADOS_ABERTOS' | 'CGU_TRANSPARENCIA' | 'TRANSFEREGOV_BR' | 'GEMINI_IA' | 'OUTRO' | string;
  nomeServico?: string;
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'DOWNLOAD';
  url: string;
  status: number | string;
  sucesso: boolean;
  duracaoMs: number;
  tamanhoBytes?: number;
  tamanhoFormatado?: string;
  origem?: string;
  detalhes?: {
    totalRegistros?: number;
    mensagem?: string;
    parametros?: Record<string, any>;
    responsePreview?: any;
  };
  erro?: string;
}

interface MetricasApis {
  totalRequisicoes: number;
  totalSucesso: number;
  totalErros: number;
  tempoMedioMs: number;
  taxaSucesso: number;
  bytesTransferidos: number;
}

export interface ApiLogsModalProps {
  aberto: boolean;
  onFechar: () => void;
  onAbrirDiagnostico?: () => void;
}

const SERVICOS_NOMES: Record<string, { label: string; corBadge: string }> = {
  SIOP_SOF: { 
    label: 'SIOP / SOF', 
    corBadge: 'text-amber-800 bg-amber-50 border-amber-300' 
  },
  SENADO_DADOS_ABERTOS: { 
    label: 'Senado Federal', 
    corBadge: 'text-blue-800 bg-blue-50 border-blue-300' 
  },
  SENADO_FEDERAL: { 
    label: 'Senado Federal', 
    corBadge: 'text-blue-800 bg-blue-50 border-blue-300' 
  },
  CAMARA_DADOS_ABERTOS: { 
    label: 'Câmara dos Deputados', 
    corBadge: 'text-emerald-800 bg-emerald-50 border-emerald-300' 
  },
  CAMARA_DEPUTADOS: { 
    label: 'Câmara dos Deputados', 
    corBadge: 'text-emerald-800 bg-emerald-50 border-emerald-300' 
  },
  CGU_TRANSPARENCIA: { 
    label: 'Portal da Transparência / CGU', 
    corBadge: 'text-cyan-800 bg-cyan-50 border-cyan-300' 
  },
  TRANSFEREGOV_BR: { 
    label: 'Transferegov.br', 
    corBadge: 'text-purple-800 bg-purple-50 border-purple-300' 
  },
  TRANSFEREGOV: { 
    label: 'Transferegov.br', 
    corBadge: 'text-purple-800 bg-purple-50 border-purple-300' 
  },
  TESOURO_SIAFI: { 
    label: 'Tesouro / SIAFI', 
    corBadge: 'text-indigo-800 bg-indigo-50 border-indigo-300' 
  },
  GEMINI_IA: { 
    label: 'Gemini AI', 
    corBadge: 'text-slate-800 bg-slate-100 border-slate-300' 
  },
  OUTRO: { 
    label: 'Base Externa', 
    corBadge: 'text-slate-700 bg-slate-100 border-slate-300' 
  }
};

function formatarDataHora(dataIso?: string, formatado?: string): string {
  if (formatado) return formatado;
  if (!dataIso) return '-';
  try {
    const d = new Date(dataIso);
    if (isNaN(d.getTime())) return dataIso;
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const ano = d.getFullYear();
    const hora = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const seg = String(d.getSeconds()).padStart(2, '0');
    return `${dia}/${mes}/${ano} ${hora}:${min}:${seg}`;
  } catch {
    return dataIso;
  }
}

export const ApiLogsModal: React.FC<ApiLogsModalProps> = ({ aberto, onFechar, onAbrirDiagnostico }) => {
  const [logs, setLogs] = useState<LogRequisicaoApi[]>([]);
  const [metricas, setMetricas] = useState<MetricasApis | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [filtroServico, setFiltroServico] = useState<string>('TODOS');
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [termoBusca, setTermoBusca] = useState('');
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const carregarLogs = async () => {
    setCarregando(true);
    try {
      const res = await fetch('/api/apis/logs?limite=200');
      const data = await res.json();
      if (data.sucesso) {
        setLogs(data.logs || []);
        setMetricas(data.metricas || null);
      }
    } catch (err) {
      console.error('Falha ao carregar registros de integrações:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (aberto) {
      carregarLogs();
    }
  }, [aberto]);

  const handleTestarConexoes = async () => {
    setTestando(true);
    setMensagemSucesso(null);
    try {
      const res = await fetch('/api/apis/testar-todas', { method: 'POST' });
      const data = await res.json();
      if (data.sucesso) {
        setLogs(data.logs || []);
        setMetricas(data.metricas || null);
        setMensagemSucesso('As conexões com as bases oficiais foram verificadas em tempo real.');
        setTimeout(() => setMensagemSucesso(null), 4000);
      }
    } catch (err: any) {
      console.error('Erro ao testar integrações:', err);
    } finally {
      setTestando(false);
    }
  };

  const handleLimparLogs = async () => {
    if (!window.confirm('Deseja limpar os registros de acesso a bases externas?')) {
      return;
    }
    setCarregando(true);
    try {
      const res = await fetch('/api/apis/logs', { method: 'DELETE' });
      const data = await res.json();
      if (data.sucesso) {
        setLogs(data.logs || []);
        setMetricas(data.metricas || null);
        setMensagemSucesso('Registros de integrações reiniciados com êxito.');
        setTimeout(() => setMensagemSucesso(null), 3000);
      }
    } catch (err) {
      console.error('Erro ao limpar logs:', err);
    } finally {
      setCarregando(false);
    }
  };

  const handleCopiarUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2000);
  };

  const handleExportarJson = () => {
    const jsonStr = JSON.stringify({ metricas, logs }, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registros-integracoes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Filtragem dos logs
  const logsFiltrados = useMemo(() => {
    return logs.filter(log => {
      if (filtroServico !== 'TODOS') {
        const srvPadronizado = log.servico.toUpperCase();
        if (filtroServico === 'SENADO' && !srvPadronizado.includes('SENADO')) return false;
        if (filtroServico === 'CAMARA' && !srvPadronizado.includes('CAMARA')) return false;
        if (filtroServico === 'CGU' && !srvPadronizado.includes('CGU')) return false;
        if (filtroServico === 'SIOP' && !srvPadronizado.includes('SIOP')) return false;
        if (filtroServico === 'TRANSFEREGOV' && !srvPadronizado.includes('TRANSFEREGOV')) return false;
      }

      if (filtroStatus === 'SUCESSO' && !log.sucesso) return false;
      if (filtroStatus === 'ERRO' && log.sucesso) return false;

      if (termoBusca.trim()) {
        const t = termoBusca.toLowerCase();
        const naUrl = log.url.toLowerCase().includes(t);
        const noServico = (log.nomeServico || log.servico).toLowerCase().includes(t);
        const naOrigem = (log.origem || '').toLowerCase().includes(t);
        const noMsg = (log.detalhes?.mensagem || '').toLowerCase().includes(t);
        const noStatus = String(log.status).includes(t);
        if (!naUrl && !noServico && !naOrigem && !noMsg && !noStatus) return false;
      }

      return true;
    });
  }, [logs, filtroServico, filtroStatus, termoBusca]);

  if (!aberto) return null;

  return (
    <div 
      id="modal-integracoes-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        id="modal-integracoes-container"
        className="w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="py-3 px-4 sm:px-6 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shadow-inner text-amber-300">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base tracking-tight text-white">
                  Integrações com Bases Externas
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Monitor Ativo
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Registros de acesso e comunicação com as bases públicas de dados (Senado, Câmara, Transparência, SIOP e Transferegov)
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-integracoes"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar"
            aria-label="Fechar janela de integrações"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notificação Temporária de Ação */}
        {mensagemSucesso && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-900 font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{mensagemSucesso}</span>
          </div>
        )}

        {/* Barra de Filtros e Ações */}
        <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Campo de Busca */}
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Filtrar por URL, base, status ou registros..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366] text-slate-700 placeholder:text-slate-400"
              />
              {termoBusca && (
                <button
                  onClick={() => setTermoBusca('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  ×
                </button>
              )}
            </div>

            {/* Ações: Testar Integrações, Atualizar, Exportar, Limpar */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                id="btn-testar-integracoes"
                onClick={handleTestarConexoes}
                disabled={testando || carregando}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                title="Executar requisição de teste para as bases de dados públicas oficiais"
              >
                {testando ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-300" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>{testando ? 'Testando...' : 'Testar Integrações'}</span>
              </button>

              {onAbrirDiagnostico && isUsuarioAdministrador(obterUsuarioLogado()) && (
                <button
                  id="btn-abrir-diagnostico-de-conectividade"
                  onClick={() => {
                    onFechar();
                    onAbrirDiagnostico();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition shadow-xs cursor-pointer"
                  title="Abrir ferramenta de Diagnóstico de Conectividade das rotas /api/siop/consultar e /api/emendas/verificar-atualizacao"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Diagnóstico de Rotas</span>
                </button>
              )}

              <button
                id="btn-recarregar-logs"
                onClick={carregarLogs}
                disabled={carregando || testando}
                className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer"
                title="Atualizar registros"
              >
                <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} />
              </button>

              <button
                id="btn-exportar-logs"
                onClick={handleExportarJson}
                className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer"
                title="Exportar registros em formato JSON"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                id="btn-limpar-logs"
                onClick={handleLimparLogs}
                disabled={carregando || testando || logs.length === 0}
                className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
                title="Limpar registros"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filtros em Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" /> Base:
            </span>
            {[
              { id: 'TODOS', label: 'Todas as Bases' },
              { id: 'SENADO', label: 'Senado' },
              { id: 'CAMARA', label: 'Câmara' },
              { id: 'CGU', label: 'Transparência' },
              { id: 'SIOP', label: 'SIOP' },
              { id: 'TRANSFEREGOV', label: 'Transferegov' }
            ].map(srv => {
              const ativo = filtroServico === srv.id;
              return (
                <button
                  key={srv.id}
                  onClick={() => setFiltroServico(srv.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    ativo
                      ? 'bg-[#003366] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {srv.label}
                </button>
              );
            })}

            <div className="w-px h-4 bg-slate-300 mx-1 hidden sm:block" />

            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">Status:</span>
            {['TODOS', 'SUCESSO', 'ERRO'].map(st => {
              const ativo = filtroStatus === st;
              return (
                <button
                  key={st}
                  onClick={() => setFiltroStatus(st)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    ativo
                      ? 'bg-slate-800 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st === 'TODOS' ? 'Todos' : st === 'SUCESSO' ? 'Sucesso (2xx)' : 'Erros'}
                </button>
              );
            })}

            <span className="ml-auto text-[11px] text-slate-500 font-medium">
              {logsFiltrados.length} {logsFiltrados.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>
        </div>

        {/* Tabela de Registros de Acesso */}
        <div className="flex-1 overflow-auto bg-white">
          {carregando && logs.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-3 text-[#003366]" />
              <p className="text-sm font-medium">Carregando registros de integrações...</p>
            </div>
          ) : logsFiltrados.length === 0 ? (
            <div className="py-16 text-center text-slate-500 bg-slate-50/50 m-4 rounded-xl border border-dashed border-slate-200 p-6">
              <Server className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">Nenhum registro de integração encontrado.</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                As consultas a bases externas são executadas sob demanda durante pesquisas e sincronizações.
              </p>
              <button
                onClick={handleTestarConexoes}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#003366] text-white text-xs font-bold rounded-lg hover:bg-[#002244] transition cursor-pointer"
              >
                <Zap className="w-3 h-3 text-amber-300" />
                Testar Conexões com Bases Externas
              </button>
            </div>
          ) : (
            <div className="min-w-[800px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
                    <th className="py-2.5 px-3 whitespace-nowrap">Data / Hora</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Base Oficial</th>
                    <th className="py-2.5 px-2 text-center whitespace-nowrap">Método</th>
                    <th className="py-2.5 px-3">Recurso / Endpoint</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Latência</th>
                    <th className="py-2.5 px-3">Resultado / Informação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {logsFiltrados.map((log) => {
                    const srvConfig = SERVICOS_NOMES[log.servico] || SERVICOS_NOMES.OUTRO;
                    const nomeBase = log.nomeServico || srvConfig.label;
                    const copiado = copiadoId === log.id;
                    const statusNum = Number(log.status);
                    const isOk = log.sucesso || (statusNum >= 200 && statusNum < 400);

                    return (
                      <tr 
                        key={log.id} 
                        className="hover:bg-blue-50/40 transition-colors"
                      >
                        {/* Data / Hora */}
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                          {formatarDataHora(log.timestamp, log.timestampFormatado)}
                        </td>

                        {/* Base Oficial */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${srvConfig.corBadge}`}>
                            {nomeBase}
                          </span>
                        </td>

                        {/* Método */}
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                            log.metodo === 'GET' ? 'bg-blue-100 text-blue-800' :
                            log.metodo === 'POST' ? 'bg-amber-100 text-amber-800' :
                            log.metodo === 'DOWNLOAD' ? 'bg-purple-100 text-purple-800' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {log.metodo}
                          </span>
                        </td>

                        {/* Recurso / Endpoint */}
                        <td className="py-2.5 px-3 max-w-[280px]">
                          <div className="flex items-center gap-1.5 group">
                            <span 
                              className="font-mono text-[11px] text-slate-800 truncate block select-all" 
                              title={log.url}
                            >
                              {log.url}
                            </span>
                            <button
                              onClick={() => handleCopiarUrl(log.url, log.id)}
                              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 transition shrink-0 p-0.5"
                              title="Copiar URL"
                            >
                              {copiado ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          {log.origem && (
                            <span className="text-[10px] text-slate-600 block truncate">
                              Origem: {log.origem}
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                            isOk
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-50 text-rose-800 border border-rose-300'
                          }`}>
                            {isOk ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            ) : (
                              <XCircle className="w-3 h-3 text-rose-700" />
                            )}
                            <span>{log.status || (isOk ? 200 : 503)}</span>
                          </span>
                        </td>

                        {/* Latência */}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {log.duracaoMs} ms
                          </span>
                        </td>

                        {/* Resultado / Informações Relevantes */}
                        <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                          {log.detalhes?.totalRegistros !== undefined ? (
                            <span className="font-semibold text-slate-800">
                              {log.detalhes.totalRegistros.toLocaleString('pt-BR')} registros
                              {log.detalhes.mensagem ? ` • ${log.detalhes.mensagem}` : ''}
                            </span>
                          ) : log.detalhes?.mensagem ? (
                            <span className="truncate block max-w-xs" title={log.detalhes.mensagem}>
                              {log.detalhes.mensagem}
                            </span>
                          ) : log.erro ? (
                            <span className="text-rose-700 font-medium truncate block max-w-xs" title={log.erro}>
                              {log.erro}
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono text-[10px]">
                              {log.tamanhoFormatado || (log.tamanhoBytes ? `${(log.tamanhoBytes / 1024).toFixed(1)} KB` : 'Concluído')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex items-center justify-between shrink-0 text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <span>
              Total computado: <strong className="text-slate-800">{metricas?.totalRequisicoes ?? logs.length}</strong> chamadas
            </span>
            <span>
              Latência média: <strong className="text-slate-800">{metricas?.tempoMedioMs ?? 0} ms</strong>
            </span>
          </div>
          <button
            id="btn-fechar-modal-integracoes-footer"
            onClick={onFechar}
            className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
