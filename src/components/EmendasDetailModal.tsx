import React, { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { 
  X, 
  Landmark, 
  Building2, 
  MapPin, 
  FileText, 
  FileSpreadsheet,
  FileCode,
  ChevronDown,
  DollarSign, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink,
  Search,
  Layers,
  Calendar,
  Mail,
  ShieldCheck,
  UserCheck,
  User,
  Info,
  RefreshCw,
  FileCheck
} from "lucide-react";
import { 
  SenadorPtEmendas, 
  DestinoEmendaItem, 
  LocalidadeAplicacaoItem,
  FavorecidoFinanceiroItem,
  TransferenciaInstrumentoItem,
  ResumoFinanceiroEmenda,
  StatusQualidadeDestino
} from "../types";
import { obterSiglaOrgao } from "../utils/siglaOrgaoUtils";
import { formatarMunicipioEnte, formatarFavorecidoDestino } from "../utils/classificacaoEntesUtils";
import { exportarEmendasAutorExcel, exportarEmendasAutorWord, exportarEmendasAutorHtml } from "../utils/exportEmendasAutor";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { verificarAutorPossuiDotacaoAtiva2026 } from "../data/parlamentaresOficiais2026";

interface EmendasDetailModalProps {
  senador: SenadorPtEmendas | null;
  onFechar: () => void;
  anoExercicio: number;
}

function normalizarUrlFotoModal(url?: string): string | undefined {
  if (!url) return undefined;
  let f = url.trim();
  if (f.startsWith("http://")) {
    f = f.replace("http://", "https://");
  }
  if (f.includes("www.senado.leg.br/senadores/img/fotos-oficiais/senador")) {
    const match = f.match(/senador(\d+)\.jpg/);
    if (match && match[1]) {
      f = `https://legis.senado.leg.br/senadores/fotos-oficiais/${match[1]}`;
    }
  }
  return f;
}

function AvatarModal({ foto, nome, casa }: { foto?: string; nome: string; casa?: string }) {
  const [srcAtual, setSrcAtual] = useState<string | undefined>(() => normalizarUrlFotoModal(foto));
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
    setSrcAtual(normalizarUrlFotoModal(foto));
  }, [foto]);

  const handleErro = () => {
    if (srcAtual && !srcAtual.startsWith("/api/parlamentares/foto") && (srcAtual.startsWith("http://") || srcAtual.startsWith("https://"))) {
      setSrcAtual(`/api/parlamentares/foto?url=${encodeURIComponent(srcAtual)}`);
    } else {
      setFalhou(true);
    }
  };

  const iniciais = nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  if (!srcAtual || falhou) {
    return (
      <div 
        className={`w-14 h-14 rounded-full border-2 border-white/30 overflow-hidden ${casa === 'CAMARA' ? 'bg-emerald-800 text-emerald-100' : 'bg-blue-800 text-blue-100'} flex items-center justify-center font-bold text-sm shrink-0 shadow`}
        title={nome}
      >
        {iniciais || <User className="w-7 h-7 text-white/80" />}
      </div>
    );
  }

  return (
    <div className="w-14 h-14 rounded-full border-2 border-white/30 overflow-hidden bg-slate-800 shrink-0 shadow">
      <img 
        src={srcAtual} 
        alt={nome}
        className="w-full h-full object-cover"
        referrerPolicy="no-referrer"
        onError={handleErro}
      />
    </div>
  );
}

export const EmendasDetailModal: React.FC<EmendasDetailModalProps> = ({
  senador,
  onFechar,
  anoExercicio
}) => {
  const [abaAtiva, setAbaAtiva] = useState<"DEMONSTRATIVO_HTML" | "EMENDAS_LOA" | "DESTINOS_CGU" | "ORIGEM" | "FINANCEIRO">("DEMONSTRATIVO_HTML");
  const [buscaDestino, setBuscaDestino] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState<"TODOS" | "PAGO" | "EMPENHADO" | "AGUARDANDO">("TODOS");
  const [menuExportAberto, setMenuExportAberto] = useState(false);
  const [exportandoWord, setExportandoWord] = useState(false);
  const [exportandoHtml, setExportandoHtml] = useState(false);
  const [destinosLocais, setDestinosLocais] = useState<DestinoEmendaItem[]>(senador?.destinos || []);
  const [localidadesAplicacao, setLocalidadesAplicacao] = useState<LocalidadeAplicacaoItem[]>(senador?.localidadesAplicacao || []);
  const [favorecidosFinanceiros, setFavorecidosFinanceiros] = useState<FavorecidoFinanceiroItem[]>(senador?.favorecidosFinanceiros || []);
  const [transferenciasInstrumentos, setTransferenciasInstrumentos] = useState<TransferenciaInstrumentoItem[]>(senador?.transferenciasInstrumentos || []);
  const [resumoFinanceiro, setResumoFinanceiro] = useState<ResumoFinanceiroEmenda>({
    dotacaoAtual: senador?.dotacaoTotal || 0,
    empenhado: senador?.valorEmpenhado || 0,
    liquidado: senador?.valorLiquidado || 0,
    pago: senador?.valorPago || 0,
    rapPago: 0,
    saldoNaoEmpenhado: Math.max(0, (senador?.dotacaoTotal || 0) - (senador?.valorEmpenhado || 0))
  });
  const [blocoDestinoAtivo, setBlocoDestinoAtivo] = useState<"TODOS" | "BLOCO_A" | "BLOCO_B" | "BLOCO_C">("TODOS");
  const [filtroTipoEnte, setFiltroTipoEnte] = useState<string>("TODOS");
  const [sincronizandoDestinos, setSincronizandoDestinos] = useState(false);
  const [fonteDestinoAtiva, setFonteDestinoAtiva] = useState<string | null>(null);
  const [mensagemFeedback, setMensagemFeedback] = useState<{ texto: string; tipo: 'sucesso' | 'info' | 'erro' } | null>(null);
  const menuExportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (senador) {
      setDestinosLocais(senador.destinos || []);
      setLocalidadesAplicacao(senador.localidadesAplicacao || []);
      setFavorecidosFinanceiros(senador.favorecidosFinanceiros || []);
      setTransferenciasInstrumentos(senador.transferenciasInstrumentos || []);
      setResumoFinanceiro({
        dotacaoAtual: senador.dotacaoTotal || 0,
        empenhado: senador.valorEmpenhado || 0,
        liquidado: senador.valorLiquidado || 0,
        pago: senador.valorPago || 0,
        rapPago: 0,
        saldoNaoEmpenhado: Math.max(0, (senador.dotacaoTotal || 0) - (senador.valorEmpenhado || 0))
      });

      const temLoc = (senador.localidadesAplicacao && senador.localidadesAplicacao.length > 0) || 
        senador.destinos.some(d => d.origemDestino === 'CGU_EMENDAS_POR_EMENDA');
      const temFav = (senador.favorecidosFinanceiros && senador.favorecidosFinanceiros.length > 0) || 
        senador.destinos.some(d => d.origemDestino === 'CGU_EMENDAS_POR_FAVORECIDO');
      const temTransf = (senador.transferenciasInstrumentos && senador.transferenciasInstrumentos.length > 0) || 
        senador.destinos.some(d => d.origemDestino === 'TRANSFEREGOV_PIX' || d.origemDestino === 'CGU_EMENDAS_CONVENIOS');

      if (temLoc || temFav || temTransf) {
        setFonteDestinoAtiva('Base Canônica Aberta CGU + Transferegov.br');
      } else {
        setFonteDestinoAtiva(null);
      }
    }
  }, [senador]);

  const handleSincronizarDestinos = async () => {
    if (!senador) return;
    setSincronizandoDestinos(true);
    setMensagemFeedback(null);
    try {
      const resp = await fetch('/api/emendas/enriquecer-destinos-autor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autor: {
            ...senador,
            destinos: destinosLocais
          },
          ano: anoExercicio
        })
      });
      const data = await resp.json();
      if (data.sucesso) {
        if (Array.isArray(data.destinos)) setDestinosLocais(data.destinos);
        if (Array.isArray(data.localidadesAplicacao)) setLocalidadesAplicacao(data.localidadesAplicacao);
        if (Array.isArray(data.favorecidosFinanceiros)) setFavorecidosFinanceiros(data.favorecidosFinanceiros);
        if (Array.isArray(data.transferenciasInstrumentos)) setTransferenciasInstrumentos(data.transferenciasInstrumentos);
        if (data.resumoFinanceiro) setResumoFinanceiro(data.resumoFinanceiro);
        setFonteDestinoAtiva(data.fonteUtilizada || 'Dados Abertos Oficiais CGU / Transferegov');
        setMensagemFeedback({
          texto: `Dados oficiais consolidados: ${data.totalEnriquecidos} registro(s) obtidos da CGU e Transferegov sem dados sintéticos.`,
          tipo: 'sucesso'
        });
      } else {
        setMensagemFeedback({
          texto: data.erro || 'Não foi possível consultar os dados da CGU/Transferegov no momento.',
          tipo: 'erro'
        });
      }
    } catch (err: any) {
      setMensagemFeedback({
        texto: `Erro na consulta das fontes oficiais: ${err.message}`,
        tipo: 'erro'
      });
    } finally {
      setSincronizandoDestinos(false);
    }
  };

  useEffect(() => {
    function handleClickFora(event: MouseEvent) {
      if (menuExportRef.current && !menuExportRef.current.contains(event.target as Node)) {
        setMenuExportAberto(false);
      }
    }
    if (menuExportAberto) {
      document.addEventListener("mousedown", handleClickFora);
      return () => document.removeEventListener("mousedown", handleClickFora);
    }
  }, [menuExportAberto]);

  if (!senador) return null;

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const formatarMilhoes = (valor: number) => {
    const mi = valor / 1000000;
    return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const destinosFiltrados = useMemo(() => {
    return destinosLocais.filter(d => {
      const matchBusca = buscaDestino.trim() === "" ||
        d.nomeFavorecido.toLowerCase().includes(buscaDestino.toLowerCase()) ||
        d.cnpjFavorecido.includes(buscaDestino) ||
        d.nomeOrgaoUge.toLowerCase().includes(buscaDestino.toLowerCase()) ||
        d.notaEmpenho.toLowerCase().includes(buscaDestino.toLowerCase());

      const matchTipo = filtroTipoEnte === "TODOS" || d.tipoEnte === filtroTipoEnte;

      return matchBusca && matchTipo;
    });
  }, [destinosLocais, buscaDestino, filtroTipoEnte]);

  return createPortal(
    <div 
      id="modal-detalhe-emendas-overlay"
      className="fixed inset-0 z-[100] flex items-start justify-center p-2 sm:p-4 md:p-6 bg-slate-900/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={onFechar}
    >
      <div 
        id="modal-detalhe-emendas-container"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3.5rem)] flex flex-col overflow-hidden my-2 sm:my-5 animate-in zoom-in-95 duration-200 shrink-0"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="bg-[#003366] text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {/* Foto Oficial */}
            <AvatarModal 
              foto={senador.foto} 
              nome={senador.nomeParlamentar} 
              casa={senador.casa} 
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-black tracking-tight truncate">
                  {senador.nomeParlamentar}
                </h3>
                {senador.tipoAutor === "BANCADA" ? (
                  <span className="px-2.5 py-0.5 rounded text-xs font-black bg-slate-800 text-white border border-slate-900 shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                    Bancada Estadual
                  </span>
                ) : senador.tipoAutor === "COMISSAO" ? (
                  <span className="px-2.5 py-0.5 rounded text-xs font-black bg-orange-800 text-white border border-orange-900 shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                    Comissão
                  </span>
                ) : senador.casa === "CAMARA" ? (
                  <span className="px-2.5 py-0.5 rounded text-xs font-black bg-emerald-800 text-white border border-emerald-900 shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                    Deputado Federal
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded text-xs font-black bg-blue-900 text-white border border-blue-950 shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                    Senador da República
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded text-xs font-black bg-white text-[#003366] border border-blue-200">
                  {senador.partido || "S/PARTIDO"} - {senador.uf}
                </span>
                {(senador.foraBaseCanonica ?? !verificarAutorPossuiDotacaoAtiva2026(senador).autorOficial) && (
                  <span 
                    title="Autor não consta na base canônica oficial de parlamentares da LOA 2026"
                    className="px-2.5 py-0.5 rounded text-xs font-black bg-amber-500 text-white border border-amber-600 shadow-[0_2px_4px_rgba(0,0,0,0.45)] inline-flex items-center gap-1"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-white shrink-0" />
                    Fora da Base Canônica
                  </span>
                )}
              </div>
              <p className="text-xs text-blue-100 font-medium mt-0.5">
                {senador.nomeCompleto}
              </p>
            </div>
          </div>

          {/* Ações do Cabeçalho: Botão de Arquivo (Exportação) e Fechar */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Botão com Ícone de Arquivo para Exportar Word / Excel */}
            <div className="relative" ref={menuExportRef}>
              <button
                type="button"
                id="btn-exportar-emendas-autor"
                onClick={() => setMenuExportAberto(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 shadow-xs transition cursor-pointer"
                title="Gerar arquivo Word (.doc em A4 Paisagem) ou Excel (.xlsx) das emendas"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Exportar</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </button>

              {menuExportAberto && (
                <div 
                  id="menu-exportar-opcoes"
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-150"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="px-3.5 py-1.5 border-b border-slate-100 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Gerar Arquivo de Emendas
                  </div>

                  {/* Opção 1: Arquivo HTML Interativo com Word e Excel Embutidos */}
                  <button
                    type="button"
                    id="btn-gerar-html"
                    disabled={exportandoHtml}
                    onClick={async () => {
                      setExportandoHtml(true);
                      try {
                        await exportarEmendasAutorHtml({ ...senador, destinos: destinosLocais }, anoExercicio);
                        setMenuExportAberto(false);
                      } catch (err) {
                        console.error("Erro ao gerar arquivo HTML:", err);
                      } finally {
                        setExportandoHtml(false);
                      }
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/80 transition flex items-start gap-3 cursor-pointer disabled:opacity-50 border-b border-slate-100"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {exportandoHtml ? (
                        <span className="w-4 h-4 border-2 border-amber-800 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileCode className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Arquivo HTML (.html)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">Word + Excel Embutidos</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Relatório autônomo idêntico ao app, com filtros e exportador de Word e Excel embutido nele
                      </div>
                    </div>
                  </button>

                  {/* Opção 2: Documento Word (A4 Paisagem) */}
                  <button
                    type="button"
                    id="btn-gerar-word-a4"
                    disabled={exportandoWord}
                    onClick={async () => {
                      setExportandoWord(true);
                      try {
                        await exportarEmendasAutorWord({ ...senador, destinos: destinosLocais }, anoExercicio);
                        setMenuExportAberto(false);
                      } catch (err) {
                        console.error("Erro ao gerar arquivo Word:", err);
                      } finally {
                        setExportandoWord(false);
                      }
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/80 transition flex items-start gap-3 cursor-pointer disabled:opacity-50"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#003366] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {exportandoWord ? (
                        <span className="w-4 h-4 border-2 border-[#003366] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Arquivo Word (.doc)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-[#003366]">A4 Paisagem</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Relatório formatado com foto oficial, cabeçalho e situação de empenho e pagamento
                      </div>
                    </div>
                  </button>

                  {/* Opção 3: Planilha Excel */}
                  <button
                    type="button"
                    id="btn-gerar-excel"
                    onClick={() => {
                      exportarEmendasAutorExcel({ ...senador, destinos: destinosLocais }, anoExercicio);
                      setMenuExportAberto(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/80 transition flex items-start gap-3 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <span>Planilha Excel (.xlsx)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">Tabela</span>
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Planilha completa com colunas de dotação, empenho, liquidação e pagamento
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onFechar}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              title="Fechar detalhes"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Abas do Modal - layout responsivo idêntico ao padrão institucional */}
        <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-6 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 shrink-0">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 sm:gap-2 py-1.5 sm:py-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAbaAtiva("DEMONSTRATIVO_HTML")}
              className={`px-3 py-2 text-xs font-black uppercase tracking-wider transition rounded-lg sm:rounded-b-none sm:border-b-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                abaAtiva === "DEMONSTRATIVO_HTML"
                  ? "border-[#003366] text-[#003366] bg-white shadow-xs sm:shadow-none"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>Demonstrativo de Emendas & Destinações ({destinosLocais.length || senador.quantidadeEmendas})</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("EMENDAS_LOA")}
              className={`px-3 py-2 text-xs font-black uppercase tracking-wider transition rounded-lg sm:rounded-b-none sm:border-b-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                abaAtiva === "EMENDAS_LOA"
                  ? "border-[#003366] text-[#003366] bg-white shadow-xs sm:shadow-none"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Emendas LOA ({senador.emendasDetalhadas?.length || senador.quantidadeEmendas})</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("DESTINOS_CGU")}
              className={`px-3 py-2 text-xs font-black uppercase tracking-wider transition rounded-lg sm:rounded-b-none sm:border-b-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                abaAtiva === "DESTINOS_CGU"
                  ? "border-[#003366] text-[#003366] bg-white shadow-xs sm:shadow-none"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>Rastreabilidade CGU</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("ORIGEM")}
              className={`px-3 py-2 text-xs font-black uppercase tracking-wider transition rounded-lg sm:rounded-b-none sm:border-b-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                abaAtiva === "ORIGEM"
                  ? "border-[#003366] text-[#003366] bg-white shadow-xs sm:shadow-none"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              <span>Origem (LOA)</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("FINANCEIRO")}
              className={`px-3 py-2 text-xs font-black uppercase tracking-wider transition rounded-lg sm:rounded-b-none sm:border-b-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                abaAtiva === "FINANCEIRO"
                  ? "border-[#003366] text-[#003366] bg-white shadow-xs sm:shadow-none"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <DollarSign className="w-3.5 h-3.5 shrink-0" />
              <span>Execução Financeira</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-500 font-semibold shrink-0 hidden md:block whitespace-nowrap pr-2">
            Exercício {anoExercicio} • Dados Oficiais
          </div>
        </div>

        {/* Corpo do Modal com Scroll */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {/* CARDS RESUMO ORÇAMENTÁRIO IDÊNTICOS AO ARQUIVO HTML GERADO */}
          {(() => {
            const totalDot = (senador.dotacaoTotal && senador.dotacaoTotal > 0) ? senador.dotacaoTotal : destinosLocais.reduce((acc, d) => {
              const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
              const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);
              return acc + dot;
            }, 0);
            const totalEmp = (senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null) ? senador.valorEmpenhado : destinosLocais.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
            const totalLiq = (senador.valorLiquidado !== undefined && senador.valorLiquidado !== null) ? senador.valorLiquidado : destinosLocais.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
            const totalPag = (senador.valorPago !== undefined && senador.valorPago !== null) ? senador.valorPago : destinosLocais.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);
            const totalSal = (senador.saldoAPagar !== undefined && senador.saldoAPagar !== null) ? senador.saldoAPagar : Math.max(0, totalEmp - totalPag);
            const pctEmp = totalDot > 0 ? (totalEmp / totalDot) * 100 : 0;
            const pctPag = totalDot > 0 ? (totalPag / totalDot) * 100 : 0;
            const pctLiq = totalDot > 0 ? (totalLiq / totalDot) * 100 : 0;

            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1">Dotação Atualizada</div>
                  <div className="text-lg sm:text-xl font-black text-[#003366] truncate">{formatarMoeda(totalDot)}</div>
                  <div className="text-xs font-bold text-[#003366] mt-0.5">100% autorizado</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1">Valor Empenhado</div>
                  <div className="text-lg sm:text-xl font-black text-slate-900 truncate">{formatarMoeda(totalEmp)}</div>
                  <div className="text-xs font-bold text-amber-700 mt-0.5">{pctEmp.toFixed(1)}% empenhado</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1">Valor Liquidado</div>
                  <div className="text-lg sm:text-xl font-black text-slate-900 truncate">{formatarMoeda(totalLiq)}</div>
                  <div className="text-xs font-bold text-slate-500 mt-0.5">{pctLiq.toFixed(1)}% liquidado</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1">Valor Pago</div>
                  <div className="text-lg sm:text-xl font-black text-emerald-800 truncate">{formatarMoeda(totalPag)}</div>
                  <div className="text-xs font-bold text-emerald-700 mt-0.5">{pctPag.toFixed(1)}% pago</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1">Saldo a Pagar</div>
                  <div className="text-lg sm:text-xl font-black text-amber-800 truncate">{formatarMoeda(totalSal)}</div>
                  <div className="text-xs font-bold text-amber-700 mt-0.5">Restos a Pagar</div>
                </div>
              </div>
            );
          })()}

          {/* ABA PRINCIPAL: DEMONSTRATIVO DE EMENDAS & DESTINAÇÕES (LAYOUT IDÊNTICO AO HTML GERADO) */}
          {abaAtiva === "DEMONSTRATIVO_HTML" && (() => {
            const destinosFiltrados = destinosLocais.filter(d => {
              const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
              const pag = d.pago ?? d.valorPago ?? 0;
              const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);

              // Filtro de Situação
              if (filtroSituacao === "PAGO" && !(pag > 0 && pag >= (dot > 0 ? dot * 0.9 : emp * 0.9))) return false;
              if (filtroSituacao === "EMPENHADO" && !(emp > 0 && !(pag > 0 && pag >= (dot > 0 ? dot * 0.9 : emp * 0.9)))) return false;
              if (filtroSituacao === "AGUARDANDO" && !(emp === 0 && pag === 0)) return false;

              // Filtro de Busca Textual
              if (!buscaDestino) return true;
              const termo = buscaDestino.toLowerCase().trim();
              const num = (d.nroEmenda || d.numeroEmenda || "").toLowerCase();
              const fav = (d.nomeFavorecido || d.beneficiario || d.destino || "").toLowerCase();
              const cnpj = (d.cnpjFavorecido || "").toLowerCase();
              const mun = (d.municipioFavorecido || d.municipio || "").toLowerCase();
              const uf = (d.ufFavorecido || d.uf || "").toLowerCase();
              const orgao = (d.orgao || d.siglaOrgao || d.nomeOrgao || "").toLowerCase();
              const acao = (d.acao || d.acaoOrcamentaria || "").toLowerCase();

              return num.includes(termo) || fav.includes(termo) || cnpj.includes(termo) || mun.includes(termo) || uf.includes(termo) || orgao.includes(termo) || acao.includes(termo);
            });

            const totRawDot = destinosFiltrados.reduce((acc, d) => {
              const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
              const dot = (d.dotacaoAtual && d.dotacaoAtual > 0) ? d.dotacaoAtual : ((d.dotacaoTotal && d.dotacaoTotal > 0) ? d.dotacaoTotal : emp);
              return acc + dot;
            }, 0);
            const totRawEmp = destinosFiltrados.reduce((acc, d) => acc + (d.empenhado ?? d.valorEmpenhado ?? 0), 0);
            const totRawLiq = destinosFiltrados.reduce((acc, d) => acc + (d.liquidado ?? d.valorLiquidado ?? 0), 0);
            const totRawPag = destinosFiltrados.reduce((acc, d) => acc + (d.pago ?? d.valorPago ?? 0), 0);

            // Resguarda fidelidade contábil: quando sem filtros de busca/situação, os totais refletem a cota individual oficial do parlamentar
            const semFiltrosAtivos = !buscaDestino && (!filtroSituacao || filtroSituacao === "TODAS");
            const totFiltradoDot = semFiltrosAtivos && senador.dotacaoTotal && senador.dotacaoTotal > 0
              ? senador.dotacaoTotal
              : (senador.dotacaoTotal && senador.dotacaoTotal > 0 ? Math.min(totRawDot, senador.dotacaoTotal) : totRawDot);
            const totFiltradoEmp = semFiltrosAtivos && senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null
              ? senador.valorEmpenhado
              : (senador.valorEmpenhado !== undefined && senador.valorEmpenhado !== null ? Math.min(totRawEmp, senador.valorEmpenhado) : totRawEmp);
            const totFiltradoLiq = semFiltrosAtivos && senador.valorLiquidado !== undefined && senador.valorLiquidado !== null
              ? senador.valorLiquidado
              : (senador.valorLiquidado !== undefined && senador.valorLiquidado !== null ? Math.min(totRawLiq, senador.valorLiquidado) : totRawLiq);
            const totFiltradoPag = semFiltrosAtivos && senador.valorPago !== undefined && senador.valorPago !== null
              ? senador.valorPago
              : (senador.valorPago !== undefined && senador.valorPago !== null ? Math.min(totRawPag, senador.valorPago) : totRawPag);
            const totFiltradoSal = Math.max(0, totFiltradoEmp - totFiltradoPag);
            const pctFiltradoPag = totFiltradoDot > 0 ? (totFiltradoPag / totFiltradoDot) * 100 : 0;

            return (
              <div className="space-y-4">
                {/* TOOLBAR INTERATIVA: BUSCA + FILTROS RÁPIDOS + CONTADOR */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  {/* Campo de Busca Textual */}
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={buscaDestino}
                      onChange={e => setBuscaDestino(e.target.value)}
                      placeholder="Filtrar por emenda, favorecido, órgão, município ou CNPJ..."
                      className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#003366] focus:border-[#003366]"
                    />
                    {buscaDestino && (
                      <button
                        type="button"
                        onClick={() => setBuscaDestino("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer text-xs font-bold"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Filtros Rápidos de Situação */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setFiltroSituacao("TODOS")}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroSituacao === "TODOS"
                          ? "bg-[#003366] text-white shadow-xs"
                          : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      Todas ({destinosLocais.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroSituacao("PAGO")}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroSituacao === "PAGO"
                          ? "bg-emerald-800 text-white shadow-xs"
                          : "bg-white text-emerald-900 hover:bg-emerald-50 border border-emerald-200"
                      }`}
                    >
                      Pagas Integralmente
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroSituacao("EMPENHADO")}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroSituacao === "EMPENHADO"
                          ? "bg-amber-800 text-white shadow-xs"
                          : "bg-white text-amber-900 hover:bg-amber-50 border border-amber-200"
                      }`}
                    >
                      Empenhadas
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroSituacao("AGUARDANDO")}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroSituacao === "AGUARDANDO"
                          ? "bg-slate-800 text-white shadow-xs"
                          : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      Aguardando
                    </button>
                  </div>

                  {/* Contador de Registros */}
                  <div className="text-xs font-semibold text-slate-500 shrink-0 text-right">
                    Exibindo <strong className="text-slate-900">{destinosFiltrados.length}</strong> de <strong className="text-slate-900">{destinosLocais.length}</strong> emendas
                  </div>
                </div>

                {/* TABELA COM CABEÇALHO AZUL-MARINHO IDÊNTICO AO HTML GERADO */}
                {destinosFiltrados.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-200">
                    <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600">Nenhuma emenda encontrada para o filtro selecionado.</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Tente limpar os termos de busca ou mudar a situação.</p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs bg-white">
                    <EdgeScrollTableContainer id="grid-modal-demonstrativo-scroll" maxHeight="460px">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#003366] text-white font-extrabold sticky top-0 z-10 whitespace-nowrap">
                          <tr>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Nº Emenda</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Beneficiário / Favorecido</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244]">Município / UF</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">Órgão</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Dotação (R$)</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Empenhado (R$)</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Liquidado (R$)</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Pago (R$)</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">% Pago</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-right">Saldo a Pagar (R$)</th>
                            <th className="py-2.5 px-3 uppercase text-[11px] tracking-wider border-b-2 border-[#002244] text-center">Situação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 bg-white">
                          {destinosFiltrados.map((d, i) => {
                            const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
                            const liq = d.liquidado ?? d.valorLiquidado ?? 0;
                            const pag = d.pago ?? d.valorPago ?? 0;
                            const dotAtual = (d.dotacaoAtual && d.dotacaoAtual > 0)
                              ? d.dotacaoAtual
                              : ((d.dotacaoTotal && d.dotacaoTotal > 0)
                                ? d.dotacaoTotal
                                : emp);
                            const saldo = Math.max(0, emp - pag);
                            const pct = dotAtual > 0 ? (pag / dotAtual) * 100 : (emp > 0 ? (pag / emp) * 100 : 0);
                            const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");
                            const favFormatado = formatarFavorecidoDestino(d).principal;
                            const munFormatado = formatarMunicipioEnte(d);
                            const ehPago = pag > 0 && pag >= (dotAtual > 0 ? dotAtual * 0.9 : emp * 0.9);
                            const ehEmpenhado = emp > 0;
                            const situacaoTexto = d.ehSaldoPendente ? "A Definir" : ehPago ? "Pago Integral" : ehEmpenhado ? "Empenhado" : "Aguardando";

                            return (
                              <tr key={`${d.nroEmenda || d.numeroEmenda}-${i}`} className="hover:bg-slate-50/80 transition">
                                <td className="py-2.5 px-3 font-mono font-extrabold text-[#003366] whitespace-nowrap">
                                  {d.nroEmenda || d.numeroEmenda || `#${i + 1}`}
                                </td>

                                <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-xs">
                                  <div className="truncate font-bold text-slate-900" title={favFormatado}>
                                    {favFormatado}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    {d.cnpjFavorecido ? `CNPJ: ${d.cnpjFavorecido} • ` : ""}{d.tipoEnte || ""}
                                  </div>
                                  {d.ehSaldoPendente && (
                                    <div className="text-[10px] text-amber-700 font-medium italic mt-0.5">
                                      Aguardando nota de empenho
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                                  {munFormatado}
                                </td>

                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                  <span 
                                    className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe] inline-block"
                                    title={d.orgao || d.nomeOrgao || d.nomeOrgaoUge || ""}
                                  >
                                    {sigla}
                                  </span>
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                  {formatarMoeda(dotAtual)}
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 whitespace-nowrap">
                                  {formatarMoeda(emp)}
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 whitespace-nowrap">
                                  {formatarMoeda(liq)}
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                                  {formatarMoeda(pag)}
                                </td>

                                <td className="py-2.5 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                                  {pct.toFixed(1)}%
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 whitespace-nowrap">
                                  {formatarMoeda(saldo)}
                                </td>

                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                  <span 
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                      ehPago
                                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                        : ehEmpenhado
                                        ? "bg-amber-100 text-amber-800 border border-amber-300"
                                        : "bg-slate-100 text-slate-700 border border-slate-300"
                                    }`}
                                  >
                                    {situacaoTexto}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        {/* Linha de Rodapé da Tabela */}
                        <tfoot className="bg-[#003366] text-white font-extrabold border-t-2 border-[#002244]">
                          <tr>
                            <td colSpan={4} className="py-3 px-3 uppercase text-xs tracking-wider">
                              TOTAL GERAL ({destinosFiltrados.length} emendas)
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-white whitespace-nowrap">
                              {formatarMoeda(totFiltradoDot)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-[#fde68a] whitespace-nowrap">
                              {formatarMoeda(totFiltradoEmp)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-white whitespace-nowrap">
                              {formatarMoeda(totFiltradoLiq)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-[#a7f3d0] whitespace-nowrap">
                              {formatarMoeda(totFiltradoPag)}
                            </td>
                            <td className="py-3 px-3 text-center font-black text-[#a7f3d0] whitespace-nowrap">
                              {pctFiltradoPag.toFixed(1)}%
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-[#fde68a] whitespace-nowrap">
                              {formatarMoeda(totFiltradoSal)}
                            </td>
                            <td className="py-3 px-3"></td>
                          </tr>
                        </tfoot>
                      </table>
                    </EdgeScrollTableContainer>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ABA 0: EMENDAS INDIVIDUAIS LOA (CAMADA A: AUTORIZAÇÃO VS CAMADA B: EXECUÇÃO) */}
          {abaAtiva === "EMENDAS_LOA" && (
            <div className="space-y-4">
              {/* Banner de Segregação Contábil */}
              <div className="bg-blue-50/70 border border-blue-200/90 rounded-xl p-3.5 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#003366] shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-[#003366] font-bold">Princípio da Segregação de Camadas (Nota Técnica):</strong> A <strong className="text-slate-900">Camada A (Dotação LOA)</strong> representa a autorização orçamentária do parlamentar na Lei Orçamentária Anual; a <strong className="text-slate-900">Camada B (Execução SIAFI)</strong> expressa a emissão de notas de empenho e pagamentos efetivos. O <strong className="text-emerald-700 font-bold">Saldo a Empenhar</strong> é preservado de forma estritamente autônoma (Dotação Atual − Empenhado).
                </div>
              </div>

              {/* Tabela de Emendas Individuais */}
              {senador.emendasDetalhadas && senador.emendasDetalhadas.length > 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <EdgeScrollTableContainer id="grid-modal-emendas-loa-scroll" maxHeight="420px">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-black uppercase tracking-wider text-[10px] border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Emenda</th>
                          <th className="py-2.5 px-3">Tipo</th>
                          <th className="py-2.5 px-3 text-right">Dotação LOA</th>
                          <th className="py-2.5 px-3 text-right">Empenhado (SIAFI)</th>
                          <th className="py-2.5 px-3 text-right">Saldo a Empenhar</th>
                          <th className="py-2.5 px-3 text-center">% Emp.</th>
                          <th className="py-2.5 px-3 text-right">Liquidado</th>
                          <th className="py-2.5 px-3 text-right">Pago</th>
                          <th className="py-2.5 px-3 text-right">Saldo a Pagar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {senador.emendasDetalhadas.map((emenda, idx) => {
                          const dotacao = emenda.dotacaoAtual || 0;
                          const empenhado = emenda.valorEmpenhado || 0;
                          const saldoAEmp = emenda.saldoAEmpenhar !== undefined 
                            ? emenda.saldoAEmpenhar 
                            : Math.max(0, dotacao - empenhado);
                          const pctEmp = emenda.percentualEmpenhado || (dotacao > 0 ? (empenhado / dotacao) * 100 : 0);

                          return (
                            <tr key={emenda.idEmenda || idx} className="hover:bg-slate-50/80 transition">
                              <td className="py-2.5 px-3 font-bold text-[#003366]">
                                <div className="font-mono">Emenda {emenda.numeroEmenda}</div>
                                {emenda.ano && <div className="text-[10px] text-slate-400 font-normal">LOA {emenda.ano}</div>}
                              </td>

                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                  {emenda.tipoEmenda || "RP6"}
                                </span>
                              </td>

                              {/* Camada A: Dotação LOA */}
                              <td className="py-2.5 px-3 text-right font-black text-slate-900">
                                {formatarMoeda(dotacao)}
                              </td>

                              {/* Camada B: Empenhado SIAFI */}
                              <td className="py-2.5 px-3 text-right font-black text-amber-900">
                                {formatarMoeda(empenhado)}
                              </td>

                              {/* Saldo a Empenhar */}
                              <td className="py-2.5 px-3 text-right font-black text-emerald-800">
                                {formatarMoeda(saldoAEmp)}
                              </td>

                              {/* % Empenhado */}
                              <td className="py-2.5 px-3 text-center">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  pctEmp >= 90 ? "bg-emerald-50 text-emerald-800 border border-emerald-200" :
                                  pctEmp > 0 ? "bg-amber-50 text-amber-800 border border-amber-200" :
                                  "bg-slate-50 text-slate-500 border border-slate-200"
                                }`}>
                                  {pctEmp.toFixed(1)}%
                                </span>
                              </td>

                              {/* Liquidado */}
                              <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                                {formatarMoeda(emenda.valorLiquidado || 0)}
                              </td>

                              {/* Pago */}
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                {formatarMoeda(emenda.valorPago || 0)}
                              </td>

                              {/* Saldo a Pagar */}
                              <td className="py-2.5 px-3 text-right font-medium text-slate-600">
                                {formatarMoeda(emenda.saldoAPagar || Math.max(0, empenhado - (emenda.valorPago || 0)))}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </EdgeScrollTableContainer>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-slate-500 text-xs">
                  Não foram encontradas emendas individuais detalhadas cadastradas para este autor no exercício {anoExercicio}.
                </div>
              )}
            </div>
          )}

          {/* ABA: VISÃO DO DESTINO CANÔNICO CGU */}
          {abaAtiva === "DESTINOS_CGU" && (
            <div className="space-y-5">
              {/* Banner Informativo de Rastreabilidade SIAFI / Transferegov */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-xl p-3.5 flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <Info className="w-4 h-4 text-[#003366] shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-bold text-[#003366]">Rastreabilidade Real da Despesa (CGU / Transferegov):</span> Apuração canônica em 3 dimensões independentes (<strong className="text-slate-900">Localidade de Aplicação</strong>, <strong className="text-slate-900">Favorecido Financeiro</strong> e <strong className="text-slate-900">Recebedor/Convenente</strong>) sem geração de dados sintéticos ou rateios artificiais.
                    {fonteDestinoAtiva && (
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-600">Base Ativa:</span>
                        <span className="px-2 py-0.2 rounded text-[10px] font-black bg-blue-100 text-blue-900 border border-blue-200">
                          {fonteDestinoAtiva}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  id="btn-sincronizar-destinos-modal"
                  disabled={sincronizandoDestinos}
                  onClick={handleSincronizarDestinos}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#003366] hover:bg-[#002244] text-white shadow-xs transition cursor-pointer disabled:opacity-60 shrink-0"
                  title="Consultar Documentos de Despesa na Base Aberta da CGU e Transferegov"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${sincronizandoDestinos ? 'animate-spin' : ''}`} />
                  <span>{sincronizandoDestinos ? 'Atualizando CGU...' : 'Atualizar Dados CGU'}</span>
                </button>
              </div>

              {/* Mensagem de Feedback da Consulta */}
              {mensagemFeedback && (
                <div 
                  className={`p-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2 border animate-in fade-in duration-150 ${
                    mensagemFeedback.tipo === 'sucesso' 
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                      : 'bg-red-50 text-red-800 border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {mensagemFeedback.tipo === 'sucesso' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                    )}
                    <span>{mensagemFeedback.texto}</span>
                  </div>
                  <button 
                    onClick={() => setMensagemFeedback(null)} 
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Sub-filtro de Seleção de Dimensão / Bloco */}
              <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-200 pb-2">
                <div className="flex items-center gap-1 flex-wrap text-xs">
                  <span className="font-bold text-slate-600 mr-1 text-[11px] uppercase tracking-wider">Visualizar:</span>
                  <button
                    type="button"
                    onClick={() => setBlocoDestinoAtivo("TODOS")}
                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                      blocoDestinoAtivo === "TODOS" 
                        ? "bg-[#003366] text-white" 
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Todos os 3 Blocos
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlocoDestinoAtivo("BLOCO_A")}
                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                      blocoDestinoAtivo === "BLOCO_A" 
                        ? "bg-[#003366] text-white" 
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Bloco A (Localidade)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlocoDestinoAtivo("BLOCO_B")}
                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                      blocoDestinoAtivo === "BLOCO_B" 
                        ? "bg-[#003366] text-white" 
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Bloco B (Favorecidos)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlocoDestinoAtivo("BLOCO_C")}
                    className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                      blocoDestinoAtivo === "BLOCO_C" 
                        ? "bg-[#003366] text-white" 
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Bloco C (Transferegov)
                  </button>
                </div>
              </div>

              {/* BLOCO A: Localidade de aplicação (CGU) */}
              {(blocoDestinoAtivo === "TODOS" || blocoDestinoAtivo === "BLOCO_A") && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs space-y-0">
                  <div className="bg-slate-100/90 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-blue-700" />
                        <span>Bloco A. Localidade de aplicação (CGU)</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Onde o gasto público acontece, extraído diretamente da base Por Emenda da CGU
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                      {localidadesAplicacao.length} registro(s)
                    </span>
                  </div>

                  {localidadesAplicacao.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-white">
                      Nenhuma destinação territorial discriminada para este autor nos arquivos abertos da CGU até o momento.
                    </div>
                  ) : (
                    <EdgeScrollTableContainer id="grid-modal-bloco-a-scroll" maxHeight="300px">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10 whitespace-nowrap">
                          <tr>
                            <th className="py-2 px-3">Município de destinação</th>
                            <th className="py-2 px-3 text-center">UF</th>
                            <th className="py-2 px-3 text-center font-mono">IBGE</th>
                            <th className="py-2 px-3">Localidade do Gasto</th>
                            <th className="py-2 px-3 text-right">Empenhado</th>
                            <th className="py-2 px-3 text-right">Liquidado</th>
                            <th className="py-2 px-3 text-right">Pago</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {localidadesAplicacao.map((loc, i) => (
                            <tr key={`${loc.codigoEmenda}-${loc.codigoIbge || i}`} className="hover:bg-slate-50/80 transition">
                              <td className="py-2 px-3 font-bold text-slate-900">
                                {loc.municipioDestino || loc.localidadeGasto || 'Não informado'}
                              </td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">{loc.ufDestino || '-'}</td>
                              <td className="py-2 px-3 text-center font-mono text-[11px] text-slate-600">{loc.codigoIbge || '-'}</td>
                              <td className="py-2 px-3 text-slate-700 max-w-[200px] truncate" title={loc.localidadeGasto}>
                                {loc.localidadeGasto}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-amber-700">{formatarMoeda(loc.valorEmpenhado)}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-blue-700">{formatarMoeda(loc.valorLiquidado)}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">{formatarMoeda(loc.valorPago)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </EdgeScrollTableContainer>
                  )}
                </div>
              )}

              {/* BLOCO B: Favorecido financeiro */}
              {(blocoDestinoAtivo === "TODOS" || blocoDestinoAtivo === "BLOCO_B") && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs space-y-0">
                  <div className="bg-slate-100/90 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Bloco B. Favorecido financeiro</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Favorecidos que receberam as ordens bancárias ou empenhos (Base Por Favorecido CGU)
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                      {favorecidosFinanceiros.length} favorecido(s)
                    </span>
                  </div>

                  {favorecidosFinanceiros.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-white">
                      Nenhum favorecido financeiro individualizado registrado nos arquivos da CGU para este autor.
                    </div>
                  ) : (
                    <EdgeScrollTableContainer id="grid-modal-bloco-b-scroll" maxHeight="300px">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10 whitespace-nowrap">
                          <tr>
                            <th className="py-2 px-3">Favorecido</th>
                            <th className="py-2 px-3 font-mono">Código</th>
                            <th className="py-2 px-3">Natureza Jurídica</th>
                            <th className="py-2 px-3">Município do Favorecido</th>
                            <th className="py-2 px-3 text-center">UF</th>
                            <th className="py-2 px-3 text-right">Valor Recebido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {favorecidosFinanceiros.map((fav, i) => (
                            <tr key={`${fav.codigoFavorecido}-${i}`} className="hover:bg-slate-50/80 transition">
                              <td className="py-2 px-3 font-bold text-slate-900 max-w-[250px] truncate" title={fav.nomeFavorecido}>
                                {fav.nomeFavorecido}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{fav.codigoFavorecido}</td>
                              <td className="py-2 px-3 text-slate-600 max-w-[180px] truncate" title={fav.naturezaJuridica || ''}>
                                {fav.naturezaJuridica || 'Não informada'}
                              </td>
                              <td className="py-2 px-3 text-slate-700">{fav.municipioFavorecido || 'Não informado'}</td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">{fav.ufFavorecido || '-'}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                                {formatarMoeda(fav.valorRecebido)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </EdgeScrollTableContainer>
                  )}
                </div>
              )}

              {/* BLOCO C: Recebedor/Convenente (Transferegov) */}
              {(blocoDestinoAtivo === "TODOS" || blocoDestinoAtivo === "BLOCO_C") && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs space-y-0">
                  <div className="bg-slate-100/90 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                        <FileCheck className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Bloco C. Recebedor/Convenente (Transferegov)</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Entes e entidades celebrantes de convênios, contratos de repasse e emendas Pix (Art. 166-A)
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
                      {transferenciasInstrumentos.length} instrumento(s)
                    </span>
                  </div>

                  {transferenciasInstrumentos.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-white">
                      Nenhum convênio ou transferência especial localizada no Transferegov.br para este autor.
                    </div>
                  ) : (
                    <EdgeScrollTableContainer id="grid-modal-bloco-c-scroll" maxHeight="300px">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10 whitespace-nowrap">
                          <tr>
                            <th className="py-2 px-3 font-mono">Instrumento</th>
                            <th className="py-2 px-3">Recebedor/Convenente</th>
                            <th className="py-2 px-3">Município</th>
                            <th className="py-2 px-3 text-center">UF</th>
                            <th className="py-2 px-3 text-right">Valor do Instrumento</th>
                            <th className="py-2 px-3 text-right">Valor Liberado</th>
                            <th className="py-2 px-3 text-center">Situação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {transferenciasInstrumentos.map((tr, i) => (
                            <tr key={`${tr.instrumentoId}-${i}`} className="hover:bg-slate-50/80 transition">
                              <td className="py-2 px-3 font-mono font-bold text-[#003366]">{tr.instrumentoId}</td>
                              <td className="py-2 px-3 font-bold text-slate-900 max-w-[220px] truncate" title={tr.recebedorNome}>
                                {tr.recebedorNome}
                              </td>
                              <td className="py-2 px-3 text-slate-700">{tr.municipioRecebedor || 'Não informado'}</td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">{tr.ufRecebedor || '-'}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                                {tr.valorInstrumento != null ? formatarMoeda(tr.valorInstrumento) : '-'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                                {tr.valorLiberado != null ? formatarMoeda(tr.valorLiberado) : '-'}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                                  {tr.situacao || 'Em execução'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </EdgeScrollTableContainer>
                  )}
                </div>
              )}

              {/* Controles de Filtro e Busca para a Tabela Consolidada */}
              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaDestino}
                      onChange={e => setBuscaDestino(e.target.value)}
                      placeholder="Filtrar favorecido, CNPJ, ministério ou documento..."
                      className="w-full pl-9 pr-8 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366]"
                    />
                    {buscaDestino && (
                      <button 
                        onClick={() => setBuscaDestino("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600">Tipo de Ente:</span>
                    <select
                      value={filtroTipoEnte}
                      onChange={e => setFiltroTipoEnte(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#003366] font-medium"
                    >
                      <option value="TODOS">Todos os Entes</option>
                      <option value="Prefeitura Municipal">Prefeituras Municipais</option>
                      <option value="Governo Estadual">Governos Estaduais</option>
                      <option value="Fundo de Saúde / Hospital">Fundos de Saúde / Hospitais</option>
                      <option value="Educação / Ensino Superior">Educação / Ensino Superior</option>
                      <option value="Entidade Pública / OSC">Entidades / OSCs</option>
                    </select>
                  </div>
                </div>

                {/* Tabela de Destinos */}
                {destinosFiltrados.length === 0 ? (
                  <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600">Nenhum favorecido encontrado para os filtros aplicados.</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Tente remover os termos de busca.</p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs bg-white">
                    <EdgeScrollTableContainer id="grid-modal-destinos-cgu-scroll" maxHeight="400px">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10 whitespace-nowrap">
                          <tr>
                            <th className="py-2.5 px-3">Nro. Emenda</th>
                            <th className="py-2.5 px-3 bg-amber-50/80 text-amber-950 border-x border-amber-200/60">Município de Destino</th>
                            <th className="py-2.5 px-2.5 text-center">IBGE</th>
                            <th className="py-2.5 px-3">Favorecido</th>
                            <th className="py-2.5 px-3 text-center">Doc. SIAFI / NE</th>
                            <th className="py-2.5 px-3 text-center">Órgão</th>
                            <th className="py-2.5 px-3">Ação</th>
                            <th className="py-2.5 px-3 text-right">Empenhado</th>
                            <th className="py-2.5 px-3 text-right">Liquidado</th>
                            <th className="py-2.5 px-3 text-right">Pago</th>
                            <th className="py-2.5 px-3 text-center">RP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {destinosFiltrados.map((d, index) => (
                            <tr key={`${d.cnpjFavorecido || d.notaEmpenho}-${index}`} className="hover:bg-slate-50 transition">
                              <td className="py-2.5 px-3 font-mono font-bold text-[#003366] whitespace-nowrap">
                                {d.nroEmenda || d.numeroEmenda || `#${index + 1}`}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap bg-amber-50/40 border-x border-amber-100">
                                <div className="flex items-center gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>
                                    {(d as any).municipioDestino || 
                                     (d as any).municipioAplicacao || 
                                     ((d.localidadeGasto && d.localidadeGasto !== 'Nacional' && !d.localidadeGasto.includes('Não informado')) ? d.localidadeGasto : null) || 
                                     'Não identificado na fonte oficial'}
                                  </span>
                                  {((d as any).ufDestino || (d as any).ufAplicacao || d.uf) && (
                                    <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200">
                                      {(d as any).ufDestino || (d as any).ufAplicacao || d.uf}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-col gap-0.5">
                                  {((d as any).municipioDestino || (d as any).municipioAplicacao || d.codigoIbge || (d as any).statusIdentificacaoDestino === 'MUNICIPIO_APLICACAO_OFICIAL') ? (
                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 w-fit">
                                      <span>✓ Município oficial de aplicação</span>
                                    </span>
                                  ) : d.origemDestino === 'TRANSFEREGOV_PIX' || (d as any).statusIdentificacaoDestino === 'MUNICIPIO_TRANSFEREGOV' ? (
                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 w-fit">
                                      <span>✓ Transferegov (Art. 166-A)</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 w-fit">
                                      <span>! Não identificado na fonte oficial</span>
                                    </span>
                                  )}
                                  {d.municipioFavorecido && (
                                    <span className="text-[9.5px] text-slate-500 font-medium">
                                      Favorecido sediado em: {d.municipioFavorecido}{d.ufFavorecido ? `/${d.ufFavorecido}` : ''}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {d.codigoIbge || '-'}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-xs">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate font-bold" title={formatarFavorecidoDestino(d).principal}>
                                    {formatarFavorecidoDestino(d).principal}
                                  </span>
                                  {d.origemDestino === 'SIAFI_PORTAL' && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-blue-100 text-blue-900 border border-blue-200 shrink-0">
                                      SIAFI
                                    </span>
                                  )}
                                  {d.origemDestino === 'TRANSFEREGOV_PIX' && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-100 text-emerald-900 border border-emerald-200 shrink-0">
                                      Pix Art.166-A
                                    </span>
                                  )}
                                  {d.origemDestino === 'CGU_EMENDAS_POR_FAVORECIDO' && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-100 text-purple-900 border border-purple-200 shrink-0">
                                      CGU Aberto
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                  <span>{formatarMunicipioEnte(d)}</span>
                                  {d.cnpjFavorecido && (
                                    <span className="font-mono text-slate-600 bg-slate-100 px-1 rounded">
                                      CNPJ: {d.cnpjFavorecido}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-[11px] whitespace-nowrap">
                                {d.notaEmpenho ? (
                                  <span 
                                    className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-800 border border-slate-200" 
                                    title={d.faseDespesa ? `Fase: ${d.faseDespesa}` : undefined}
                                  >
                                    {d.notaEmpenho}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap" title={d.orgao || d.nomeOrgaoUge || d.nomeOrgao}>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold inline-block" title={d.orgao || d.nomeOrgaoUge || d.nomeOrgao}>
                                  {d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "")}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 max-w-[160px] truncate" title={d.acao || d.acaoOrcamentaria}>
                                {d.acao || d.acaoOrcamentaria}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 whitespace-nowrap">
                                {formatarMoeda(d.empenhado ?? d.valorEmpenhado ?? 0)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 whitespace-nowrap">
                                {formatarMoeda(d.liquidado ?? d.valorLiquidado ?? 0)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                                {formatarMoeda(d.pago ?? d.valorPago ?? 0)}
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200">
                                  {d.rp || d.tipoEmenda || "RP6"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </EdgeScrollTableContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ABA 2: VISÃO DA ORIGEM */}
          {abaAtiva === "ORIGEM" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cartão de Identificação Parlamentar */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-[#003366]" />
                    <span>Identificação da Origem Legislativa</span>
                  </h4>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Casa Legislativa:</span>
                      <span className="font-bold text-slate-800">
                        {senador.casa === "CAMARA" ? "Câmara dos Deputados (CD)" : "Senado Federal (SF)"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Bancada Partidária:</span>
                      <span className="font-bold text-slate-800">{senador.partido || "Sem partido"}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Unidade da Federação:</span>
                      <span className="font-bold text-slate-800">{senador.uf}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Código Autor no Orçamento (LOA):</span>
                      <span className="font-mono font-bold text-[#003366]">{senador.codigoAutorOrcamento}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Código Parlamentar Senado:</span>
                      <span className="font-mono text-slate-700">{senador.codigoParlamentar}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">E-mail Institucional:</span>
                      <span className="font-mono text-slate-700">{senador.email}</span>
                    </div>
                  </div>
                </div>

                {/* Cartão de Classificação das Emendas */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>Regime Constitucional das Emendas</span>
                  </h4>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Tipo Principal:</span>
                      <span className="font-bold text-slate-800">RP 6 - Emendas Individuais Impositivas</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Fundamentação:</span>
                      <span className="font-bold text-slate-800">Art. 166, §§ 9º e 11 da CF/88</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Mínimo para Saúde (ASPS):</span>
                      <span className="font-bold text-emerald-700">50% da cota individual</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500">Modalidades:</span>
                      <span className="font-bold text-slate-800">Transferências Especiais (PIX) e Definidas</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Total de Emendas LOA:</span>
                      <span className="font-bold text-[#003366]">{senador.quantidadeEmendas} emendas aprovadas</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lotes de Emendas na Lei Orçamentária Anual */}
              {senador.lotesLoa.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#003366]" />
                    <span>Histórico de Lotes no Orçamento Geral da União (LOA)</span>
                  </h4>

                  <EdgeScrollTableContainer id="grid-modal-lotes-loa-scroll" maxHeight="300px">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3">Ano de Execução</th>
                          <th className="py-2 px-3">Qtd. de Emendas</th>
                          <th className="py-2 px-3">Matéria Legislativa</th>
                          <th className="py-2 px-3">Tipo Orçamentário</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {senador.lotesLoa.map((lote, i) => (
                          <tr key={i} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-800">{lote.anoExecucao}</td>
                            <td className="py-2 px-3 font-semibold text-[#003366]">{lote.qtdEmendas} emendas</td>
                            <td className="py-2 px-3 text-slate-600">PLN nº {lote.numeroMateria}/{lote.anoMateria}</td>
                            <td className="py-2 px-3 text-slate-600">{lote.tipoMateria || "Lei Orçamentária Anual"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </EdgeScrollTableContainer>
                </div>
              )}
            </div>
          )}

          {/* ABA 3: EXECUÇÃO FINANCEIRA */}
          {abaAtiva === "FINANCEIRO" && (
            <div className="space-y-6">
              {senador.dotacaoTotal === 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-amber-900">
                  <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <div className="font-black text-amber-950 uppercase tracking-wide">
                      Sem Dotação Individual Direta na Base Orçamentária para este Exercício
                    </div>
                    <p className="leading-relaxed text-amber-900">
                      Na base oficial de execução orçamentária, este registro parlamentar consta com cota orçamentária zerada (R$ 0,00) para o exercício de {anoExercicio}. No regime orçamentário federal (Art. 166 da Constituição Federal), isso ocorre quando o mandato foi exercido em condição de suplência, quando o parlamentar esteve em licença formal durante a janela de alocação orçamentária da LOA, ou quando as emendas da cadeira parlamentar foram executadas sob a titularidade originária do mandato.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="text-xs font-bold text-slate-500 uppercase">Dotação Atual Autorizada</div>
                  <div className="text-xl font-black text-[#003366] mt-1">R$ {formatarMilhoes(senador.dotacaoTotal)} mi</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-medium">{formatarMoeda(senador.dotacaoTotal)}</div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <div className="text-xs font-bold text-amber-800 uppercase">Valor Empenhado</div>
                  <div className="text-xl font-black text-amber-900 mt-1">R$ {formatarMilhoes(senador.valorEmpenhado)} mi</div>
                  <div className="text-[11px] text-amber-700 font-bold mt-0.5">{senador.percentualEmpenhado}% • {formatarMoeda(senador.valorEmpenhado)}</div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <div className="text-xs font-bold text-emerald-800 uppercase">Valor Pago</div>
                  <div className="text-xl font-black text-emerald-900 mt-1">R$ {formatarMilhoes(senador.valorPago)} mi</div>
                  <div className="text-[11px] text-emerald-700 font-bold mt-0.5">{senador.percentualPago}% • {formatarMoeda(senador.valorPago)}</div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="text-xs font-bold text-slate-500 uppercase">Saldo a Pagar</div>
                  <div className="text-xl font-black text-slate-800 mt-1">R$ {formatarMilhoes(senador.saldoAPagar)} mi</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-medium">{formatarMoeda(senador.saldoAPagar)}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex items-center justify-between">
          <div className="text-[11px] text-slate-500">
            Fonte: Orçamento Geral da União (Cadastro e Execução Orçamentária) • Congresso Nacional (SF e CD) • Transferegov.br
          </div>

          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition cursor-pointer shadow-2xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
