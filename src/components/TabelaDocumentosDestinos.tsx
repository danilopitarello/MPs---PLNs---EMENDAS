import React, { useState, useMemo } from "react";
import { 
  Building2, 
  MapPin, 
  Search, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  FileText, 
  ExternalLink,
  ShieldCheck,
  Info,
  X,
  Filter
} from "lucide-react";
import { RegistroDestinoAnalitico, StatusIdentificacaoDestino } from "../types";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";
import { Tooltip } from "./Tooltip";

interface TabelaDocumentosDestinosProps {
  dados: RegistroDestinoAnalitico[];
  anoExercicio: number;
  dataHoraConsulta?: string;
  carregando?: boolean;
}

type CampoOrdenacao = 
  | "codigoEmenda"
  | "autor"
  | "tipoEmenda"
  | "codigoDocumento"
  | "municipioDestino"
  | "codigoIbgeDestino"
  | "nomeFavorecido"
  | "valorEmpenhado"
  | "valorPago"
  | "statusIdentificacaoDestino";

export const TabelaDocumentosDestinos: React.FC<TabelaDocumentosDestinosProps> = ({
  dados,
  anoExercicio,
  dataHoraConsulta,
  carregando = false
}) => {
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS");
  const [filtroUf, setFiltroUf] = useState<string>("TODAS");
  const [campoOrdenacao, setCampoOrdenacao] = useState<CampoOrdenacao>("valorEmpenhado");
  const [direcaoOrdenacao, setDirecaoOrdenacao] = useState<"asc" | "desc">("desc");
  const [itemSelecionado, setItemSelecionado] = useState<RegistroDestinoAnalitico | null>(null);

  // Lista única de UFs para o filtro
  const ufsDisponiveis = useMemo(() => {
    const setUfs = new Set<string>();
    dados.forEach(d => {
      if (d.ufDestino) setUfs.add(d.ufDestino);
      if (d.ufAplicacao) setUfs.add(d.ufAplicacao);
    });
    return Array.from(setUfs).sort();
  }, [dados]);

  // Filtragem e ordenação
  const dadosFiltrados = useMemo(() => {
    return dados.filter(d => {
      if (filtroStatus !== "TODOS" && d.statusIdentificacaoDestino !== filtroStatus) {
        return false;
      }
      if (filtroUf !== "TODAS") {
        const ufMatch = d.ufDestino === filtroUf || d.ufAplicacao === filtroUf || d.ufFavorecido === filtroUf;
        if (!ufMatch) return false;
      }
      if (busca.trim()) {
        const b = busca.toLowerCase();
        const emendaMatch = d.codigoEmenda.toLowerCase().includes(b) || d.numeroEmenda.toLowerCase().includes(b);
        const autorMatch = (d.autor || "").toLowerCase().includes(b);
        const docMatch = (d.codigoDocumento || "").toLowerCase().includes(b);
        const munMatch = (d.municipioDestino || "").toLowerCase().includes(b) || (d.municipioFavorecido || "").toLowerCase().includes(b);
        const favMatch = (d.nomeFavorecido || "").toLowerCase().includes(b) || (d.codigoFavorecido || "").includes(b);
        const ibgeMatch = (d.codigoIbgeDestino || "").includes(b);
        if (!emendaMatch && !autorMatch && !docMatch && !munMatch && !favMatch && !ibgeMatch) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => {
      let res = 0;
      switch (campoOrdenacao) {
        case "codigoEmenda":
          res = a.codigoEmenda.localeCompare(b.codigoEmenda);
          break;
        case "autor":
          res = (a.autor || "").localeCompare(b.autor || "");
          break;
        case "tipoEmenda":
          res = (a.tipoEmenda || "").localeCompare(b.tipoEmenda || "");
          break;
        case "codigoDocumento":
          res = (a.codigoDocumento || "").localeCompare(b.codigoDocumento || "");
          break;
        case "municipioDestino":
          res = (a.municipioDestino || "").localeCompare(b.municipioDestino || "");
          break;
        case "codigoIbgeDestino":
          res = (a.codigoIbgeDestino || "").localeCompare(b.codigoIbgeDestino || "");
          break;
        case "nomeFavorecido":
          res = (a.nomeFavorecido || "").localeCompare(b.nomeFavorecido || "");
          break;
        case "valorEmpenhado":
          res = a.valorEmpenhado - b.valorEmpenhado;
          break;
        case "valorPago":
          res = a.valorPago - b.valorPago;
          break;
        case "statusIdentificacaoDestino":
          res = (a.statusIdentificacaoDestino || "").localeCompare(b.statusIdentificacaoDestino || "");
          break;
      }
      return direcaoOrdenacao === "asc" ? res : -res;
    });
  }, [dados, busca, filtroStatus, filtroUf, campoOrdenacao, direcaoOrdenacao]);

  const handleAlternarOrdenacao = (campo: CampoOrdenacao) => {
    if (campoOrdenacao === campo) {
      setDirecaoOrdenacao(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setCampoOrdenacao(campo);
      setDirecaoOrdenacao(campo === "valorEmpenhado" || campo === "valorPago" ? "desc" : "asc");
    }
  };

  const renderIconeOrdenacao = (campo: CampoOrdenacao) => {
    if (campoOrdenacao !== campo) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60 inline-block ml-1" />;
    }
    return direcaoOrdenacao === "asc" 
      ? <ArrowUp className="w-3 h-3 text-[#003366] inline-block ml-1" />
      : <ArrowDown className="w-3 h-3 text-[#003366] inline-block ml-1" />;
  };

  const formatarMoeda = (v: number) => {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  // Renderizador do indicador de qualidade (Seção 18)
  const renderBadgeQualidade = (status: StatusIdentificacaoDestino) => {
    switch (status) {
      case 'MUNICIPIO_APLICACAO_OFICIAL':
        return (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
            title="Município de Aplicação informado oficialmente pelo Portal da Transparência / SIAFI"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>✓ Município oficial</span>
          </span>
        );
      case 'MUNICIPIO_TRANSFEREGOV':
        return (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200"
            title="Transferência Especial - Ente recebedor informado no Transferegov.br"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
            <span>✓ Transferegov</span>
          </span>
        );
      case 'SOMENTE_MUNICIPIO_FAVORECIDO':
        return (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200"
            title="Município cadastral do favorecido na Receita Federal (não prova aplicação territorial)"
          >
            <span className="text-amber-600 font-black">○</span>
            <span>Município do favorecido</span>
          </span>
        );
      case 'NAO_IDENTIFICADO':
      default:
        return (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200"
            title="Localidade não individualizada no documento de despesa da fonte oficial"
          >
            <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>! Não identificado</span>
          </span>
        );
    }
  };

  const exportarCsv = () => {
    if (dadosFiltrados.length === 0) return;
    const cabecalhos = [
      "Código Emenda",
      "Número Emenda",
      "Ano",
      "Autor",
      "Tipo Emenda",
      "Documento SIAFI",
      "Fase Despesa",
      "Município de Destino (Aplicação)",
      "UF Destino",
      "Código IBGE Aplicação",
      "Favorecido Oficial",
      "Código / CNPJ Favorecido",
      "Município Favorecido",
      "UF Favorecido",
      "Valor Empenhado",
      "Valor Pago",
      "Fonte do Município",
      "Status Identificação",
      "Data Coleta"
    ];

    const linhas = dadosFiltrados.map(d => [
      `"${d.codigoEmenda}"`,
      `"${d.numeroEmenda}"`,
      d.anoEmenda,
      `"${(d.autor || '').replace(/"/g, '""')}"`,
      `"${d.tipoEmenda || ''}"`,
      `"${d.codigoDocumento || ''}"`,
      `"${d.faseDespesa || ''}"`,
      `"${(d.municipioDestino || 'Não identificado').replace(/"/g, '""')}"`,
      `"${d.ufDestino || ''}"`,
      `"${d.codigoIbgeDestino || ''}"`,
      `"${(d.nomeFavorecido || 'Não informado').replace(/"/g, '""')}"`,
      `"${d.codigoFavorecido || ''}"`,
      `"${(d.municipioFavorecido || '').replace(/"/g, '""')}"`,
      `"${d.ufFavorecido || ''}"`,
      d.valorEmpenhado.toFixed(2),
      d.valorPago.toFixed(2),
      `"${(d.fonteMunicipio || '').replace(/"/g, '""')}"`,
      `"${d.statusIdentificacaoDestino}"`,
      `"${d.collectedAt || ''}"`
    ]);

    const csvConteudo = "\uFEFF" + [cabecalhos.join(";"), ...linhas.map(l => l.join(";"))].join("\n");
    const blob = new Blob([csvConteudo], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `emendas_documentos_destinos_${anoExercicio}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totais = useMemo(() => {
    return dadosFiltrados.reduce((acc, curr) => ({
      empenhado: acc.empenhado + curr.valorEmpenhado,
      pago: acc.pago + curr.valorPago
    }), { empenhado: 0, pago: 0 });
  }, [dadosFiltrados]);

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header com filtros de busca, status e UF */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#003366] tracking-tight flex items-center gap-2">
              <Building2 className="w-5 h-5 text-amber-600 shrink-0" />
              Documentos de Despesa e Municípios de Aplicação
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Identificação territorial oficial das emendas através de notas de empenho e registros da CGU / SIAFI.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={exportarCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition shadow-2xs"
              title="Exportar registros filtrados em CSV"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              Exportar CSV
            </button>
          </div>
        </div>

        {/* Barra de Filtros */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar por município, autor, emenda, documento NE ou favorecido..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#003366] focus:border-transparent"
            />
            {busca && (
              <button 
                onClick={() => setBusca("")} 
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-3">
            <select
              value={filtroStatus}
              onChange={e => setFiltroStatus(e.target.value)}
              className="w-full py-2 px-2.5 text-xs rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#003366]"
            >
              <option value="TODOS">Todos os Status</option>
              <option value="MUNICIPIO_APLICACAO_OFICIAL">✓ Município Oficial</option>
              <option value="MUNICIPIO_TRANSFEREGOV">✓ Transferegov (Pix)</option>
              <option value="SOMENTE_MUNICIPIO_FAVORECIDO">○ Apenas Município do Favorecido</option>
              <option value="NAO_IDENTIFICADO">! Não identificado na fonte</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={filtroUf}
              onChange={e => setFiltroUf(e.target.value)}
              className="w-full py-2 px-2.5 text-xs rounded-lg border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#003366]"
            >
              <option value="TODAS">Todas as UFs</option>
              {ufsDisponiveis.map(uf => (
                <option key={uf} value={uf}>{uf}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Resumo de contagem */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-200/60">
          <div>
            Exibindo <strong className="text-slate-800">{dadosFiltrados.length}</strong> de <strong className="text-slate-800">{dados.length}</strong> documentos de despesa vinculados.
          </div>
          <div className="flex items-center gap-4">
            <span>Empenhado: <strong className="text-slate-900">{formatarMoeda(totais.empenhado)}</strong></span>
            <span>Pago: <strong className="text-emerald-700">{formatarMoeda(totais.pago)}</strong></span>
          </div>
        </div>
      </div>

      {/* Tabela de Resultados (Seção 11 e Seção 20) */}
      <EdgeScrollTableContainer maxHeight="620px">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-20 whitespace-nowrap backdrop-blur-xs">
            <tr>
              <th 
                onClick={() => handleAlternarOrdenacao("codigoEmenda")} 
                className="py-3 px-3.5 cursor-pointer hover:bg-slate-200/70 transition"
              >
                Emenda {renderIconeOrdenacao("codigoEmenda")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("autor")} 
                className="py-3 px-3 cursor-pointer hover:bg-slate-200/70 transition"
              >
                Autor {renderIconeOrdenacao("autor")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("tipoEmenda")} 
                className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Tipo {renderIconeOrdenacao("tipoEmenda")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("codigoDocumento")} 
                className="py-3 px-3 cursor-pointer hover:bg-slate-200/70 transition"
              >
                Documento / NE {renderIconeOrdenacao("codigoDocumento")}
              </th>
              <th className="py-3 px-2.5 text-center">
                Fase
              </th>
              {/* COLUNA PRINCIPAL VISÍVEL: Município de Destino (Seção 11) */}
              <th 
                onClick={() => handleAlternarOrdenacao("municipioDestino")} 
                className="py-3 px-3.5 cursor-pointer hover:bg-slate-200/70 transition bg-amber-50/70 text-amber-950 border-x border-amber-200/60"
              >
                Município de Destino {renderIconeOrdenacao("municipioDestino")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("codigoIbgeDestino")} 
                className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Cód. IBGE {renderIconeOrdenacao("codigoIbgeDestino")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("nomeFavorecido")} 
                className="py-3 px-3.5 cursor-pointer hover:bg-slate-200/70 transition"
              >
                Favorecido {renderIconeOrdenacao("nomeFavorecido")}
              </th>
              <th className="py-3 px-3">
                Município Favorecido
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("valorEmpenhado")} 
                className="py-3 px-3.5 text-right cursor-pointer hover:bg-slate-200/70 transition"
              >
                Empenhado {renderIconeOrdenacao("valorEmpenhado")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("valorPago")} 
                className="py-3 px-3.5 text-right cursor-pointer hover:bg-slate-200/70 transition"
              >
                Pago {renderIconeOrdenacao("valorPago")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("statusIdentificacaoDestino")} 
                className="py-3 px-3 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Situação / Fonte {renderIconeOrdenacao("statusIdentificacaoDestino")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {dadosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <AlertCircle className="w-6 h-6 text-slate-400" />
                    <p className="font-semibold text-sm">Nenhum documento encontrado com os filtros selecionados.</p>
                    <p className="text-xs text-slate-400">Tente ajustar a busca ou os seletores de status e estado.</p>
                  </div>
                </td>
              </tr>
            ) : (
              dadosFiltrados.map((item, idx) => {
                const temMunicipioOficial = Boolean(item.municipioDestino);
                return (
                  <tr 
                    key={item.id || idx}
                    onClick={() => setItemSelecionado(item)}
                    className="hover:bg-amber-50/40 transition cursor-pointer group"
                  >
                    {/* Código / Nro Emenda */}
                    <td className="py-2.5 px-3.5 font-mono font-bold text-[#003366] whitespace-nowrap">
                      {item.codigoEmenda || item.numeroEmenda}
                    </td>

                    {/* Autor Oficial */}
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      <div className="truncate max-w-[140px]" title={item.autor}>
                        {item.autor || "-"}
                      </div>
                    </td>

                    {/* Tipo RP */}
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                        {item.tipoEmenda || "RP6"}
                      </span>
                    </td>

                    {/* Documento / NE */}
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80 text-[11px]">
                        {item.codigoDocumento || "-"}
                      </span>
                    </td>

                    {/* Fase */}
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <span className="text-[10px] font-bold text-slate-600 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200">
                        {item.faseDespesa || "EMPENHO"}
                      </span>
                    </td>

                    {/* COLUNA PRINCIPAL VISÍVEL: Município de Destino */}
                    <td className="py-2.5 px-3.5 font-bold whitespace-nowrap bg-amber-50/40 group-hover:bg-amber-100/40 border-x border-amber-100 transition">
                      {temMunicipioOficial ? (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="text-slate-900 font-black">
                            {item.municipioDestino}
                          </span>
                          {item.ufDestino && (
                            <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200">
                              {item.ufDestino}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic font-medium">
                          Não informado pela fonte
                        </span>
                      )}
                    </td>

                    {/* Código IBGE */}
                    <td className="py-2.5 px-2.5 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {item.codigoIbgeDestino || "-"}
                    </td>

                    {/* Favorecido Oficial */}
                    <td className="py-2.5 px-3.5 max-w-[200px]">
                      <div className="truncate font-semibold text-slate-900" title={item.nomeFavorecido || ""}>
                        {item.nomeFavorecido || "Não informado pela fonte"}
                      </div>
                      {item.codigoFavorecido && (
                        <div className="text-[10px] font-mono text-slate-400">
                          {item.codigoFavorecido}
                        </div>
                      )}
                    </td>

                    {/* Município Cadastral do Favorecido (dimensão separada) */}
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {item.municipioFavorecido ? (
                        <span>{item.municipioFavorecido}{item.ufFavorecido ? `/${item.ufFavorecido}` : ""}</span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* Valor Empenhado */}
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatarMoeda(item.valorEmpenhado)}
                    </td>

                    {/* Valor Pago */}
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      {formatarMoeda(item.valorPago)}
                    </td>

                    {/* Situação e Indicador de Qualidade */}
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {renderBadgeQualidade(item.statusIdentificacaoDestino)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </EdgeScrollTableContainer>

      {/* Modal / Ficha Técnica de Detalhes Atômicos (Regra de Aceitação da Seção 20) */}
      {itemSelecionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#003366] text-white">
                    {itemSelecionado.codigoDocumento || itemSelecionado.codigoEmenda}
                  </span>
                  {renderBadgeQualidade(itemSelecionado.statusIdentificacaoDestino)}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {itemSelecionado.nomeFavorecido || "Destino da Despesa"}
                </h3>
              </div>
              <button 
                onClick={() => setItemSelecionado(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs sm:text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">Município de Aplicação</span>
                  <strong className="text-slate-900 text-sm block mt-0.5">
                    {itemSelecionado.municipioDestino ? `${itemSelecionado.municipioDestino}/${itemSelecionado.ufDestino || ''}` : "Não informado"}
                  </strong>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">Código IBGE</span>
                  <strong className="font-mono text-slate-900 text-sm block mt-0.5">
                    {itemSelecionado.codigoIbgeDestino || itemSelecionado.codigoIbgeAplicacao || "Não disponível"}
                  </strong>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">UF de Aplicação</span>
                  <strong className="text-slate-900 text-sm block mt-0.5">
                    {itemSelecionado.ufAplicacao || itemSelecionado.ufDestino || "Não informada"}
                  </strong>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">Município Favorecido (Sede)</span>
                  <strong className="text-slate-900 text-sm block mt-0.5">
                    {itemSelecionado.municipioFavorecido ? `${itemSelecionado.municipioFavorecido}/${itemSelecionado.ufFavorecido || ''}` : "Não informado"}
                  </strong>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">Valor Empenhado</span>
                  <strong className="text-slate-900 text-sm block mt-0.5 font-mono">
                    {formatarMoeda(itemSelecionado.valorEmpenhado)}
                  </strong>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium block">Valor Pago</span>
                  <strong className="text-emerald-700 text-sm block mt-0.5 font-mono">
                    {formatarMoeda(itemSelecionado.valorPago)}
                  </strong>
                </div>
              </div>

              {/* Detalhes Técnicos e Metadados de Rastreabilidade (Seção 20) */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  Rastreabilidade Oficial da Despesa
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Documento SIAFI / NE:</span>{" "}
                    <strong className="font-mono text-slate-800">{itemSelecionado.codigoDocumento}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Código da Emenda:</span>{" "}
                    <strong className="font-mono text-slate-800">{itemSelecionado.codigoEmenda}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Autor:</span>{" "}
                    <strong className="text-slate-800">{itemSelecionado.autor || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">CNPJ/CPF Favorecido:</span>{" "}
                    <strong className="font-mono text-slate-800">{itemSelecionado.codigoFavorecido || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Fonte dos Dados:</span>{" "}
                    <strong className="text-slate-800">{itemSelecionado.fonteMunicipio}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Data da Coleta:</span>{" "}
                    <strong className="text-slate-800">
                      {new Date(itemSelecionado.collectedAt).toLocaleDateString("pt-BR")}
                    </strong>
                  </div>
                </div>

                {itemSelecionado.acao && (
                  <div className="pt-2 border-t border-slate-200/80 text-xs">
                    <span className="text-slate-500 block">Ação Orçamentária:</span>
                    <strong className="text-slate-800 block mt-0.5">{itemSelecionado.acao}</strong>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setItemSelecionado(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#003366] text-white hover:bg-[#002244] transition shadow-sm"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
