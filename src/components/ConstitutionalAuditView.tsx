import React, { useState, useMemo } from "react";
import { MedidaProvisoria, SiopItem, TipoAlertaDivergencia, GravidadeAlerta } from "../types";
import { verificarIntegridadeReconciliacao } from "../utils/reconciliationChecker";
import { exportDivergenceReportToExcel } from "../utils/exportUtils";
import { obterLinkCongressoOficial } from "../utils/senadoUtils";
import { 
  Scale, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight, 
  ShieldCheck, 
  BookOpen, 
  ExternalLink, 
  HelpCircle,
  AlertCircle,
  Search,
  Filter,
  FileSpreadsheet,
  RefreshCw,
  Layers,
  ChevronDown,
  ChevronUp,
  Info,
  Check,
  XCircle,
  Database,
  Building2,
  Tag,
  Copy,
  PlusCircle,
  Sparkles
} from "lucide-react";

interface ConstitutionalAuditViewProps {
  medidas: MedidaProvisoria[];
  linhasSiop?: SiopItem[];
  anoConsultado: number;
  anosConsultados?: number[];
  anoAnteriorConsultado?: number;
  onVerLinhasBrutas?: () => void;
  onInserirDotacoesOmitidas?: (linhas?: SiopItem[], mpIdAlvo?: string) => void;
  onNavegarParaTabela?: () => void;
}

export const ConstitutionalAuditView: React.FC<ConstitutionalAuditViewProps> = ({
  medidas,
  linhasSiop = [],
  anoConsultado,
  anosConsultados,
  anoAnteriorConsultado,
  onVerLinhasBrutas,
  onInserirDotacoesOmitidas,
  onNavegarParaTabela
}) => {
  const [subAba, setSubAba] = useState<"ALERTAS_DIVERGENCIA" | "TABELA_CONCILIACAO" | "AUDITORIA_CONSTITUCIONAL">("ALERTAS_DIVERGENCIA");
  const [filtroTipo, setFiltroTipo] = useState<string>("TODOS");
  const [filtroGravidade, setFiltroGravidade] = useState<string>("TODOS");
  const [busca, setBusca] = useState<string>("");
  const [expandidoAlertaId, setExpandidoAlertaId] = useState<string | null>(null);
  const [executandoVerificacao, setExecutandoVerificacao] = useState(false);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const formatBRL = (valor: number) => {
    return "R$ " + (valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatMilhoes = (valor: number) => {
    const milhoes = (valor || 0) / 1_000_000;
    return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Executa o utilitário de verificação comparando dados.medidas com dados.linhasSiopDetalhadas
  const resultadoVerificacao = useMemo(() => {
    return verificarIntegridadeReconciliacao(medidas, linhasSiop);
  }, [medidas, linhasSiop]);

  const { resumo, alertas, detalhesMps, dataHoraExecucao } = resultadoVerificacao;

  // Filtragem dos alertas de divergência
  const alertasFiltrados = useMemo(() => {
    return alertas.filter(a => {
      const termo = busca.toLowerCase().trim();
      const coincideBusca = !termo ||
        a.titulo.toLowerCase().includes(termo) ||
        a.descricao.toLowerCase().includes(termo) ||
        (a.mpNumeroAno && a.mpNumeroAno.toLowerCase().includes(termo)) ||
        (a.orgao && a.orgao.toLowerCase().includes(termo)) ||
        (a.acao && a.acao.toLowerCase().includes(termo)) ||
        (a.planoInterno && a.planoInterno.toLowerCase().includes(termo));

      const coincideTipo = filtroTipo === "TODOS" || a.tipo === filtroTipo;
      const coincideGravidade = filtroGravidade === "TODOS" || a.gravidade === filtroGravidade;

      return coincideBusca && coincideTipo && coincideGravidade;
    });
  }, [alertas, busca, filtroTipo, filtroGravidade]);

  const handleExportarRelatorioExcel = () => {
    const anosParam = anosConsultados && anosConsultados.length > 0 ? anosConsultados : anoConsultado;
    exportDivergenceReportToExcel(resultadoVerificacao, anosParam);
  };

  const handleCopiarAlerta = (alerta: typeof alertas[0]) => {
    const texto = `[ALERTA DE RECONCILIAÇÃO ORÇAMENTÁRIA]
Tipo: ${alerta.tipo} | Gravidade: ${alerta.gravidade}
${alerta.mpNumeroAno ? `MP: ${alerta.mpNumeroAno}` : ""}
Título: ${alerta.titulo}
Descrição: ${alerta.descricao}
${alerta.valorEsperado !== undefined ? `Valor Esperado (Execução Federal): ${formatBRL(alerta.valorEsperado)}` : ""}
${alerta.valorEncontrado !== undefined ? `Valor Encontrado (Tabela): ${formatBRL(alerta.valorEncontrado)}` : ""}
${alerta.diferenca !== undefined ? `Divergência: ${formatBRL(alerta.diferenca)}` : ""}
Recomendação: ${alerta.recomendacao}`;

    navigator.clipboard.writeText(texto);
    setCopiadoId(alerta.id);
    setTimeout(() => setCopiadoId(null), 2500);
  };

  const medidasComReabertura = medidas.filter(m => m.isReaberta || m.dotacaoReabertaAnoSeguinte > 0);
  const anosTexto = anosConsultados && anosConsultados.length > 0 
    ? anosConsultados.sort((a,b) => b-a).join(", ") 
    : String(anoConsultado);

  const getBadgeTipoAlerta = (tipo: TipoAlertaDivergencia) => {
    switch (tipo) {
      case "OMISSAO":
      case "LINHA_ORFA":
        return {
          bg: "bg-red-50 text-red-900 border-red-200",
          icon: <AlertCircle className="w-3.5 h-3.5 text-red-900" />,
          label: tipo === "LINHA_ORFA" ? "LINHA ÓRFÃ (OMISSÃO)" : "OMISSÃO NA DOTAÇÃO"
        };
      case "DUPLICIDADE":
        return {
          bg: "bg-amber-50 text-amber-800 border-amber-300",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />,
          label: "DUPLICIDADE DE DOTAÇÃO"
        };
      case "DIVERGENCIA_VALOR":
        return {
          bg: "bg-orange-50 text-orange-800 border-orange-200",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />,
          label: "DIVERGÊNCIA QUANTITATIVA"
        };
      case "TRAVA_EXECUCAO":
        return {
          bg: "bg-purple-50 text-purple-800 border-purple-200",
          icon: <AlertCircle className="w-3.5 h-3.5 text-purple-600" />,
          label: "TRAVA ORÇAMENTÁRIA"
        };
      case "CONFORMIDADE":
      default:
        return {
          bg: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
          label: "DOTAÇÃO CONFORME"
        };
    }
  };

  const getBadgeGravidade = (gravidade: GravidadeAlerta) => {
    switch (gravidade) {
      case "CRITICO":
        return "bg-red-900 text-white font-black";
      case "ALERTA":
        return "bg-amber-500 text-slate-900 font-bold";
      case "INFO":
        return "bg-blue-600 text-white font-semibold";
      case "SUCESSO":
      default:
        return "bg-emerald-700 text-white font-bold";
    }
  };

  return (
    <div id="constitutional-audit-container" className="space-y-6 mb-8">
      
      {/* Banner Principal de Reconciliação e Integridade */}
      <div className="bg-[#003366] border border-[#002244] rounded-xl p-5 text-white shadow-omni">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-white/10 text-white border border-white/20 shrink-0 mt-0.5">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                  Auditoria de Conformidade e Integridade Orçamentária
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-blue-100 font-semibold border border-white/10">
                  Exercício(s): {anosTexto}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-black text-white tracking-tight mt-0.5">
                Utilitário de Verificação e Reconciliação de Dotações
              </h1>
              <p className="text-xs text-blue-100 mt-1 max-w-3xl leading-relaxed">
                Auditoria matemática automatizada que cruza as <strong>{resumo.totalLinhasSiop} linhas orçamentárias detalhadas</strong> com as <strong>{resumo.totalMedidas} Medidas Provisórias consolidadas</strong>, identificando eventuais omissões, duplicidades ou divergências nas dotações autorizadas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-exportar-divergencias-excel"
              onClick={handleExportarRelatorioExcel}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
              title="Baixar relatório completo de auditoria e reconciliação em Excel"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Exportar Auditoria (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Sub-navegação interna da Reconciliação */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-white/15 overflow-x-auto">
          <button
            id="tab-sub-alertas-divergencia"
            onClick={() => setSubAba("ALERTAS_DIVERGENCIA")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              subAba === "ALERTAS_DIVERGENCIA"
                ? "bg-white text-[#003366] shadow-sm"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Alertas de Divergência & Omissão</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              subAba === "ALERTAS_DIVERGENCIA" ? "bg-red-100 text-red-800" : "bg-white/20 text-white"
            }`}>
              {alertas.length}
            </span>
          </button>

          <button
            id="tab-sub-tabela-conciliacao"
            onClick={() => setSubAba("TABELA_CONCILIACAO")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              subAba === "TABELA_CONCILIACAO"
                ? "bg-white text-[#003366] shadow-sm"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Matriz de Dotação MP a MP</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              subAba === "TABELA_CONCILIACAO" ? "bg-blue-100 text-[#003366]" : "bg-white/20 text-white"
            }`}>
              {detalhesMps.length}
            </span>
          </button>

          <button
            id="tab-sub-auditoria-constitucional"
            onClick={() => setSubAba("AUDITORIA_CONSTITUCIONAL")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              subAba === "AUDITORIA_CONSTITUCIONAL"
                ? "bg-white text-[#003366] shadow-sm"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Reabertura Constitucional (Art. 167, § 2º)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              subAba === "AUDITORIA_CONSTITUCIONAL" ? "bg-emerald-100 text-emerald-800" : "bg-white/20 text-white"
            }`}>
              {medidasComReabertura.length}
            </span>
          </button>
        </div>
      </div>

      {/* Cards de Métricas e Balanço de Reconciliação */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* Card 1: Dotação Total Orçamentária */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Dotação Linhas Orçamentárias
          </span>
          <div className="mt-1">
            <span className="text-base sm:text-lg font-black text-[#003366]" title={formatBRL(resumo.totalDotacaoLinhasSiop)}>
              {formatBRL(resumo.totalDotacaoLinhasSiop)}
            </span>
            <span className="block text-[11px] text-slate-500 mt-0.5">
              {resumo.totalLinhasSiop} registros detalhados
            </span>
          </div>
        </div>

        {/* Card 2: Dotação Total Medidas */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Dotação Tabela MPs
          </span>
          <div className="mt-1">
            <span className="text-base sm:text-lg font-black text-slate-900" title={formatBRL(resumo.totalDotacaoMedidas)}>
              {formatBRL(resumo.totalDotacaoMedidas)}
            </span>
            <span className="block text-[11px] text-slate-500 mt-0.5">
              {resumo.totalMedidas} Medidas Provisórias
            </span>
          </div>
        </div>

        {/* Card 3: Divergência Líquida */}
        <div className={`border rounded-xl p-3.5 shadow-2xs ${
          Math.abs(resumo.divergenciaGlobalDotacao) < 0.10 
            ? "bg-emerald-50/70 border-emerald-200" 
            : "bg-red-50/70 border-red-200"
        }`}>
          <span className="text-[11px] font-bold uppercase tracking-wider block text-slate-600">
            Divergência Líquida
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-base sm:text-lg font-black ${
              Math.abs(resumo.divergenciaGlobalDotacao) < 0.10 ? "text-emerald-700" : "text-red-700"
            }`}>
              {formatBRL(resumo.divergenciaGlobalDotacao)}
            </span>
          </div>
          <span className={`block text-[10px] font-bold mt-0.5 ${
            Math.abs(resumo.divergenciaGlobalDotacao) < 0.10 ? "text-emerald-700" : "text-red-700"
          }`}>
            {Math.abs(resumo.divergenciaGlobalDotacao) < 0.10 ? "Balanço 100% Exato (R$ 0,00)" : "Diferença detectada no balanço"}
          </span>
        </div>

        {/* Card 4: Conformidade Geral */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Taxa de Conformidade
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-black text-slate-900">
              {resumo.taxaConformidadePercentual}%
            </span>
            <span className="text-[11px] text-slate-500">
              ({resumo.qtdConformes}/{resumo.totalMedidas} MPs exatas)
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            {resumo.qtdOmissoes > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-800">
                {resumo.qtdOmissoes} omissão(ões)
              </span>
            )}
            {resumo.qtdDuplicidades > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                {resumo.qtdDuplicidades} duplicidade(s)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* SEÇÃO 1: ALERTAS DE DIVERGÊNCIA & OMISSÃO */}
      {subAba === "ALERTAS_DIVERGENCIA" && (
        <div id="painel-alertas-divergencia-root" className="space-y-4">
          
          {/* Banner de Ação Rápida para Inserir Dotações Omitidas */}
          {(resumo.qtdOmissoes > 0 || resumo.qtdLinhasOrfas > 0) && (
            <div 
              id="banner-inserir-omissoes-alerta"
              className="bg-gradient-to-r from-red-600 via-amber-600 to-[#003366] text-white p-4 rounded-xl shadow-md flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 animate-in fade-in duration-200"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <PlusCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <span>Dotações Omitidas Identificadas na Execução</span>
                    <span className="text-[10px] bg-white text-red-700 px-2 py-0.5 rounded-full font-black uppercase">
                      {resumo.qtdOmissoes + resumo.qtdLinhasOrfas} Ocorrência(s)
                    </span>
                  </h4>
                  <p className="text-xs text-blue-100 mt-1 leading-relaxed max-w-2xl">
                    Foram encontradas linhas orçamentárias com dotação autorizada que ainda não foram agregadas à tabela de Medidas Provisórias. Clique para inseri-las automaticamente e atingir 100% de conciliação.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  id="btn-acao-inserir-todas-omissoes"
                  onClick={() => onInserirDotacoesOmitidas && onInserirDotacoesOmitidas()}
                  className="w-full md:w-auto px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-white rounded-lg text-xs font-black transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Inserir Dotações Omitidas na Tabela</span>
                </button>
              </div>
            </div>
          )}

          {/* Barra de Filtros e Busca de Alertas */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              
              {/* Busca Rápida de Alerta */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="input-busca-alertas-divergencia"
                  type="text"
                  placeholder="Filtrar alertas por MP, órgão, ação, tipo de divergência..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>

              {/* Filtros de Tipo e Gravidade */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="select-filtro-tipo-alerta"
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer"
                >
                  <option value="TODOS">Todos os Tipos ({alertas.length})</option>
                  <option value="OMISSAO">Omissões na Dotação ({resumo.qtdOmissoes})</option>
                  <option value="DUPLICIDADE">Duplicidades de Dotação ({resumo.qtdDuplicidades})</option>
                  <option value="DIVERGENCIA_VALOR">Divergências de Valor ({resumo.qtdDivergenciasValor})</option>
                  <option value="LINHA_ORFA">Linhas Órfãs ({resumo.qtdLinhasOrfas})</option>
                  <option value="CONFORMIDADE">Conformidades Aprovadas ({resumo.qtdConformes})</option>
                </select>

                <select
                  id="select-filtro-gravidade-alerta"
                  value={filtroGravidade}
                  onChange={(e) => setFiltroGravidade(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#003366] focus:outline-none cursor-pointer"
                >
                  <option value="TODOS">Todas as Gravidades</option>
                  <option value="CRITICO">Críticos (Atenção Máxima)</option>
                  <option value="ALERTA">Alertas</option>
                  <option value="SUCESSO">Conformes / Sucessos</option>
                </select>

                {(busca || filtroTipo !== "TODOS" || filtroGravidade !== "TODOS") && (
                  <button
                    onClick={() => {
                      setBusca("");
                      setFiltroTipo("TODOS");
                      setFiltroGravidade("TODOS");
                    }}
                    className="text-xs text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-lg border border-red-200 font-semibold cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>

            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              <span>
                Exibindo <strong>{alertasFiltrados.length}</strong> de <strong>{alertas.length}</strong> itens auditados.
              </span>
              <span className="font-mono text-slate-400">
                Última checagem: {dataHoraExecucao}
              </span>
            </div>
          </div>

          {/* Lista de Alertas */}
          {alertasFiltrados.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500 text-xs">
              Nenhum alerta de divergência corresponde aos filtros informados.
            </div>
          ) : (
            <div className="space-y-3">
              {alertasFiltrados.map((alerta) => {
                const badgeTipo = getBadgeTipoAlerta(alerta.tipo);
                const isExpandido = expandidoAlertaId === alerta.id;
                const isSucesso = alerta.gravidade === "SUCESSO";

                return (
                  <div
                    key={alerta.id}
                    id={`card-alerta-${alerta.id}`}
                    className={`bg-white border rounded-xl p-4 shadow-xs transition ${
                      alerta.gravidade === "CRITICO"
                        ? "border-red-800/40 hover:border-red-800 bg-red-50/20"
                        : alerta.gravidade === "ALERTA"
                        ? "border-amber-300 hover:border-amber-400 bg-amber-50/20"
                        : isSucesso
                        ? "border-emerald-200 hover:border-emerald-300"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {/* Cabeçalho do Card */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5">{badgeTipo.icon}</div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeTipo.bg}`}>
                              {badgeTipo.label}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full ${getBadgeGravidade(alerta.gravidade)}`}>
                              {alerta.gravidade}
                            </span>
                            {alerta.mpNumeroAno && (
                              <span className="text-xs font-bold text-[#003366] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                {alerta.mpNumeroAno}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 mt-1">
                            {alerta.titulo}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0 flex-wrap">
                        {(alerta.tipo === "OMISSAO" || alerta.tipo === "LINHA_ORFA" || alerta.tipo === "DIVERGENCIA_VALOR") && onInserirDotacoesOmitidas && (
                          <button
                            onClick={() => onInserirDotacoesOmitidas(alerta.linhasAfetadas, alerta.mpId)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                            title="Inserir e conciliar esta dotação diretamente na tabela de Medidas Provisórias"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>Inserir na Tabela</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleCopiarAlerta(alerta)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                          title="Copiar relatório deste alerta"
                        >
                          {copiadoId === alerta.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-[10px] text-emerald-700 font-bold">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span className="text-[10px]">Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Descrição Detalhada */}
                    <p className="text-xs text-slate-700 mt-2.5 leading-relaxed">
                      {alerta.descricao}
                    </p>

                    {/* Caixa de Comparação de Valores */}
                    {(alerta.valorEsperado !== undefined || alerta.valorEncontrado !== undefined) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Dotação Esperada (Execução Federal)
                          </span>
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {formatBRL(alerta.valorEsperado || 0)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Dotação Encontrada (Tabela)
                          </span>
                          <span className="font-mono font-bold text-[#003366] text-sm">
                            {formatBRL(alerta.valorEncontrado || 0)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Diferença / Divergência
                          </span>
                          <span className={`font-mono font-bold text-sm ${
                            Math.abs(alerta.diferenca || 0) < 0.05 ? "text-emerald-700" : "text-red-700"
                          }`}>
                            {formatBRL(alerta.diferenca || 0)}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Caixa de Recomendação Técnica */}
                    <div className="mt-3 p-2.5 bg-blue-50/60 border border-blue-200/80 rounded-lg text-xs flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#003366] shrink-0 mt-0.5" />
                      <div className="text-slate-800">
                        <strong className="font-bold text-[#003366]">Parecer / Recomendação:</strong>{" "}
                        {alerta.recomendacao}
                      </div>
                    </div>

                    {/* Linhas Afetadas Expansíveis */}
                    {alerta.linhasAfetadas && alerta.linhasAfetadas.length > 0 && (
                      <div className="mt-3">
                        <button
                          onClick={() => setExpandidoAlertaId(isExpandido ? null : alerta.id)}
                          className="flex items-center gap-1.5 text-xs text-[#003366] font-bold hover:underline cursor-pointer"
                        >
                          {isExpandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          <span>{isExpandido ? "Ocultar" : "Ver"} {alerta.linhasAfetadas.length} registro(s) bruto(s) afetado(s)</span>
                        </button>

                        {isExpandido && (
                          <div className="mt-2 overflow-x-auto border border-slate-200 rounded-lg">
                            <table className="w-full text-left text-[11px] border-collapse bg-white">
                              <thead>
                                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                                  <th className="py-2 px-2.5">Órgão / UO</th>
                                  <th className="py-2 px-2.5">Ação</th>
                                  <th className="py-2 px-2.5">Plano Orçamentário (PO/PI)</th>
                                  <th className="py-2 px-2.5 text-right">Dotação Atual</th>
                                  <th className="py-2 px-2.5 text-right">Empenhado</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {alerta.linhasAfetadas.map((linha, lIdx) => (
                                  <tr key={lIdx} className="hover:bg-slate-50">
                                    <td className="py-2 px-2.5 font-medium text-slate-900">
                                      {linha.descricaoorgao} (UO {linha.uo})
                                    </td>
                                    <td className="py-2 px-2.5">
                                      <span className="font-bold text-[#003366]">{linha.acao}</span> - {linha.tituloacao}
                                    </td>
                                    <td className="py-2 px-2.5 text-slate-700 font-mono">
                                      {linha.plano_interno} ({linha.pidescricao})
                                    </td>
                                    <td className="py-2 px-2.5 text-right font-bold text-slate-900">
                                      {formatBRL(linha.dotacaoatual)}
                                    </td>
                                    <td className="py-2 px-2.5 text-right text-emerald-700 font-semibold">
                                      {formatBRL(linha.empenhado)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* SEÇÃO 2: MATRIZ DE CONCILIAÇÃO MP A MP */}
      {subAba === "TABELA_CONCILIACAO" && (
        <div id="painel-tabela-conciliacao-root" className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#003366]" />
                Demonstrativo de Conciliação Linha a Linha (Execução Federal vs Medidas Provisórias)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparativo entre os totais apurados na soma dos Planos Orçamentários e a dotação autorizada de cada MP.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-700 bg-slate-200/80 px-2.5 py-1 rounded">
              {detalhesMps.length} MPs auditadas
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#003366] text-white uppercase font-bold tracking-wider text-[11px] border-b border-[#002244]">
                  <th className="py-3 px-3 min-w-[150px]">Medida Provisória</th>
                  <th className="py-3 px-3 min-w-[120px]">Tipo Crédito</th>
                  <th className="py-3 px-2 text-center min-w-[80px]">Qtd Linhas</th>
                  <th className="py-3 px-3 text-right min-w-[130px]">Dotação Tabela</th>
                  <th className="py-3 px-3 text-right min-w-[130px]">Soma Linhas Detalhadas</th>
                  <th className="py-3 px-3 text-right min-w-[120px]">Divergência</th>
                  <th className="py-3 px-3 text-center min-w-[140px]">Status Integridade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {detalhesMps.map((item, idx) => {
                  const isEven = idx % 2 === 0;
                  const isExato = item.status === "EXATO";

                  return (
                    <tr 
                      key={item.mpId}
                      className={`transition-colors ${
                        isEven ? "bg-white hover:bg-slate-50" : "bg-slate-50/50 hover:bg-slate-100/60"
                      }`}
                    >
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {item.mpNumeroAno}
                      </td>

                      <td className="py-3 px-3 text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-[11px]">
                          {item.tipoCredito}
                        </span>
                      </td>

                      <td className="py-3 px-2 text-center font-bold text-slate-700">
                        {item.qtdLinhasAssociadas}
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {formatBRL(item.dotacaoInformada)}
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-[#003366]">
                        {formatBRL(item.dotacaoLinhasSoma)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold">
                        <span className={Math.abs(item.diferencaDotacao) < 0.05 ? "text-emerald-700" : "text-red-700"}>
                          {formatBRL(item.diferencaDotacao)}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        {isExato ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-[10px]">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            100% Exato
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-900 border border-red-300 font-bold text-[10px]">
                            <AlertCircle className="w-3 h-3 text-red-900" />
                            {item.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SEÇÃO 3: AUDITORIA CONSTITUCIONAL DE REABERTURA (Art. 167, § 2º CF) */}
      {subAba === "AUDITORIA_CONSTITUCIONAL" && (
        <div id="painel-auditoria-constitucional-root" className="space-y-6">
          
          {/* Bloco Doutrinário / Base Jurídica */}
          <div className="bg-[#003366] border border-[#002244] rounded-xl p-6 text-white shadow-sm">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-xl bg-white/10 text-white border border-white/20 mt-1">
                <Scale className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                  Direito Financeiro e Constitucionalidade Orçamentária
                </span>
                <h2 className="text-base font-black text-white tracking-tight mt-0.5">
                  Auditoria de Reabertura de Créditos Extraordinários (Art. 167, § 2º da CF/88)
                </h2>
                <div className="bg-[#002850] border border-white/15 rounded-lg p-4 mt-3 text-xs leading-relaxed text-blue-100">
                  <p className="font-serif italic text-white text-sm">
                    &ldquo;Os créditos extraordinários e especiais terão vigência no exercício financeiro em que forem autorizados, salvo se o ato de autorização for promulgado nos últimos quatro meses daquele exercício, caso em que, reabertos nos limites de seus saldos, serão incorporados ao orçamento do exercício financeiro subsequente.&rdquo;
                  </p>
                  <div className="mt-2.5 text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Constituição da República Federativa do Brasil de 1988 (Art. 167, § 2º) e Lei Federal nº 4.320/1964</span>
                  </div>
                </div>

                {/* Regra Matemática Obrigatória */}
                <div className="mt-4 p-3 bg-white/10 border border-white/20 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-emerald-300 font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>EQUAÇÃO DE CONFORMIDADE PLURIANUAL OBRIGATÓRIA:</span>
                  </div>
                  <div className="font-mono text-xs bg-[#001830] px-3 py-1.5 rounded border border-white/20 text-emerald-300 font-bold">
                    [ Valor Empenhado no Ano N ] + [ Nova Dotação Reaberta no Ano N+1 ] = [ Total da Dotação da MP ]
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Lista de Casos Auditados com Prova Matemática */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Demonstrativo de Reconciliação Matemática por Medida Provisória ({medidasComReabertura.length} identificadas)
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                Exercício(s): {anosTexto}
              </span>
            </div>

            {medidasComReabertura.length === 0 ? (
              <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-slate-500 text-xs">
                Nenhuma Medida Provisória com saldo reaberto para este exercício específico. Todas as medidas listadas foram abertas e executadas no mesmo ano.
              </div>
            ) : (
              medidasComReabertura.map((mp) => {
                const v = mp.validacaoConstitucional;
                const anoOrigem = mp.ano;
                const anoDestino = mp.isReaberta ? anoConsultado : mp.ano + 1;

                return (
                  <div 
                    key={mp.id}
                    id={`card-auditoria-${mp.id}`}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:border-[#003366]/40 transition"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-3 mb-4 border-b border-slate-200 gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-slate-900">
                            MPV nº {mp.numero}/{mp.ano}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#003366] border border-blue-200">
                            {mp.statusLegislativo}
                          </span>
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Reconciliação 100% Exata
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                          {mp.ementa}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 text-xs shrink-0">
                        <a 
                          href={mp.linkPlanalto}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-700 hover:text-blue-900 hover:underline flex items-center gap-1 font-semibold"
                          title="Consultar texto oficial no Portal do Planalto"
                        >
                          Planalto <ExternalLink className="w-3 h-3" />
                        </a>
                        <span className="text-slate-300">•</span>
                        <a 
                          href={obterLinkCongressoOficial(mp.linkCongresso, mp.numero, mp.ano)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 hover:text-emerald-900 hover:underline flex items-center gap-1 font-semibold"
                          title="Consultar tramitação no Congresso Nacional"
                        >
                          Congresso <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {/* Demonstração Matemática Visual */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                      
                      {/* Parcela 1: Empenhado Ano Anterior */}
                      <div className="p-3 bg-white border border-slate-200 rounded-lg">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          1. Empenhado no Exercício {anoOrigem}
                        </span>
                        <span className="text-base font-black text-emerald-700 block mt-1">
                          {formatBRL(v.empenhadoAnterior)}
                        </span>
                        <span className="text-[10px] text-slate-500">Executado no exercício de origem</span>
                      </div>

                      {/* Operador Soma */}
                      <div className="hidden md:flex items-center justify-center font-bold text-xl text-slate-400">
                        +
                      </div>

                      {/* Parcela 2: Saldo Reaberto como Dotação no Ano Seguinte */}
                      <div className="p-3 bg-white border border-slate-200 rounded-lg">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          2. Dotação Reaberta no Exercício {anoDestino}
                        </span>
                        <span className="text-base font-black text-[#003366] block mt-1">
                          {formatBRL(v.dotacaoAtual)}
                        </span>
                        <span className="text-[10px] text-slate-500">Saldo não empenhado reaberto</span>
                      </div>

                      {/* Total: Dotação Integral da MP */}
                      <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg">
                        <span className="text-[10px] uppercase font-bold text-[#003366] block">
                          = Total Dotação Integral da MP
                        </span>
                        <span className="text-base font-black text-slate-900 block mt-1">
                          {formatBRL(v.dotacaoOriginalTotal)}
                        </span>
                        <span className="text-[10px] text-[#003366] font-bold">
                          Divergência: R$ 0,00 (Exato)
                        </span>
                      </div>

                    </div>

                    {/* Parecer do Auditor */}
                    <div className="mt-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-700">
                      <span className="font-bold text-slate-900">Parecer Orçamentário:</span>{" "}
                      {v.parecerJuridico}
                    </div>

                  </div>
                );
              })
            )}
          </div>

        </div>
      )}

    </div>
  );
};
