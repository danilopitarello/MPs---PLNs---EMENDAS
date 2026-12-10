import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, Save, RefreshCw, CheckCircle2, AlertCircle, FileText, ShieldAlert } from "lucide-react";
import { StatusTableItem } from "../data/defaultStatusTables";
import { obterTabelaStatus, salvarTabelaStatus } from "../services/statusTableService";

interface ModalTabelaStatusProps {
  aberto: boolean;
  onFechar: () => void;
}

export const ModalTabelaStatus: React.FC<ModalTabelaStatusProps> = ({ aberto, onFechar }) => {
  const [abaAtiva, setAbaAtiva] = useState<"PLN" | "MP">("PLN");
  const [itensPln, setItensPln] = useState<StatusTableItem[]>([]);
  const [itensMp, setItensMp] = useState<StatusTableItem[]>([]);
  const [carregando, setCarregando] = useState<boolean>(false);
  const [salvando, setSalvando] = useState<boolean>(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const carregarTabelas = async () => {
    setCarregando(true);
    try {
      const [pln, mp] = await Promise.all([
        obterTabelaStatus("PLN"),
        obterTabelaStatus("MP")
      ]);
      setItensPln(pln);
      setItensMp(mp);
    } catch (err: any) {
      console.error("Erro ao carregar tabelas de status:", err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (aberto) {
      carregarTabelas();
    }
  }, [aberto]);

  const itensAtuais = abaAtiva === "PLN" ? itensPln : itensMp;
  const setItensAtuais = abaAtiva === "PLN" ? setItensPln : setItensMp;

  const handleMudarVersaoCurta = (id: string, novaVersao: string) => {
    setItensAtuais(prev => prev.map(item => item.id === id ? { ...item, versaoCurta: novaVersao } : item));
  };

  const handleMudarStatus = (id: string, novoStatus: string) => {
    setItensAtuais(prev => prev.map(item => item.id === id ? { ...item, status: novoStatus } : item));
  };

  const handleAdicionarLinha = () => {
    const novoItem: StatusTableItem = {
      id: `manual_${Date.now()}`,
      status: "Novo Status Oficial",
      versaoCurta: "",
      fase: "Manual"
    };
    setItensAtuais(prev => [novoItem, ...prev]);
  };

  const handleExcluirLinha = (id: string) => {
    setItensAtuais(prev => prev.filter(item => item.id !== id));
  };

  const handleSalvar = async () => {
    setSalvando(true);
    setMensagem(null);
    try {
      await salvarTabelaStatus(abaAtiva, itensAtuais);
      setMensagem(`Tabela de Status para ${abaAtiva} salva com sucesso no provedor.`);
      setTimeout(() => setMensagem(null), 4000);
    } catch (err: any) {
      setMensagem(`Erro ao salvar: ${err?.message || "Erro desconhecido"}`);
    } finally {
      setSalvando(false);
    }
  };

  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 select-none font-sans">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        
        {/* Cabeçalho */}
        <div className="bg-[#003366] text-white p-4 sm:p-5 flex items-center justify-between border-b border-[#002244]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-amber-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">Tabela de Status (PLNs e MPs)</h2>
              <p className="text-[11px] text-blue-200 font-medium">
                Gerenciamento determinístico de status e versões curtas para a pesquisa e relatórios
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base font-bold cursor-pointer transition"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas e Barra de Ações */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setAbaAtiva("PLN")}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                abaAtiva === "PLN"
                  ? "bg-[#003366] text-white shadow-xs"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              Projetos de Lei (PLN) ({itensPln.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva("MP")}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                abaAtiva === "MP"
                  ? "bg-[#003366] text-white shadow-xs"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              Medidas Provisórias (MP) ({itensMp.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdicionarLinha}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title="Adicionar novo status manualmente"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Status</span>
            </button>
            <button
              type="button"
              onClick={handleSalvar}
              disabled={salvando}
              className="px-4 py-1.5 bg-[#003366] hover:bg-[#002244] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <Save className={`w-3.5 h-3.5 text-amber-300 ${salvando ? "animate-spin" : ""}`} />
              <span>{salvando ? "Salvando..." : "Salvar Alterações"}</span>
            </button>
          </div>
        </div>

        {/* Mensagem de Feedback */}
        {mensagem && (
          <div className="mx-6 mt-3 p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{mensagem}</span>
          </div>
        )}

        {/* Corpo com a Tabela Editável */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {carregando ? (
            <div className="text-center py-16 text-slate-500 text-xs font-bold">
              Carregando tabela de status do provedor...
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left bg-white">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10.5px]">
                  <tr>
                    <th className="py-2.5 px-3.5 w-1/2">Status Oficial / Completo</th>
                    <th className="py-2.5 px-3.5 w-1/3">Versão Curta (Pesquisa / Tabela)</th>
                    <th className="py-2.5 px-3.5">Fase / Código</th>
                    <th className="py-2.5 px-3.5 text-center w-16">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {itensAtuais.map(item => {
                    const semVersao = !item.versaoCurta || item.versaoCurta.trim() === "";
                    return (
                      <tr key={item.id} className={`hover:bg-slate-50 transition-colors ${semVersao ? "bg-amber-50/40" : ""}`}>
                        {/* Coluna Status */}
                        <td className="py-2 px-3.5">
                          <input
                            type="text"
                            value={item.status}
                            onChange={(e) => handleMudarStatus(item.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:border-[#003366] focus:ring-1 focus:ring-[#003366] text-xs font-semibold text-slate-900 bg-white"
                            placeholder="Descrição oficial do status"
                          />
                        </td>

                        {/* Coluna Versão Curta */}
                        <td className="py-2 px-3.5">
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={item.versaoCurta}
                              onChange={(e) => handleMudarVersaoCurta(item.id, e.target.value)}
                              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold bg-white ${
                                semVersao
                                  ? "border-amber-500 text-amber-900 bg-amber-50/30 ring-1 ring-amber-300"
                                  : "border-slate-300 text-[#003366] focus:border-[#003366] focus:ring-1 focus:ring-[#003366]"
                              }`}
                              placeholder="Versão curta para exibição"
                            />
                            {semVersao && (
                              <span className="text-[10px] font-bold text-amber-700 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 text-amber-600" />
                                <span>Aguardando versão abreviada</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Coluna Fase / Código */}
                        <td className="py-2 px-3.5 text-slate-500 text-[11px]">
                          <div>{item.fase || "—"}</div>
                          {item.codigoOficial && <div className="text-[10px] font-mono text-slate-400">Cód: {item.codigoOficial}</div>}
                        </td>

                        {/* Ações */}
                        <td className="py-2 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleExcluirLinha(item.id)}
                            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Remover status"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {itensAtuais.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center py-12 text-slate-400 italic">
                        Nenhum status cadastrado nesta tabela.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Total de status na tabela: <strong>{itensAtuais.length}</strong></span>
          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
