import React, { useState, useMemo } from "react";
import { 
  ItemConsolidadoDestino, 
  VisaoDestinoTipo,
  DestinoEmendaItem,
  SenadorPtEmendas
} from "../types";
import { 
  Layers, 
  ExternalLink, 
  Landmark, 
  MapPin, 
  Building2, 
  FileText, 
  Info, 
  ChevronRight,
  Sparkles,
  FileSpreadsheet,
  X,
  CheckCircle2,
  Users,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Search,
  Code2,
  Database,
  Eye,
  User,
  AlertCircle
} from "lucide-react";
import { Tooltip } from "./Tooltip";
import { NOMES_PARTIDOS_COMPLETOS, obterEstiloBadgePartido } from "../utils/emendasConsolidador";
import { formatarDataHoraExibicao } from "../utils/dateUtils";
import { verificarAutorPossuiDotacaoAtiva2026 } from "../data/parlamentaresOficiais2026";
import { AvatarParlamentar } from "./AvatarParlamentar";
import { GridNotasRodapeTabela } from "./GridNotasRodapeTabela";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { EntesFederativosModal } from "./EntesFederativosModal";
import { ParametrosExportacaoEntes } from "../utils/exportEntesFederativos";
import { formatarFavorecidoDestino } from "../utils/classificacaoEntesUtils";

interface EmendasConsolidadoTableProps {
  itens: ItemConsolidadoDestino[];
  tipoDestino: VisaoDestinoTipo;
  anoExercicio: number;
  dataHoraConsulta?: string;
  onAbrirFontesConsultadas?: () => void;
  onAbrirDadosBrutos?: () => void;
  onSelecionarItem?: (item: ItemConsolidadoDestino) => void;
  onSelecionarSenador?: (senador: SenadorPtEmendas) => void;
  senadoresReferencia?: SenadorPtEmendas[];
}

type CampoOrdenacao = 
  | "titulo"
  | "casa"
  | "qtdIndicacoes"
  | "dotacaoTotal"
  | "valorEmpenhado"
  | "valorPago"
  | "saldoAPagar"
  | "qtdAutores";

function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(valor);
}

function formatarMilhoes(valor: number): string {
  const milhoes = valor / 1_000_000;
  return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const EmendasConsolidadoTable: React.FC<EmendasConsolidadoTableProps> = ({
  itens,
  tipoDestino,
  anoExercicio,
  dataHoraConsulta,
  onAbrirFontesConsultadas,
  onAbrirDadosBrutos,
  onSelecionarItem,
  onSelecionarSenador,
  senadoresReferencia
}) => {
  const [modalItemAberto, setModalItemAberto] = useState<ItemConsolidadoDestino | null>(null);
  const [filtroBuscaParlamentarModal, setFiltroBuscaParlamentarModal] = useState("");
  const [modalAutoresItem, setModalAutoresItem] = useState<ItemConsolidadoDestino | null>(null);
  const [filtroBuscaAutoresModal, setFiltroBuscaAutoresModal] = useState("");
  const [modalEntesAberto, setModalEntesAberto] = useState<ParametrosExportacaoEntes | null>(null);

  const dataHoraFormatada = useMemo(() => {
    return formatarDataHoraExibicao(dataHoraConsulta);
  }, [dataHoraConsulta]);

  // Estado de Ordenação Interativa de Colunas
  const [campoOrdenacao, setCampoOrdenacao] = useState<CampoOrdenacao>("dotacaoTotal");
  const [direcaoOrdenacao, setDirecaoOrdenacao] = useState<"asc" | "desc">("desc");

  const handleAlternarOrdenacao = (campo: CampoOrdenacao) => {
    if (campoOrdenacao === campo) {
      setDirecaoOrdenacao(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setCampoOrdenacao(campo);
      // Para texto (título), o padrão inicial é A-Z (asc); para valores e quantidades, maior primeiro (desc)
      setDirecaoOrdenacao(campo === "titulo" ? "asc" : "desc");
    }
  };

  const getRotuloColunaPrincipal = () => {
    switch (tipoDestino) {
      case "PARTIDO": return "Partido";
      case "ESTADO": return "Estado / Bancada Estadual";
      case "CASA": return "Origem";
      case "ACAO": return "Ação Orçamentária (LOA)";
      case "MUNICIPIO": return "Município de Aplicação (Destino)";
      case "ORGAO": return "Órgão Executor Federal / Ministério";
      case "TIPO_ENTE": return "Tipo de Ente Destinatário";
      case "TIPO_EMENDA": return "Tipo de Emenda (Resultado Primário)";
      case "TIPO_AUTOR": return "Tipo de Autor Parlamentar";
      case "PARLAMENTAR": return "Parlamentar";
      default: return "Destinação Orçamentária";
    }
  };

  const getIconeColuna = () => {
    switch (tipoDestino) {
      case "PARTIDO": return <Landmark className="w-4 h-4 text-[#003366]" />;
      case "ESTADO": return <MapPin className="w-4 h-4 text-[#003366]" />;
      case "CASA": return <Landmark className="w-4 h-4 text-[#003366]" />;
      case "TIPO_EMENDA": return <Layers className="w-4 h-4 text-[#003366]" />;
      case "TIPO_AUTOR": return <Users className="w-4 h-4 text-[#003366]" />;
      case "ACAO": return <Layers className="w-4 h-4 text-[#003366]" />;
      case "MUNICIPIO": return <MapPin className="w-4 h-4 text-[#003366]" />;
      case "ORGAO": return <Building2 className="w-4 h-4 text-[#003366]" />;
      default: return <Landmark className="w-4 h-4 text-[#003366]" />;
    }
  };

  // Itens ordenados dinamicamente pela coluna e direção selecionadas
  const itensOrdenados = useMemo(() => {
    return [...itens].sort((a, b) => {
      let res = 0;
      switch (campoOrdenacao) {
        case "titulo":
          res = a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" });
          break;
        case "casa":
          res = (a.casa || "").localeCompare(b.casa || "");
          break;
        case "qtdIndicacoes":
          res = a.qtdIndicacoes - b.qtdIndicacoes;
          break;
        case "dotacaoTotal":
          res = a.dotacaoTotal - b.dotacaoTotal;
          break;
        case "valorEmpenhado":
          res = a.valorEmpenhado - b.valorEmpenhado;
          break;
        case "valorPago":
          res = a.valorPago - b.valorPago;
          break;
        case "saldoAPagar":
          res = a.saldoAPagar - b.saldoAPagar;
          break;
        case "qtdAutores":
          res = (a.autores?.length || 0) - (b.autores?.length || 0);
          break;
        default:
          res = b.dotacaoTotal - a.dotacaoTotal;
      }
      return direcaoOrdenacao === "asc" ? res : -res;
    });
  }, [itens, campoOrdenacao, direcaoOrdenacao]);

  const ocultarColunaAutores = tipoDestino === "PARTIDO" || tipoDestino === "ESTADO" || tipoDestino === "CASA" || tipoDestino === "PARLAMENTAR";

  // Renderizador de cabeçalho ordenável com indicação visual de seta
  const renderThOrdenavel = (
    campo: CampoOrdenacao,
    rotulo: string,
    alinhamento: "left" | "center" | "right" = "left",
    minWidth: string = "min-w-[130px]"
  ) => {
    const ativo = campoOrdenacao === campo;
    return (
      <th 
        className={`py-3 px-4 ${minWidth} select-none cursor-pointer transition-colors ${
          ativo ? "bg-slate-200/90 text-[#003366] font-black" : "hover:bg-slate-200/60"
        }`}
        onClick={() => handleAlternarOrdenacao(campo)}
        title={`Clique para ordenar por ${rotulo} (${ativo && direcaoOrdenacao === 'asc' ? 'mudar para decrescente' : 'mudar para crescente'})`}
      >
        <div className={`flex items-center gap-1.5 ${
          alinhamento === "right" ? "justify-end" : alinhamento === "center" ? "justify-center" : "justify-start"
        }`}>
          <span>{rotulo}</span>
          {ativo ? (
            direcaoOrdenacao === "asc" ? (
              <ArrowUp className="w-3.5 h-3.5 text-[#003366] shrink-0 stroke-[2.5]" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-[#003366] shrink-0 stroke-[2.5]" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0 opacity-40 hover:opacity-100 transition" />
          )}
        </div>
      </th>
    );
  };

  // Parlamentares do modal filtrados pela busca
  const autoresModalFiltrados = useMemo(() => {
    if (!modalItemAberto) return [];
    if (!filtroBuscaParlamentarModal.trim()) return modalItemAberto.autores;
    const termo = filtroBuscaParlamentarModal.toLowerCase();
    return modalItemAberto.autores.filter(a => 
      a.nome.toLowerCase().includes(termo) ||
      a.uf.toLowerCase().includes(termo) ||
      (a.partido && a.partido.toLowerCase().includes(termo))
    );
  }, [modalItemAberto, filtroBuscaParlamentarModal]);

  // Autores do modal específico de autores filtrados pela busca
  const autoresDoModalFiltrados = useMemo(() => {
    if (!modalAutoresItem) return [];
    if (!filtroBuscaAutoresModal.trim()) return modalAutoresItem.autores;
    const termo = filtroBuscaAutoresModal.toLowerCase().trim();
    return modalAutoresItem.autores.filter(a => 
      a.nome.toLowerCase().includes(termo) ||
      a.uf.toLowerCase().includes(termo) ||
      (a.partido && a.partido.toLowerCase().includes(termo))
    );
  }, [modalAutoresItem, filtroBuscaAutoresModal]);

  return (
    <>
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-omni-md overflow-hidden">
      {/* Barra de Título e Metadados da Tabela Consolidada */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#003366]/10 text-[#003366] flex items-center justify-center border border-[#003366]/20 shrink-0">
            {getIconeColuna()}
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-[#003366] uppercase tracking-wide flex items-center gap-2">
              <span>Valores Consolidados por {getRotuloColunaPrincipal().split("(")[0].trim()}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                {itens.length} {itens.length === 1 ? "registro" : "registros"}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Dados orçamentários do Congresso Nacional (Câmara e Senado) • Exercício {anoExercicio} • <span className="font-semibold text-emerald-800">Valores em R$ milhão</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onAbrirFontesConsultadas && (
            <button
              id="btn-badge-fontes-consultadas-emendas-consolidado"
              type="button"
              onClick={onAbrirFontesConsultadas}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#003366] bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 shadow-2xs transition-all cursor-pointer group shrink-0"
              title="Ver relação completa de fontes e APIs consultadas no Congresso Nacional (Câmara e Senado)"
            >
              <Database className="w-3.5 h-3.5 text-[#003366] group-hover:scale-110 transition-transform shrink-0" />
              <span>Fontes Consultadas</span>
              <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#003366] shrink-0" />
            </button>
          )}

          {onAbrirDadosBrutos && (
            <button
              id="btn-badge-dados-brutos-emendas-consolidado"
              type="button"
              onClick={onAbrirDadosBrutos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#003366] bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 shadow-2xs transition-all cursor-pointer group shrink-0"
              title="Visualizar dados brutos (JSON) das consultas realizadas às APIs oficiais"
            >
              <Code2 className="w-3.5 h-3.5 text-emerald-700 group-hover:scale-110 transition-transform shrink-0" />
              <span>Dados Brutos da API</span>
              <span className="bg-emerald-100 text-emerald-800 text-[9.5px] px-1.5 py-0.2 rounded font-mono font-bold">JSON</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Dados Consolidados */}
      <EdgeScrollTableContainer id="grid-emendas-consolidado-scroll">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            {tipoDestino === "PARLAMENTAR" ? (
              <tr className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[10.5px]">
                {renderThOrdenavel("titulo", "Parlamentar / Bancada", "left", "min-w-[260px]")}
                {renderThOrdenavel("dotacaoTotal", "Dotação", "center", "min-w-[140px]")}
                {renderThOrdenavel("valorEmpenhado", "Empenhado", "left", "min-w-[160px]")}
                {renderThOrdenavel("valorPago", "Pago", "left", "min-w-[160px]")}
                {renderThOrdenavel("saldoAPagar", "Saldo a Pagar", "center", "min-w-[140px]")}
                {renderThOrdenavel("qtdIndicacoes", "Emendas", "center", "min-w-[120px]")}
              </tr>
            ) : (
              <tr className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[10.5px]">
                {renderThOrdenavel(
                  "titulo", 
                  getRotuloColunaPrincipal(), 
                  "left", 
                  tipoDestino === "PARTIDO" ? "w-[140px] min-w-[120px] max-w-[160px]" : "min-w-[260px]"
                )}
                
                {/* Nas consolidações por partido, indicar OBS com badges de Senadores, Deputados e Destinações */}
                {tipoDestino === "PARTIDO" && (
                  renderThOrdenavel("casa", "OBS", "center", "min-w-[130px] w-[140px]")
                )}

                {/* Coluna com o botão interativo para abrir a relação de autores */}
                {!ocultarColunaAutores && (
                  renderThOrdenavel("qtdAutores", "Autores", "center", "min-w-[125px] w-[135px]")
                )}

                {renderThOrdenavel("dotacaoTotal", "Dotação", "center", "min-w-[140px]")}
                {renderThOrdenavel("valorEmpenhado", "Empenhado", "left", "min-w-[160px]")}
                {renderThOrdenavel("valorPago", "Pago", "left", "min-w-[160px]")}
                {renderThOrdenavel("saldoAPagar", "Saldo a Pagar", "center", "min-w-[140px]")}
                {renderThOrdenavel("qtdIndicacoes", "Emendas", "center", "min-w-[120px]")}
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {itensOrdenados.length === 0 ? (
              <tr>
                <td colSpan={tipoDestino === "PARLAMENTAR" ? 6 : (1 + (tipoDestino === "PARTIDO" ? 1 : 0) + (!ocultarColunaAutores ? 1 : 0) + 5)} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Info className="w-8 h-8 text-slate-300" />
                    <p className="text-sm font-semibold text-slate-600">Nenhum resultado encontrado para os filtros selecionados.</p>
                    <p className="text-xs text-slate-400">Altere o filtro de visão ou limpe o termo de busca.</p>
                  </div>
                </td>
              </tr>
            ) : tipoDestino === "PARLAMENTAR" ? (
              itensOrdenados.map((item, idx) => {
                const eCamara = item.casa === "CAMARA";
                const eSenador = item.casa === "SENADO" || !item.casa;
                const matchingSenador = senadoresReferencia?.find(s => 
                  s.nomeParlamentar === item.titulo || 
                  s.nomeCompleto === item.titulo ||
                  s.codigoParlamentar === item.id ||
                  s.codigoAutorOrcamento === item.id
                );
                const foraBase = matchingSenador?.foraBaseCanonica ?? !verificarAutorPossuiDotacaoAtiva2026(matchingSenador || item.titulo || item.id).autorOficial;
                const handleAbrirDetalhes = () => {
                  if (matchingSenador && onSelecionarSenador) {
                    onSelecionarSenador(matchingSenador);
                  } else {
                    setModalItemAberto(item);
                    if (onSelecionarItem) onSelecionarItem(item);
                  }
                };

                return (
                  <tr 
                    key={item.id || idx}
                    onClick={handleAbrirDetalhes}
                    className="hover:bg-slate-50/90 transition cursor-pointer group"
                  >
                    {/* Identificação do Parlamentar */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarParlamentar 
                          foto={item.autores[0]?.foto || item.foto} 
                          nome={item.titulo} 
                          casa={item.casa} 
                        />
                        <div className="min-w-0 space-y-1">
                          <span className="font-black text-black text-sm sm:text-base group-hover:text-[#003366] transition block leading-tight">
                            {item.titulo}
                          </span>
                          <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                            {eCamara && (
                              <span 
                                title="Deputado(a) Federal - Câmara dos Deputados"
                                className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-emerald-800 text-white border border-emerald-900 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                              >
                                Deputado
                              </span>
                            )}
                            {eSenador && (
                              <span 
                                title="Senador(a) da República - Senado Federal"
                                className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-blue-900 text-white border border-blue-950 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                              >
                                Senador
                              </span>
                            )}
                            {item.partido && item.partido !== "S/PARTIDO" && (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold leading-none shadow-2xs ${obterEstiloBadgePartido(item.partido)}`}>
                                {item.partido}{item.uf ? `-${item.uf}` : ""}
                              </span>
                            )}
                            {foraBase && (
                              <span 
                                title="Autor não consta na base canônica oficial de parlamentares da LOA 2026"
                                className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-amber-500 text-white border border-amber-600 shadow-[0_2px_4px_rgba(0,0,0,0.35)] inline-flex items-center gap-1"
                              >
                                <AlertCircle className="w-2.5 h-2.5 text-white shrink-0" />
                                Fora da Base Canônica
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Dotação */}
                    <td 
                      className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                      title={`Valor integral: ${formatarMoeda(item.dotacaoTotal)}`}
                    >
                      <div className="font-black text-slate-900 text-xs sm:text-sm">
                        R$ {formatarMilhoes(item.dotacaoTotal)} mi
                      </div>
                      <div className="text-[11px] text-slate-400 font-medium">
                        {formatarMoeda(item.dotacaoTotal)}
                      </div>
                    </td>

                    {/* Empenhado */}
                    <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(item.valorEmpenhado)}`}>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                              R$ {formatarMilhoes(item.valorEmpenhado)} mi
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {formatarMoeda(item.valorEmpenhado)}
                            </div>
                          </div>
                          <span 
                            title={`${((item.valorEmpenhado / (item.dotacaoTotal || 1)) * 100).toFixed(2)}%`}
                            className="text-xs sm:text-sm font-bold text-amber-900 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 leading-none shrink-0"
                          >
                            {item.percentualEmpenhado.toFixed(1)}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                          <div 
                            className="bg-amber-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                            style={{ width: `${Math.min(100, item.percentualEmpenhado)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Pago */}
                    <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(item.valorPago)}`}>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                              R$ {formatarMilhoes(item.valorPago)} mi
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {formatarMoeda(item.valorPago)}
                            </div>
                          </div>
                          <span 
                            title={`${((item.valorPago / (item.dotacaoTotal || 1)) * 100).toFixed(2)}%`}
                            className="text-xs sm:text-sm font-bold text-emerald-900 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200/80 leading-none shrink-0"
                          >
                            {item.percentualPago.toFixed(1)}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                          <div 
                            className="bg-emerald-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                            style={{ width: `${Math.min(100, item.percentualPago)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Saldo a Pagar */}
                    <td 
                      className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                      title={`Valor integral: ${formatarMoeda(item.saldoAPagar)}`}
                    >
                      <div className="font-black text-slate-900 text-xs sm:text-sm">
                        R$ {formatarMilhoes(item.saldoAPagar)} mi
                      </div>
                      <div className="text-[11px] text-slate-400 font-medium">
                        {formatarMoeda(item.saldoAPagar)}
                      </div>
                    </td>

                    {/* Emendas (Última coluna da tabela) */}
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          id={`btn-emendas-${item.id || idx}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAbrirDetalhes();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition cursor-pointer shadow-xs whitespace-nowrap"
                          title="Ver emendas deste parlamentar"
                        >
                          <span>{item.qtdIndicacoes} {item.qtdIndicacoes === 1 ? "emenda" : "emendas"}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              itensOrdenados.map((item, idx) => (
                <tr 
                  key={item.id || idx}
                  className="hover:bg-blue-50/40 transition-colors group"
                >
                  {/* Identificação Principal: Na consolidação por Partido, sigla; por Órgão, apenas nome oficial */}
                  <td className={`py-3 px-4 ${tipoDestino === "PARTIDO" ? "w-[140px] max-w-[160px]" : ""}`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {tipoDestino === "PARTIDO" ? (
                          <div>
                            <span 
                              className="font-black text-black text-sm sm:text-base leading-snug cursor-pointer hover:text-[#003366] transition inline-block"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFiltroBuscaParlamentarModal("");
                                setModalItemAberto(item);
                              }}
                              title={`Clique para ver os parlamentares de ${item.titulo}`}
                            >
                              {item.titulo}
                            </span>
                            {(item.partidoCompleto || NOMES_PARTIDOS_COMPLETOS[item.titulo]) && (
                              <div className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5 max-w-[140px] truncate" title={item.partidoCompleto || NOMES_PARTIDOS_COMPLETOS[item.titulo]}>
                                {item.partidoCompleto || NOMES_PARTIDOS_COMPLETOS[item.titulo]}
                              </div>
                            )}
                          </div>
                        ) : tipoDestino === "ORGAO" ? (
                          <div>
                            <span className="font-black text-black text-sm sm:text-base leading-snug">
                              {item.nomeOrgao || item.titulo}
                            </span>
                            <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 mt-0.5">
                              <span>Órgão Orçamentário da União</span>
                              {item.codigoOrgao && item.codigoOrgao !== "00000" && (
                                <span className="text-[10px] text-slate-400 font-mono" title={`Código Oficial SIOP: ${item.codigoOrgao}`}>
                                  • Cód. {item.codigoOrgao}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : tipoDestino === "MUNICIPIO" ? (
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                              <span className="font-black text-black text-sm sm:text-base leading-snug">
                                {item.titulo}
                              </span>
                              {item.uf && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                                  {item.uf}
                                </span>
                              )}
                              {item.tipoClassificacao === 'MULTIPLO' ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-blue-50 text-blue-800 border border-blue-300">
                                  <span>Destinação Intermunicipal</span>
                                </span>
                              ) : item.tipoClassificacao === 'ESTADUAL' ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-purple-50 text-purple-800 border border-purple-300">
                                  <span>Governo Estadual</span>
                                </span>
                              ) : item.tipoClassificacao === 'NAO_INFORMADO' ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                                  <span>A Discriminar</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                  <span>Aplicação Municipal</span>
                                </span>
                              )}
                            </div>
                            {item.subtitulo && (
                              <div className="text-[11px] text-slate-500 font-mono font-medium mt-0.5">
                                {item.subtitulo}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="font-black text-black text-sm sm:text-base leading-snug">
                            {item.titulo}
                          </span>
                        )}

                        {/* Marcação ao lado do nome: NÃO exibir em PARTIDO, ORGAO ou MUNICIPIO */}
                        {tipoDestino !== "PARTIDO" && tipoDestino !== "ORGAO" && tipoDestino !== "MUNICIPIO" && item.casa && (
                          <span 
                            title={item.casa === "CAMARA" ? "Câmara dos Deputados (CD)" : item.casa === "SENADO" ? "Senado Federal (SF)" : "Congresso Nacional (CN)"}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold bg-white leading-none shadow-2xs ${
                              item.casa === "CAMARA" 
                                ? "text-emerald-700 border border-emerald-500"
                                : item.casa === "SENADO"
                                ? "text-blue-700 border border-blue-400"
                                : "text-purple-700 border border-purple-400"
                            }`}
                          >
                            {item.casa === "CAMARA" ? "CD" : item.casa === "SENADO" ? "SF" : "CN"}
                          </span>
                        )}
                      </div>

                      {/* Na visão por ESTADO ou CASA: o número de parlamentares é mostrado abaixo do nome e é interativo */}
                      {ocultarColunaAutores && tipoDestino !== "PARTIDO" && tipoDestino !== "ORGAO" ? (
                        <div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFiltroBuscaParlamentarModal("");
                              setModalItemAberto(item);
                            }}
                            className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-semibold text-slate-700 hover:text-[#003366] bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 rounded-lg px-2.5 py-1 transition cursor-pointer group/btn shadow-sm hover:shadow"
                            title="Clique para ver a relação completa de parlamentares deste grupo"
                          >
                            <Users className="w-3.5 h-3.5 text-slate-500 group-hover/btn:text-[#003366] group-hover/btn:scale-105 transition shrink-0" />
                            <span className="underline decoration-slate-300 group-hover/btn:decoration-[#003366] underline-offset-2 font-medium">
                              {item.subtitulo}
                            </span>
                            <ChevronRight className="w-3 h-3 text-slate-400 group-hover/btn:text-[#003366] group-hover/btn:translate-x-0.5 transition shrink-0" />
                          </button>
                        </div>
                      ) : (
                        tipoDestino !== "PARTIDO" && tipoDestino !== "ORGAO" && item.subtitulo && (
                          <div className="text-[11px] text-slate-500 font-medium">
                            {item.subtitulo}
                          </div>
                        )
                      )}

                      {item.orgaoUge && tipoDestino === "ACAO" && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          <span>{item.orgaoUge}</span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Coluna OBS para consolidações por partido: badges para Senadores, Deputados e Destinações fixos um acima do outro com fonte reduzida */}
                  {tipoDestino === "PARTIDO" && (() => {
                    const qtdSen = item.autores.filter(a => a.casa === "SENADO" || (!a.casa && (a as any).tipoAutor === "SENADOR")).length;
                    const qtdDep = item.autores.filter(a => a.casa === "CAMARA" || (a as any).tipoAutor === "DEPUTADO").length;
                    const qtdDest = item.qtdIndicacoes;

                    return (
                      <td className="py-2.5 px-3 text-center align-middle">
                        <div 
                          className="flex flex-col items-center justify-center gap-1 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFiltroBuscaParlamentarModal("");
                            setModalItemAberto(item);
                          }}
                          title="Clique para ver os parlamentares deste partido"
                        >
                          {qtdSen > 0 && (
                            <span 
                              title={`${qtdSen} ${qtdSen === 1 ? 'Senador' : 'Senadores'} no partido`}
                              className="inline-flex items-center justify-center w-[108px] px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-blue-900 border border-blue-950 text-white shadow-[0_1.5px_3px_rgba(0,0,0,0.35)] whitespace-nowrap leading-none"
                            >
                              {qtdSen} {qtdSen === 1 ? "Senador" : "Senadores"}
                            </span>
                          )}
                          {qtdDep > 0 && (
                            <span 
                              title={`${qtdDep} ${qtdDep === 1 ? 'Deputado' : 'Deputados'} no partido`}
                              className="inline-flex items-center justify-center w-[108px] px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-800 border border-emerald-900 text-white shadow-[0_1.5px_3px_rgba(0,0,0,0.35)] whitespace-nowrap leading-none"
                            >
                              {qtdDep} {qtdDep === 1 ? "Deputado" : "Deputados"}
                            </span>
                          )}
                          <span 
                            title={`${qtdDest} ${qtdDest === 1 ? 'Destinação' : 'Destinações'} orçamentárias`}
                            className="inline-flex items-center justify-center w-[108px] px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-800 border border-slate-900 text-white shadow-[0_1.5px_3px_rgba(0,0,0,0.35)] whitespace-nowrap leading-none"
                          >
                            {qtdDest} {qtdDest === 1 ? "destinação" : "destinações"}
                          </span>
                        </div>
                      </td>
                    );
                  })()}

                  {/* Autores: Retirados nomes e fotos da tabela e inserido ícone que abre janela modal */}
                  {!ocultarColunaAutores && (
                    <td className="py-3 px-3 text-center">
                      <button 
                        id={`btn-autores-modal-${item.id || idx}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFiltroBuscaAutoresModal("");
                          setModalAutoresItem(item);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#003366] hover:text-white bg-blue-50 hover:bg-[#003366] active:scale-[0.98] border border-blue-200 hover:border-[#003366] shadow-2xs hover:shadow transition-all cursor-pointer group"
                        title={`Clique para abrir janela com foto e nome dos ${item.autores.length} autor(es)`}
                      >
                        <Users className="w-3.5 h-3.5 text-[#003366] group-hover:text-white transition shrink-0" />
                        <span>{item.autores.length} {item.autores.length === 1 ? "autor" : "autores"}</span>
                      </button>
                    </td>
                  )}

                  {/* Dotação Total em R$ Milhões - centralizado na coluna */}
                  <td 
                    className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                    title={`Valor integral: ${formatarMoeda(item.dotacaoTotal)}`}
                  >
                    <div className="font-black text-slate-900 text-xs sm:text-sm">
                      R$ {formatarMilhoes(item.dotacaoTotal)} mi
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      {formatarMoeda(item.dotacaoTotal)}
                    </div>
                  </td>

                  {/* Empenhado em R$ Milhões e % */}
                  <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(item.valorEmpenhado)}`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                            R$ {formatarMilhoes(item.valorEmpenhado)} mi
                          </div>
                          <div className="text-[11px] text-slate-400 font-medium">
                            {formatarMoeda(item.valorEmpenhado)}
                          </div>
                        </div>
                        <span className="text-xs sm:text-sm font-bold text-amber-900 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 leading-none shrink-0">
                          {item.percentualEmpenhado.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                        <div 
                          className="bg-amber-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                          style={{ width: `${Math.min(item.percentualEmpenhado, 100)}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Pago em R$ Milhões e % */}
                  <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(item.valorPago)}`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                            R$ {formatarMilhoes(item.valorPago)} mi
                          </div>
                          <div className="text-[11px] text-slate-400 font-medium">
                            {formatarMoeda(item.valorPago)}
                          </div>
                        </div>
                        <span className="text-xs sm:text-sm font-bold text-emerald-900 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200/80 leading-none shrink-0">
                          {item.percentualPago.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                        <div 
                          className="bg-emerald-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                          style={{ width: `${Math.min(item.percentualPago, 100)}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Saldo a Pagar em R$ Milhões - centralizado na coluna */}
                  <td 
                    className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                    title={`Valor integral: ${formatarMoeda(item.saldoAPagar)}`}
                  >
                    <div className="font-black text-slate-900 text-xs sm:text-sm">
                      R$ {formatarMilhoes(item.saldoAPagar)} mi
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      {formatarMoeda(item.saldoAPagar)}
                    </div>
                  </td>

                  {/* Emendas (Última coluna da tabela de agrupamento) */}
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        id={`btn-emendas-grupo-${item.id || idx}`}
                        onClick={() => {
                          setFiltroBuscaParlamentarModal("");
                          setModalItemAberto(item);
                          if (onSelecionarItem) onSelecionarItem(item);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#003366] bg-white hover:bg-blue-50 border border-[#003366] transition cursor-pointer shadow-xs whitespace-nowrap"
                        title="Ver emendas detalhadas deste agrupamento"
                      >
                        <span>{item.qtdIndicacoes} {item.qtdIndicacoes === 1 ? "emenda" : "emendas"}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </EdgeScrollTableContainer>

      {/* Rodapé da Tabela */}
      <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
        <div>
          Exibindo <strong>{itens.length}</strong> registro(s) consolidado(s) • <span className="font-semibold text-emerald-800">Valores expressos em R$ milhão</span>
        </div>
        <div className="font-semibold text-[#003366]">
          Clique no botão de emendas para abrir a listagem detalhada
        </div>
      </div>

      {/* Modal de Detalhamento com Lista de Parlamentares e Municípios */}
      {modalItemAberto && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setModalItemAberto(null)}
        >
          <div 
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3.5rem)] overflow-hidden flex flex-col shadow-2xl border border-slate-200 my-2 sm:my-6 animate-in zoom-in-95 duration-150 shrink-0"
            onClick={e => e.stopPropagation()}
          >
            {/* Topo do Modal */}
            <div className="p-4 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-amber-300">
                  <Landmark className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                    {modalItemAberto.titulo}
                  </h3>
                  <p className="text-xs text-blue-100 font-medium">
                    {modalItemAberto.subtitulo || "Destinações orçamentárias detalhadas"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalItemAberto(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resumo Numérico do Grupo em R$ Milhões */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-50 border-b border-slate-200 text-xs">
              <div className="p-2 bg-white rounded-lg border border-slate-200 text-center" title={formatarMoeda(modalItemAberto.dotacaoTotal)}>
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Dotação Atual</span>
                <span className="font-normal text-slate-900 text-sm sm:text-base">{formatarMilhoes(modalItemAberto.dotacaoTotal)}</span>
              </div>
              <div className="p-2 bg-white rounded-lg border border-slate-200 text-center" title={formatarMoeda(modalItemAberto.valorEmpenhado)}>
                <span className="text-[10px] text-blue-700 font-bold block uppercase">Empenhado ({modalItemAberto.percentualEmpenhado.toFixed(1)}%)</span>
                <span className="font-normal text-slate-900 text-sm sm:text-base">{formatarMilhoes(modalItemAberto.valorEmpenhado)}</span>
              </div>
              <div className="p-2 bg-white rounded-lg border border-slate-200 text-center" title={formatarMoeda(modalItemAberto.valorPago)}>
                <span className="text-[10px] text-emerald-700 font-bold block uppercase">Pago ({modalItemAberto.percentualPago.toFixed(1)}%)</span>
                <span className="font-normal text-slate-900 text-sm sm:text-base">{formatarMilhoes(modalItemAberto.valorPago)}</span>
              </div>
              <div className="p-2 bg-white rounded-lg border border-slate-200 text-center" title={formatarMoeda(modalItemAberto.saldoAPagar)}>
                <span className="text-[10px] text-slate-600 font-bold block uppercase">Saldo a Pagar</span>
                <span className="font-normal text-slate-900 text-sm sm:text-base">{formatarMilhoes(modalItemAberto.saldoAPagar)}</span>
              </div>
            </div>

            {/* Seção Principal: Lista Completa de Parlamentares da Legenda */}
            {modalItemAberto.autores.length > 0 && (
              <div className="p-4 pb-2 space-y-2.5 border-b border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#003366]" />
                    <span>Parlamentares da Legenda ({modalItemAberto.autores.length})</span>
                  </h4>
                  {modalItemAberto.autores.length > 6 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Filtrar parlamentar..."
                        value={filtroBuscaParlamentarModal}
                        onChange={e => setFiltroBuscaParlamentarModal(e.target.value)}
                        className="pl-8 pr-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#003366] w-48"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-56 overflow-y-auto p-1.5 border border-slate-200 rounded-xl bg-white">
                  {autoresModalFiltrados.map((a, aIdx) => {
                    const prefixo = a.casa === "CAMARA" ? "Dep." : "Sen.";
                    return (
                      <div 
                        key={`${a.nome}-${a.codigo || aIdx}`}
                        className="flex items-center gap-2 p-2 rounded-lg bg-slate-50/80 hover:bg-blue-50/50 border border-slate-200 shadow-2xs text-xs transition"
                      >
                        <AvatarParlamentar
                          foto={a.foto}
                          nome={a.nome}
                          casa={a.casa}
                          className="w-7 h-7"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-slate-900 text-[11.5px] truncate leading-tight">
                            {prefixo} {a.nome}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                            <span className="font-bold text-slate-700">{a.uf}</span>
                            <span>•</span>
                            <span>{a.casa === "CAMARA" ? "Câmara" : "Senado"}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {autoresModalFiltrados.length === 0 && (
                    <div className="col-span-full py-4 text-center text-xs text-slate-400">
                      Nenhum parlamentar encontrado com o filtro informado.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Lista de Municípios e Favorecidos Contemplados */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-slate-600 tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#003366]" />
                  <span>Municípios e Favorecidos Contemplados ({modalItemAberto.destinosItens.length})</span>
                </h4>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {modalItemAberto.destinosItens.map((d, i) => (
                  <div key={d.id || i} className="p-3 hover:bg-slate-50 transition space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        {/* Município de Destino / Aplicação */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="font-extrabold text-slate-900 text-sm">
                            {d.localidadeGasto || d.municipioFavorecido || "Não identificado na fonte oficial"}
                          </span>
                          {d.uf && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                              {d.uf}
                            </span>
                          )}
                          {d.codigoIbge && (
                            <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                              IBGE: {d.codigoIbge}
                            </span>
                          )}
                          {d.codigoIbge || (d as any).statusIdentificacaoDestino === 'MUNICIPIO_APLICACAO_OFICIAL' ? (
                            <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                              ✓ Município oficial
                            </span>
                          ) : d.origemDestino === 'TRANSFEREGOV_PIX' || (d as any).statusIdentificacaoDestino === 'MUNICIPIO_TRANSFEREGOV' ? (
                            <span className="text-[9.5px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                              ✓ Transferegov (Art. 166-A)
                            </span>
                          ) : d.municipioFavorecido ? (
                            <span className="text-[9.5px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                              ○ Município do favorecido
                            </span>
                          ) : (
                            <span className="text-[9.5px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                              ! Não identificado
                            </span>
                          )}
                        </div>

                        {/* Favorecido e Documento */}
                        <div className="font-bold text-[#003366] text-xs flex items-center gap-1.5 flex-wrap">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{formatarFavorecidoDestino(d).principal}</span>
                          {d.origemDestino === 'SIAFI_PORTAL' && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-blue-100 text-blue-900 border border-blue-200">
                              SIAFI
                            </span>
                          )}
                          {d.origemDestino === 'TRANSFEREGOV_PIX' && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-100 text-emerald-900 border border-emerald-200">
                              Pix Art.166-A
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                          {d.municipioFavorecido && d.municipioFavorecido !== d.localidadeGasto && (
                            <span>Mun. Favorecido: <strong className="text-slate-700">{d.municipioFavorecido} ({d.ufFavorecido || d.uf})</strong> • </span>
                          )}
                          <span>CNPJ: <strong className="font-mono text-slate-700">{d.cnpjFavorecido || "-"}</strong></span>
                          {d.notaEmpenho && (
                            <>
                              <span>•</span>
                              <span>Doc/NE: <strong className="font-mono text-slate-700">{d.notaEmpenho}</strong></span>
                            </>
                          )}
                          <span>•</span>
                          <span>Tipo: <strong className="text-slate-700">{d.tipoEnte || "Órgão / Entidade"}</strong></span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          {d.tipoEmenda || d.rp || "RP6"}
                        </span>
                        {d.valorEmpenhado !== undefined && (
                          <div className="text-[11px] font-mono text-slate-700">
                            Emp.: <strong>{formatarMoeda(d.valorEmpenhado)}</strong>
                          </div>
                        )}
                        {d.valorPago !== undefined && d.valorPago > 0 && (
                          <div className="text-[11px] font-mono text-emerald-700">
                            Pago: <strong>{formatarMoeda(d.valorPago)}</strong>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100 flex-wrap gap-2">
                      <div>
                        Autor: <strong className="text-[#003366]">{d.nomeSenador} ({d.ufSenador})</strong>
                      </div>
                      <div className="text-slate-500 font-medium">
                        Órgão: <strong className="text-slate-700">{d.nomeOrgaoUge}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Rodapé do Modal */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setModalItemAberto(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-[#003366] hover:bg-[#002244] transition cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Dedicado para Visualização de Autores (com Fotos, Nomes, Partidos e Casas) */}
      {modalAutoresItem && (
        <div 
          id="modal-autores-consolidado"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={() => setModalAutoresItem(null)}
        >
          <div 
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3.5rem)] overflow-hidden flex flex-col shadow-2xl border border-slate-200 my-2 sm:my-6 animate-in zoom-in-95 duration-150 shrink-0"
            onClick={e => e.stopPropagation()}
          >
            {/* Topo da Janela */}
            <div className="p-4 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-sm sm:text-base leading-tight truncate">
                    Autores / Parlamentares
                  </h3>
                  <p className="text-xs text-blue-100 font-medium truncate">
                    {modalAutoresItem.nomeOrgao || modalAutoresItem.titulo}
                    {modalAutoresItem.codigoOrgao && modalAutoresItem.codigoOrgao !== "00000" && (
                      <span className="opacity-80 font-mono ml-1.5">
                        (Cód. {modalAutoresItem.codigoOrgao})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAutoresItem(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0 ml-2"
                title="Fechar janela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Barra de Ações do Modal: Contagem de Autores e Campo de Busca */}
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs text-slate-600 font-semibold">
                Total: <strong className="text-slate-900">{modalAutoresItem.autores.length}</strong> {modalAutoresItem.autores.length === 1 ? "parlamentar com destinações" : "parlamentares com destinações"}
              </div>

              {modalAutoresItem.autores.length > 4 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Buscar por nome, partido ou UF..."
                    value={filtroBuscaAutoresModal}
                    onChange={e => setFiltroBuscaAutoresModal(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#003366] w-64 text-slate-800"
                  />
                </div>
              )}
            </div>

            {/* Lista com Cards dos Autores com Fotos e Nomes */}
            <div className="p-4 overflow-y-auto max-h-[60vh] bg-slate-50/40">
              {autoresDoModalFiltrados.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600">Nenhum autor encontrado para a busca informada.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {autoresDoModalFiltrados.map((autor, idx) => {
                    const ehDeputado = autor.casa === "CAMARA" || (autor as any).tipoAutor === "DEPUTADO";
                    const cargoLabel = ehDeputado ? "Deputado Federal" : "Senador";
                    const qtdDestinacoesDoAutor = modalAutoresItem.destinosItens.filter(d => 
                      d.autor === autor.nome || d.nomeSenador === autor.nome
                    ).length;

                    return (
                      <div
                        key={`${autor.nome}-${autor.codigoAutorOrcamento || idx}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-white hover:bg-blue-50/40 border border-slate-200 shadow-2xs hover:shadow transition-all"
                      >
                        {/* Foto Oficial do Parlamentar */}
                        <div className="relative shrink-0">
                          <AvatarParlamentar
                            foto={autor.foto}
                            nome={autor.nome}
                            casa={autor.casa || (ehDeputado ? "CAMARA" : "SENADO")}
                            className="w-11 h-11"
                          />
                          <span 
                            title={ehDeputado ? "Câmara dos Deputados" : "Senado Federal"}
                            className={`absolute -bottom-1 -right-1 px-1 py-0.2 rounded text-[8.5px] font-black border shadow-2xs ${
                              ehDeputado 
                                ? "bg-emerald-600 border-emerald-700 text-white" 
                                : "bg-blue-700 border-blue-800 text-white"
                            }`}
                          >
                            {ehDeputado ? "CD" : "SF"}
                          </span>
                        </div>

                        {/* Informações: Nome, Cargo, Partido/UF e Indicações */}
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-slate-900 text-xs sm:text-[13px] leading-snug truncate" title={autor.nome}>
                            {autor.nome}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 font-medium mt-0.5">
                            <span>{cargoLabel}</span>
                            <span>•</span>
                            <span className="font-bold text-slate-700">{autor.partido ? `${autor.partido}/` : ""}{autor.uf}</span>
                          </div>
                          {qtdDestinacoesDoAutor > 0 && (
                            <div className="text-[10px] text-blue-700 font-semibold mt-0.5">
                              {qtdDestinacoesDoAutor} {qtdDestinacoesDoAutor === 1 ? "destinação" : "destinações"}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Rodapé da Janela */}
            <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div>
                Mostrando <strong>{autoresDoModalFiltrados.length}</strong> de <strong>{modalAutoresItem.autores.length}</strong> autor(es)
              </div>
              <button
                type="button"
                onClick={() => setModalAutoresItem(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-700 font-bold rounded-lg border border-slate-200 cursor-pointer transition"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Janela Modal de Visão por Ente da Federação e Setor Privado */}
      {modalEntesAberto && (
        <EntesFederativosModal
          dados={modalEntesAberto}
          onFechar={() => setModalEntesAberto(null)}
        />
      )}
    </div>

    {/* Grid de notas abaixo do grid da tabela com as observações oficiais */}
    <GridNotasRodapeTabela
      dataSenado={dataHoraConsulta}
      dataArquivoBase={dataHoraConsulta}
    />
    </>
  );
};
