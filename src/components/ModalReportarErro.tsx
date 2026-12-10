import React, { useState, useRef } from "react";
import { 
  X, 
  Paperclip, 
  Trash2, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  Loader2, 
  FileSpreadsheet, 
  FileText, 
  Image as ImageIcon 
} from "lucide-react";
import { UsuarioGoogle } from "../utils/googleAuthUtils";
import { db } from "../lib/firebase";
import { doc, setDoc } from "firebase/firestore";

export type PrioridadeErro = "Baixa" | "Média" | "Alta" | "Crítica";
export type CategoriaErro = "Erro de dado" | "Erro de interface" | "Erro de sistema" | "Erro de cálculo orçamentário" | "Outro";

interface ModalReportarErroProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioAtual: UsuarioGoogle | null;
  moduloPadrao?: "MPS" | "EMENDAS" | "GERAL";
}

interface AnexoLocal {
  nome: string;
  tipo: string;
  tamanhoBytes: number;
  conteudoBase64?: string;
}

interface DialogoAppInfo {
  aberto: boolean;
  tipo: "sucesso" | "erro" | "alerta";
  titulo: string;
  mensagem: string;
  aoConfirmar?: () => void;
}

const EXTENSOES_PERMITIDAS = [".png", ".jpg", ".jpeg", ".webp", ".pdf", ".xlsx", ".xls", ".csv"];

export const ModalReportarErro: React.FC<ModalReportarErroProps> = ({
  aberto,
  onFechar,
  usuarioAtual,
  moduloPadrao = "GERAL"
}) => {
  const [modulo, setModulo] = useState<"MPS" | "EMENDAS" | "GERAL">(moduloPadrao);
  const [categoria, setCategoria] = useState<CategoriaErro>("Erro de sistema");
  const [prioridade, setPrioridade] = useState<PrioridadeErro>("Média");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [anexos, setAnexos] = useState<AnexoLocal[]>([]);
  const [enviando, setEnviando] = useState(false);
  
  // Caixa de Diálogo do App para feedback de envio, erros de formato ou campos pendentes
  const [dialogo, setDialogo] = useState<DialogoAppInfo | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!aberto) return null;

  const fecharDialogo = () => {
    if (dialogo?.aoConfirmar) {
      dialogo.aoConfirmar();
    }
    setDialogo(null);
  };

  const handleSelecionarArquivos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const novosAnexos: AnexoLocal[] = [];
    const arquivosInvalidos: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const nomeLower = file.name.toLowerCase();
      const temExtensaoValida = EXTENSOES_PERMITIDAS.some(ext => nomeLower.endsWith(ext));

      // Validação estrita da extensão do arquivo na carga (incluindo PNG expressamente)
      if (!temExtensaoValida) {
        arquivosInvalidos.push(file.name);
        continue;
      }

      // Limite individual de 10MB por anexo
      if (file.size > 10 * 1024 * 1024) {
        setDialogo({
          aberto: true,
          tipo: "alerta",
          titulo: "Arquivo Muito Grande",
          mensagem: `O arquivo "${file.name}" excede o tamanho limite permitido de 10 MB.`
        });
        continue;
      }

      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        novosAnexos.push({
          nome: file.name,
          tipo: file.type || "application/octet-stream",
          tamanhoBytes: file.size,
          conteudoBase64: base64
        });
      } catch (err) {
        console.warn("Erro ao ler anexo:", err);
      }
    }

    if (arquivosInvalidos.length > 0) {
      setDialogo({
        aberto: true,
        tipo: "erro",
        titulo: "Formato de Arquivo Incorreto",
        mensagem: `O formato dos seguintes arquivos não é aceito: ${arquivosInvalidos.join(", ")}. Formatos aceitos: PNG, JPG, JPEG, WEBP, PDF e Excel (.xlsx, .xls, .csv).`
      });
    }

    if (novosAnexos.length > 0) {
      setAnexos(prev => [...prev, ...novosAnexos]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoverAnexo = (index: number) => {
    setAnexos(prev => prev.filter((_, i) => i !== index));
  };

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validação de preenchimento dos campos obrigatórios com caixa de diálogo do app
    const camposFaltando: string[] = [];
    if (!titulo.trim()) {
      camposFaltando.push("Título do erro");
    }
    if (!descricao.trim()) {
      camposFaltando.push("Descrição do problema");
    }
    if (!categoria) {
      camposFaltando.push("Categoria de erro");
    }
    if (!prioridade) {
      camposFaltando.push("Prioridade");
    }

    if (camposFaltando.length > 0) {
      setDialogo({
        aberto: true,
        tipo: "alerta",
        titulo: "Preenchimento Incompleto",
        mensagem: `Falta o preenchimento de campos obrigatórios: ${camposFaltando.join(", ")}.`
      });
      return;
    }

    setEnviando(true);

    const id = `erro_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const payload = {
      id,
      titulo: titulo.trim(),
      modulo,
      categoria,
      prioridade,
      descricao: descricao.trim(),
      anexos,
      autorNome: usuarioAtual?.nome || "Usuário",
      autorEmail: usuarioAtual?.email || "visitante@ptsenado.leg.br",
      usuarioTipo: usuarioAtual?.nivelAcesso || "usuario",
      status: "Pendente" as const,
      timestamp: Date.now(),
      dataHora: new Date().toLocaleString("pt-BR")
    };

    try {
      // 1. Salva no servidor
      await fetch("/api/erros/reportar", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-usuario-email": usuarioAtual?.email || ""
        },
        body: JSON.stringify(payload)
      });

      // 2. Salva no Firestore
      try {
        await setDoc(doc(db, "relatos_erros", id), {
          id: payload.id,
          titulo: payload.titulo,
          modulo: payload.modulo,
          categoria: payload.categoria,
          prioridade: payload.prioridade,
          descricao: payload.descricao,
          autorNome: payload.autorNome,
          autorEmail: payload.autorEmail,
          usuarioTipo: payload.usuarioTipo,
          status: payload.status,
          timestamp: payload.timestamp,
          dataHora: payload.dataHora,
          totalAnexos: anexos.length,
          nomesAnexos: anexos.map(a => a.nome)
        });
      } catch (firestoreErr) {
        console.warn("[ModalReportarErro] Aviso ao salvar no Firestore:", firestoreErr);
      }

      // Abre a caixa de diálogo do app informando que o Erro foi Reportado
      setDialogo({
        aberto: true,
        tipo: "sucesso",
        titulo: "Erro Reportado",
        mensagem: "O erro foi reportado com sucesso e encaminhado aos administradores do sistema.",
        aoConfirmar: () => {
          setTitulo("");
          setDescricao("");
          setAnexos([]);
          onFechar();
        }
      });
    } catch (err: any) {
      console.error("Erro ao reportar falha:", err);
      setDialogo({
        aberto: true,
        tipo: "erro",
        titulo: "Falha no Envio",
        mensagem: err.message || "Ocorreu uma falha ao enviar o relato. Tente novamente."
      });
    } finally {
      setEnviando(false);
    }
  };

  const formatarTamanho = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getIconeArquivo = (tipo: string, nome: string) => {
    if (tipo.includes("png") || tipo.includes("image") || /\.(png|jpg|jpeg|webp|gif)$/i.test(nome)) {
      return <ImageIcon className="w-4 h-4 text-purple-600 shrink-0" />;
    }
    if (tipo.includes("sheet") || tipo.includes("excel") || /\.(xlsx|xls|csv)$/i.test(nome)) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-blue-600 shrink-0" />;
  };

  return (
    <>
      <div 
        id="modal-reportar-erro-overlay"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs select-none animate-in fade-in duration-150"
      >
        <div 
          id="modal-reportar-erro-card"
          className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col max-h-[92vh]"
        >
          {/* Cabeçalho */}
          <div className="bg-[#003366] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
            <h3 className="text-sm sm:text-base font-bold">
              Reportar Falha ou Erro
            </h3>
            <button
              type="button"
              onClick={onFechar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Formulário limpo sem frases ou textos explicativos */}
          <form onSubmit={handleEnviar} className="p-5 overflow-y-auto space-y-3.5">
            {/* Linha 1: Módulo e Categoria */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Módulo
                </label>
                <select
                  value={modulo}
                  onChange={(e) => setModulo(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003366]"
                >
                  <option value="GERAL">Geral</option>
                  <option value="MPS">Medidas Provisórias (MP)</option>
                  <option value="EMENDAS">Emendas Parlamentares</option>
                </select>
              </div>

              {/* Campo Categoria de Erro */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Categoria de erro
                </label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as CategoriaErro)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  required
                >
                  <option value="Erro de dado">Erro de dado</option>
                  <option value="Erro de interface">Erro de interface</option>
                  <option value="Erro de sistema">Erro de sistema</option>
                  <option value="Erro de cálculo orçamentário">Erro de cálculo orçamentário</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
            </div>

            {/* Linha 2: Prioridade */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Prioridade
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(["Baixa", "Média", "Alta", "Crítica"] as PrioridadeErro[]).map((p) => {
                  const selecionada = prioridade === p;
                  let corBtn = "border-slate-200 text-slate-700 hover:bg-slate-50";
                  if (selecionada) {
                    if (p === "Crítica") corBtn = "bg-red-700 text-white border-red-700 shadow-xs font-bold";
                    else if (p === "Alta") corBtn = "bg-amber-600 text-white border-amber-600 shadow-xs font-bold";
                    else if (p === "Média") corBtn = "bg-[#003366] text-white border-[#003366] shadow-xs font-bold";
                    else corBtn = "bg-slate-600 text-white border-slate-600 shadow-xs font-bold";
                  }
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPrioridade(p)}
                      className={`py-1.5 px-2 text-xs rounded-lg border text-center transition cursor-pointer ${corBtn}`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campo Título */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Título
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Título"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            {/* Campo Descrição */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Descrição
              </label>
              <textarea
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                rows={4}
                placeholder="Descrição"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003366] resize-none"
                required
              />
            </div>

            {/* Campo Anexos (PDF, EXCEL, PNG ou IMAGENS) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Anexos (PDF, Excel, PNG ou Imagens)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.xlsx,.xls,.csv,image/png,image/jpeg,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                  onChange={handleSelecionarArquivos}
                  className="hidden"
                  id="input-anexos-erro"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>Anexar Arquivo</span>
                </button>
              </div>

              {/* Lista de anexos selecionados */}
              {anexos.length > 0 && (
                <div className="mt-2 space-y-1.5 max-h-32 overflow-y-auto">
                  {anexos.map((anexo, idx) => (
                    <div 
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        {getIconeArquivo(anexo.tipo, anexo.nome)}
                        <span className="font-medium text-slate-800 truncate" title={anexo.nome}>
                          {anexo.nome}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          ({formatarTamanho(anexo.tamanhoBytes)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoverAnexo(idx)}
                        className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                        title="Remover anexo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Identificação do Usuário */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Usuário
              </label>
              <input
                type="text"
                disabled
                value={`${usuarioAtual?.nome || "Usuário"} (${usuarioAtual?.email || "Visitante"})`}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed"
              />
            </div>

            {/* Botões */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onFechar}
                disabled={enviando}
                className="px-4 py-2 text-xs font-bold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={enviando}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-[#003366] hover:bg-[#002244] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {enviando ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar Relato</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Caixa de Diálogo do App para Alertas, Validações e Confirmação */}
      {dialogo && dialogo.aberto && (
        <div 
          id="dialogo-app-reportar-erro-overlay"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs select-none animate-in fade-in zoom-in-95 duration-150"
        >
          <div 
            id="dialogo-app-reportar-erro-card"
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col"
          >
            <div className={`px-5 py-4 flex items-center gap-3 text-white ${
              dialogo.tipo === "sucesso" 
                ? "bg-emerald-700" 
                : dialogo.tipo === "alerta" 
                ? "bg-amber-600" 
                : "bg-red-700"
            }`}>
              {dialogo.tipo === "sucesso" ? (
                <CheckCircle2 className="w-6 h-6 shrink-0 text-white" />
              ) : dialogo.tipo === "alerta" ? (
                <AlertTriangle className="w-6 h-6 shrink-0 text-white" />
              ) : (
                <AlertCircle className="w-6 h-6 shrink-0 text-white" />
              )}
              <h4 className="text-sm sm:text-base font-bold leading-tight">
                {dialogo.titulo}
              </h4>
            </div>

            <div className="p-5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {dialogo.mensagem}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                id="btn-confirmar-dialogo-app"
                onClick={fecharDialogo}
                className="px-5 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
