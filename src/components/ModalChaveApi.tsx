import React, { useState, useEffect } from "react";
import { 
  KeyRound, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  Info,
  ExternalLink, 
  Trash2, 
  Save, 
  RefreshCw,
  HardDrive,
  Lock
} from "lucide-react";
import { 
  obterChaveApiDados, 
  salvarChaveApiDados, 
  removerChaveApiDados, 
  obterStatusChave,
  StatusChaveApi 
} from "../utils/chaveApiStorage";

interface ModalChaveApiProps {
  aberto: boolean;
  onFechar: () => void;
  onChaveAtualizada?: () => void;
}

export const ModalChaveApi: React.FC<ModalChaveApiProps> = ({
  aberto,
  onFechar,
  onChaveAtualizada
}) => {
  const [chaveInput, setChaveInput] = useState("");
  const [mostrarChave, setMostrarChave] = useState(false);
  const [statusChave, setStatusChave] = useState<StatusChaveApi>({ configurada: false, chaveMascarada: "", tamanho: 0 });
  const [feedback, setFeedback] = useState<{ tipo: "sucesso" | "erro" | "info"; mensagem: string } | null>(null);
  const [testando, setTestando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) {
      const chaveSalva = obterChaveApiDados();
      setChaveInput(chaveSalva);
      setStatusChave(obterStatusChave());
      setFeedback(null);
      setMostrarChave(false);
    }
  }, [aberto]);

  if (!aberto) return null;

  const handleSalvar = () => {
    const chaveLimpa = chaveInput.trim();
    if (!chaveLimpa) {
      setFeedback({
        tipo: "erro",
        mensagem: "Por favor, digite ou cole a sua chave exclusiva antes de salvar."
      });
      return;
    }

    setSalvando(true);
    salvarChaveApiDados(chaveLimpa);
    const novoStatus = obterStatusChave();
    setStatusChave(novoStatus);
    setSalvando(false);
    setFeedback({
      tipo: "sucesso",
      mensagem: "Chave exclusiva salva localmente com sucesso! Ela será enviada no header 'chave-api-dados' em todas as consultas ao Portal da Transparência."
    });

    if (onChaveAtualizada) {
      onChaveAtualizada();
    }
  };

  const handleRemover = () => {
    if (window.confirm("Deseja realmente remover a chave salva localmente no seu navegador?")) {
      removerChaveApiDados();
      setChaveInput("");
      setStatusChave({ configurada: false, chaveMascarada: "", tamanho: 0 });
      setFeedback({
        tipo: "info",
        mensagem: "Chave removida do armazenamento local."
      });
      if (onChaveAtualizada) {
        onChaveAtualizada();
      }
    }
  };

  const handleTestarConexao = async () => {
    const chaveParaTestar = chaveInput.trim();
    if (!chaveParaTestar) {
      setFeedback({
        tipo: "erro",
        mensagem: "Informe uma chave para realizar o teste de autenticação na API da CGU."
      });
      return;
    }

    try {
      setTestando(true);
      setFeedback(null);

      const resp = await fetch("/api/portal-transparencia/validar-chave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "chave-api-dados": chaveParaTestar
        },
        body: JSON.stringify({ chave: chaveParaTestar })
      });

      const data = await resp.json();

      if (data.valido) {
        setFeedback({
          tipo: "sucesso",
          mensagem: data.mensagem || "Chave autenticada com sucesso! Conexão oficial validada junto à CGU."
        });
      } else {
        setFeedback({
          tipo: "erro",
          mensagem: data.erro || "A chave informada não foi aceita pela API do Portal da Transparência."
        });
      }
    } catch (err: any) {
      setFeedback({
        tipo: "erro",
        mensagem: `Erro ao testar conexão: ${err.message || "Falha de rede"}`
      });
    } finally {
      setTestando(false);
    }
  };

  const handleColarClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const texto = await navigator.clipboard.readText();
        if (texto) {
          setChaveInput(texto.trim());
          setFeedback({
            tipo: "info",
            mensagem: "Chave colada da área de transferência."
          });
        }
      }
    } catch (e) {
      console.warn("Não foi possível acessar a área de transferência automaticamente:", e);
    }
  };

  return (
    <div 
      id="modal-chave-api-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div
        id="modal-chave-api-card"
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-[#003366] text-white px-5 py-4 flex items-center justify-between border-b border-[#002244] shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <KeyRound className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight">Chave API</h2>
                <span className="text-[10px] bg-amber-400/20 text-amber-200 border border-amber-300/30 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  CGU / Transparência
                </span>
              </div>
              <p className="text-xs text-blue-100/90 font-medium">
                Cadastro de chave exclusiva para acesso aos dados da CGU e SIAFI
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-chave-api"
            type="button"
            onClick={onFechar}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com rolagem */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-700 text-xs">
          
          {/* Status Atual da Chave */}
          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#003366]" />
              <span className="font-bold text-slate-800">Armazenamento Local:</span>
              <span className={`inline-flex items-center gap-1 font-extrabold px-2 py-0.5 rounded text-[11px] ${
                statusChave.configurada 
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300" 
                  : "bg-slate-200 text-slate-700"
              }`}>
                {statusChave.configurada ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Chave Ativa ({statusChave.chaveMascarada})
                  </>
                ) : (
                  "Nenhuma chave cadastrada"
                )}
              </span>
            </div>
            {statusChave.configurada && (
              <button
                type="button"
                id="btn-remover-chave-api"
                onClick={handleRemover}
                className="text-red-900 hover:text-red-950 hover:bg-red-50 p-1.5 rounded-md transition text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Remover chave salva deste navegador"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>

          {/* Formulário de Cadastro da Chave */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="input-chave-api-dados" className="font-extrabold text-slate-800 text-xs flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#003366]" />
                <span>Sua Chave Exclusiva de Acesso (API Dados CGU):</span>
              </label>
              <button
                type="button"
                onClick={handleColarClipboard}
                className="text-[11px] text-cyan-800 hover:text-cyan-950 font-bold hover:underline cursor-pointer"
              >
                Colar da área de transferência
              </button>
            </div>

            <div className="relative flex items-center">
              <input
                id="input-chave-api-dados"
                type={mostrarChave ? "text" : "password"}
                value={chaveInput}
                onChange={(e) => setChaveInput(e.target.value)}
                placeholder="Cole aqui sua chave do Portal da Transparência (ex: 3a9f81bc4d...)"
                className="w-full font-mono text-xs px-3 py-2.5 pr-20 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#003366] focus:border-transparent bg-white shadow-2xs"
                autoComplete="off"
                spellCheck={false}
              />
              <div className="absolute right-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMostrarChave(!mostrarChave)}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                  title={mostrarChave ? "Ocultar chave" : "Mostrar chave"}
                >
                  {mostrarChave ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <a
                href="https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#003366] hover:text-[#002244] font-bold inline-flex items-center gap-1 hover:underline"
              >
                <span>Não tem uma chave? Cadastre-se gratuitamente na CGU</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-[10px] text-slate-400 font-mono">
                {chaveInput.length > 0 ? `${chaveInput.length} caracteres` : ""}
              </span>
            </div>
          </div>

          {/* Feedback de Validação ou Salvamento */}
          {feedback && (
            <div
              id="feedback-chave-api"
              className={`p-3 rounded-xl border flex items-start gap-2 text-xs font-semibold animate-in fade-in duration-100 ${
                feedback.tipo === "sucesso"
                  ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                  : feedback.tipo === "erro"
                  ? "bg-red-50 text-red-900 border-red-300"
                  : "bg-blue-50 text-blue-900 border-blue-300"
              }`}
            >
              {feedback.tipo === "sucesso" && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
              {feedback.tipo === "erro" && <AlertCircle className="w-4 h-4 text-red-900 shrink-0 mt-0.5" />}
              {feedback.tipo === "info" && <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />}
              <span className="leading-relaxed">{feedback.mensagem}</span>
            </div>
          )}

        </div>

        {/* Rodapé com Ações */}
        <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            id="btn-testar-conexao-cgu"
            onClick={handleTestarConexao}
            disabled={testando || !chaveInput.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold transition shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Testa se a chave informada é aceita pela API da CGU"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${testando ? "animate-spin text-[#003366]" : ""}`} />
            <span>{testando ? "Validando na CGU..." : "Testar Conexão na CGU"}</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              id="btn-cancelar-modal-chave"
              onClick={onFechar}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Fechar
            </button>

            <button
              type="button"
              id="btn-salvar-chave-api"
              onClick={handleSalvar}
              disabled={salvando || !chaveInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4 text-emerald-300" />
              <span>{salvando ? "Salvando..." : "Salvar Chave Local"}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
