import React, { useState, useMemo, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Building2, 
  ChevronRight, 
  ExternalLink, 
  Info, 
  CheckCircle2, 
  TrendingUp, 
  Users,
  Landmark,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Code2,
  Database,
  User,
  Search,
  RefreshCw,
  FileCode,
  FileSpreadsheet,
  FileText,
  Download,
  AlertCircle
} from "lucide-react";
import { SenadorPtEmendas } from "../types";
import { formatarDataHoraExibicao } from "../utils/dateUtils";
import { obterEstiloBadgePartido } from "../utils/emendasConsolidador";
import { verificarAutorPossuiDotacaoAtiva2026 } from "../data/parlamentaresOficiais2026";
import { AvatarParlamentar } from "./AvatarParlamentar";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { GridNotasRodapeTabela } from "./GridNotasRodapeTabela";
import { EntesFederativosModal } from "./EntesFederativosModal";
import { ParametrosExportacaoEntes } from "../utils/exportEntesFederativos";

interface EmendasTableProps {
  senadores: SenadorPtEmendas[];
  onSelecionarSenador: (senador: SenadorPtEmendas) => void;
  anoExercicio: number;
  dataHoraConsulta?: string;
  onAbrirFontesConsultadas?: () => void;
  onAbrirDadosBrutos?: () => void;
  onIniciarConsulta: () => void;
  carregando: boolean;
  foiConsultado: boolean;
  onExportarHtml?: () => void;
  onExportarExcel?: () => void;
  onExportarCsv?: () => void;
}

type CampoOrdenacaoParlamentar = 
  | "nome"
  | "codigoAutor"
  | "qtdEmendas"
  | "dotacaoTotal"
  | "valorEmpenhado"
  | "saldoAEmpenhar"
  | "valorPago"
  | "saldoAPagar"
  | "qtdDestinos";

export const EmendasTable: React.FC<EmendasTableProps> = ({
  senadores,
  onSelecionarSenador,
  anoExercicio,
  dataHoraConsulta,
  onAbrirFontesConsultadas,
  onAbrirDadosBrutos,
  onIniciarConsulta,
  carregando,
  foiConsultado,
  onExportarHtml,
  onExportarExcel,
  onExportarCsv
}) => {
  const [campoOrdenacao, setCampoOrdenacao] = useState<CampoOrdenacaoParlamentar>("dotacaoTotal");
  const [direcaoOrdenacao, setDirecaoOrdenacao] = useState<"asc" | "desc">("desc");
  const [modalEntesAberto, setModalEntesAberto] = useState<ParametrosExportacaoEntes | null>(null);

  const dataHoraFormatada = useMemo(() => {
    return formatarDataHoraExibicao(dataHoraConsulta);
  }, [dataHoraConsulta]);

  const handleAlternarOrdenacao = (campo: CampoOrdenacaoParlamentar) => {
    if (campoOrdenacao === campo) {
      setDirecaoOrdenacao(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setCampoOrdenacao(campo);
      setDirecaoOrdenacao(campo === "nome" ? "asc" : "desc");
    }
  };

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

  const senadoresOrdenados = useMemo(() => {
    return [...senadores].sort((a, b) => {
      let res = 0;
      switch (campoOrdenacao) {
        case "nome":
          res = a.nomeParlamentar.localeCompare(b.nomeParlamentar, "pt-BR", { sensitivity: "base" });
          break;
        case "codigoAutor":
          res = a.codigoAutorOrcamento.localeCompare(b.codigoAutorOrcamento);
          break;
        case "qtdEmendas":
          res = a.quantidadeEmendas - b.quantidadeEmendas;
          break;
        case "dotacaoTotal":
          res = a.dotacaoTotal - b.dotacaoTotal;
          break;
        case "valorEmpenhado":
          res = a.valorEmpenhado - b.valorEmpenhado;
          break;
        case "saldoAEmpenhar": {
          const sA = a.saldoAEmpenhar !== undefined ? a.saldoAEmpenhar : Math.max(0, a.dotacaoTotal - a.valorEmpenhado);
          const sB = b.saldoAEmpenhar !== undefined ? b.saldoAEmpenhar : Math.max(0, b.dotacaoTotal - b.valorEmpenhado);
          res = sA - sB;
          break;
        }
        case "valorPago":
          res = a.valorPago - b.valorPago;
          break;
        case "saldoAPagar":
          res = a.saldoAPagar - b.saldoAPagar;
          break;
        case "qtdDestinos":
          res = a.destinos.length - b.destinos.length;
          break;
        default:
          res = b.dotacaoTotal - a.dotacaoTotal;
      }
      return direcaoOrdenacao === "asc" ? res : -res;
    });
  }, [senadores, campoOrdenacao, direcaoOrdenacao]);

  const renderThOrdenavel = (
    campo: CampoOrdenacaoParlamentar,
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
        title={`Clique para ordenar por ${rotulo}`}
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

  // Se ainda não iniciou a consulta
  if (!foiConsultado) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-2xl p-8 sm:p-12 text-center shadow-sm">
        <div className="max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#003366]/10 text-[#003366] flex items-center justify-center mx-auto border border-[#003366]/20 shadow-sm">
            <Landmark className="w-8 h-8" />
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-black uppercase tracking-wider text-[#003366]">
              Consulta de Emendas Parlamentares
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
              Consulte a execução orçamentária oficial de senadores da República e deputados federais com dados consolidados do Orçamento da União, Senado Federal e Câmara dos Deputados para o exercício <strong>{anoExercicio}</strong>.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onIniciarConsulta}
              disabled={carregando}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider text-white bg-[#003366] hover:bg-[#002244] active:scale-[0.98] shadow-omni-btn transition cursor-pointer disabled:opacity-50"
            >
              {carregando ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
              ) : (
                <Search className="w-4 h-4 text-white" />
              )}
              <span>{carregando ? "Consultando Bases Oficiais..." : "Iniciar Pesquisa"}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            Fontes: Orçamento Geral da União, Senado Federal, Câmara dos Deputados e Transferegov.br
          </p>
        </div>
      </div>
    );
  }

  const qtdSenadores = senadores.filter(s => (s.casa === "SENADO" || !s.casa) && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
  const qtdDeputados = senadores.filter(s => s.casa === "CAMARA" && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
  const qtdBancadas = senadores.filter(s => s.tipoAutor === "BANCADA").length;
  const qtdComissoes = senadores.filter(s => s.tipoAutor === "COMISSAO").length;
  const temCamara = qtdDeputados > 0;
  const temSenado = qtdSenadores > 0;
  const rotuloBancada = temCamara && temSenado 
    ? "Congresso Nacional:" 
    : temCamara 
    ? "Câmara dos Deputados:" 
    : "Senado Federal:";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="w-full"
    >
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-omni-md overflow-hidden">
      {/* Tabela de Parlamentares */}
      <EdgeScrollTableContainer id="grid-emendas-scroll-container">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100/90 text-slate-700 font-black uppercase tracking-wider text-[11px] border-b border-slate-200">
            <tr>
              {renderThOrdenavel("nome", "Parlamentar / Bancada", "left", "min-w-[200px]")}
              {renderThOrdenavel("dotacaoTotal", "Dotação LOA", "center", "min-w-[130px]")}
              {renderThOrdenavel("valorEmpenhado", "Empenhado", "left", "min-w-[150px]")}
              {renderThOrdenavel("saldoAEmpenhar", "Saldo a Empenhar", "center", "min-w-[140px]")}
              {renderThOrdenavel("valorPago", "Pago", "left", "min-w-[150px]")}
              {renderThOrdenavel("saldoAPagar", "Saldo a Pagar", "center", "min-w-[130px]")}
              {renderThOrdenavel("qtdEmendas", "Emendas", "center", "min-w-[120px]")}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {senadoresOrdenados.map((senador, idx) => {
              const eBancada = senador.tipoAutor === "BANCADA" || (senador.nomeParlamentar || "").startsWith("Bancada");
              const eComissao = senador.tipoAutor === "COMISSAO" || (senador.nomeParlamentar || "").startsWith("Comissão") || (senador.tipoEmenda === "RP8");
              const eCamara = !eBancada && !eComissao && (senador.casa === "CAMARA" || senador.tipoAutor === "DEPUTADO");
              const eSenador = !eBancada && !eComissao && !eCamara;
              return (
                <tr 
                  key={`${senador.codigoParlamentar || senador.codigoAutorOrcamento || senador.nomeParlamentar}-${senador.casa || ''}-${idx}`}
                  onClick={() => onSelecionarSenador(senador)}
                  className="hover:bg-slate-50/90 transition cursor-pointer group"
                >
                  {/* Coluna 1: Foto e Nome com badges abaixo do cargo */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <AvatarParlamentar 
                        foto={senador.foto} 
                        nome={senador.nomeParlamentar} 
                        casa={senador.casa} 
                      />
                      <div className="min-w-0 space-y-1">
                        <span className="font-black text-black text-sm sm:text-base group-hover:text-[#003366] transition block leading-tight">
                          {senador.nomeParlamentar}
                        </span>
                        {/* Badges da Categoria/Casa (Deputados em verde, Senadores em azul) e Partido */}
                        <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                          {/* Badge de Deputado (Verde escuro com fonte branca e sombra preta) */}
                          {eCamara && (
                            <span 
                              title="Deputado(a) Federal - Câmara dos Deputados"
                              className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-emerald-800 text-white border border-emerald-900 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                            >
                              Deputado
                            </span>
                          )}

                          {/* Badge de Senador (Azul escuro com fonte branca e sombra preta) */}
                          {eSenador && (
                            <span 
                              title="Senador(a) da República - Senado Federal"
                              className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-blue-900 text-white border border-blue-950 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                            >
                              Senador
                            </span>
                          )}

                          {/* Badge de Bancada (Roxo escuro com fonte branca e sombra) */}
                          {eBancada && (
                            <span 
                              title="Bancada Estadual"
                              className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-purple-900 text-white border border-purple-950 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                            >
                              Bancada
                            </span>
                          )}

                          {/* Badge de Comissão (Laranja escuro com fonte branca e sombra preta) */}
                          {eComissao && (
                            <span 
                              title="Comissão Temática / CMO"
                              className="px-2 py-0.5 rounded text-[10px] font-black leading-none bg-orange-800 text-white border border-orange-900 shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                            >
                              Comissão
                            </span>
                          )}

                          {/* Badge do Partido - exibido SOMENTE para parlamentares individuais com partido definido */}
                          {!eBancada && !eComissao && senador.partido && senador.partido !== "S/PARTIDO" && (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold leading-none shadow-2xs ${obterEstiloBadgePartido(senador.partido)}`}>
                              {senador.partido}{senador.uf ? `-${senador.uf}` : ""}
                            </span>
                          )}

                          {/* Marcador de Autor Fora da Base Canônica Oficial */}
                          {(senador.foraBaseCanonica ?? !verificarAutorPossuiDotacaoAtiva2026(senador).autorOficial) && (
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

                  {/* Coluna 2: Dotação Total em R$ milhão - centralizado na coluna */}
                  <td 
                    className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                    title={`Valor integral: ${formatarMoeda(senador.dotacaoTotal)}`}
                  >
                    <div className="font-black text-slate-900 text-xs sm:text-sm">
                      R$ {formatarMilhoes(senador.dotacaoTotal)} mi
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      {formatarMoeda(senador.dotacaoTotal)}
                    </div>
                  </td>

                  {/* Coluna 3: Valor Empenhado em R$ milhão (% Empenho) */}
                  <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(senador.valorEmpenhado)}`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                            R$ {formatarMilhoes(senador.valorEmpenhado)} mi
                          </div>
                          <div className="text-[11px] text-slate-400 font-medium">
                            {formatarMoeda(senador.valorEmpenhado)}
                          </div>
                        </div>
                        <span 
                          title={`${((senador.valorEmpenhado / (senador.dotacaoTotal || 1)) * 100).toFixed(2)}%`}
                          className="text-xs sm:text-sm font-bold text-amber-900 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 leading-none shrink-0"
                        >
                          {senador.percentualEmpenhado.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                        <div 
                          className="bg-amber-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                          style={{ width: `${Math.min(100, senador.percentualEmpenhado)}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Coluna Saldo a Empenhar em R$ milhão (Dotação LOA - Empenhado) */}
                  <td 
                    className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                    title={`Saldo a Empenhar: ${formatarMoeda(senador.saldoAEmpenhar !== undefined ? senador.saldoAEmpenhar : Math.max(0, senador.dotacaoTotal - senador.valorEmpenhado))}`}
                  >
                    <div className="font-black text-emerald-800 text-xs sm:text-sm">
                      R$ {formatarMilhoes(senador.saldoAEmpenhar !== undefined ? senador.saldoAEmpenhar : Math.max(0, senador.dotacaoTotal - senador.valorEmpenhado))} mi
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      {formatarMoeda(senador.saldoAEmpenhar !== undefined ? senador.saldoAEmpenhar : Math.max(0, senador.dotacaoTotal - senador.valorEmpenhado))}
                    </div>
                  </td>

                  {/* Coluna 4: Valor Pago em R$ milhão (% Pago) */}
                  <td className="py-3 px-4 text-left" title={`Valor integral: ${formatarMoeda(senador.valorPago)}`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                            R$ {formatarMilhoes(senador.valorPago)} mi
                          </div>
                          <div className="text-[11px] text-slate-400 font-medium">
                            {formatarMoeda(senador.valorPago)}
                          </div>
                        </div>
                        <span 
                          title={`${((senador.valorPago / (senador.dotacaoTotal || 1)) * 100).toFixed(2)}%`}
                          className="text-xs sm:text-sm font-bold text-emerald-900 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200/80 leading-none shrink-0"
                        >
                          {senador.percentualPago.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden shadow-inner border border-slate-200/60">
                        <div 
                          className="bg-emerald-600 h-1.5 rounded-full shadow-xs transition-all duration-300" 
                          style={{ width: `${Math.min(100, senador.percentualPago)}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Coluna 5: Saldo a Pagar em R$ milhão - centralizado na coluna */}
                  <td 
                    className="py-3 px-4 text-center font-normal text-slate-900 text-sm sm:text-base tracking-tight"
                    title={`Valor integral: ${formatarMoeda(senador.saldoAPagar)}`}
                  >
                    <div className="font-black text-slate-900 text-xs sm:text-sm">
                      R$ {formatarMilhoes(senador.saldoAPagar)} mi
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      {formatarMoeda(senador.saldoAPagar)}
                    </div>
                  </td>

                  {/* Coluna: Emendas como ÚLTIMA da tabela */}
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        id={`btn-emendas-${senador.codigoParlamentar || idx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelecionarSenador(senador);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#003366] bg-white hover:bg-blue-50 border border-[#003366] transition cursor-pointer shadow-xs whitespace-nowrap"
                        title="Ver emendas deste parlamentar"
                      >
                        <span>{senador.quantidadeEmendas} {senador.quantidadeEmendas === 1 ? "emenda" : "emendas"}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </EdgeScrollTableContainer>

      {/* Rodapé da Tabela */}
      <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          Exibindo <strong>{senadores.length}</strong> parlamentar(es) • <span className="font-semibold text-emerald-800">Valores expressos em R$ milhão</span>
        </div>
      </div>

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
    </motion.div>
  );
};
