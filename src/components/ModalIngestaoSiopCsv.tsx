import React, { useState, useRef, useEffect } from "react";
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Layers, 
  Check, 
  ArrowRight,
  Database,
  FileCheck2,
  Calendar,
  AlertTriangle
} from "lucide-react";
import { RespostaConsultaSiop } from "../types";
import { UsuarioGoogle } from "../utils/googleAuthUtils";
import { 
  registrarCargaNoFirestore, 
  salvarBaseConsolidadaNoFirestore, 
  salvarStatusBaseNoFirestore 
} from "../services/firebaseAuthService";
import { salvarUltimaAtualizacaoMps, salvarUltimaAtualizacaoEmendas } from "../utils/periodoAtualizacaoUtils";
import { salvarCopiaLocalBaseMps } from "../utils/baseLocalMpsManager";
import { BarraProgressoAlle, PassoProgresso } from "./BarraProgressoAlle";

export interface ModalIngestaoSiopCsvProps {
  aberto: boolean;
  onFechar: () => void;
  onDadosAtualizados: (novosDados: RespostaConsultaSiop) => void;
  onEmendasAtualizadas?: () => void;
  usuarioAtual: UsuarioGoogle | null;
}

export const ModalIngestaoSiopCsv: React.FC<ModalIngestaoSiopCsvProps> = ({
  aberto,
  onFechar,
  onDadosAtualizados,
  onEmendasAtualizadas,
  usuarioAtual
}) => {
  // Fases do Modal: UPLOAD -> ACOMPANHAMENTO -> CONCLUSAO (mesmo tamanho, layout e posicionamento)
  const [faseModal, setFaseModal] = useState<"UPLOAD" | "ACOMPANHAMENTO" | "CONCLUSAO">("UPLOAD");

  // Estado dos Arquivos Selecionados
  const [arquivoMps, setArquivoMps] = useState<File | null>(null);
  const [conteudoCsvMps, setConteudoCsvMps] = useState<string>("");
  const [arquivoEmendas, setArquivoEmendas] = useState<File | null>(null);
  const [conteudoCsvEmendas, setConteudoCsvEmendas] = useState<string>("");

  // Caixa de Seleção: "Apagar dados no provedor."
  const [apagarNoProvedor, setApagarNoProvedor] = useState<boolean>(false);

  // Estados de Execução e Acompanhamento
  const [passosProgresso, setPassosProgresso] = useState<PassoProgresso[]>([]);
  const [indicePassoAtual, setIndicePassoAtual] = useState<number>(0);
  const [statusProgresso, setStatusProgresso] = useState<"EM_ANDAMENTO" | "SUCESSO" | "ERRO">("EM_ANDAMENTO");

  // Resultados e Erros
  const [resultadoMps, setResultadoMps] = useState<any>(null);
  const [resultadoEmendas, setResultadoEmendas] = useState<any>(null);
  const [erroExecucao, setErroExecucao] = useState<string | null>(null);

  const fileInputMpsRef = useRef<HTMLInputElement>(null);
  const fileInputEmendasRef = useRef<HTMLInputElement>(null);

  // Resetar estados sempre que o modal for reaberto
  useEffect(() => {
    if (aberto) {
      setFaseModal("UPLOAD");
      setArquivoMps(null);
      setConteudoCsvMps("");
      setArquivoEmendas(null);
      setConteudoCsvEmendas("");
      setApagarNoProvedor(false);
      setPassosProgresso([]);
      setIndicePassoAtual(0);
      setStatusProgresso("EM_ANDAMENTO");
      setResultadoMps(null);
      setResultadoEmendas(null);
      setErroExecucao(null);
    }
  }, [aberto]);

  // Função utilitária para leitura resiliente de arquivo de texto
  const lerArquivoTexto = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    try {
      const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
      return utf8Decoder.decode(buffer);
    } catch {
      try {
        const winDecoder = new TextDecoder("windows-1252");
        return winDecoder.decode(buffer);
      } catch {
        const latinDecoder = new TextDecoder("iso-8859-1");
        return latinDecoder.decode(buffer);
      }
    }
  };

  // Handlers para Arquivo de MPs
  const handleArquivoMpsChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setArquivoMps(file);
      try {
        const texto = await lerArquivoTexto(file);
        setConteudoCsvMps(texto);
      } catch (err: any) {
        setErroExecucao("Erro ao ler o arquivo de MPs: " + (err.message || String(err)));
      }
    }
  };

  const handleDropMps = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setArquivoMps(file);
      try {
        const texto = await lerArquivoTexto(file);
        setConteudoCsvMps(texto);
      } catch (err: any) {
        setErroExecucao("Erro ao ler o arquivo de MPs: " + (err.message || String(err)));
      }
    }
  };

  // Handlers para Arquivo de Emendas
  const handleArquivoEmendasChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setArquivoEmendas(file);
      try {
        const texto = await lerArquivoTexto(file);
        setConteudoCsvEmendas(texto);
      } catch (err: any) {
        setErroExecucao("Erro ao ler o arquivo de Emendas: " + (err.message || String(err)));
      }
    }
  };

  const handleDropEmendas = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setArquivoEmendas(file);
      try {
        const texto = await lerArquivoTexto(file);
        setConteudoCsvEmendas(texto);
      } catch (err: any) {
        setErroExecucao("Erro ao ler o arquivo de Emendas: " + (err.message || String(err)));
      }
    }
  };

  // Iniciar Carga de Arquivos
  const handleIniciarCarga = async () => {
    if (!arquivoMps && !arquivoEmendas) {
      setErroExecucao("Selecione pelo menos um arquivo (MPs ou Emendas) para iniciar a carga.");
      return;
    }

    setErroExecucao(null);

    // 1. Monta dinamicamente a sequência de passos conforme seleção
    const passos: PassoProgresso[] = [];

    if (apagarNoProvedor) {
      passos.push({
        id: "passo_limpeza",
        titulo: "Limpeza do Provedor",
        detalhe: "Removendo dados e arquivos legados no provedor...",
        modulo: "LIMPEZA"
      });
    }

    if (arquivoMps) {
      passos.push({
        id: "passo_senado_mps",
        titulo: "Sincronização com o Senado",
        detalhe: "Consultando lista oficial de MPs e tramitação legislativa...",
        modulo: "MPS"
      });
      passos.push({
        id: "passo_processar_mps",
        titulo: "Consolidação de MPs",
        detalhe: `Processando arquivo ${arquivoMps.name}...`,
        modulo: "MPS"
      });
    }

    if (arquivoEmendas) {
      passos.push({
        id: "passo_processar_emendas",
        titulo: "Processamento de Emendas",
        detalhe: `Higienizando relatório SIOP ${arquivoEmendas.name}...`,
        modulo: "EMENDAS"
      });
    }

    passos.push({
      id: "passo_auditoria",
      titulo: "Gravação e Auditoria",
      detalhe: "Salvando registros no provedor e gerando protocolo de auditoria...",
      modulo: "FINALIZACAO"
    });

    setPassosProgresso(passos);
    setIndicePassoAtual(0);
    setStatusProgresso("EM_ANDAMENTO");

    // Fecha a janela de upload e abre a janela de acompanhamento
    setFaseModal("ACOMPANHAMENTO");

    // 2. Executa a sequência de etapas
    try {
      let stepIndex = 0;

      // Etapa: Limpeza no Provedor (se selecionado)
      if (apagarNoProvedor) {
        setIndicePassoAtual(stepIndex);
        try {
          await fetch("/api/siop/arquivos-brutos", { method: "DELETE" });
        } catch (eLimpeza) {
          console.warn("Aviso na limpeza prévia do provedor:", eLimpeza);
        }
        stepIndex++;
      }

      // Etapa: Arquivo de MPs (se selecionado)
      let mpsResult: any = null;
      if (arquivoMps && conteudoCsvMps) {
        // Sub-etapa: Senado
        setIndicePassoAtual(stepIndex);
        try {
          await fetch("/api/siop/sincronizar-senado?ano=2026");
        } catch (senadoErr) {
          console.warn("Aviso ao sincronizar Senado:", senadoErr);
        }
        stepIndex++;

        // Sub-etapa: Processar MPs
        setIndicePassoAtual(stepIndex);
        const respMps = await fetch("/api/siop/ingestao-detalhada", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            csvConteudo: conteudoCsvMps,
            nomeArquivo: arquivoMps.name,
            usuarioEmail: usuarioAtual?.email || "DaniloPitarello@gmail.com",
            dataHoraLocal: new Date().toLocaleString("pt-BR"),
            salvarNoProvedor: true
          })
        });

        const dataMps = await respMps.json();
        if (!respMps.ok || !dataMps.sucesso) {
          throw new Error(dataMps.erro || dataMps.mensagem || "Falha ao processar arquivo de Medidas Provisórias.");
        }

        mpsResult = dataMps;
        setResultadoMps(dataMps);
        salvarUltimaAtualizacaoMps(Date.now());
        stepIndex++;
      }

      // Etapa: Arquivo de Emendas (se selecionado)
      let emendasResult: any = null;
      if (arquivoEmendas && conteudoCsvEmendas) {
        setIndicePassoAtual(stepIndex);
        const respEmendas = await fetch("/api/emendas/upload-relatorio-siop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conteudo: conteudoCsvEmendas,
            nomeArquivo: arquivoEmendas.name,
            usuarioEmail: usuarioAtual?.email || "DaniloPitarello@gmail.com",
            ano: 2026,
            salvarNoProvedor: true
          })
        });

        const dataEmendas = await respEmendas.json();
        if (!respEmendas.ok || !dataEmendas.sucesso) {
          throw new Error(dataEmendas.erro || dataEmendas.mensagem || "Falha ao processar arquivo de Emendas Parlamentares.");
        }

        emendasResult = dataEmendas;
        setResultadoEmendas(dataEmendas);
        salvarUltimaAtualizacaoEmendas(Date.now());
        stepIndex++;
      }

      // Etapa: Auditoria e Gravação
      setIndicePassoAtual(stepIndex);
      const agoraCarga = Date.now();

      if (arquivoMps && mpsResult) {
        if (mpsResult.dadosConsolidados) {
          // 1. Salva imediatamente no localStorage e atualiza timestamp local
          salvarCopiaLocalBaseMps(mpsResult.dadosConsolidados, agoraCarga, agoraCarga);
          salvarUltimaAtualizacaoMps(agoraCarga);

          // 2. Grava no Firestore a base consolidada (com suporte a chunks) para replicação e persistência pós-republicação
          try {
            await salvarBaseConsolidadaNoFirestore("MPS", mpsResult.dadosConsolidados, {
              nomeArquivo: arquivoMps.name,
              usuarioEmail: usuarioAtual?.email || "DaniloPitarello@gmail.com",
              timestampCarga: agoraCarga,
              dataHoraConsulta: mpsResult.dadosConsolidados?.dataHoraConsulta
            });
          } catch (eFs) {
            console.warn("Aviso ao salvar base consolidada de MPs no Firestore:", eFs);
          }
        }

        registrarCargaNoFirestore(
          "MPS",
          arquivoMps.name,
          mpsResult.totalLinhasProcessadas || mpsResult.dadosConsolidados?.medidas?.length || 0,
          usuarioAtual?.email || "DaniloPitarello@gmail.com",
          mpsResult.metadadosArquivo?.hashSha256,
          agoraCarga
        ).catch((e) => console.warn("Auditoria Firestore aviso:", e));
      }

      if (arquivoEmendas && emendasResult) {
        salvarUltimaAtualizacaoEmendas(agoraCarga);

        // Atualiza status, metadados e conteúdo CSV de Emendas no Firestore para persistência entre republicações
        try {
          await salvarStatusBaseNoFirestore("EMENDAS", agoraCarga, {
            nomeArquivo: arquivoEmendas.name,
            usuarioEmail: usuarioAtual?.email || "DaniloPitarello@gmail.com",
            totalRegistros: emendasResult.registrosProcessados || 0
          });
          if (conteudoCsvEmendas) {
            await salvarBaseConsolidadaNoFirestore(
              "EMENDAS",
              {
                csvConteudo: conteudoCsvEmendas,
                ano: 2026,
                totalRegistros: emendasResult.registrosProcessados || 0
              },
              {
                nomeArquivo: arquivoEmendas.name,
                usuarioEmail: usuarioAtual?.email || "DaniloPitarello@gmail.com",
                timestampCarga: agoraCarga
              }
            );
          }
        } catch (eFs) {
          console.warn("Aviso ao salvar base/status de Emendas no Firestore:", eFs);
        }

        registrarCargaNoFirestore(
          "EMENDAS",
          arquivoEmendas.name,
          emendasResult.registrosProcessados || 0,
          usuarioAtual?.email || "DaniloPitarello@gmail.com",
          emendasResult.arquivoSalvo?.hashSha256,
          agoraCarga
        ).catch((e) => console.warn("Auditoria Firestore aviso:", e));
      }

      // Conclui a barra com status sucesso
      setStatusProgresso("SUCESSO");

      // Transição suave para a janela de conclusão após 800ms
      setTimeout(() => {
        setFaseModal("CONCLUSAO");
      }, 800);

    } catch (err: any) {
      setStatusProgresso("ERRO");
      setErroExecucao(err.message || "Erro inesperado durante a carga de arquivos.");
      setFaseModal("CONCLUSAO");
    }
  };

  // Finalização na Janela de Conclusão
  const handleFinalizarConclusao = () => {
    if (resultadoMps && resultadoMps.dadosConsolidados) {
      onDadosAtualizados(resultadoMps.dadosConsolidados);
    }
    if (resultadoEmendas) {
      onEmendasAtualizadas?.();
    }
    onFechar();
  };

  if (!aberto) return null;

  return (
    <div 
      id="modal-carga-dados-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={statusProgresso === "SUCESSO" ? handleFinalizarConclusao : onFechar}
    >
      <div
        id="modal-carga-dados-card"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 min-h-[460px] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================================================================= */}
        {/* CABEÇALHO UNIFICADO (MESMO DESIGN NAS 3 FASES)                   */}
        {/* ================================================================= */}
        <div className="py-3.5 px-5 sm:px-6 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-white uppercase">
                {faseModal === "UPLOAD" && "Carga de Arquivos"}
                {faseModal === "ACOMPANHAMENTO" && "Acompanhamento da Carga"}
                {faseModal === "CONCLUSAO" && (erroExecucao ? "Resultado da Carga" : "Carga Concluída")}
              </h3>
              <p className="text-[11px] text-blue-100/90 font-medium">
                {faseModal === "UPLOAD" && "Selecione os arquivos de MPs e/ou Emendas para atualizar a base"}
                {faseModal === "ACOMPANHAMENTO" && "Processamento e conciliação em tempo real"}
                {faseModal === "CONCLUSAO" && (erroExecucao ? "Inconsistências identificadas" : "Bases atualizadas com sucesso")}
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-carga-dados"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ================================================================= */}
        {/* FASE 1: UPLOAD (DUAS ÁREAS LADO A LADO + CHECKBOX LIMPEZA)        */}
        {/* ================================================================= */}
        {faseModal === "UPLOAD" && (
          <div className="p-5 sm:p-6 flex flex-col justify-between flex-1 gap-4">
            
            {/* Mensagem de Erro de Validação Inicial */}
            {erroExecucao && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
                <span className="flex-1 font-semibold">{erroExecucao}</span>
              </div>
            )}

            {/* Grid em Duas Colunas Lado a Lado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Coluna 1: Medidas Provisórias (MPs) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-800 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#003366]" />
                    <span>Medidas Provisórias (MPs)</span>
                  </span>
                  {arquivoMps && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                      Pronto
                    </span>
                  )}
                </div>

                <div
                  id="dropzone-carga-mps"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDropMps}
                  onClick={() => fileInputMpsRef.current?.click()}
                  className={`p-4 rounded-xl border-2 border-dashed transition flex flex-col items-center justify-center text-center cursor-pointer min-h-[170px] ${
                    arquivoMps 
                      ? "border-emerald-500 bg-emerald-50/50" 
                      : "border-slate-300 hover:border-[#003366] bg-slate-50/70 hover:bg-slate-50"
                  }`}
                >
                  <input
                    ref={fileInputMpsRef}
                    type="file"
                    accept=".csv,.tsv,.txt,.json,text/csv,application/vnd.ms-excel"
                    onChange={handleArquivoMpsChange}
                    className="hidden"
                  />

                  {arquivoMps ? (
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center mb-1 text-emerald-700">
                        <Check className="w-4 h-4 stroke-[3]" />
                      </div>
                      <span className="font-bold text-xs text-slate-900 max-w-[190px] truncate" title={arquivoMps.name}>
                        {arquivoMps.name}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {(arquivoMps.size / 1024).toFixed(1)} KB • Clique para trocar
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setArquivoMps(null);
                          setConteudoCsvMps("");
                        }}
                        className="mt-1 text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-600">
                      <Upload className="w-7 h-7 text-[#003366] mb-1" />
                      <span className="font-bold text-xs text-slate-800">
                        Arquivo de MPs
                      </span>
                      <span className="text-[11px] text-slate-500 max-w-[180px] leading-tight">
                        Arraste ou clique para selecionar o CSV do SIOP
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Coluna 2: Emendas Parlamentares */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-emerald-700" />
                    <span>Emendas Parlamentares</span>
                  </span>
                  {arquivoEmendas && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                      Pronto
                    </span>
                  )}
                </div>

                <div
                  id="dropzone-carga-emendas"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDropEmendas}
                  onClick={() => fileInputEmendasRef.current?.click()}
                  className={`p-4 rounded-xl border-2 border-dashed transition flex flex-col items-center justify-center text-center cursor-pointer min-h-[170px] ${
                    arquivoEmendas 
                      ? "border-emerald-500 bg-emerald-50/50" 
                      : "border-slate-300 hover:border-emerald-700 bg-slate-50/70 hover:bg-slate-50"
                  }`}
                >
                  <input
                    ref={fileInputEmendasRef}
                    type="file"
                    accept=".csv,.tsv,.txt,.json,text/csv,application/vnd.ms-excel"
                    onChange={handleArquivoEmendasChange}
                    className="hidden"
                  />

                  {arquivoEmendas ? (
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center mb-1 text-emerald-700">
                        <Check className="w-4 h-4 stroke-[3]" />
                      </div>
                      <span className="font-bold text-xs text-slate-900 max-w-[190px] truncate" title={arquivoEmendas.name}>
                        {arquivoEmendas.name}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {(arquivoEmendas.size / 1024).toFixed(1)} KB • Clique para trocar
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setArquivoEmendas(null);
                          setConteudoCsvEmendas("");
                        }}
                        className="mt-1 text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-600">
                      <Upload className="w-7 h-7 text-emerald-700 mb-1" />
                      <span className="font-bold text-xs text-slate-800">
                        Arquivo de Emendas
                      </span>
                      <span className="text-[11px] text-slate-500 max-w-[180px] leading-tight">
                        Arraste ou clique para selecionar o CSV de Emendas
                      </span>
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Barra Inferior com Caixa de Seleção e Botão de Ação */}
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              
              {/* Caixa de Seleção Obrigatória: somente texto "Apagar dados no provedor." */}
              <label 
                htmlFor="checkbox-apagar-dados-provedor"
                className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                <input
                  id="checkbox-apagar-dados-provedor"
                  type="checkbox"
                  checked={apagarNoProvedor}
                  onChange={(e) => setApagarNoProvedor(e.target.checked)}
                  className="w-4 h-4 rounded text-red-700 border-slate-300 focus:ring-red-600 cursor-pointer"
                />
                <span>Apagar dados no provedor.</span>
              </label>

              {/* Botão de Iniciar Upload */}
              <button
                type="button"
                id="btn-iniciar-carga-arquivos"
                onClick={handleIniciarCarga}
                disabled={!arquivoMps && !arquivoEmendas}
                className={`py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition cursor-pointer active:scale-95 ${
                  !arquivoMps && !arquivoEmendas
                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                    : "bg-[#003366] hover:bg-[#002244] text-white"
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Iniciar Carga de Arquivos</span>
              </button>
            </div>

          </div>
        )}

        {/* ================================================================= */}
        {/* FASE 2: ACOMPANHAMENTO (BARRA ESTILO APP ALLE COM RADAR PULSANTE)  */}
        {/* ================================================================= */}
        {faseModal === "ACOMPANHAMENTO" && (
          <div className="p-6 flex flex-col items-center justify-between flex-1 gap-6">
            
            <div className="w-full flex flex-col items-center justify-center my-auto">
              {/* Componente da Barra de Progresso com Bolas Conectadas e Radar */}
              <BarraProgressoAlle
                passos={passosProgresso}
                passoAtualIndex={indicePassoAtual}
                status={statusProgresso}
              />

              {/* Resumo dos Arquivos Sendo Processados */}
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                {arquivoMps && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs">
                    <FileSpreadsheet className="w-4 h-4 text-[#003366] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-slate-800 block truncate">{arquivoMps.name}</span>
                      <span className="text-[10px] text-slate-500">Módulo de Medidas Provisórias</span>
                    </div>
                  </div>
                )}

                {arquivoEmendas && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs">
                    <Layers className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-slate-800 block truncate">{arquivoEmendas.name}</span>
                      <span className="text-[10px] text-slate-500">Módulo de Emendas Parlamentares</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <span className="text-[11px] text-slate-400 font-medium">
              Por favor, aguarde enquanto as bases são processadas e sincronizadas...
            </span>

          </div>
        )}

        {/* ================================================================= */}
        {/* FASE 3: CONCLUSÃO (CONFIRMAÇÃO ESTÉTICA, LIMPA E DIRETA)          */}
        {/* ================================================================= */}
        {faseModal === "CONCLUSAO" && (
          <div className="p-6 sm:p-8 flex flex-col justify-between flex-1 gap-6">
            
            {erroExecucao ? (
              /* Caso de Erro */
              <div className="flex flex-col items-center justify-center text-center my-auto p-4 space-y-3">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-red-700 mb-1">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-base text-slate-900">
                  Não foi possível concluir a carga
                </h4>
                <p className="text-xs text-red-800 bg-red-50 p-3 rounded-xl border border-red-200 max-w-md">
                  {erroExecucao}
                </p>
              </div>
            ) : (
              /* Caso de Sucesso: Design elegante, centralizado e sem redundâncias */
              <div className="flex flex-col items-center justify-center my-auto w-full max-w-md mx-auto text-center space-y-5">
                
                {/* Ícone de Sucesso com Aura Suave */}
                <div className="relative flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center ring-8 ring-emerald-50">
                    <div className="w-11 h-11 rounded-full bg-emerald-600 flex items-center justify-center text-white shadow-sm">
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                  </div>
                </div>

                {/* Título Direto e Tag de Limpeza (se aplicável) */}
                <div className="space-y-1.5">
                  <h4 className="font-black text-lg text-slate-900 tracking-tight">
                    Carga realizada com sucesso!
                  </h4>
                  {apagarNoProvedor && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80">
                      <Database className="w-3 h-3 text-[#003366]" />
                      Base anterior substituída
                    </span>
                  )}
                </div>

                {/* Cards de Métricas Essenciais */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                  {resultadoMps && (
                    <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center gap-3 text-left">
                      <div className="w-9 h-9 rounded-lg bg-[#003366]/10 text-[#003366] flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Medidas Provisórias
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 block truncate">
                          {resultadoMps.totalMpsConsolidadas || resultadoMps.dadosConsolidados?.medidas?.length || 0} MPs
                        </span>
                        {arquivoMps?.name && (
                          <span className="text-[10px] text-slate-500 block truncate" title={arquivoMps.name}>
                            {arquivoMps.name}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {resultadoEmendas && (
                    <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center gap-3 text-left">
                      <div className="w-9 h-9 rounded-lg bg-emerald-600/10 text-emerald-700 flex items-center justify-center shrink-0">
                        <Layers className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Emendas
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 block truncate">
                          {Number(resultadoEmendas.registrosProcessados || 0).toLocaleString("pt-BR")} registros
                        </span>
                        {arquivoEmendas?.name && (
                          <span className="text-[10px] text-slate-500 block truncate" title={arquivoEmendas.name}>
                            {arquivoEmendas.name}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* Rodapé com Botão Concluir */}
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                id="btn-concluir-modal-carga"
                onClick={handleFinalizarConclusao}
                className="py-2.5 px-6 rounded-xl font-bold text-xs sm:text-sm bg-[#003366] hover:bg-[#002244] text-white shadow-xs hover:shadow-sm transition cursor-pointer active:scale-95"
              >
                Concluir
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
