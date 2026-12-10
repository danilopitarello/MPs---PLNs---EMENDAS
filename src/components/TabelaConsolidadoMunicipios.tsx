import React, { useState, useMemo } from "react";
import { 
  Building2, 
  MapPin, 
  Search, 
  Download, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ChevronRight, 
  X,
  FileText,
  Users
} from "lucide-react";
import { ConsolidadoMunicipioDestino, RegistroDestinoAnalitico } from "../types";
import { EdgeScrollTableContainer } from "./EdgeScrollTableContainer";

interface TabelaConsolidadoMunicipiosProps {
  itens: ConsolidadoMunicipioDestino[];
  anoExercicio: number;
}

type CampoOrdenacao = 
  | "municipio"
  | "uf"
  | "codigoIbge"
  | "qtdEmendas"
  | "qtdAutores"
  | "valorEmpenhado"
  | "valorPago";

export const TabelaConsolidadoMunicipios: React.FC<TabelaConsolidadoMunicipiosProps> = ({
  itens,
  anoExercicio
}) => {
  const [busca, setBusca] = useState("");
  const [filtroUf, setFiltroUf] = useState<string>("TODAS");
  const [campoOrdenacao, setCampoOrdenacao] = useState<CampoOrdenacao>("valorEmpenhado");
  const [direcaoOrdenacao, setDirecaoOrdenacao] = useState<"asc" | "desc">("desc");
  const [grupoSelecionado, setGrupoSelecionado] = useState<ConsolidadoMunicipioDestino | null>(null);

  const ufsDisponiveis = useMemo(() => {
    const setUfs = new Set<string>();
    itens.forEach(item => {
      if (item.uf && item.uf !== "BR") setUfs.add(item.uf);
    });
    return Array.from(setUfs).sort();
  }, [itens]);

  const itensFiltrados = useMemo(() => {
    return itens.filter(item => {
      if (filtroUf !== "TODAS" && item.uf !== filtroUf) return false;
      if (busca.trim()) {
        const b = busca.toLowerCase();
        const munMatch = item.municipio.toLowerCase().includes(b);
        const ibgeMatch = item.codigoIbge.includes(b);
        const autMatch = item.autores.some(a => a.toLowerCase().includes(b));
        if (!munMatch && !ibgeMatch && !autMatch) return false;
      }
      return true;
    }).sort((a, b) => {
      let res = 0;
      switch (campoOrdenacao) {
        case "municipio":
          res = a.municipio.localeCompare(b.municipio);
          break;
        case "uf":
          res = a.uf.localeCompare(b.uf);
          break;
        case "codigoIbge":
          res = a.codigoIbge.localeCompare(b.codigoIbge);
          break;
        case "qtdEmendas":
          res = a.qtdEmendas - b.qtdEmendas;
          break;
        case "qtdAutores":
          res = a.qtdAutores - b.qtdAutores;
          break;
        case "valorEmpenhado":
          res = a.valorEmpenhado - b.valorEmpenhado;
          break;
        case "valorPago":
          res = a.valorPago - b.valorPago;
          break;
      }
      return direcaoOrdenacao === "asc" ? res : -res;
    });
  }, [itens, busca, filtroUf, campoOrdenacao, direcaoOrdenacao]);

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

  const totais = useMemo(() => {
    return itensFiltrados.reduce((acc, curr) => ({
      empenhado: acc.empenhado + curr.valorEmpenhado,
      pago: acc.pago + curr.valorPago,
      emendas: acc.emendas + curr.qtdEmendas
    }), { empenhado: 0, pago: 0, emendas: 0 });
  }, [itensFiltrados]);

  const exportarCsv = () => {
    if (itensFiltrados.length === 0) return;
    const cabecalhos = [
      "Código IBGE",
      "Município",
      "UF",
      "Qtd. Emendas",
      "Qtd. Autores",
      "Qtd. Documentos",
      "Valor Empenhado",
      "Valor Pago"
    ];

    const linhas = itensFiltrados.map(item => [
      `"${item.codigoIbge}"`,
      `"${item.municipio.replace(/"/g, '""')}"`,
      `"${item.uf}"`,
      item.qtdEmendas,
      item.qtdAutores,
      item.qtdDocumentos,
      item.valorEmpenhado.toFixed(2),
      item.valorPago.toFixed(2)
    ]);

    const csvConteudo = "\uFEFF" + [cabecalhos.join(";"), ...linhas.map(l => l.join(";"))].join("\n");
    const blob = new Blob([csvConteudo], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `emendas_consolidado_municipios_${anoExercicio}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header com filtros de busca e UF */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#003366] tracking-tight flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-600 shrink-0" />
              Consolidação Territorial por Município
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Agrupamento determinístico de empenhos e pagamentos por Código IBGE de Aplicação do Recurso.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={exportarCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              Exportar CSV
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar município, código IBGE ou autor..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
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

          <div className="sm:col-span-4">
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

        {/* Totais */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-200/60">
          <div>
            Total de <strong className="text-slate-800">{itensFiltrados.length}</strong> municípios destinatários.
          </div>
          <div className="flex items-center gap-4">
            <span>Empenhado: <strong className="text-slate-900">{formatarMoeda(totais.empenhado)}</strong></span>
            <span>Pago: <strong className="text-emerald-700">{formatarMoeda(totais.pago)}</strong></span>
          </div>
        </div>
      </div>

      {/* Tabela de Consolidação por Município (Seção 12) */}
      <EdgeScrollTableContainer maxHeight="620px">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-20 whitespace-nowrap backdrop-blur-xs">
            <tr>
              <th 
                onClick={() => handleAlternarOrdenacao("municipio")} 
                className="py-3 px-4 cursor-pointer hover:bg-slate-200/70 transition"
              >
                Município {renderIconeOrdenacao("municipio")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("uf")} 
                className="py-3 px-3 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                UF {renderIconeOrdenacao("uf")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("codigoIbge")} 
                className="py-3 px-3 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Cód. IBGE {renderIconeOrdenacao("codigoIbge")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("qtdEmendas")} 
                className="py-3 px-3.5 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Emendas {renderIconeOrdenacao("qtdEmendas")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("qtdAutores")} 
                className="py-3 px-3.5 text-center cursor-pointer hover:bg-slate-200/70 transition"
              >
                Autores {renderIconeOrdenacao("qtdAutores")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("valorEmpenhado")} 
                className="py-3 px-4 text-right cursor-pointer hover:bg-slate-200/70 transition"
              >
                Empenhado {renderIconeOrdenacao("valorEmpenhado")}
              </th>
              <th 
                onClick={() => handleAlternarOrdenacao("valorPago")} 
                className="py-3 px-4 text-right cursor-pointer hover:bg-slate-200/70 transition"
              >
                Pago {renderIconeOrdenacao("valorPago")}
              </th>
              <th className="py-3 px-3 text-center">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {itensFiltrados.map((item, idx) => (
              <tr 
                key={item.codigoIbge || item.municipio || idx}
                onClick={() => setGrupoSelecionado(item)}
                className="hover:bg-slate-50 transition cursor-pointer group"
              >
                <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition shrink-0" />
                    <span>{item.municipio}</span>
                  </div>
                </td>
                <td className="py-3 px-3 text-center whitespace-nowrap">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                    {item.uf}
                  </span>
                </td>
                <td className="py-3 px-3 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                  {item.codigoIbge || "-"}
                </td>
                <td className="py-3 px-3.5 text-center font-semibold text-slate-700 whitespace-nowrap">
                  {item.qtdEmendas}
                </td>
                <td className="py-3 px-3.5 text-center font-semibold text-slate-700 whitespace-nowrap">
                  {item.qtdAutores}
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                  {formatarMoeda(item.valorEmpenhado)}
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                  {formatarMoeda(item.valorPago)}
                </td>
                <td className="py-3 px-3 text-center whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#003366] group-hover:underline">
                    Ver documentos <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </EdgeScrollTableContainer>

      {/* Modal de Detalhamento dos Documentos do Município */}
      {grupoSelecionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                    {grupoSelecionado.uf}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    IBGE: {grupoSelecionado.codigoIbge || "N/A"}
                  </span>
                </div>
                <h3 className="text-lg font-black text-[#003366]">
                  {grupoSelecionado.municipio}
                </h3>
              </div>
              <button 
                onClick={() => setGrupoSelecionado(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500">Total Empenhado</span>
                  <strong className="block text-sm font-bold text-slate-900 mt-0.5">
                    {formatarMoeda(grupoSelecionado.valorEmpenhado)}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500">Total Pago</span>
                  <strong className="block text-sm font-bold text-emerald-700 mt-0.5">
                    {formatarMoeda(grupoSelecionado.valorPago)}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500">Autores Envolvidos</span>
                  <strong className="block text-sm font-bold text-slate-900 mt-0.5">
                    {grupoSelecionado.qtdAutores}
                  </strong>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Documentos de Empenho Vinculados
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Documento</th>
                        <th className="py-2.5 px-3">Emenda</th>
                        <th className="py-2.5 px-3">Favorecido</th>
                        <th className="py-2.5 px-3 text-right">Empenhado</th>
                        <th className="py-2.5 px-3 text-right">Pago</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {grupoSelecionado.itens.map((d, i) => (
                        <tr key={d.id || i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                            {d.codigoDocumento}
                          </td>
                          <td className="py-2 px-3 font-mono text-[#003366]">
                            {d.codigoEmenda}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {d.nomeFavorecido || "Não informado"}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                            {formatarMoeda(d.valorEmpenhado)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                            {formatarMoeda(d.valorPago)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setGrupoSelecionado(null)}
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
