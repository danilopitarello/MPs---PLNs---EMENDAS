import React, { useState, useRef } from "react";
import { 
  UploadCloud, 
  FileSpreadsheet, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  X, 
  ArrowRight, 
  Info, 
  RefreshCw 
} from "lucide-react";

export interface UploadEmendasModalProps {
  aberto: boolean;
  onFechar: () => void;
  onProcessarArquivo: (conteudo: string, nomeArquivo?: string) => Promise<void>;
  carregando: boolean;
  anoCorrente: number;
}

export const UploadEmendasModal: React.FC<UploadEmendasModalProps> = ({
  aberto,
  onFechar,
  onProcessarArquivo,
  carregando,
  anoCorrente
}) => {
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [conteudoTexto, setConteudoTexto] = useState<string>("");
  const [arrastando, setArrastando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);
  const [linhasDetectadas, setLinhasDetectadas] = useState<number>(0);
  const [previasLinhas, setPreviasLinhas] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!aberto) return null;

  const analisarPrevia = (texto: string) => {
    const limpo = texto.replace(/^\uFEFF/, '').trim();
    const linhas = limpo.split(/\r?\n/).filter(l => l.trim().length > 0);
    setLinhasDetectadas(linhas.length);
    setPreviasLinhas(linhas.slice(0, 4));
    setErro(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processarArquivo(files[0]);
    }
  };

  const processarArquivo = (file: File) => {
    setArquivoSelecionado(file);
    setErro(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setConteudoTexto(text);
        analisarPrevia(text);
      }
    };
    reader.onerror = () => {
      setErro("Falha ao ler o arquivo selecionado. Tente novamente.");
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(true);
  };

  const handleDragLeave = () => {
    setArrastando(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processarArquivo(e.dataTransfer.files[0]);
    }
  };

  const handleConfirmar = async () => {
    if (!conteudoTexto.trim()) {
      setErro("Selecione ou insira o conteúdo de um arquivo oficial de emendas.");
      return;
    }

    try {
      await onProcessarArquivo(conteudoTexto, arquivoSelecionado?.name);
      onFechar();
    } catch (err: any) {
      setErro(err.message || "Erro ao processar arquivo de emendas.");
    }
  };

  return (
    <div 
      id="modal-upload-emendas-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div 
        id="modal-upload-emendas-container"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Cabeçalho */}
        <div className="bg-slate-50 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shadow-xs">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#003366] uppercase tracking-wide">
                Carregar Arquivo de Emendas Parlamentares
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Exercício {anoCorrente} • Importação de Relatório Oficial (CSV, TSV, JSON)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            disabled={carregando}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Zona de Drop de Arquivo */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2.5 ${
              arrastando 
                ? "border-[#003366] bg-blue-50/60 ring-2 ring-[#003366]/20" 
                : arquivoSelecionado 
                ? "border-emerald-400 bg-emerald-50/40" 
                : "border-slate-300 hover:border-[#003366] bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            {arquivoSelecionado ? (
              <>
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{arquivoSelecionado.name}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                    {(arquivoSelecionado.size / 1024).toFixed(1)} KB • {linhasDetectadas} linhas detectadas
                  </p>
                </div>
                <span className="text-[10px] text-slate-500 underline">Clique para trocar de arquivo</span>
              </>
            ) : (
              <>
                <div className="w-10 h-10 rounded-full bg-[#003366]/10 text-[#003366] flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700">
                    Arraste ou clique para selecionar o arquivo
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Formatos suportados: CSV, TSV ou JSON exportado do SIOP ou Painel do Orçamento
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Prévia das Primeiras Linhas */}
          {previasLinhas.length > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">
                Prévia do Arquivo ({linhasDetectadas} linhas):
              </span>
              <div className="bg-slate-900 text-slate-200 p-2.5 rounded-lg text-[10.5px] font-mono overflow-x-auto leading-relaxed max-h-28">
                {previasLinhas.map((linha, idx) => (
                  <div key={idx} className="truncate">
                    <span className="text-slate-500 mr-2">{idx + 1}.</span>
                    {linha}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mensagem de Erro */}
          {erro && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-900 font-medium">
              <AlertCircle className="w-4 h-4 text-red-900 shrink-0" />
              <span>{erro}</span>
            </div>
          )}
        </div>

        {/* Rodapé com Ações */}
        <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onFechar}
            disabled={carregando}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={carregando || !conteudoTexto.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wide bg-[#003366] hover:bg-[#002244] text-white shadow-xs hover:shadow-sm disabled:opacity-50 transition cursor-pointer"
          >
            {carregando ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Processando...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Carregar e Atualizar Base</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
