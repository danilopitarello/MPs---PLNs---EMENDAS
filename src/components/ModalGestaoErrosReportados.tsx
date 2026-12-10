import React, { useState, useEffect, useMemo } from "react";
import { 
  X, 
  Search, 
  Download, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  FileSpreadsheet, 
  FileText, 
  Image as ImageIcon,
  RefreshCw,
  Eye,
  Filter,
  Check,
  RotateCcw,
  Loader2,
  Trash2,
  Tag,
  Flame
} from "lucide-react";
import { UsuarioGoogle } from "../utils/googleAuthUtils";
import { db } from "../lib/firebase";
import { collection, onSnapshot, doc, updateDoc } from "firebase/firestore";

export interface AnexoItem {
  nome: string;
  tipo: string;
  tamanhoBytes: number;
  conteudoBase64?: string;
}

export type PrioridadeErro = "Baixa" | "Média" | "Alta" | "Crítica";

export interface RelatoItem {
  id: string;
  dataHora: string;
  timestamp: number;
  autorNome: string;
  autorEmail: string;
  modulo: "MPS" | "EMENDAS" | "GERAL";
  titulo: string;
  descricao: string;
  prioridade?: PrioridadeErro;
  categoria?: string;
  anexos: AnexoItem[];
  status: "Pendente" | "Resolvido";
  resolvidoEm?: string;
  resolvidoPor?: string;
}

interface ModalGestaoErrosReportadosProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioAtual: UsuarioGoogle | null;
}

export const ModalGestaoErrosReportados: React.FC<ModalGestaoErrosReportadosProps> = ({
  aberto,
  onFechar,
  usuarioAtual
}) => {
  const [erros, setErros] = useState<RelatoItem[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [filtroStatus, setFiltroStatus] = useState<"TODOS" | "PENDENTE" | "RESOLVIDO">("TODOS");
  const [filtroModulo, setFiltroModulo] = useState<"TODOS" | "MPS" | "EMENDAS" | "GERAL">("TODOS");
  const [filtroPrioridade, setFiltroPrioridade] = useState<"TODAS" | "Crítica" | "Alta" | "Média" | "Baixa">("TODAS");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [busca, setBusca] = useState<string>("");
  const [relatoSelecionado, setRelatoSelecionado] = useState<RelatoItem | null>(null);
  const [atualizandoStatusId, setAtualizandoStatusId] = useState<string | null>(null);

  // Carrega relatos do servidor e ouve atualizações em tempo real no Firestore
  const carregarErrosServidor = async () => {
    try {
      setCarregando(true);
      const resp = await fetch("/api/erros/listar", {
        headers: {
          "x-usuario-email": usuarioAtual?.email || ""
        }
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json.sucesso && Array.isArray(json.erros)) {
          setErros(json.erros);
        }
      }
    } catch (e) {
      console.warn("Erro ao buscar erros no servidor:", e);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (!aberto) return;
    carregarErrosServidor();

    // Listener Firestore em tempo real
    let unsubscribe = () => {};
    try {
      const colRef = collection(db, "relatos_erros");
      unsubscribe = onSnapshot(colRef, () => {
        carregarErrosServidor();
      }, (err) => {
        console.warn("Firestore snapshot aviso:", err);
      });
    } catch (e) {
      console.warn("Aviso ao subscrever Firestore:", e);
    }

    return () => unsubscribe();
  }, [aberto, usuarioAtual?.email]);

  // Altera o status para 'Resolvido' ou 'Pendente'
  const handleAlterarStatus = async (item: RelatoItem, novoStatus: "Pendente" | "Resolvido") => {
    try {
      setAtualizandoStatusId(item.id);
      const resp = await fetch(`/api/erros/${item.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-usuario-email": usuarioAtual?.email || ""
        },
        body: JSON.stringify({
          novoStatus,
          solicitanteEmail: usuarioAtual?.email || ""
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        if (data.sucesso && data.relato) {
          setErros(prev => prev.map(e => e.id === item.id ? data.relato : e));
          if (relatoSelecionado?.id === item.id) {
            setRelatoSelecionado(data.relato);
          }
        }
      }

      // Atualiza também no Firestore
      try {
        await updateDoc(doc(db, "relatos_erros", item.id), {
          status: novoStatus,
          resolvidoEm: novoStatus === "Resolvido" ? new Date().toLocaleString("pt-BR") : null,
          resolvidoPor: novoStatus === "Resolvido" ? usuarioAtual?.email : null
        });
      } catch (err) {
        console.warn("Aviso update Firestore:", err);
      }
    } catch (e: any) {
      console.error("Erro ao atualizar status:", e);
    } finally {
      setAtualizandoStatusId(null);
    }
  };

  // Download do anexo
  const handleBaixarAnexo = (anexo: AnexoItem) => {
    if (!anexo.conteudoBase64) {
      alert("Arquivo sem conteúdo persistido para download.");
      return;
    }
    const a = document.createElement("a");
    a.href = anexo.conteudoBase64;
    a.download = anexo.nome;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const errosFiltrados = useMemo(() => {
    return erros.filter(item => {
      if (filtroStatus !== "TODOS") {
        if (filtroStatus === "PENDENTE" && item.status !== "Pendente") return false;
        if (filtroStatus === "RESOLVIDO" && item.status !== "Resolvido") return false;
      }
      if (filtroModulo !== "TODOS" && item.modulo !== filtroModulo) {
        return false;
      }
      if (filtroPrioridade !== "TODAS") {
        const p1 = (item.prioridade || "Média").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const p2 = filtroPrioridade.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (p1 !== p2) return false;
      }
      if (filtroCategoria !== "TODAS") {
        const c1 = (item.categoria || "").toLowerCase().trim();
        const c2 = filtroCategoria.toLowerCase().trim();
        if (c1 !== c2) return false;
      }
      if (busca.trim()) {
        const b = busca.toLowerCase();
        const matchTitulo = item.titulo?.toLowerCase().includes(b);
        const matchDesc = item.descricao?.toLowerCase().includes(b);
        const matchAutor = item.autorNome?.toLowerCase().includes(b) || item.autorEmail?.toLowerCase().includes(b);
        const matchCat = item.categoria?.toLowerCase().includes(b);
        const matchPrio = item.prioridade?.toLowerCase().includes(b);
        if (!matchTitulo && !matchDesc && !matchAutor && !matchCat && !matchPrio) return false;
      }
      return true;
    });
  }, [erros, filtroStatus, filtroModulo, filtroPrioridade, filtroCategoria, busca]);

  const totalPendentes = useMemo(() => erros.filter(e => e.status === "Pendente").length, [erros]);

  const formatarTamanho = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getIconeArquivo = (tipo: string, nome: string) => {
    if (tipo?.includes("png") || tipo?.includes("image") || /\.(png|jpg|jpeg|webp|gif)$/i.test(nome)) {
      return <ImageIcon className="w-4 h-4 text-purple-600 shrink-0" />;
    }
    if (tipo?.includes("sheet") || tipo?.includes("excel") || /\.(xlsx|xls|csv)$/i.test(nome)) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-blue-600 shrink-0" />;
  };

  const getBadgePrioridade = (prioridade?: PrioridadeErro) => {
    switch (prioridade) {
      case "Crítica":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-900 border border-red-200 flex items-center gap-1">⚡ Crítica</span>;
      case "Alta":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 flex items-center gap-1">▲ Alta</span>;
      case "Baixa":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">▼ Baixa</span>;
      case "Média":
      default:
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">● Média</span>;
    }
  };

  if (!aberto) return null;

  return (
    <div 
      id="modal-gestao-erros-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs select-none animate-in fade-in duration-150"
    >
      <div 
        id="modal-gestao-erros-card"
        className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col h-[90vh]"
      >
        {/* Cabeçalho */}
        <div className="bg-[#003366] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-bold">
              Erros e Falhas Reportados
            </h3>
            <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full font-bold">
              {erros.length} relatos
            </span>
            {totalPendentes > 0 && (
              <span className="text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">
                {totalPendentes} pendentes
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={carregarErrosServidor}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Atualizar lista"
            >
              <RefreshCw className={`w-4 h-4 ${carregando ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0 text-xs">
          {/* Busca */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por título, categoria, autor..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
            />
          </div>

          {/* Filtro Status */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFiltroStatus("TODOS")}
              className={`px-2 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                filtroStatus === "TODOS" ? "bg-[#003366] text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFiltroStatus("PENDENTE")}
              className={`px-2 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                filtroStatus === "PENDENTE" ? "bg-amber-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Pendentes ({totalPendentes})
            </button>
            <button
              type="button"
              onClick={() => setFiltroStatus("RESOLVIDO")}
              className={`px-2 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                filtroStatus === "RESOLVIDO" ? "bg-emerald-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Resolvidos
            </button>
          </div>

          {/* Filtro Prioridade (Solicitado pelo usuário) */}
          <div className="flex items-center gap-1">
            <select
              value={filtroPrioridade}
              onChange={(e) => setFiltroPrioridade(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#003366] font-semibold text-slate-800"
              title="Filtrar por Prioridade"
            >
              <option value="TODAS">Prioridade: Todas</option>
              <option value="Crítica">⚡ Crítica</option>
              <option value="Alta">▲ Alta</option>
              <option value="Média">● Média</option>
              <option value="Baixa">▼ Baixa</option>
            </select>
          </div>

          {/* Filtro Categoria */}
          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#003366]"
            title="Filtrar por Categoria de Erro"
          >
            <option value="TODAS">Categoria: Todas</option>
            <option value="Erro de dado">Erro de dado</option>
            <option value="Erro de interface">Erro de interface</option>
            <option value="Erro de sistema">Erro de sistema</option>
            <option value="Erro de cálculo orçamentário">Erro de cálculo orçamentário</option>
            <option value="Outro">Outro</option>
          </select>

          {/* Filtro Módulo */}
          <select
            value={filtroModulo}
            onChange={(e) => setFiltroModulo(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#003366]"
          >
            <option value="TODOS">Módulo: Todos</option>
            <option value="MPS">Medidas Provisórias</option>
            <option value="EMENDAS">Emendas</option>
            <option value="GERAL">Geral</option>
          </select>
        </div>

        {/* Conteúdo: Lista e Detalhe */}
        <div className="flex-1 flex overflow-hidden">
          {/* Coluna Esquerda: Lista de Erros */}
          <div className={`w-full ${relatoSelecionado ? "md:w-1/2 hidden md:block" : "w-full"} overflow-y-auto border-r border-slate-200 p-3 space-y-2.5`}>
            {carregando && erros.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mb-2" />
                <span className="text-xs">Carregando relatos de erros...</span>
              </div>
            ) : errosFiltrados.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                Nenhum relato de erro encontrado com os filtros atuais.
              </div>
            ) : (
              errosFiltrados.map((item) => {
                const isSelected = relatoSelecionado?.id === item.id;
                const isResolvido = item.status === "Resolvido";
                return (
                  <div
                    key={item.id}
                    onClick={() => setRelatoSelecionado(item)}
                    className={`p-3 rounded-xl border transition cursor-pointer text-left ${
                      isSelected 
                        ? "border-[#003366] bg-blue-50/60 shadow-xs" 
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isResolvido ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}>
                          {item.status}
                        </span>
                        {getBadgePrioridade(item.prioridade)}
                        {item.categoria && (
                          <span className="text-[10px] font-medium bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded border border-purple-200">
                            {item.categoria}
                          </span>
                        )}
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          {item.modulo}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 whitespace-nowrap">
                        {item.dataHora}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1 mb-1">
                      {item.titulo}
                    </h4>

                    <p className="text-[11px] text-slate-600 line-clamp-2 mb-2">
                      {item.descricao}
                    </p>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                      <span>{item.autorNome} ({item.autorEmail})</span>
                      {item.anexos && item.anexos.length > 0 && (
                        <span className="font-semibold text-blue-700">
                          📎 {item.anexos.length} anexo(s)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Coluna Direita: Detalhes do Relato Selecionado */}
          {relatoSelecionado ? (
            <div className="w-full md:w-1/2 overflow-y-auto p-4 flex flex-col bg-white">
              {/* Topo do Detalhe */}
              <div className="flex items-start justify-between pb-3 border-b border-slate-200 mb-3">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                      relatoSelecionado.status === "Resolvido" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}>
                      {relatoSelecionado.status}
                    </span>
                    {getBadgePrioridade(relatoSelecionado.prioridade)}
                    {relatoSelecionado.categoria && (
                      <span className="text-xs font-medium bg-purple-100 text-purple-800 px-2 py-0.5 rounded border border-purple-200">
                        {relatoSelecionado.categoria}
                      </span>
                    )}
                    <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {relatoSelecionado.modulo}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {relatoSelecionado.titulo}
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Registrado em {relatoSelecionado.dataHora}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRelatoSelecionado(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 md:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Informações do Usuário */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs mb-3">
                <div className="font-bold text-slate-800 mb-0.5">Usuário que Reportou:</div>
                <div className="text-slate-700">{relatoSelecionado.autorNome}</div>
                <div className="text-slate-500 text-[11px]">{relatoSelecionado.autorEmail}</div>
                {relatoSelecionado.resolvidoEm && (
                  <div className="mt-2 pt-2 border-t border-slate-200 text-[11px] text-emerald-700 font-medium">
                    Resolvido em {relatoSelecionado.resolvidoEm} por {relatoSelecionado.resolvidoPor}
                  </div>
                )}
              </div>

              {/* Descrição Completa */}
              <div className="mb-3">
                <div className="text-xs font-bold text-slate-700 mb-1">Descrição:</div>
                <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                  {relatoSelecionado.descricao}
                </div>
              </div>

              {/* Anexos */}
              <div className="mb-4 flex-1">
                <div className="text-xs font-bold text-slate-700 mb-1.5">
                  Anexos ({relatoSelecionado.anexos?.length || 0}):
                </div>
                {(!relatoSelecionado.anexos || relatoSelecionado.anexos.length === 0) ? (
                  <div className="text-xs text-slate-400 italic">
                    Nenhum anexo incluído neste relato.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {relatoSelecionado.anexos.map((anexo, idx) => (
                      <div 
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          {getIconeArquivo(anexo.tipo, anexo.nome)}
                          <span className="font-semibold text-slate-800 truncate" title={anexo.nome}>
                            {anexo.nome}
                          </span>
                          <span className="text-[10px] text-slate-500 shrink-0">
                            ({formatarTamanho(anexo.tamanhoBytes)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBaixarAnexo(anexo)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-[#003366] text-white hover:bg-[#002244] transition cursor-pointer shrink-0"
                          title="Baixar arquivo"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Baixar</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Ações do Administrador: Marcar como Resolvido / Reabrir */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                {relatoSelecionado.status === "Pendente" ? (
                  <button
                    type="button"
                    disabled={atualizandoStatusId === relatoSelecionado.id}
                    onClick={() => handleAlterarStatus(relatoSelecionado, "Resolvido")}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    <Check className="w-4 h-4" />
                    <span>Marcar como Resolvido</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={atualizandoStatusId === relatoSelecionado.id}
                    onClick={() => handleAlterarStatus(relatoSelecionado, "Pendente")}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-4 h-4 text-slate-500" />
                    <span>Reabrir Relato</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden md:flex w-1/2 items-center justify-center p-8 text-center text-slate-400 text-xs">
              Selecione um relato à esquerda para visualizar detalhes, prioridade, categoria e baixar anexos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
