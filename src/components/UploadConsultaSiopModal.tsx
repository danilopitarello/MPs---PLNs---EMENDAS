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
  HelpCircle, 
  Layers, 
  Sparkles,
  RefreshCw 
} from "lucide-react";

export interface UploadConsultaSiopModalProps {
  aberto: boolean;
  onFechar: () => void;
  onProcessarCsv: (conteudoCsv: string, nomeArquivo?: string, incluirReabertas?: boolean) => Promise<void>;
  carregando: boolean;
}

export const UploadConsultaSiopModal: React.FC<UploadConsultaSiopModalProps> = ({
  aberto,
  onFechar,
  onProcessarCsv,
  carregando
}) => {
  const [modoEntrada, setModoEntrada] = useState<"ARQUIVO" | "COLAR">("ARQUIVO");
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [conteudoTexto, setConteudoTexto] = useState<string>("");
  const [arrastando, setArrastando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);
  const [incluirReabertas, setIncluirReabertas] = useState<boolean>(true);
  const [linhasDetectadas, setLinhasDetectadas] = useState<number>(0);
  const [previasLinhas, setPreviasLinhas] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!aberto) return null;

  // Analisar o texto do CSV para pré-visualização rápida
  const analisarPrevia = (texto: string) => {
    const limpo = texto.replace(/^\uFEFF/, '').trim();
    const linhas = limpo.split(/\r?\n/).filter(l => l.trim().length > 0);
    setLinhasDetectadas(linhas.length);
    setPreviasLinhas(linhas.slice(0, 4));
    setErro(null);
  };

  // Tratar seleção de arquivo
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      processarArquivo(file);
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
      setErro("Falha ao ler o arquivo selecionado. Tente novamente ou use a opção de colar texto.");
    };
    reader.readAsText(file, "UTF-8");
  };

  // Tratar Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      processarArquivo(file);
    }
  };

  // Submeter processamento
  const handleSubmeter = async () => {
    if (!conteudoTexto.trim()) {
      setErro("Por favor, selecione um arquivo CSV ou cole os dados da consulta orçamentária.");
      return;
    }

    try {
      setErro(null);
      await onProcessarCsv(
        conteudoTexto, 
        arquivoSelecionado?.name || "consulta_orcamentaria_manual.csv",
        incluirReabertas
      );
      onFechar();
    } catch (err: any) {
      setErro(err.message || "Erro ao processar o arquivo de consulta orçamentária.");
    }
  };

  return (
    <div 
      id="modal-upload-consulta-siop-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !carregando) onFechar();
      }}
    >
      <div 
        id="modal-upload-consulta-siop-container"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
      >
        {/* Cabeçalho do Modal */}
        <div className="bg-[#003366] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <UploadCloud className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">Upload de Consulta Orçamentária</h3>
              <p className="text-xs text-blue-100/80">
                Importar arquivo CSV de execução orçamentária para consolidação por MP
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-upload-siop"
            onClick={onFechar}
            disabled={carregando}
            className="text-white/70 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition cursor-pointer"
            title="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-6 overflow-y-auto space-y-4">
          
          {/* Alternador de Modo: Arquivo ou Colar Texto */}
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setModoEntrada("ARQUIVO");
                setErro(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                modoEntrada === "ARQUIVO"
                  ? "bg-white text-[#003366] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-[#003366]" />
              <span>Arquivo CSV / TSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setModoEntrada("COLAR");
                setErro(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                modoEntrada === "COLAR"
                  ? "bg-white text-[#003366] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="w-4 h-4 text-purple-700" />
              <span>Colar Texto da Consulta</span>
            </button>
          </div>

          {/* Área de Seleção ou Drag & Drop de Arquivo */}
          {modoEntrada === "ARQUIVO" ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileChange}
                className="hidden"
                id="input-file-siop-csv"
              />

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 ${
                  arrastando
                    ? "border-[#003366] bg-blue-50/50 scale-[1.01]"
                    : arquivoSelecionado
                    ? "border-emerald-500 bg-emerald-50/40"
                    : "border-slate-300 hover:border-[#003366] hover:bg-slate-50/60"
                }`}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition ${
                  arquivoSelecionado
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-[#003366]/10 text-[#003366]"
                }`}>
                  {arquivoSelecionado ? (
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  ) : (
                    <UploadCloud className="w-7 h-7 text-[#003366]" />
                  )}
                </div>

                {arquivoSelecionado ? (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900">
                      {arquivoSelecionado.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {(arquivoSelecionado.size / 1024).toFixed(1)} KB • {linhasDetectadas} linhas orçamentárias identificadas
                    </p>
                    <span className="inline-block mt-2 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      Arquivo pronto para processamento
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800">
                      Clique para selecionar ou arraste o arquivo CSV orçamentário aqui
                    </p>
                    <p className="text-xs text-slate-500">
                      Formatos aceitos: <strong>.csv</strong>, <strong>.tsv</strong>, <strong>.txt</strong> (Delimitado por ponto e vírgula)
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Área de Colar Texto Diretamente */
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Cole o conteúdo bruto da planilha de execução orçamentária:
              </label>
              <textarea
                id="textarea-colar-csv-siop"
                rows={7}
                value={conteudoTexto}
                onChange={(e) => {
                  setConteudoTexto(e.target.value);
                  analisarPrevia(e.target.value);
                }}
                placeholder="Cole aqui as linhas de execução orçamentária (ex: Ano;Órgão Orçamentário;Plano Orçamentário;Dotação Atual;Empenhado;Liquidado;Pago...)"
                className="w-full text-xs font-mono p-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#003366] focus:outline-none placeholder-slate-400 text-slate-800"
              />
            </div>
          )}

          {/* Card Informativo com Regras de Formato */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#003366] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">
                Formato padrão da planilha de execução:
              </p>
              <p className="text-[11px] leading-relaxed">
                O arquivo exportado deve conter as colunas: <strong>Ano</strong>, <strong>Órgão Orçamentário</strong>, <strong>Plano Orçamentário (PO)</strong>, <strong>Dotação Atual</strong>, <strong>Empenhado</strong>, <strong>Liquidado</strong> e <strong>Pago</strong>.
              </p>
            </div>
          </div>

          {/* Opção: Incluir MPs Reabertas */}
          <label className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/80 transition">
            <input
              id="checkbox-upload-incluir-reabertas"
              type="checkbox"
              checked={incluirReabertas}
              onChange={(e) => setIncluirReabertas(e.target.checked)}
              className="w-4 h-4 text-[#003366] accent-[#003366] rounded border-slate-300 focus:ring-[#003366] cursor-pointer shrink-0"
            />
            <span className="text-xs font-bold text-slate-800">
              Incluir Medidas Provisórias com saldo reaberto do exercício anterior (Art. 167, §2º da CF/88)
            </span>
          </label>

          {/* Exibição de Erro se houver */}
          {erro && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2 text-xs text-rose-800 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          )}

          {/* Prévia das primeiras linhas */}
          {linhasDetectadas > 0 && previasLinhas.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1.5">
                <span>Prévia do Arquivo ({linhasDetectadas} linhas):</span>
                <span className="text-emerald-700 font-semibold">Formato válido</span>
              </div>
              <div className="space-y-1 font-mono text-[10px] text-slate-700 bg-white p-2 rounded-lg border border-slate-200 overflow-x-auto max-h-24">
                {previasLinhas.map((linha, idx) => (
                  <div key={idx} className="truncate">{linha}</div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Rodapé de Ações */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <button
            id="btn-cancelar-upload-siop"
            type="button"
            onClick={onFechar}
            disabled={carregando}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            id="btn-confirmar-processamento-upload-siop"
            type="button"
            onClick={handleSubmeter}
            disabled={carregando || (!conteudoTexto.trim() && !arquivoSelecionado)}
            className="px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#003366] hover:bg-[#002244] rounded-xl transition shadow-md flex items-center gap-2 cursor-pointer hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {carregando ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-yellow-400" />
                <span>Processando dados orçamentários...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-300" />
                <span>Processar e Apresentar Consolidação</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
