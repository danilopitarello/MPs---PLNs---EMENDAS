import React, { useState, useEffect, useMemo } from "react";
import { 
  Users, 
  Layers, 
  ShieldCheck, 
  CheckCircle, 
  TrendingDown, 
  DollarSign, 
  Landmark, 
  Building2, 
  MapPin, 
  Filter, 
  X,
  Heart,
  GraduationCap,
  Hammer,
  Tractor,
  Zap,
  Globe2,
  Send
} from "lucide-react";
import { RespostaConsultaEmendas, SenadorPtEmendas, DestinoEmendaItem } from "../types";

export interface FiltroTotaisEmenda {
  id: string;
  rotulo: string;
  filtroFn: (p: SenadorPtEmendas) => boolean;
}

export interface EmendasSummaryMetricsProps {
  dados: RespostaConsultaEmendas;
  parlamentaresFiltrados?: SenadorPtEmendas[];
  totaisPersonalizados?: {
    totalItens: number;
    rotuloItens?: string;
    dotacaoTotal: number;
    valorEmpenhado: number;
    percentualEmpenhado: number;
    valorPago: number;
    percentualPago: number;
    saldoAPagar: number;
    saldoAEmpenhar?: number;
  };
  expandido?: boolean;
  onToggleExpandido?: () => void;
  onFechar?: () => void;
  onAbrirRelatorioQualidade?: () => void;
  filtroAtivo?: FiltroTotaisEmenda | null;
  onSelecionarFiltro?: (filtro: FiltroTotaisEmenda | null) => void;
}

const REGIOES_UF = {
  NORTE: new Set(["AC", "AP", "AM", "PA", "RO", "RR", "TO"]),
  NORDESTE: new Set(["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"]),
  CENTRO_OESTE: new Set(["DF", "GO", "MT", "MS"]),
  SUDESTE: new Set(["ES", "MG", "RJ", "SP"]),
  SUL: new Set(["PR", "RS", "SC"])
};

const isDestinoPix = (d: DestinoEmendaItem) => {
  const dAny = d as any;
  const texto = `${dAny.tipoTransferencia || ""} ${d.tipoEnte || ""} ${d.notaEmpenho || ""}`.toUpperCase();
  return texto.includes("ESPECIAL") || texto.includes("PIX");
};

const isDestinoFinalidadeDefinida = (d: DestinoEmendaItem) => {
  const dAny = d as any;
  const texto = `${dAny.tipoTransferencia || ""} ${d.tipoEnte || ""}`.toUpperCase();
  return texto.includes("DEFINIDA") || texto.includes("CONVÊNIO") || (!texto.includes("ESPECIAL") && !texto.includes("PIX"));
};

const getDestinoAreaText = (d: DestinoEmendaItem) => {
  const dAny = d as any;
  return `${d.acaoOrcamentaria || ""} ${d.nomeOrgaoUge || ""} ${dAny.subfuncao || d.nomeSubfuncao || ""} ${dAny.funcao || d.nomeFuncao || ""}`.toUpperCase();
};

export const EmendasSummaryMetrics: React.FC<EmendasSummaryMetricsProps> = ({ 
  dados, 
  parlamentaresFiltrados,
  totaisPersonalizados,
  expandido: expandidoProp,
  onToggleExpandido: onToggleExpandidoProp,
  onFechar,
  onAbrirRelatorioQualidade,
  filtroAtivo,
  onSelecionarFiltro
}) => {
  const [expandidoLocal, setExpandidoLocal] = useState<boolean>(false);
  const [filtroLocal, setFiltroLocal] = useState<FiltroTotaisEmenda | null>(null);

  const expandido = expandidoProp !== undefined ? expandidoProp : expandidoLocal;
  const filtroCorrente = filtroAtivo !== undefined ? filtroAtivo : filtroLocal;

  const dispararFiltro = (filtro: FiltroTotaisEmenda | null) => {
    if (onSelecionarFiltro) {
      onSelecionarFiltro(filtro);
    } else {
      setFiltroLocal(filtro);
    }
  };

  const handleCliqueBadge = (id: string, rotulo: string, filtroFn: (p: SenadorPtEmendas) => boolean) => {
    if (filtroCorrente?.id === id) {
      dispararFiltro(null); // Desmarca se já estava selecionado
    } else {
      dispararFiltro({ id, rotulo, filtroFn });
    }
  };

  // Base completa oficial para contagem e métricas de totais
  const listaBase = useMemo(() => {
    return dados.parlamentares || dados.senadores || [];
  }, [dados]);

  // Lista atualmente exibida para contadores dinâmicos
  const listaExibida = useMemo(() => {
    return parlamentaresFiltrados || listaBase;
  }, [parlamentaresFiltrados, listaBase]);

  // Classificações e quantitativos oficiais por categoria
  const metricas = useMemo(() => {
    const senadores = listaBase.filter(p => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor));
    const deputados = listaBase.filter(p => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor));
    const bancadas = listaBase.filter(p => p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA");
    const comissoes = listaBase.filter(p => p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO");

    const soma = (arr: SenadorPtEmendas[], key: keyof SenadorPtEmendas) => 
      arr.reduce((acc, p) => acc + (Number(p[key]) || 0), 0);

    // Contadores de execução para Senadores
    const senadores100 = senadores.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal);
    const senadoresMenor100 = senadores.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado > 0 && p.valorEmpenhado < p.dotacaoTotal);
    const senadoresSaldo = senadores.filter(p => p.saldoAEmpenhar > 0);
    const senadoresSemEmp = senadores.filter(p => p.valorEmpenhado === 0);

    // Contadores de execução para Deputados
    const deputados100 = deputados.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal);
    const deputadosMenor100 = deputados.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado > 0 && p.valorEmpenhado < p.dotacaoTotal);
    const deputadosSaldo = deputados.filter(p => p.saldoAEmpenhar > 0);
    const deputadosSemEmp = deputados.filter(p => p.valorEmpenhado === 0);

    // Bancadas por Região
    const bancadasNorte = bancadas.filter(p => REGIOES_UF.NORTE.has((p.uf || "").toUpperCase()));
    const bancadasNordeste = bancadas.filter(p => REGIOES_UF.NORDESTE.has((p.uf || "").toUpperCase()));
    const bancadasCentroOeste = bancadas.filter(p => REGIOES_UF.CENTRO_OESTE.has((p.uf || "").toUpperCase()));
    const bancadasSudeste = bancadas.filter(p => REGIOES_UF.SUDESTE.has((p.uf || "").toUpperCase()));
    const bancadasSul = bancadas.filter(p => REGIOES_UF.SUL.has((p.uf || "").toUpperCase()));

    const bancadas100 = bancadas.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal);
    const bancadasMenor100 = bancadas.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado > 0 && p.valorEmpenhado < p.dotacaoTotal);
    const bancadasSaldo = bancadas.filter(p => p.saldoAEmpenhar > 0);

    // Comissões por Colegiado
    const comissoesCamara = comissoes.filter(p => (p.nomeParlamentar || "").toUpperCase().includes("CÂMARA") || (p.nomeParlamentar || "").toUpperCase().includes("CAMARA"));
    const comissoesSenado = comissoes.filter(p => (p.nomeParlamentar || "").toUpperCase().includes("SENADO"));
    const comissoesCmo = comissoes.filter(p => (p.nomeParlamentar || "").toUpperCase().includes("CMO") || (p.nomeParlamentar || "").toUpperCase().includes("MISTA"));

    const comissoesComEmpenho = comissoes.filter(p => p.valorEmpenhado > 0);
    const comissoesComSaldo = comissoes.filter(p => p.saldoAEmpenhar > 0);

    // Execução Global
    const todos100 = listaBase.filter(p => p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal);
    const todos50a99 = listaBase.filter(p => {
      const pct = p.dotacaoTotal > 0 ? (p.valorEmpenhado / p.dotacaoTotal) * 100 : 0;
      return pct >= 50 && pct < 100;
    });
    const todosMenor50 = listaBase.filter(p => {
      const pct = p.dotacaoTotal > 0 ? (p.valorEmpenhado / p.dotacaoTotal) * 100 : 0;
      return pct > 0 && pct < 50;
    });
    const todosSemEmpenho = listaBase.filter(p => p.valorEmpenhado === 0);

    const todosPago100 = listaBase.filter(p => p.dotacaoTotal > 0 && p.valorPago >= p.dotacaoTotal);
    const todosPagoParcial = listaBase.filter(p => p.valorPago > 0 && p.valorPago < p.dotacaoTotal);
    const todosSemPago = listaBase.filter(p => p.valorPago === 0);

    // Modalidades
    const transferenciasPix = listaBase.filter(p => 
      (p.destinos || []).some(isDestinoPix)
    );
    const finalidadeDefinida = listaBase.filter(p => 
      (p.destinos || []).some(isDestinoFinalidadeDefinida)
    );

    // Áreas Temáticas
    const matchArea = (termos: string[]) => listaBase.filter(p => 
      (p.destinos || []).some(d => {
        const txt = getDestinoAreaText(d);
        return termos.some(t => txt.includes(t));
      })
    );

    const areaSaude = matchArea(["SAÚDE", "SAUDE", "SUS", "ATENÇÃO PRIMÁRIA", "HOSPITAL", "MÉDIA E ALTA"]);
    const areaEducacao = matchArea(["EDUCAÇÃO", "EDUCACAO", "MEC", "UNIVERSIDADE", "ESCOLA", "FUNDEB"]);
    const areaInfra = matchArea(["CIDADES", "INFRAESTRUTURA", "TRANSPORTE", "PAVIMENTAÇÃO", "OBRAS", "URBAN"]);
    const areaAgro = matchArea(["AGRICULTURA", "AGRO", "DESENVOLVIMENTO AGRÁRIO", "RURAL", "INCRA", "PESCA"]);
    const areaSocial = matchArea(["ASSISTÊNCIA SOCIAL", "ASSISTENCIA", "CIDADANIA", "BOLSA", "SUAS"]);

    // Total de emendas físicas
    const totalEmendas = listaBase.reduce((acc, p) => acc + (p.quantidadeEmendas || 1), 0);

    return {
      totalAutores: listaBase.length,
      totalEmendas,
      senadores,
      deputados,
      bancadas,
      comissoes,
      dotacaoSenadores: soma(senadores, "dotacaoTotal"),
      dotacaoDeputados: soma(deputados, "dotacaoTotal"),
      dotacaoBancadas: soma(bancadas, "dotacaoTotal"),
      dotacaoComissoes: soma(comissoes, "dotacaoTotal"),
      senadores100,
      senadoresMenor100,
      senadoresSaldo,
      senadoresSemEmp,
      deputados100,
      deputadosMenor100,
      deputadosSaldo,
      deputadosSemEmp,
      bancadasNorte,
      bancadasNordeste,
      bancadasCentroOeste,
      bancadasSudeste,
      bancadasSul,
      bancadas100,
      bancadasMenor100,
      bancadasSaldo,
      comissoesCamara,
      comissoesSenado,
      comissoesCmo,
      comissoesComEmpenho,
      comissoesComSaldo,
      todos100,
      todos50a99,
      todosMenor50,
      todosSemEmpenho,
      todosPago100,
      todosPagoParcial,
      todosSemPago,
      transferenciasPix,
      finalidadeDefinida,
      areaSaude,
      areaEducacao,
      areaInfra,
      areaAgro,
      areaSocial
    };
  }, [listaBase]);

  const dotacaoTotal = totaisPersonalizados ? totaisPersonalizados.dotacaoTotal : dados.dotacaoTotalBancada;
  const empenhadoTotal = totaisPersonalizados ? totaisPersonalizados.valorEmpenhado : dados.empenhadoTotalBancada;
  const pctEmpenhado = totaisPersonalizados ? totaisPersonalizados.percentualEmpenhado : dados.percentualEmpenhadoBancada;
  const pagoTotal = totaisPersonalizados ? totaisPersonalizados.valorPago : dados.pagoTotalBancada;
  const pctPago = totaisPersonalizados ? totaisPersonalizados.percentualPago : dados.percentualPagoBancada;
  const saldoAEmpenharTotal = totaisPersonalizados?.saldoAEmpenhar !== undefined 
    ? totaisPersonalizados.saldoAEmpenhar 
    : (dados.saldoAEmpenharBancada !== undefined ? dados.saldoAEmpenharBancada : Math.max(0, dotacaoTotal - empenhadoTotal));

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const formatarBilhoes = (valor: number) => {
    const bilhoes = valor / 1_000_000_000;
    return `R$ ${bilhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} bi`;
  };

  return (
    <div 
      id="painel-totais-emendas-container" 
      className="relative mb-4 w-full"
    >
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs">
        
        {/* Top Header: Identificação Centralizada / Título + Badge Geral + Badges Financeiros */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 mb-3 sm:mb-4 pb-3 border-b border-slate-200">
          
          {/* Lado Esquerdo: Identificação e Badge Geral de Autores/Emendas */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 font-black text-[#003366] text-xs sm:text-sm uppercase tracking-wider">
              <Layers className="w-4 h-4 text-[#003366]" />
              <span>Totais Consolidados</span>
            </div>

            {/* Badge: Total Geral de Autores (Clicável para resetar ou filtrar todos) */}
            <button
              type="button"
              onClick={() => handleCliqueBadge(
                "todos_autores",
                `${metricas.totalAutores} Autores (${metricas.totalEmendas} Emendas)`,
                () => true
              )}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs sm:text-[13px] transition cursor-pointer select-none ${
                filtroCorrente?.id === "todos_autores" || !filtroCorrente
                  ? "bg-[#003366] text-white border-[#003366] font-black shadow-xs"
                  : "bg-white text-slate-800 border-slate-300 hover:bg-slate-100 font-bold"
              }`}
              title="Clique para ver todos os parlamentares ou redefinir filtros dos totais"
            >
              <Users className="w-3.5 h-3.5" />
              <span>{metricas.totalAutores} Autores ({metricas.totalEmendas} Emendas)</span>
            </button>

            {/* Chip de Filtro Ativo */}
            {filtroCorrente && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 text-[10.5px] font-bold animate-fadeIn">
                <Filter className="w-3 h-3 text-blue-700" />
                <span>Filtro: {filtroCorrente.rotulo}</span>
                <span className="text-[10px] text-blue-700 font-black">({listaExibida.length} autores)</span>
                <button
                  type="button"
                  onClick={() => dispararFiltro(null)}
                  className="p-0.5 hover:bg-blue-200 rounded-full text-blue-800 cursor-pointer ml-0.5"
                  title="Limpar filtro dos totais"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Lado Direito: Badges Financeiros Consolidados (Dotação LOA, Empenhado, Saldo a Empenhar, Pago) */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] flex-wrap">
            {/* Badge Dotação LOA */}
            <div 
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border bg-white border-blue-200 shadow-2xs"
              title={`Dotação Total LOA: ${formatarMoeda(dotacaoTotal)}`}
            >
              <span className="text-slate-500 font-bold text-[9px] sm:text-[10px] uppercase">Dotação LOA:</span>
              <strong className="text-[#003366] font-black">{formatarBilhoes(dotacaoTotal)}</strong>
            </div>

            {/* Badge Empenhado */}
            <div 
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border bg-white border-amber-200 shadow-2xs"
              title={`Valor Empenhado: ${formatarMoeda(empenhadoTotal)} (${pctEmpenhado.toFixed(1)}%)`}
            >
              <span className="text-slate-500 font-bold text-[9px] sm:text-[10px] uppercase">Empenhado:</span>
              <strong className="text-amber-900 font-black">{formatarBilhoes(empenhadoTotal)}</strong>
              <span className="text-[9px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.2 rounded">
                {pctEmpenhado.toFixed(1)}%
              </span>
            </div>

            {/* Badge Saldo a Empenhar */}
            <div 
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border bg-white border-emerald-200 shadow-2xs"
              title={`Saldo a Empenhar: ${formatarMoeda(saldoAEmpenharTotal)}`}
            >
              <span className="text-emerald-700 font-bold text-[9px] sm:text-[10px] uppercase">Saldo a Empenhar:</span>
              <strong className="text-emerald-900 font-black">{formatarBilhoes(saldoAEmpenharTotal)}</strong>
            </div>

            {/* Badge Pago */}
            <div 
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border bg-white border-slate-200 shadow-2xs"
              title={`Valor Pago: ${formatarMoeda(pagoTotal)} (${pctPago.toFixed(1)}%)`}
            >
              <span className="text-slate-500 font-bold text-[9px] sm:text-[10px] uppercase">Pago:</span>
              <strong className="text-slate-900 font-black">{formatarBilhoes(pagoTotal)}</strong>
              <span className="text-[9px] font-black text-slate-700 bg-slate-100 border border-slate-200 px-1 py-0.2 rounded">
                {pctPago.toFixed(1)}%
              </span>
            </div>

            {/* Botão de Auditoria LOA */}
            {onAbrirRelatorioQualidade && (
              <button
                type="button"
                onClick={onAbrirRelatorioQualidade}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 transition cursor-pointer shadow-2xs shrink-0"
                title="Abrir Relatório de Qualidade da Carga e Auditoria Orçamentária"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Auditoria LOA: Conciliado</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid com 3 Colunas Estruturais Hierárquicas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-start">
          
          {/* ======================================================== */}
          {/* COLUNA 1: Emendas Individuais (RP6 - 2% da RCL) */}
          {/* ======================================================== */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs space-y-3">
            
            {/* Cabeçalho da Coluna 1 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => handleCliqueBadge(
                  "emendas_rp6",
                  "Emendas Individuais (RP6)",
                  (p) => (p.tipoEmenda === "RP6" || !p.tipoEmenda) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor)
                )}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer select-none text-left ${
                  filtroCorrente?.id === "emendas_rp6"
                    ? "bg-[#003366] text-white font-black ring-2 ring-[#003366]/40"
                    : "bg-slate-100 hover:bg-blue-50 border border-slate-300 text-slate-900 font-extrabold"
                }`}
                title="Filtrar todas as emendas individuais (RP6)"
              >
                <Landmark className="w-3.5 h-3.5 text-blue-700" />
                <span className="text-xs sm:text-[12.5px]">Emendas Individuais (RP6)</span>
              </button>
              <span className="text-[11px] font-bold text-slate-500">
                {metricas.senadores.length + metricas.deputados.length} Autores | {formatarBilhoes(metricas.dotacaoSenadores + metricas.dotacaoDeputados)}
              </span>
            </div>

            {/* Sub-bloco: Senado Federal */}
            <div className="bg-blue-50/40 border border-blue-200/60 rounded-lg p-2 sm:p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "senado_federal",
                    "Senado Federal (81 Senadores)",
                    (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor)
                  )}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition cursor-pointer select-none text-left ${
                    filtroCorrente?.id === "senado_federal"
                      ? "bg-blue-700 text-white font-black ring-2 ring-blue-700/40"
                      : "bg-white hover:bg-blue-50 border border-blue-300 text-blue-900 font-bold hover:border-blue-400"
                  }`}
                  title="Filtrar os 81 senadores da República"
                >
                  <span className="text-[11px] sm:text-[11.5px]">{metricas.senadores.length} Senadores</span>
                </button>
                <span className="text-[10.5px] font-bold text-blue-800">
                  {formatarBilhoes(metricas.dotacaoSenadores)} (R$ 74,01 mi / cota)
                </span>
              </div>

              {/* Status de Execução do Senado */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 pl-2 border-l-2 border-blue-200">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "senado_100_emp",
                    "Senadores com 100% Empenhado",
                    (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "senado_100_emp"
                      ? "bg-emerald-100 border-emerald-600 ring-2 ring-emerald-600/30 text-emerald-950 font-black"
                      : "bg-white hover:bg-emerald-50/60 border-slate-200 text-slate-700 hover:border-emerald-300"
                  }`}
                  title="Filtrar senadores com 100% da dotação empenhada"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">100% Empenhado</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-emerald-700 shrink-0 ml-1">{metricas.senadores100.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "senado_menor100_emp",
                    "Senadores com < 100% Empenhado",
                    (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.dotacaoTotal > 0 && p.valorEmpenhado > 0 && p.valorEmpenhado < p.dotacaoTotal
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "senado_menor100_emp"
                      ? "bg-amber-100 border-amber-600 ring-2 ring-amber-600/30 text-amber-950 font-black"
                      : "bg-white hover:bg-amber-50/60 border-slate-200 text-slate-700 hover:border-amber-300"
                  }`}
                  title="Filtrar senadores com empenho parcial (< 100%)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <TrendingDown className="w-3 h-3 text-amber-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">&lt; 100% Empenhado</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-amber-800 shrink-0 ml-1">{metricas.senadoresMenor100.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "senado_com_saldo",
                    "Senadores com Saldo a Empenhar",
                    (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.saldoAEmpenhar > 0
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "senado_com_saldo"
                      ? "bg-sky-100 border-sky-600 ring-2 ring-sky-600/30 text-sky-950 font-black"
                      : "bg-white hover:bg-sky-50/60 border-slate-200 text-slate-700 hover:border-sky-300"
                  }`}
                  title="Filtrar senadores com saldo orçamentário a empenhar"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <DollarSign className="w-3 h-3 text-sky-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">Com Saldo</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-sky-800 shrink-0 ml-1">{metricas.senadoresSaldo.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "senado_sem_empenho",
                    "Senadores sem Empenho (0%)",
                    (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.valorEmpenhado === 0
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "senado_sem_empenho"
                      ? "bg-slate-200 border-slate-500 ring-2 ring-slate-500/30 text-slate-900 font-black"
                      : "bg-white hover:bg-slate-100 border-slate-200 text-slate-700 hover:border-slate-300"
                  }`}
                  title="Filtrar senadores com zero empenho até o momento"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0"></span>
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">Sem Empenho (0%)</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-slate-800 shrink-0 ml-1">{metricas.senadoresSemEmp.length}</span>
                </button>
              </div>

              {/* Partidos no Senado */}
              <div className="mt-2 pt-1.5 border-t border-blue-200/70">
                <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Bancadas Partidárias no Senado:
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {["PSD", "PL", "PT", "MDB", "UNIÃO", "PP", "PODEMOS"].map((part) => {
                    const qtd = metricas.senadores.filter(p => (p.partido || "").toUpperCase() === part).length;
                    if (qtd === 0) return null;
                    return (
                      <button
                        key={`sen_part_${part}`}
                        type="button"
                        onClick={() => handleCliqueBadge(
                          `sen_part_${part}`,
                          `Senadores do ${part}`,
                          (p) => (p.casa === "SENADO" || !p.casa) && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && (p.partido || "").toUpperCase() === part
                        )}
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border transition cursor-pointer select-none ${
                          filtroCorrente?.id === `sen_part_${part}`
                            ? "bg-blue-700 text-white border-blue-800"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-blue-50"
                        }`}
                      >
                        {part} ({qtd})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sub-bloco: Câmara dos Deputados */}
            <div className="bg-indigo-50/40 border border-indigo-200/60 rounded-lg p-2 sm:p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "camara_deputados",
                    "Câmara dos Deputados (513 Deputados)",
                    (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor)
                  )}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition cursor-pointer select-none text-left ${
                    filtroCorrente?.id === "camara_deputados"
                      ? "bg-indigo-700 text-white font-black ring-2 ring-indigo-700/40"
                      : "bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 font-bold hover:border-indigo-400"
                  }`}
                  title="Filtrar os 513 deputados federais"
                >
                  <span className="text-[11px] sm:text-[11.5px]">{metricas.deputados.length} Deputados</span>
                </button>
                <span className="text-[10.5px] font-bold text-indigo-800">
                  {formatarBilhoes(metricas.dotacaoDeputados)} (R$ 40,25 mi / cota)
                </span>
              </div>

              {/* Status de Execução da Câmara */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 pl-2 border-l-2 border-indigo-200">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "deputados_100_emp",
                    "Deputados com 100% Empenhado",
                    (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "deputados_100_emp"
                      ? "bg-emerald-100 border-emerald-600 ring-2 ring-emerald-600/30 text-emerald-950 font-black"
                      : "bg-white hover:bg-emerald-50/60 border-slate-200 text-slate-700 hover:border-emerald-300"
                  }`}
                  title="Filtrar deputados com 100% da dotação empenhada"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">100% Empenhado</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-emerald-700 shrink-0 ml-1">{metricas.deputados100.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "deputados_menor100_emp",
                    "Deputados com < 100% Empenhado",
                    (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.dotacaoTotal > 0 && p.valorEmpenhado > 0 && p.valorEmpenhado < p.dotacaoTotal
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "deputados_menor100_emp"
                      ? "bg-amber-100 border-amber-600 ring-2 ring-amber-600/30 text-amber-950 font-black"
                      : "bg-white hover:bg-amber-50/60 border-slate-200 text-slate-700 hover:border-amber-300"
                  }`}
                  title="Filtrar deputados com empenho parcial (< 100%)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <TrendingDown className="w-3 h-3 text-amber-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">&lt; 100% Empenhado</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-amber-800 shrink-0 ml-1">{metricas.deputadosMenor100.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "deputados_com_saldo",
                    "Deputados com Saldo a Empenhar",
                    (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.saldoAEmpenhar > 0
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "deputados_com_saldo"
                      ? "bg-sky-100 border-sky-600 ring-2 ring-sky-600/30 text-sky-950 font-black"
                      : "bg-white hover:bg-sky-50/60 border-slate-200 text-slate-700 hover:border-sky-300"
                  }`}
                  title="Filtrar deputados com saldo orçamentário a empenhar"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <DollarSign className="w-3 h-3 text-sky-600 shrink-0" />
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">Com Saldo</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-sky-800 shrink-0 ml-1">{metricas.deputadosSaldo.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "deputados_sem_empenho",
                    "Deputados sem Empenho (0%)",
                    (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && p.valorEmpenhado === 0
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "deputados_sem_empenho"
                      ? "bg-slate-200 border-slate-500 ring-2 ring-slate-500/30 text-slate-900 font-black"
                      : "bg-white hover:bg-slate-100 border-slate-200 text-slate-700 hover:border-slate-300"
                  }`}
                  title="Filtrar deputados com zero empenho até o momento"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0"></span>
                    <span className="text-[10px] sm:text-[10.5px] font-medium truncate">Sem Empenho (0%)</span>
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] font-black text-slate-800 shrink-0 ml-1">{metricas.deputadosSemEmp.length}</span>
                </button>
              </div>

              {/* Partidos na Câmara */}
              <div className="mt-2 pt-1.5 border-t border-indigo-200/70">
                <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Bancadas Partidárias na Câmara:
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {["PL", "PT", "UNIÃO", "PP", "PSD", "MDB", "REPUBLICANOS"].map((part) => {
                    const qtd = metricas.deputados.filter(p => (p.partido || "").toUpperCase() === part).length;
                    if (qtd === 0) return null;
                    return (
                      <button
                        key={`dep_part_${part}`}
                        type="button"
                        onClick={() => handleCliqueBadge(
                          `dep_part_${part}`,
                          `Deputados do ${part}`,
                          (p) => p.casa === "CAMARA" && (p.tipoAutor === "INDIVIDUAL" || !p.tipoAutor) && (p.partido || "").toUpperCase() === part
                        )}
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border transition cursor-pointer select-none ${
                          filtroCorrente?.id === `dep_part_${part}`
                            ? "bg-indigo-700 text-white border-indigo-800"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-indigo-50"
                        }`}
                      >
                        {part} ({qtd})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sub-bloco: Modalidade de Execução (Individuais) */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Modalidade de Execução (Individuais):
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "modalidade_pix",
                    "Transferências Especiais (Pix)",
                    (p) => (p.destinos || []).some(isDestinoPix)
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "modalidade_pix"
                      ? "bg-teal-100 border-teal-600 ring-2 ring-teal-600/30 text-teal-950 font-black"
                      : "bg-white hover:bg-teal-50 border-slate-200 text-slate-700 hover:border-teal-300"
                  }`}
                  title="Emendas com repasse via Transferência Especial (Pix Orçamentário)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Zap className="w-3 h-3 text-teal-600 shrink-0" />
                    <span className="text-[10px] font-medium truncate">Transferências Pix</span>
                  </div>
                  <span className="text-[10px] font-black text-teal-800 shrink-0 ml-1">{metricas.transferenciasPix.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "modalidade_definida",
                    "Finalidade Definida",
                    (p) => (p.destinos || []).some(isDestinoFinalidadeDefinida)
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border transition cursor-pointer select-none ${
                    filtroCorrente?.id === "modalidade_definida"
                      ? "bg-blue-100 border-blue-600 ring-2 ring-blue-600/30 text-blue-950 font-black"
                      : "bg-white hover:bg-blue-50 border-slate-200 text-slate-700 hover:border-blue-300"
                  }`}
                  title="Emendas vinculadas a convênios ou contratos de repasse com finalidade definida"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Send className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="text-[10px] font-medium truncate">Finalidade Definida</span>
                  </div>
                  <span className="text-[10px] font-black text-blue-800 shrink-0 ml-1">{metricas.finalidadeDefinida.length}</span>
                </button>
              </div>
            </div>

          </div>

          {/* ======================================================== */}
          {/* COLUNA 2: Emendas Coletivas (RP7 & RP8) */}
          {/* ======================================================== */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs space-y-3">
            
            {/* Cabeçalho da Coluna 2 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => handleCliqueBadge(
                  "emendas_coletivas",
                  "Emendas Coletivas (RP7 & RP8)",
                  (p) => p.tipoEmenda === "RP7" || p.tipoEmenda === "RP8" || p.tipoAutor === "BANCADA" || p.tipoAutor === "COMISSAO"
                )}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer select-none text-left ${
                  filtroCorrente?.id === "emendas_coletivas"
                    ? "bg-[#003366] text-white font-black ring-2 ring-[#003366]/40"
                    : "bg-slate-100 hover:bg-blue-50 border border-slate-300 text-slate-900 font-extrabold"
                }`}
                title="Filtrar todas as emendas coletivas (Bancadas e Comissões)"
              >
                <Building2 className="w-3.5 h-3.5 text-indigo-700" />
                <span className="text-xs sm:text-[12.5px]">Emendas Coletivas (RP7 & RP8)</span>
              </button>
              <span className="text-[11px] font-bold text-slate-500">
                {metricas.bancadas.length + metricas.comissoes.length} Autores | {formatarBilhoes(metricas.dotacaoBancadas + metricas.dotacaoComissoes)}
              </span>
            </div>

            {/* Sub-bloco: Bancadas Estaduais (RP7 - 1% da RCL) */}
            <div className="bg-emerald-50/40 border border-emerald-200/60 rounded-lg p-2 sm:p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "bancadas_estaduais",
                    "Bancadas Estaduais (RP7)",
                    (p) => p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA"
                  )}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition cursor-pointer select-none text-left ${
                    filtroCorrente?.id === "bancadas_estaduais"
                      ? "bg-emerald-700 text-white font-black ring-2 ring-emerald-700/40"
                      : "bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold hover:border-emerald-400"
                  }`}
                  title="Filtrar as 27 bancadas estaduais (RP7)"
                >
                  <span className="text-[11px] sm:text-[11.5px]">{metricas.bancadas.length} Bancadas Estaduais</span>
                </button>
                <span className="text-[10.5px] font-bold text-emerald-800">
                  {formatarBilhoes(metricas.dotacaoBancadas)} (~R$ 315,93 mi / bancada)
                </span>
              </div>

              {/* Bancadas por Região Geográfica */}
              <div className="space-y-1.5 pt-1 pl-2 border-l-2 border-emerald-200">
                <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider">
                  Bancadas por Região Geográfica:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_nordeste",
                      "Bancadas do Nordeste",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && REGIOES_UF.NORDESTE.has((p.uf || "").toUpperCase())
                    )}
                    className={`flex items-center justify-between px-1.5 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_nordeste"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>Nordeste (9)</span>
                    <span className="font-bold text-emerald-800 ml-1">{metricas.bancadasNordeste.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_norte",
                      "Bancadas do Norte",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && REGIOES_UF.NORTE.has((p.uf || "").toUpperCase())
                    )}
                    className={`flex items-center justify-between px-1.5 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_norte"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>Norte (7)</span>
                    <span className="font-bold text-emerald-800 ml-1">{metricas.bancadasNorte.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_sudeste",
                      "Bancadas do Sudeste",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && REGIOES_UF.SUDESTE.has((p.uf || "").toUpperCase())
                    )}
                    className={`flex items-center justify-between px-1.5 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_sudeste"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>Sudeste (4)</span>
                    <span className="font-bold text-emerald-800 ml-1">{metricas.bancadasSudeste.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_centro_oeste",
                      "Bancadas do Centro-Oeste",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && REGIOES_UF.CENTRO_OESTE.has((p.uf || "").toUpperCase())
                    )}
                    className={`flex items-center justify-between px-1.5 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_centro_oeste"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>Centro-Oeste (4)</span>
                    <span className="font-bold text-emerald-800 ml-1">{metricas.bancadasCentroOeste.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_sul",
                      "Bancadas do Sul",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && REGIOES_UF.SUL.has((p.uf || "").toUpperCase())
                    )}
                    className={`flex items-center justify-between px-1.5 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_sul"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>Sul (3)</span>
                    <span className="font-bold text-emerald-800 ml-1">{metricas.bancadasSul.length}</span>
                  </button>
                </div>

                {/* Status das Bancadas */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_100",
                      "Bancadas com 100% Empenhado",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_100"
                        ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                        : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">100% Empenhado</span>
                    <span className="font-black text-emerald-800 ml-1">{metricas.bancadas100.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "bancadas_com_saldo",
                      "Bancadas com Saldo a Empenhar",
                      (p) => (p.tipoEmenda === "RP7" || p.tipoAutor === "BANCADA") && p.saldoAEmpenhar > 0
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "bancadas_com_saldo"
                        ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                        : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">Com Saldo</span>
                    <span className="font-black text-amber-800 ml-1">{metricas.bancadasSaldo.length}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Sub-bloco: Comissões Permanentes & CMO (RP8) */}
            <div className="bg-amber-50/40 border border-amber-200/60 rounded-lg p-2 sm:p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "comissoes_rp8",
                    "Comissões Temáticas & CMO (RP8)",
                    (p) => p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO"
                  )}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition cursor-pointer select-none text-left ${
                    filtroCorrente?.id === "comissoes_rp8"
                      ? "bg-amber-700 text-white font-black ring-2 ring-amber-700/40"
                      : "bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 font-bold hover:border-amber-400"
                  }`}
                  title="Filtrar as 11 comissões permanentes e comissão mista de orçamento"
                >
                  <span className="text-[11px] sm:text-[11.5px]">{metricas.comissoes.length} Comissões Temáticas & CMO</span>
                </button>
                <span className="text-[10.5px] font-bold text-amber-800">
                  {formatarBilhoes(metricas.dotacaoComissoes)}
                </span>
              </div>

              {/* Subdivisão por Colegiado da Comissão */}
              <div className="space-y-1.5 pt-1 pl-2 border-l-2 border-amber-200">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "comissoes_camara",
                      "Comissões da Câmara",
                      (p) => (p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO") && ((p.nomeParlamentar || "").toUpperCase().includes("CÂMARA") || (p.nomeParlamentar || "").toUpperCase().includes("CAMARA"))
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "comissoes_camara"
                        ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                        : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">Comissões da Câmara</span>
                    <span className="font-black text-amber-800 ml-1">{metricas.comissoesCamara.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "comissoes_senado",
                      "Comissões do Senado",
                      (p) => (p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO") && (p.nomeParlamentar || "").toUpperCase().includes("SENADO")
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "comissoes_senado"
                        ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                        : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">Comissões do Senado</span>
                    <span className="font-black text-amber-800 ml-1">{metricas.comissoesSenado.length}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "comissoes_cmo",
                      "Comissão Mista de Orçamento (CMO)",
                      (p) => (p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO") && ((p.nomeParlamentar || "").toUpperCase().includes("CMO") || (p.nomeParlamentar || "").toUpperCase().includes("MISTA"))
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "comissoes_cmo"
                        ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                        : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">Comissão Mista (CMO)</span>
                    <span className="font-black text-amber-800 ml-1">{metricas.comissoesCmo.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCliqueBadge(
                      "comissoes_com_saldo",
                      "Comissões com Saldo a Empenhar",
                      (p) => (p.tipoEmenda === "RP8" || p.tipoAutor === "COMISSAO") && p.saldoAEmpenhar > 0
                    )}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                      filtroCorrente?.id === "comissoes_com_saldo"
                        ? "bg-sky-100 border-sky-600 text-sky-950 font-black"
                        : "bg-white hover:bg-sky-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="truncate">Com Saldo a Empenhar</span>
                    <span className="font-black text-sky-800 ml-1">{metricas.comissoesComSaldo.length}</span>
                  </button>
                </div>
              </div>
            </div>

          </div>

          {/* ======================================================== */}
          {/* COLUNA 3: Faixas de Execução Orçamentária e Destinações */}
          {/* ======================================================== */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs space-y-3">
            
            {/* Cabeçalho da Coluna 3 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => handleCliqueBadge(
                  "todos_execucao",
                  "Execução Orçamentária Geral",
                  () => true
                )}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer select-none text-left ${
                  filtroCorrente?.id === "todos_execucao"
                    ? "bg-[#003366] text-white font-black ring-2 ring-[#003366]/40"
                    : "bg-slate-100 hover:bg-blue-50 border border-slate-300 text-slate-900 font-extrabold"
                }`}
                title="Execução Orçamentária Consolidada"
              >
                <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-xs sm:text-[12.5px]">Execução e Políticas Públicas</span>
              </button>
              <span className="text-[11px] font-bold text-slate-500">
                {metricas.totalAutores} Autores Totais
              </span>
            </div>

            {/* Sub-bloco: Faixas de Empenho */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 sm:p-2.5">
              <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Faixas de Execução do Empenho:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "faixa_100_emp",
                    "100% Empenhado",
                    (p) => p.dotacaoTotal > 0 && p.valorEmpenhado >= p.dotacaoTotal
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "faixa_100_emp"
                      ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                      : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span className="truncate">100% Empenhado</span>
                  </div>
                  <span className="font-black text-emerald-800 ml-1">{metricas.todos100.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "faixa_50_99_emp",
                    "Entre 50% e 99% Empenhado",
                    (p) => {
                      const pct = p.dotacaoTotal > 0 ? (p.valorEmpenhado / p.dotacaoTotal) * 100 : 0;
                      return pct >= 50 && pct < 100;
                    }
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "faixa_50_99_emp"
                      ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                      : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <TrendingDown className="w-3 h-3 text-amber-600 shrink-0" />
                    <span className="truncate">50% a 99%</span>
                  </div>
                  <span className="font-black text-amber-800 ml-1">{metricas.todos50a99.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "faixa_menor50_emp",
                    "Menor que 50% Empenhado",
                    (p) => {
                      const pct = p.dotacaoTotal > 0 ? (p.valorEmpenhado / p.dotacaoTotal) * 100 : 0;
                      return pct > 0 && pct < 50;
                    }
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "faixa_menor50_emp"
                      ? "bg-rose-100 border-rose-600 text-rose-950 font-black"
                      : "bg-white hover:bg-rose-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                    <span className="truncate">&lt; 50% Empenhado</span>
                  </div>
                  <span className="font-black text-rose-800 ml-1">{metricas.todosMenor50.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "faixa_sem_emp",
                    "Sem Empenho (0%)",
                    (p) => p.valorEmpenhado === 0
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "faixa_sem_emp"
                      ? "bg-slate-200 border-slate-500 text-slate-900 font-black"
                      : "bg-white hover:bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0"></span>
                    <span className="truncate">Sem Empenho (0%)</span>
                  </div>
                  <span className="font-black text-slate-800 ml-1">{metricas.todosSemEmpenho.length}</span>
                </button>
              </div>
            </div>

            {/* Sub-bloco: Execução do Pagamento */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 sm:p-2.5">
              <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Execução do Pagamento Efetivo:
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "pago_100",
                    "100% Pago",
                    (p) => p.dotacaoTotal > 0 && p.valorPago >= p.dotacaoTotal
                  )}
                  className={`flex flex-col items-center justify-center p-1 rounded border transition cursor-pointer select-none text-center ${
                    filtroCorrente?.id === "pago_100"
                      ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                      : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="text-[9px] font-black text-emerald-700">{metricas.todosPago100.length}</span>
                  <span className="text-[8.5px] text-slate-600 font-medium whitespace-nowrap">100% Pago</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "pago_parcial",
                    "Parcialmente Pago (> 0%)",
                    (p) => p.valorPago > 0 && p.valorPago < p.dotacaoTotal
                  )}
                  className={`flex flex-col items-center justify-center p-1 rounded border transition cursor-pointer select-none text-center ${
                    filtroCorrente?.id === "pago_parcial"
                      ? "bg-sky-100 border-sky-600 text-sky-950 font-black"
                      : "bg-white hover:bg-sky-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="text-[9px] font-black text-sky-700">{metricas.todosPagoParcial.length}</span>
                  <span className="text-[8.5px] text-slate-600 font-medium whitespace-nowrap">Pago Parcial</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "sem_pagamento",
                    "Sem Pagamento (0%)",
                    (p) => p.valorPago === 0
                  )}
                  className={`flex flex-col items-center justify-center p-1 rounded border transition cursor-pointer select-none text-center ${
                    filtroCorrente?.id === "sem_pagamento"
                      ? "bg-slate-200 border-slate-500 text-slate-900 font-black"
                      : "bg-white hover:bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="text-[9px] font-black text-slate-700">{metricas.todosSemPago.length}</span>
                  <span className="text-[8.5px] text-slate-600 font-medium whitespace-nowrap">Sem Pagamento</span>
                </button>
              </div>
            </div>

            {/* Sub-bloco: Principais Áreas de Destinação */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 sm:p-2.5">
              <div className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Áreas Temáticas de Políticas Públicas:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "area_saude",
                    "Área da Saúde",
                    (p) => (p.destinos || []).some(d => {
                      const txt = getDestinoAreaText(d);
                      return ["SAÚDE", "SAUDE", "SUS", "ATENÇÃO PRIMÁRIA", "HOSPITAL", "MÉDIA E ALTA"].some(t => txt.includes(t));
                    })
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "area_saude"
                      ? "bg-rose-100 border-rose-600 text-rose-950 font-black"
                      : "bg-white hover:bg-rose-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Heart className="w-3 h-3 text-rose-600 shrink-0" />
                    <span className="truncate">Saúde</span>
                  </div>
                  <span className="font-black text-rose-800 ml-1">{metricas.areaSaude.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "area_educacao",
                    "Área da Educação",
                    (p) => (p.destinos || []).some(d => {
                      const txt = getDestinoAreaText(d);
                      return ["EDUCAÇÃO", "EDUCACAO", "MEC", "UNIVERSIDADE", "ESCOLA", "FUNDEB"].some(t => txt.includes(t));
                    })
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "area_educacao"
                      ? "bg-blue-100 border-blue-600 text-blue-950 font-black"
                      : "bg-white hover:bg-blue-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <GraduationCap className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="truncate">Educação</span>
                  </div>
                  <span className="font-black text-blue-800 ml-1">{metricas.areaEducacao.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "area_infra",
                    "Infraestrutura e Cidades",
                    (p) => (p.destinos || []).some(d => {
                      const txt = getDestinoAreaText(d);
                      return ["CIDADES", "INFRAESTRUTURA", "TRANSPORTE", "PAVIMENTAÇÃO", "OBRAS", "URBAN"].some(t => txt.includes(t));
                    })
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "area_infra"
                      ? "bg-amber-100 border-amber-600 text-amber-950 font-black"
                      : "bg-white hover:bg-amber-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Hammer className="w-3 h-3 text-amber-600 shrink-0" />
                    <span className="truncate">Infraestrutura</span>
                  </div>
                  <span className="font-black text-amber-800 ml-1">{metricas.areaInfra.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCliqueBadge(
                    "area_agro",
                    "Agricultura e Agropecuária",
                    (p) => (p.destinos || []).some(d => {
                      const txt = getDestinoAreaText(d);
                      return ["AGRICULTURA", "AGRO", "DESENVOLVIMENTO AGRÁRIO", "RURAL", "INCRA", "PESCA"].some(t => txt.includes(t));
                    })
                  )}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] transition cursor-pointer select-none ${
                    filtroCorrente?.id === "area_agro"
                      ? "bg-emerald-100 border-emerald-600 text-emerald-950 font-black"
                      : "bg-white hover:bg-emerald-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Tractor className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span className="truncate">Agricultura</span>
                  </div>
                  <span className="font-black text-emerald-800 ml-1">{metricas.areaAgro.length}</span>
                </button>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
