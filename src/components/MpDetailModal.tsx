import React, { useState, useEffect } from "react";
import { MedidaProvisoria } from "../types";
import { gerarLinkLeiPromulgada, obterDescricaoSituacaoSenado, obterLinkCongressoOficial } from "../utils/senadoUtils";
import { exportarCardMpParaPdf } from "../utils/exportPdfCard";
import { 
  X, 
  ExternalLink, 
  Building2, 
  Scale, 
  Calendar, 
  CheckCircle2, 
  DollarSign, 
  Layers, 
  FileText,
  FileDown,
  Hourglass,
  RefreshCw,
  Check,
  PieChart as PieChartIcon,
  BarChart3,
  Landmark,
  TrendingUp,
  AlertTriangle,
  Maximize2,
  Minimize2
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend
} from "recharts";

interface MpDetailModalProps {
  mp: MedidaProvisoria | null;
  onFechar: () => void;
}

export const MpDetailModal: React.FC<MpDetailModalProps> = ({ mp, onFechar }) => {
  if (!mp) return null;

  const [visaoDistribuicao, setVisaoDistribuicao] = useState<"ORGAO" | "UO">("ORGAO");
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [emendasExpandidas, setEmendasExpandidas] = useState<boolean>(false);
  const [hoveredPieData, setHoveredPieData] = useState<{ name: string; valor: number; color: string; descricao?: string } | null>(null);
  const [hoveredBarData, setHoveredBarData] = useState<ItemDistribuicao | null>(null);

  const formatMilhoes = (valor: number) => {
    const milhoes = (valor || 0) / 1_000_000;
    return `R$ ${milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mi`;
  };

  // 1. DADOS DE EXECUÇÃO ORÇAMENTÁRIA DO TOTAL DA MP (BASE OFICIAL)
  // O Total é composto exclusivamente por Empenhado e Dotação a Empenhar (Empenhado + A Empenhar = Dotação Total)
  const dotacaoTotal = mp.dotacaoTotalOriginal || mp.dotacaoAnoConsultado || 0;
  const empenhadoTotal = mp.empenhadoAcumuladoTotal || mp.empenhado || 0;
  const pagoTotal = mp.pagoAcumuladoTotal || mp.pago || 0;
  const liquidadoBruto = (mp.empenholiquidado !== undefined && mp.empenholiquidado > 0)
    ? mp.empenholiquidado 
    : (Array.isArray(mp.linhasSiop) ? mp.linhasSiop.reduce((acc, l) => acc + (l.empenholiquidado || 0), 0) : pagoTotal);
  const liquidadoTotal = Math.min(liquidadoBruto > 0 ? liquidadoBruto : pagoTotal, empenhadoTotal);

  const saldoAEmpenhar = Math.max(0, dotacaoTotal - empenhadoTotal);

  const percEmpenhado = dotacaoTotal > 0 ? ((empenhadoTotal / dotacaoTotal) * 100) : 0;
  const percLiquidadoEmp = empenhadoTotal > 0 ? ((liquidadoTotal / empenhadoTotal) * 100) : 0;
  const percSaldoEmpenhar = dotacaoTotal > 0 ? ((saldoAEmpenhar / dotacaoTotal) * 100) : 0;

  // Composição exclusiva para o Gráfico de Pizza:
  // Utiliza apenas os valores Empenhado e a Empenhar (igual à Dotação Total)
  const dadosPizza = [
    {
      name: "Empenhado",
      valor: empenhadoTotal,
      color: "#003366", // Azul Marinho Oficial
      descricao: "Valor total empenhado da MP"
    },
    {
      name: "A Empenhar",
      valor: saldoAEmpenhar,
      color: "#f59e0b", // Âmbar
      descricao: "Saldo da dotação disponível para empenho"
    },
  ].filter((item) => item.valor > 0);

  const dadosPizzaFinal = dadosPizza.length > 0 ? dadosPizza : [
    { name: "Empenhado", valor: empenhadoTotal, color: "#003366", descricao: "Empenhado" },
    { name: "A Empenhar", valor: saldoAEmpenhar, color: "#f59e0b", descricao: "A Empenhar" }
  ].filter((i) => i.valor > 0);

  // 2. DADOS PARA O GRÁFICO POR ÓRGÃO OU UNIDADE ORÇAMENTÁRIA (UO)
  // Utiliza exclusivamente Empenhado e A Empenhar por órgão/unidade
  interface ItemDistribuicao {
    chave: string;
    nomeCompleto: string;
    nomeExibicao: string;
    dotacao: number;
    empenhado: number;
    dotacaoAEmpenhar: number;
    pago: number;
    percEmpenhado: number;
    percAEmpenhar: number;
  }

  const mapaDistribuicao: Record<string, { nome: string; dotacao: number; empenhado: number; pago: number }> = {};

  if (Array.isArray(mp.linhasSiop) && mp.linhasSiop.length > 0) {
    mp.linhasSiop.forEach((linha) => {
      let nomeItem = "";
      if (visaoDistribuicao === "ORGAO") {
        nomeItem = linha.descricaoorgao || (linha.orgao ? `Órgão ${linha.orgao}` : "Outros Órgãos");
      } else {
        nomeItem = linha.descricaouo || (linha.uo ? `UO ${linha.uo}` : linha.descricaoorgao || "Outras Unidades");
      }

      if (!mapaDistribuicao[nomeItem]) {
        mapaDistribuicao[nomeItem] = { nome: nomeItem, dotacao: 0, empenhado: 0, pago: 0 };
      }
      mapaDistribuicao[nomeItem].dotacao += (linha.dotacaoatual || 0);
      mapaDistribuicao[nomeItem].empenhado += (linha.empenhado || 0);
      mapaDistribuicao[nomeItem].pago += (linha.pago || 0);
    });
  } else if (Array.isArray(mp.orgaosBeneficiados) && mp.orgaosBeneficiados.length > 0) {
    const qtd = mp.orgaosBeneficiados.length;
    mp.orgaosBeneficiados.forEach((org) => {
      const nomeLimpo = (org || "").replace(/^\d+\s*[-–—:]*\s*/, "").trim() || org;
      mapaDistribuicao[nomeLimpo] = {
        nome: nomeLimpo,
        dotacao: dotacaoTotal / qtd,
        empenhado: empenhadoTotal / qtd,
        pago: pagoTotal / qtd
      };
    });
  }

  const dadosDistribuicao: ItemDistribuicao[] = Object.values(mapaDistribuicao)
    .map((item) => {
      const dot = item.dotacao;
      const emp = item.empenhado;
      const aEmpenhar = Math.max(0, dot - emp);
      const nomeAbreviado = item.nome.length > 28 ? `${item.nome.substring(0, 26)}...` : item.nome;

      return {
        chave: item.nome,
        nomeCompleto: item.nome,
        nomeExibicao: nomeAbreviado,
        dotacao: dot,
        empenhado: emp,
        dotacaoAEmpenhar: aEmpenhar,
        pago: item.pago,
        percEmpenhado: dot > 0 ? (emp / dot) * 100 : 0,
        percAEmpenhar: dot > 0 ? (aEmpenhar / dot) * 100 : 0,
      };
    })
    .sort((a, b) => b.dotacao - a.dotacao);

  return (
    <div id="modal-dossie-mp-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        id="modal-dossie-mp-content" 
        className={`bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 ${
          isMaximized 
            ? "w-full h-full max-w-[99vw] max-h-[98vh]" 
            : "w-full max-w-4xl max-h-[90vh]"
        }`}
      >
        
        {/* Topo do Dossiê - Geometric Balance */}
        <div className="p-5 border-b border-slate-200 bg-[#003366] text-white flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-white border border-white/20">
                Crédito {mp.tipoCredito || "Extraordinário"} ({mp.origemCredito})
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-blue-100 border border-white/20">
                {mp.statusLegislativo}
              </span>
            </div>
            <h2 className="text-xl font-black text-white tracking-tight mt-2 flex items-center gap-2">
              Medida Provisória {mp.numero}/{mp.anoOriginal || mp.ano}
            </h2>
            <div className="text-xs text-blue-100 mt-2 flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded">
                <Calendar className="w-3.5 h-3.5 text-blue-200" />
                Publicada: <strong className="text-white font-bold">{mp.dataPublicacao}</strong>
              </span>
              {mp.dataVencimento && mp.dataVencimento !== "N/D" && (
                <span className="flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded">
                  <Hourglass className={`w-3.5 h-3.5 ${mp.isPromulgada || mp.dataPromulgacao ? "text-slate-300" : "text-blue-300"}`} />
                  Vencimento ({mp.prazoProrrogado ? "120 dias" : "60 dias"}): <strong className="text-white font-bold">{mp.dataVencimento}</strong>
                  {mp.prazoProrrogado && (
                    <RefreshCw className={`w-3 h-3 shrink-0 ml-1 ${mp.isPromulgada || mp.dataPromulgacao ? "text-slate-300" : "text-cyan-300"}`} title="Prazo de vigência prorrogado por mais 60 dias pelo Congresso Nacional" />
                  )}
                </span>
              )}
              {(mp.isPromulgada || mp.dataPromulgacao || mp.normaPromulgada) && (() => {
                const linkLei = gerarLinkLeiPromulgada(
                  mp.normaPromulgada || mp.normaGerada || mp.leiConversao,
                  mp.dataPromulgacao,
                  mp.ano
                );
                const rotuloLei = mp.normaPromulgada ? ` (${mp.normaPromulgada})` : "";
                
                if (linkLei) {
                  return (
                    <a
                      href={linkLei}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 bg-emerald-900/80 hover:bg-emerald-800 border border-emerald-400/60 text-emerald-200 hover:text-white px-2 py-0.5 rounded transition shadow-xs"
                      title="Abrir Lei no Portal da Legislação (Planalto)"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                      <span>Promulgação: <strong className="text-white font-bold">{mp.dataPromulgacao || "Convertida em Lei"}</strong>{rotuloLei}</span>
                      <ExternalLink className="w-2.5 h-2.5 ml-0.5 text-emerald-300" />
                    </a>
                  );
                }

                return (
                  <span className="flex items-center gap-1 bg-emerald-900/60 border border-emerald-400/40 text-emerald-200 px-2 py-0.5 rounded">
                    <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                    <span>Promulgação: <strong className="text-white font-bold">{mp.dataPromulgacao || "Convertida em Lei"}</strong>{rotuloLei}</span>
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Botões de Ação do Cabeçalho (Maximizar/Restaurar e Fechar) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="btn-maximizar-dossie-mp"
              onClick={() => setIsMaximized((prev) => !prev)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer flex items-center justify-center"
              title={isMaximized ? "Restaurar tamanho padrão" : "Maximizar janela"}
              aria-label={isMaximized ? "Restaurar tamanho padrão" : "Maximizar janela"}
            >
              {isMaximized ? (
                <Minimize2 className="w-4 h-4 text-blue-100 hover:text-white" />
              ) : (
                <Maximize2 className="w-4 h-4 text-blue-100 hover:text-white" />
              )}
            </button>
            <button
              id="btn-fechar-dossie-mp"
              onClick={onFechar}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer flex items-center justify-center"
              title="Fechar janela"
              aria-label="Fechar janela"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo do Dossiê */}
        <div className="flex-1 p-6 overflow-y-auto overflow-x-hidden space-y-6 text-xs bg-white">
          
          {/* Ementa Oficial */}
          <div>
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#003366]" />
              Ementa e Objeto Oficial da Medida Provisória
            </h3>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-slate-800 leading-relaxed font-medium">
              {mp.ementa}
            </div>
          </div>

          {/* Links para os Portais Oficiais */}
          {(() => {
            const linkLei = (mp.isPromulgada || mp.dataPromulgacao || mp.normaPromulgada)
              ? gerarLinkLeiPromulgada(mp.normaPromulgada || mp.normaGerada || mp.leiConversao, mp.dataPromulgacao, mp.ano)
              : null;
            const nomeNorma = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || "Lei Ordinária";

            return (
              <div className={`grid grid-cols-1 ${linkLei ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
                <a
                  href={mp.linkPlanalto}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-[#003366] hover:bg-slate-50 flex items-center justify-between text-[#003366] transition shadow-xs"
                >
                  <div>
                    <span className="font-bold block text-slate-900">Texto MP (Planalto)</span>
                    <span className="text-[10px] text-slate-500 truncate block">Publicação oficial no DOU</span>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 text-[#003366]" />
                </a>

                <a
                  href={obterLinkCongressoOficial(mp.linkCongresso, mp.numero, mp.ano)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-600 hover:bg-slate-50 flex items-center justify-between text-blue-700 transition shadow-xs"
                >
                  <div>
                    <span className="font-bold block text-slate-900">Tramitação no Congresso</span>
                    <span className="text-[10px] text-slate-500 truncate block">Comissão Mista e pareceres</span>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 text-blue-700" />
                </a>

                {linkLei && (
                  <a
                    href={linkLei}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:border-emerald-600 hover:bg-emerald-100/80 flex items-center justify-between text-emerald-800 transition shadow-xs"
                  >
                    <div>
                      <span className="font-bold block text-emerald-950 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {nomeNorma}
                      </span>
                      <span className="text-[10px] text-emerald-700 truncate block">Lei resultante no Planalto</span>
                    </div>
                    <ExternalLink className="w-4 h-4 shrink-0 text-emerald-700" />
                  </a>
                )}
              </div>
            );
          })()}

          {/* Dados e Prazos Legislativos Oficiais (Senado Federal - API /processo/*) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5 pb-2 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-[#003366]" />
                Status, Prazos e Relatoria Oficiais (Senado Federal)
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                {mp.idProcesso && (
                  <span className="text-[10px] font-mono bg-blue-100 text-blue-900 px-2 py-0.5 rounded font-bold border border-blue-200">
                    idProcesso: {mp.idProcesso}
                  </span>
                )}
                {mp.codigoMateria && (
                  <span className="text-[10px] font-mono bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">
                    Código Matéria: {mp.codigoMateria}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] mb-3">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Situação Oficial Atual:</span>
                <span className="font-bold text-slate-900 block mt-0.5">
                  {(mp.status_descricao && mp.status_descricao !== 'Em tramitação') 
                    ? mp.status_descricao 
                    : ((mp.situacaoAtual && mp.situacaoAtual !== 'Em tramitação') 
                      ? mp.situacaoAtual 
                      : (obterDescricaoSituacaoSenado(mp.numero, mp.ano) || mp.status || mp.statusLegislativo))}
                </span>
                {mp.status_codigo && (
                  <span className="text-[10px] text-slate-500 font-mono block mt-0.5">Código Oficial: <strong>{mp.status_codigo}</strong></span>
                )}
                {(mp.data_status || mp.dataSituacaoAtual) && (
                  <span className="text-[10px] text-slate-500 block mt-0.5">Data da Situação: <strong>{mp.data_status || mp.dataSituacaoAtual}</strong></span>
                )}
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Órgão / Colegiado Atual:</span>
                <span className="font-bold text-slate-900 block mt-0.5">
                  {mp.colegiadoAtual ? `${mp.colegiadoAtual.sigla} - ${mp.colegiadoAtual.nome}` : (mp.orgaoLocalAtual || 'Congresso Nacional (CN)')}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Em tramitação oficial: <strong>{String(mp.tramitando)}</strong></span>
              </div>
            </div>

            {/* Relatoria Vigente e Histórico */}
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 mb-3 text-[11px]">
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-500 text-[10px] uppercase font-bold">Relatoria Designada:</span>
                {mp.relatoriaAtual?.descricaoTipoRelator && (
                  <span className="text-[9px] font-semibold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">
                    {mp.relatoriaAtual.descricaoTipoRelator}
                  </span>
                )}
              </div>
              <div className="font-bold text-slate-900 mt-1">
                {mp.relatoriaAtual?.nomeParlamentar || mp.relator || (mp.tramitando === 'Sim' || mp.tramitando === 'S' ? 'Aguardando designação' : '-')}
              </div>
              {mp.relatoriaAtual?.dataDesignacao && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Designado em: <strong>{mp.relatoriaAtual.dataDesignacao}</strong>
                  {mp.relatoriaAtual.siglaColegiado && ` (${mp.relatoriaAtual.siglaColegiado})`}
                </div>
              )}
            </div>

            {/* Prazo de Emendas */}
            {mp.prazoEmendas && mp.prazoEmendas.dataFimPrazo && (
              <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-200 mb-3 text-[11px]">
                <div className="flex items-center justify-between gap-1 font-bold text-blue-950">
                  <span>{mp.prazoEmendas.descricaoTipoPrazo || 'Prazo para Apresentação de Emendas'}</span>
                  {mp.prazoEmendas.situacao && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold">
                      {mp.prazoEmendas.situacao}
                    </span>
                  )}
                </div>
                <div className="text-[10.5px] text-blue-900 mt-1 font-mono">
                  Período: <strong>{mp.prazoEmendas.dataInicioPrazo || 'Início'}</strong> até <strong>{mp.prazoEmendas.dataFimPrazo}</strong>
                </div>
                {mp.prazoEmendas.descricaoTipoFundamento && (
                  <div className="text-[10px] text-blue-800/80 mt-0.5 italic">
                    Fundamento: {mp.prazoEmendas.descricaoTipoFundamento}
                  </div>
                )}
              </div>
            )}

            {/* Emendas Apresentadas à MP */}
            {Array.isArray(mp.emendas) && mp.emendas.length > 0 && (
              <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200 mb-3 text-[11px]">
                <div 
                  className="flex items-center justify-between gap-1 font-bold text-indigo-950 cursor-pointer select-none"
                  onClick={() => setEmendasExpandidas(!emendasExpandidas)}
                >
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-700" />
                    <span>Emendas Apresentadas ({mp.emendas.length})</span>
                  </div>
                  <span className="text-[10px] text-indigo-700 underline font-normal">
                    {emendasExpandidas ? "Recolher" : "Ver lista"}
                  </span>
                </div>
                {emendasExpandidas && (
                  <div className="space-y-1.5 mt-2.5 max-h-56 overflow-y-auto pr-1">
                    {mp.emendas.map((em, idx) => (
                      <div key={idx} className="p-2 bg-white rounded border border-indigo-100 text-[10.5px]">
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span>{em.identificacao || (em.numero ? `Emenda ${em.numero}` : `Emenda #${idx + 1}`)}</span>
                          {em.tipoEmenda && (
                            <span className="text-[9px] px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded font-medium">
                              {em.tipoEmenda}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-700 mt-0.5">
                          <strong>Autor:</strong> {em.autor || "Não informado"}
                        </div>
                        {em.dataApresentacao && (
                          <div className="text-[9.5px] text-slate-500 mt-0.5">
                            Apresentação: {em.dataApresentacao} {em.casa ? `(${em.casa})` : ""}
                          </div>
                        )}
                        {em.urlDocumento && (
                          <a 
                            href={em.urlDocumento} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-800 underline mt-1 font-medium"
                          >
                            <FileText className="w-3 h-3" />
                            Ver texto da emenda
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lista Completa de Prazos Oficiais da API */}
            {Array.isArray(mp.prazos) && mp.prazos.length > 0 && (
              <div className="space-y-2 mt-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Prazos Oficiais Registrados (/processo/prazo):</span>
                <div className="space-y-1.5">
                  {mp.prazos.map((pz, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-white border border-slate-200 text-[11px]">
                      <div className="flex items-center justify-between gap-1 font-bold text-slate-900">
                        <span>{pz.descricaoTipoPrazo || pz.descricaoPrazo || pz.tipoPrazo}</span>
                        {pz.descricaoTipoFase && (
                          <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold">
                            {pz.descricaoTipoFase}
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-600 mt-1 font-mono">
                        Período Oficial: <strong>{pz.dataInicioPrazo || 'Início'}</strong> até <strong>{pz.dataFimPrazo || 'Fim'}</strong>
                      </div>
                      {pz.descricaoTipoFundamento && (
                        <div className="text-[10px] text-slate-500 mt-0.5 italic">
                          Fundamento: {pz.descricaoTipoFundamento}
                        </div>
                      )}
                      {pz.comissao && (
                        <div className="text-[10px] text-slate-600 mt-0.5">
                          Comissão/Órgão: <strong>{pz.comissao}</strong>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Alertas de Inconsistência / Validação Legislativa Interna */}
            {Array.isArray(mp.errosValidacaoLegislativa) && mp.errosValidacaoLegislativa.length > 0 && (
              <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                <span className="font-bold block uppercase text-[10px] text-amber-800">
                  Validação Interna de Integridade Legislativa:
                </span>
                <ul className="list-disc list-inside mt-1 space-y-1 text-[10.5px]">
                  {mp.errosValidacaoLegislativa.map((err, i) => (
                    <li key={i}>
                      <strong>{err.regra}:</strong> {err.descricao}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Métricas Consolidadas desta MP */}
          <div>
            {/* Demonstrativo Constitucional de Reabertura (Art. 167, § 2º CF) */}
            {mp.isReaberta && (
              <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50/60 border border-amber-300 shadow-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 mb-3 border-b border-amber-200">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-amber-900" />
                    <span className="font-bold text-xs uppercase tracking-wider text-amber-950">
                      Demonstrativo Constitucional de Reabertura de Crédito (Art. 167, § 2º da CF)
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded shadow-2xs">
                    Conciliação Constitucional • Saldo Remanescente
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                  <div className="p-2.5 rounded-lg bg-white border border-amber-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">1. Dotação Total Original</span>
                    <span className="text-base sm:text-lg font-black font-mono text-slate-900 block mt-0.5">
                      {formatMilhoes(mp.dotacaoTotalOriginal)}
                    </span>
                    <span className="text-[9.5px] text-slate-500">Ano de Edição: {mp.anoOriginal || mp.ano - 1}</span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-amber-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">2. Empenhado Ano Anterior</span>
                    <span className="text-base sm:text-lg font-black font-mono text-slate-700 block mt-0.5">
                      {formatMilhoes(mp.empenhadoAnoAnterior || 0)}
                    </span>
                    <span className="text-[9.5px] text-slate-500">Exercício {mp.anoOriginal || mp.ano - 1}</span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-amber-300 ring-1 ring-amber-200">
                    <span className="text-[10px] uppercase font-bold text-amber-800 block">3. Dotação Remanescente</span>
                    <span className="text-base sm:text-lg font-black font-mono text-amber-900 block mt-0.5">
                      {formatMilhoes(mp.dotacaoReabertaAnoSeguinte || mp.dotacaoAnoConsultado)}
                    </span>
                    <span className="text-[9.5px] text-amber-700">Saldo Reaberto no Exercício</span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-emerald-300 ring-1 ring-emerald-200">
                    <span className="text-[10px] uppercase font-bold text-emerald-800 block">4. Empenhado no Ano</span>
                    <span className="text-base sm:text-lg font-black font-mono text-emerald-700 block mt-0.5">
                      {formatMilhoes(mp.empenhado || 0)}
                    </span>
                    <span className="text-[9.5px] text-emerald-600">Exercício Pesquisado</span>
                  </div>
                </div>

                <div className="text-[11px] text-amber-900 bg-amber-100/50 p-2 rounded border border-amber-200 flex items-center justify-between flex-wrap gap-2">
                  <span>
                    <strong>Fórmula do Art. 167, § 2º da CF:</strong> Dotação Remanescente = Dotação Original ({formatMilhoes(mp.dotacaoTotalOriginal)}) − Empenhado no Ano Anterior ({formatMilhoes(mp.empenhadoAnoAnterior || 0)}).
                  </span>
                  <span className="font-semibold text-emerald-800">
                    Saldo disponível 100% conciliado
                  </span>
                </div>
              </div>
            )}

            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-[#003366]" />
              Execução Orçamentária Consolidada
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Card 1: Dotação Total da MP */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Dotação Total MP</span>
                <span className="text-lg sm:text-xl font-black font-mono text-slate-900 block mt-0.5">{formatMilhoes(dotacaoTotal)}</span>
                <span className="text-[10px] text-slate-500 font-semibold">100% da autorização</span>
              </div>

              {/* Card 2: Total Empenhado com Liquidado incluso */}
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[#003366] block">Total Empenhado</span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-200/80 text-blue-900 font-bold">
                    {percEmpenhado.toFixed(1)}%
                  </span>
                </div>
                <span className="text-lg sm:text-xl font-black font-mono text-[#003366] block mt-0.5">{formatMilhoes(empenhadoTotal)}</span>
                <div className="text-[10px] text-blue-900 font-semibold mt-0.5 flex items-center justify-between">
                  <span>↳ Sendo Liquidado:</span>
                  <strong className="font-mono">{formatMilhoes(liquidadoTotal)}</strong>
                </div>
              </div>

              {/* Card 3: Total Liquidado & Pago */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-600 block">Total Liquidado</span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-800 font-bold">
                    {empenhadoTotal > 0 ? `${percLiquidadoEmp.toFixed(1)}% emp.` : '0%'}
                  </span>
                </div>
                <span className="text-lg sm:text-xl font-black font-mono text-slate-900 block mt-0.5">{formatMilhoes(liquidadoTotal)}</span>
                <div className="text-[10px] text-slate-500 font-semibold mt-0.5 flex items-center justify-between">
                  <span>Pago Efetivo:</span>
                  <strong className="text-emerald-700 font-mono">{formatMilhoes(pagoTotal)}</strong>
                </div>
              </div>

              {/* Card 4: Dotação a Empenhar (Saldo Disponível) */}
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-amber-800 block">Dotação a Empenhar</span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-200/80 text-amber-900 font-bold">
                    {percSaldoEmpenhar.toFixed(1)}%
                  </span>
                </div>
                <span className="text-lg sm:text-xl font-black font-mono text-amber-900 block mt-0.5">{formatMilhoes(saldoAEmpenhar)}</span>
                <span className="text-[10px] text-amber-800 font-semibold block mt-0.5">Saldo disponível para empenho</span>
              </div>
            </div>
          </div>

          {/* GRÁFICOS VISUAIS DA MEDIDA PROVISÓRIA */}
          <div id="secao-graficos-mp-modal" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            {/* Gráfico 1: Pizza / Donut da Composição dos Totais da MP */}
            <div 
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden"
              onMouseLeave={() => setHoveredPieData(null)}
            >
              {/* Overlay no Gráfico 1 quando houver hover no Gráfico 2 (Barras) */}
              {hoveredBarData && (
                <div className="absolute inset-0 z-30 bg-slate-900/10 backdrop-blur-[2px] p-3 flex flex-col justify-center items-center pointer-events-none transition-all">
                  <div className="bg-white text-slate-800 text-xs p-3.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.18),0_4px_12px_rgba(0,0,0,0.08)] border border-slate-200 ring-1 ring-slate-900/5 w-full max-w-[340px]">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                      <span className="font-bold text-slate-900 text-xs leading-snug break-words max-w-[190px]">
                        {hoveredBarData.nomeCompleto}
                      </span>
                      <span className="text-[9.5px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 shrink-0">
                        {visaoDistribuicao === "ORGAO" ? "Órgão Selecionado" : "UO Selecionada"}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-100">
                        <span className="text-slate-500 font-medium">Dotação Total:</span>
                        <strong className="text-slate-900 font-bold font-mono">{formatMilhoes(hoveredBarData.dotacao)}</strong>
                      </div>
                      <div className="flex justify-between items-center bg-blue-50/70 px-2.5 py-1.5 rounded-md border border-blue-100 text-blue-900 font-semibold">
                        <span className="flex items-center gap-1.5 text-blue-800 font-medium">
                          <span className="w-2 h-2 rounded-xs bg-[#003366] shadow-2xs" />
                          Empenhado:
                        </span>
                        <span className="font-bold font-mono">{formatMilhoes(hoveredBarData.empenhado)} ({hoveredBarData.percEmpenhado.toFixed(1)}%)</span>
                      </div>
                      <div className="flex justify-between items-center bg-amber-50/70 px-2.5 py-1.5 rounded-md border border-amber-100 text-amber-950 font-semibold">
                        <span className="flex items-center gap-1.5 text-amber-800 font-medium">
                          <span className="w-2 h-2 rounded-xs bg-[#f59e0b] shadow-2xs" />
                          A Empenhar:
                        </span>
                        <span className="font-bold font-mono">{formatMilhoes(hoveredBarData.dotacaoAEmpenhar)} ({hoveredBarData.percAEmpenhar.toFixed(1)}%)</span>
                      </div>
                      {dotacaoTotal > 0 && (
                        <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100 text-[10.5px]">
                          <span className="text-slate-500 font-medium">% da MP Total:</span>
                          <strong className="text-slate-700 font-mono">
                            {((hoveredBarData.dotacao / dotacaoTotal) * 100).toFixed(1)}%
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
                    <PieChartIcon className="w-4 h-4 text-[#003366]" />
                    <span>Composição dos Totais da MP</span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                    Dotação: {formatMilhoes(dotacaoTotal)}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 mb-2">
                  Total = <strong>Empenhado</strong> ({percEmpenhado.toFixed(1)}%) + <strong>Dotação a Empenhar</strong> ({percSaldoEmpenhar.toFixed(1)}%)
                </div>

                <div 
                  className="h-44 w-full flex items-center justify-center relative"
                  onMouseLeave={() => setHoveredPieData(null)}
                >
                  {dadosPizzaFinal.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dadosPizzaFinal}
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={70}
                          paddingAngle={2}
                          dataKey="valor"
                          onMouseEnter={(data: any) => {
                            const item = data?.payload || data;
                            if (item && item.name) {
                              setHoveredPieData((prev) => (prev?.name === item.name ? prev : item));
                            }
                          }}
                          onMouseLeave={() => {
                            setHoveredPieData(null);
                          }}
                        >
                          {dadosPizzaFinal.map((entry, index) => {
                            const isHovered = hoveredPieData?.name === entry.name;
                            return (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={entry.color} 
                                stroke={isHovered ? "#ffffff" : "transparent"}
                                strokeWidth={isHovered ? 2 : 0}
                                className="cursor-pointer transition-all duration-150"
                                style={{
                                  filter: isHovered ? "drop-shadow(0 2px 6px rgba(0,0,0,0.25))" : "none"
                                }}
                                onMouseEnter={() => {
                                  setHoveredPieData((prev) => (prev?.name === entry.name ? prev : entry));
                                }}
                              />
                            );
                          })}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-slate-400">Sem valores a exibir</p>
                  )}
                  {/* Centro do Donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Empenhado</span>
                    <span className="text-xs font-black text-[#003366]">{percEmpenhado.toFixed(1)}%</span>
                  </div>
                </div>
              </div>

              {/* Legenda e Detalhamento da Composição do Total da MP */}
              <div className="pt-2.5 border-t border-slate-200 space-y-2 text-[11px]">
                {/* Bloco 1: Total Empenhado */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50/60 border border-blue-200 font-semibold text-[#003366]">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#003366] shrink-0" />
                    <span className="text-slate-800">Total Empenhado:</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-[#003366]">
                      {formatMilhoes(empenhadoTotal)}
                    </span>
                    <span className="text-[10px] text-blue-800 ml-1.5 font-bold">
                      ({percEmpenhado.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                {/* Bloco 2: Dotação a Empenhar */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 font-semibold text-amber-900">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#f59e0b] shrink-0" />
                    <span className="text-slate-800">Dotação a Empenhar:</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-amber-950">
                      {formatMilhoes(saldoAEmpenhar)}
                    </span>
                    <span className="text-[10px] text-amber-800 ml-1.5 font-bold">
                      ({percSaldoEmpenhar.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Gráfico 2: Distribuição por Ministério / Órgão ou Unidade Orçamentária (UO) */}
            <div 
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden"
              onMouseLeave={() => setHoveredBarData(null)}
            >
              {/* Overlay no Gráfico 2 quando houver hover no Gráfico 1 (Pizza) */}
              {hoveredPieData && (
                <div className="absolute inset-0 z-30 bg-slate-900/10 backdrop-blur-[2px] p-3 flex flex-col justify-center items-center pointer-events-none transition-all">
                  <div className="bg-white text-slate-800 text-xs p-3.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.18),0_4px_12px_rgba(0,0,0,0.08)] border border-slate-200 ring-1 ring-slate-900/5 w-full max-w-[320px]">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span className="w-3 h-3 rounded-full shadow-2xs shrink-0" style={{ backgroundColor: hoveredPieData.color }} />
                        <span className="text-[13px]">{hoveredPieData.name}</span>
                      </div>
                      <span className="text-[9.5px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        Composição da MP
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-100">
                        <span className="text-slate-500 font-medium">Valor:</span>
                        <strong className="text-slate-900 font-bold font-mono text-xs">{formatMilhoes(hoveredPieData.valor || 0)}</strong>
                      </div>
                      <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-100">
                        <span className="text-slate-500 font-medium">% da Dotação Total:</span>
                        <strong className="text-amber-700 font-bold font-mono text-xs">
                          {dotacaoTotal > 0 ? ((hoveredPieData.valor / dotacaoTotal) * 100).toFixed(1) : "0.0"}%
                        </strong>
                      </div>
                      {hoveredPieData.descricao && (
                        <div className="text-[10.5px] text-slate-600 italic pt-1.5 border-t border-slate-100 leading-relaxed">
                          {hoveredPieData.descricao}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
                    <BarChart3 className="w-4 h-4 text-[#003366]" />
                    <span>Distribuição e Execução</span>
                  </div>
                  
                  {/* Seletor de Visão: Órgão vs UO */}
                  <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setVisaoDistribuicao("ORGAO")}
                      className={`px-2 py-1 rounded transition cursor-pointer ${
                        visaoDistribuicao === "ORGAO"
                          ? "bg-[#003366] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Por Órgão
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisaoDistribuicao("UO")}
                      className={`px-2 py-1 rounded transition cursor-pointer ${
                        visaoDistribuicao === "UO"
                          ? "bg-[#003366] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Por Unidade (UO)
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 mb-1 flex items-center justify-between">
                  <span>
                    {dadosDistribuicao.length} {visaoDistribuicao === "ORGAO" ? (dadosDistribuicao.length === 1 ? 'órgão' : 'órgãos') : (dadosDistribuicao.length === 1 ? 'unidade' : 'unidades')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Barras: Empenhado (azul) + A Empenhar (âmbar)
                  </span>
                </div>

                <div 
                  className="h-44 w-full flex items-center justify-center"
                  onMouseLeave={() => setHoveredBarData(null)}
                >
                  {dadosDistribuicao.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={dadosDistribuicao}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                        onMouseMove={(state: any) => {
                          if (state?.activePayload && state.activePayload.length > 0) {
                            const item = state.activePayload[0].payload as ItemDistribuicao;
                            if (item && item.nomeCompleto) {
                              setHoveredBarData((prev) => (prev?.nomeCompleto === item.nomeCompleto ? prev : item));
                            }
                          }
                        }}
                        onMouseLeave={() => setHoveredBarData(null)}
                      >
                        <XAxis
                          type="number"
                          tickFormatter={(v) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(0)}M` : `${v}`)}
                          tick={{ fontSize: 10, fill: '#64748b' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="nomeExibicao"
                          width={110}
                          tick={{ fontSize: 9.5, fill: '#334155' }}
                        />
                        <RechartsTooltip 
                          cursor={{ fill: 'rgba(0, 51, 102, 0.05)' }}
                          content={() => null}
                          wrapperStyle={{ display: 'none' }}
                        />
                        <Bar 
                          dataKey="empenhado" 
                          name="Empenhado" 
                          fill="#003366" 
                          stackId="a" 
                        >
                          {dadosDistribuicao.map((entry, index) => {
                            const isHovered = hoveredBarData?.nomeCompleto === entry.nomeCompleto;
                            return (
                              <Cell
                                key={`cell-emp-${index}`}
                                fill="#003366"
                                stroke={isHovered ? "#ffffff" : "transparent"}
                                strokeWidth={isHovered ? 1.5 : 0}
                                className="cursor-pointer transition-all duration-150"
                                onMouseEnter={() => {
                                  setHoveredBarData((prev) => (prev?.nomeCompleto === entry.nomeCompleto ? prev : entry));
                                }}
                              />
                            );
                          })}
                        </Bar>
                        <Bar 
                          dataKey="dotacaoAEmpenhar" 
                          name="A Empenhar" 
                          fill="#f59e0b" 
                          stackId="a" 
                          radius={[0, 4, 4, 0]} 
                        >
                          {dadosDistribuicao.map((entry, index) => {
                            const isHovered = hoveredBarData?.nomeCompleto === entry.nomeCompleto;
                            return (
                              <Cell
                                key={`cell-aemp-${index}`}
                                fill="#f59e0b"
                                stroke={isHovered ? "#ffffff" : "transparent"}
                                strokeWidth={isHovered ? 1.5 : 0}
                                className="cursor-pointer transition-all duration-150"
                                onMouseEnter={() => {
                                  setHoveredBarData((prev) => (prev?.nomeCompleto === entry.nomeCompleto ? prev : entry));
                                }}
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-center p-4">
                      <p className="text-xs text-slate-600 font-medium">Estrutura Única</p>
                      <p className="text-[11px] text-slate-400 mt-1">Dotação integral concentrada.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Legenda das Barras */}
              <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#003366]" />
                    <span className="text-slate-700 font-semibold">Empenhado</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#f59e0b]" />
                    <span className="text-slate-700 font-semibold">A Empenhar</span>
                  </div>
                </div>
                <span className="font-bold text-[#003366] text-[10px]">
                  Total = Empenhado + A Empenhar
                </span>
              </div>
            </div>
          </div>

          {/* Tabela Resumida por Órgão / Unidade com Detalhamento de Empenhado e A Empenhar */}
          {dadosDistribuicao.length > 1 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#003366]" />
                  Detalhamento por {visaoDistribuicao === "ORGAO" ? "Órgão" : "Unidade Orçamentária"} ({dadosDistribuicao.length})
                </span>
                <span className="text-[10px] text-slate-500 font-semibold">
                  Dotação = Empenhado + A Empenhar
                </span>
              </div>
              <div className="overflow-x-auto max-h-48 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-700 sticky top-0 border-b border-slate-200 font-bold">
                    <tr>
                      <th className="py-2 px-3">{visaoDistribuicao === "ORGAO" ? "Órgão" : "Unidade Orçamentária"}</th>
                      <th className="py-2 px-3 text-right">Dotação Total</th>
                      <th className="py-2 px-3 text-right">Empenhado (% emp.)</th>
                      <th className="py-2 px-3 text-right">A Empenhar (% a emp.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dadosDistribuicao.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2 px-3 font-semibold text-slate-900 max-w-[200px] truncate" title={item.nomeCompleto}>
                          {item.nomeCompleto}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900 font-mono">{formatMilhoes(item.dotacao)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#003366] font-bold">
                          {formatMilhoes(item.empenhado)}
                          <span className="text-[9.5px] text-blue-700 block font-sans">({item.percEmpenhado.toFixed(1)}%)</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-amber-800 font-bold">
                          {formatMilhoes(item.dotacaoAEmpenhar)}
                          <span className="text-[9.5px] text-amber-600 block font-sans font-semibold">({item.percAEmpenhar.toFixed(1)}%)</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Auditoria Constitucional */}
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
            <div className="flex items-center gap-2 text-[#003366] font-bold text-xs">
              <Scale className="w-4 h-4 text-[#003366]" />
              <span>Validação Constitucional (Art. 167, § 2º da CF/88):</span>
            </div>
            <div className="mt-2 text-slate-700 leading-relaxed font-medium">
              {mp.validacaoConstitucional.parecerJuridico}
            </div>
            <div className="mt-2 font-mono text-[11px] bg-white p-2.5 rounded-lg border border-blue-200 text-[#003366] font-bold">
              {mp.validacaoConstitucional.formulaTexto}
            </div>
          </div>

          {/* Planos Orçamentários da MP */}
          <div>
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#003366]" />
              Planos Orçamentários e Ações Vinculadas ({mp.linhasSiop.length})
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#003366] text-white border-b border-[#002244]">
                  <tr>
                    <th className="py-2.5 px-3">Órgão</th>
                    <th className="py-2.5 px-3">Ação</th>
                    <th className="py-2.5 px-3">Plano Orçamentário (PO / PI)</th>
                    <th className="py-2.5 px-3 text-right">Dotação Atual</th>
                    <th className="py-2.5 px-3 text-right">Empenhado</th>
                    <th className="py-2.5 px-3 text-right">Liquidado</th>
                    <th className="py-2.5 px-3 text-right">Pago</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(mp.linhasSiop || []).map((linha, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{linha.descricaoorgao}</td>
                      <td className="py-2.5 px-3">{linha.acao} - {linha.tituloacao}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#003366]">{linha.pidescricao || (linha as any).descricaopo || (linha as any).po || linha.tituloacao || '-'}</td>
                      <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900">{formatMilhoes(linha.dotacaoatual)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#003366] font-bold">{formatMilhoes(linha.empenhado)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-900 font-bold">{formatMilhoes(linha.empenholiquidado || linha.pago || 0)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700 font-bold">{formatMilhoes(linha.pago)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Rodapé do Modal - Botão PDF posicionado à mesma distância da borda inferior que o botão de fechar está da borda superior */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 font-medium hidden sm:block">
            Dossiê de Execução e Tramitação Oficial da MP {mp.numero}/{mp.ano}
          </div>
          <div className="flex items-center justify-end w-full sm:w-auto">
            <button
              id="btn-exportar-pdf-mp"
              onClick={() => exportarCardMpParaPdf(mp)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer hover:shadow-sm"
              title="Abrir janela de exportação para salvar o card completo em PDF"
            >
              <FileDown className="w-4 h-4" />
              <span>PDF</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
