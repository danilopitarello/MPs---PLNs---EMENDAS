import React, { useState } from "react";
import { PLNRegistro } from "../../types/pln";
import { obterStatusPln } from "../../utils/plnStatusUtils";
import { gerarLinkPlanaltoPln, gerarLinkCongressoPln, gerarLinkLeiPromulgada } from "../../utils/senadoUtils";
import { CongressIcon } from "../icons/CongressIcon";
import { ConfirmDownloadModal } from "./ConfirmDownloadModal";
import { 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  FileText,
  ExternalLink,
  UserCheck,
  Building2,
  Calendar,
  FileEdit
} from "lucide-react";

interface PLNDetalhesDrawerProps {
  pln: PLNRegistro | null;
  onFechar: () => void;
}

export const PLNDetalhesDrawer: React.FC<PLNDetalhesDrawerProps> = ({ pln, onFechar }) => {
  const [downloadState, setDownloadState] = useState<{
    aberto: boolean;
    tipoDocumento: string;
    numeroPln: string;
    url: string;
  }>({
    aberto: false,
    tipoDocumento: "",
    numeroPln: "",
    url: ""
  });

  const solicitarDownload = (
    e: React.MouseEvent,
    tipoDocumento: string,
    numeroPln: string,
    url: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDownloadState({
      aberto: true,
      tipoDocumento,
      numeroPln,
      url
    });
  };

  if (!pln) return null;

  const isDivergencia = pln.validationStatus === "DIVERGENCIA_VALORES";
  const status = obterStatusPln(pln);

  const formatarData = (dataIso?: string) => {
    if (!dataIso) return "—";
    const partes = dataIso.split("T")[0].split("-");
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataIso;
  };

  const formatarCentavosParaReais = (centavosStr: string | null | undefined): string => {
    if (!centavosStr || centavosStr === "0") return "—";
    try {
      const limpo = centavosStr.replace(/\D/g, "") || "0";
      if (limpo === "0") return "—";
      const pad = limpo.padStart(3, "0");
      const inteira = pad.slice(0, -2);
      const centavos = pad.slice(-2);
      const comPontos = inteira.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      return `R$ ${comPontos},${centavos}`;
    } catch {
      return "—";
    }
  };

  const obterValorExibicao = (p: PLNRegistro): string => {
    if (p.valorFormatado && p.valorFormatado !== "Não aplicável" && p.valorFormatado !== "N/A" && p.valorFormatado !== "R$ 0,00") {
      return p.valorFormatado;
    }
    return formatarCentavosParaReais(p.valorLeiCentavos || p.valorVigenteCentavos || p.valorOriginalCentavos);
  };

  const valorExibicao = obterValorExibicao(pln);
  const linkCongressoOficial = gerarLinkCongressoPln(pln.codigoMateria, pln.numero, pln.anoApresentacao);
  const linkPlanaltoOficial = gerarLinkPlanaltoPln(pln);

  return (
    <div 
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        className="bg-white text-slate-800 w-full max-w-[620px] max-h-[85vh] rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Cabeçalho Compacto Oficial (#003366 / #002244) */}
        <div className="bg-[#003366] text-white p-2.5 sm:p-3 flex items-center justify-between gap-2 shrink-0 shadow-md">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            {/* Tag Número do PLN com link direto para a matéria */}
            <a 
              href={linkCongressoOficial}
              target="_blank"
              rel="noreferrer noopener"
              className="font-mono font-black text-xs sm:text-[13px] bg-white/15 text-amber-300 px-2 py-0.5 rounded border border-white/20 hover:bg-white/25 transition flex items-center gap-1 cursor-pointer"
              title="Abrir página oficial da matéria no Congresso Nacional"
            >
              <span>PLN {pln.numero}/{pln.anoApresentacao}</span>
              <ExternalLink className="w-2.5 h-2.5 text-amber-300/90" />
            </a>

            {/* Status Compacto */}
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold border uppercase tracking-wider ${
              status.tipo === "sucesso"
                ? "bg-emerald-100 text-emerald-950 border-emerald-300"
                : status.tipo === "destaque"
                  ? "bg-blue-100 text-[#003366] border-blue-300"
                  : status.tipo === "aprovado"
                    ? "bg-purple-100 text-purple-950 border-purple-300"
                    : "bg-amber-100 text-amber-950 border-amber-300"
            }`}>
              {status.tipo === "sucesso" && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-700 shrink-0" />}
              {status.tipo === "destaque" && <CongressIcon className="w-2.5 h-2.5 text-[#003366] shrink-0" />}
              {status.tipo === "aprovado" && <CheckCircle2 className="w-2.5 h-2.5 text-purple-700 shrink-0" />}
              {status.tipo === "tramitacao" && <Clock className="w-2.5 h-2.5 text-amber-800 shrink-0" />}
              <span>{status.textoCurto || status.linha1}</span>
            </span>

            {/* Tipo de Crédito */}
            <span className="text-[9px] font-extrabold bg-white/20 text-slate-100 px-1.5 py-0.5 rounded border border-white/20 uppercase tracking-tight">
              {pln.tipoCredito !== "Não Aplicável" ? `Crédito ${pln.tipoCredito}` : pln.tipoProposicao}
            </span>

            {/* Norma Resultante */}
            {(pln.convertidoLei || pln.normaResultante) && (() => {
              const linkLei = gerarLinkLeiPromulgada(pln);
              return linkLei ? (
                <a 
                  href={linkLei}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[9px] font-bold bg-emerald-500/30 text-emerald-100 px-1.5 py-0.5 rounded border border-emerald-400/40 truncate max-w-[180px] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  title={`Abrir nova lei (${pln.normaResultante || "Convertido em Lei"}) no Planalto ↗`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>✓ {pln.normaResultante || "Sancionado"} ↗</span>
                </a>
              ) : (
                <span className="text-[9px] font-bold bg-emerald-500/30 text-emerald-100 px-1.5 py-0.5 rounded border border-emerald-400/40 truncate max-w-[150px]" title={pln.normaResultante || "Convertido em Lei"}>
                  ✓ {pln.normaResultante || "Sancionado"}
                </span>
              );
            })()}
          </div>

          {/* Valor Proposto e Botão Fechar */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <span className="block text-[8px] font-bold text-slate-300 uppercase tracking-wider">Valor Proposto</span>
              <span className="text-xs sm:text-[13px] font-black font-mono text-emerald-300 tabular-nums">
                {valorExibicao}
              </span>
            </div>

            <button
              type="button"
              onClick={onFechar}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              title="Fechar ficha técnica do PLN"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. Conteúdo Fundo Branco com Grids Iluminados e Sombras Suaves */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-2 text-xs bg-slate-50/70">
          {/* Metadados Rápidos em Grid Iluminado */}
          <div className="bg-white border border-slate-200/90 rounded-lg p-2 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)] grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
            <div>
              <span className="block text-[8.5px] font-bold text-slate-400 uppercase">Autor:</span>
              <strong className="text-slate-800 text-[10px] truncate block" title={pln.autor || "Poder Executivo"}>
                {pln.autor || "Poder Executivo"}
              </strong>
            </div>
            <div>
              <span className="block text-[8.5px] font-bold text-slate-400 uppercase">Apresentação:</span>
              <strong className="text-slate-800 font-mono text-[10px]">{formatarData(pln.dataApresentacao)}</strong>
            </div>
            <div>
              <span className="block text-[8.5px] font-bold text-slate-400 uppercase">Exercício Orçamentário:</span>
              <strong className="text-slate-800 font-mono text-[10px]">{pln.exercicioOrcamentario || pln.anoApresentacao}</strong>
            </div>
            <div>
              <span className="block text-[8.5px] font-bold text-slate-400 uppercase">Código no Senado:</span>
              <strong className="text-slate-800 font-mono text-[10px]">{pln.codigoMateria || "—"}</strong>
            </div>
          </div>

          {/* Ementa e Objeto Oficial */}
          <div className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)]">
            <div className="text-[9.5px] font-black uppercase tracking-wider text-[#003366] flex items-center gap-1">
              <FileText className="w-3 h-3 text-[#003366]" />
              <span>Ementa Oficial</span>
            </div>
            <div className="max-h-32 overflow-y-auto text-[10.5px] text-slate-800 leading-relaxed font-normal bg-slate-50/70 p-2 rounded-md border border-slate-100">
              {pln.ementa || "Ementa oficial não disponível."}
            </div>
          </div>

          {/* Grid Compacto: Relatoria na CMO + Acessos Oficiais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Box do Relator */}
            <div className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1.5 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[9.5px] font-black uppercase tracking-wider text-[#003366] mb-1">
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3 h-3 text-purple-700" />
                    <span>Relator na CMO</span>
                  </span>
                  {pln.dataDesignacaoRelator && (
                    <span className="text-[8px] text-slate-400 font-mono normal-case">
                      Desde: {formatarData(pln.dataDesignacaoRelator)}
                    </span>
                  )}
                </div>

                {pln.relatorNome ? (
                  <div className="space-y-0.5 text-[10px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-900 text-[10.5px]">{pln.relatorNome}</span>
                      {pln.relatorPartidoUf && (
                        <span className="text-[8.5px] font-black bg-purple-50 border border-purple-200 text-purple-900 px-1 py-0.5 rounded">
                          {pln.relatorPartidoUf}
                        </span>
                      )}
                    </div>
                    {pln.relatorTratamento && (
                      <div className="text-[9px] text-slate-500">Cargo: {pln.relatorTratamento}</div>
                    )}
                  </div>
                ) : (
                  <div className="text-[9.5px] text-slate-400 italic">Aguardando designação de relator na CMO</div>
                )}
              </div>

              {/* Parecer do Relator se houver */}
              <div className="pt-1 border-t border-slate-100">
                {pln.linkRelatorio ? (
                  <a
                    href={pln.linkRelatorio}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={(e) => solicitarDownload(e, "relatório legislativo", `${pln.numero}/${pln.anoApresentacao}`, pln.linkRelatorio!)}
                    className="inline-flex items-center gap-1 text-[9.5px] font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
                  >
                    <FileEdit className="w-3 h-3 text-blue-600" />
                    <span>Abrir Parecer / Relatório Oficial ↗</span>
                  </a>
                ) : (
                  <div className="text-[9px] text-slate-400 italic">Relatório ainda não protocolado</div>
                )}
              </div>
            </div>

            {/* Box com Documentos e Acessos Oficiais */}
            <div className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)]">
              <span className="block text-[9.5px] font-black uppercase tracking-wider text-[#003366]">
                Documentos e Acessos Oficiais
              </span>
              <div className="grid grid-cols-1 gap-1 text-[10px]">
                {/* Link Congresso */}
                <a
                  href={linkCongressoOficial}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between p-1 px-1.5 rounded bg-slate-50 hover:bg-blue-50/70 border border-slate-200 text-slate-800 text-[9.5px] font-medium transition shadow-2xs group cursor-pointer"
                  title="Página do processo no Congresso Nacional"
                >
                  <span className="flex items-center gap-1 truncate font-semibold text-[#003366]">
                    <CongressIcon className="w-3 h-3 text-[#003366] shrink-0" />
                    <span>Portal do Congresso (Matéria)</span>
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-[#003366] shrink-0" />
                </a>

                {/* Link Planalto */}
                <a
                  href={linkPlanaltoOficial}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between p-1 px-1.5 rounded bg-slate-50 hover:bg-blue-50/70 border border-slate-200 text-slate-800 text-[9.5px] font-medium transition shadow-2xs group cursor-pointer"
                  title="Mensagem presidencial e anexos no Portal do Planalto"
                >
                  <span className="flex items-center gap-1 truncate font-semibold text-blue-800">
                    <Building2 className="w-3 h-3 text-blue-700 shrink-0" />
                    <span>Portal do Planalto (Mensagem)</span>
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-blue-800 shrink-0" />
                </a>

                {/* Link Nota Informativa se houver */}
                {pln.linkNotaInformativa && (
                  <a
                    href={pln.linkNotaInformativa}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={(e) => solicitarDownload(e, "nota informativa", `${pln.numero}/${pln.anoApresentacao}`, pln.linkNotaInformativa!)}
                    className="flex items-center justify-between p-1 px-1.5 rounded bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 text-slate-800 text-[9.5px] font-medium transition shadow-2xs group cursor-pointer"
                    title="Nota Informativa da Consultoria de Orçamento"
                  >
                    <span className="flex items-center gap-1 truncate font-semibold text-emerald-900">
                      <FileText className="w-3 h-3 text-emerald-700 shrink-0" />
                      <span>Nota Informativa (Consultoria)</span>
                    </span>
                    <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-emerald-800 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Prazos de Emendas e Tramitação em Card Iluminado */}
          <div className="bg-white border border-slate-200/90 rounded-lg p-1.5 sm:p-2 flex items-center justify-between text-[9.5px] flex-wrap gap-1 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)]">
            <div className="flex items-center gap-1.5 text-slate-700">
              <Calendar className="w-3 h-3 text-[#003366]" />
              <span className="font-bold text-[9px] uppercase tracking-wider text-slate-500">Prazos de Emendas CMO:</span>
              <span className="font-mono text-slate-800">
                Início: <strong className="text-slate-900">{formatarData(pln.dataInicioEmendas)}</strong>
              </span>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-slate-800">
                Fim: <strong className="text-slate-900">{formatarData(pln.dataFimEmendas)}</strong>
              </span>
            </div>
            <div className="text-[9px] text-slate-500">
              Situação: <strong className="text-slate-800">{pln.statusOficial || "Em tramitação"}</strong>
            </div>
          </div>

          {/* Destinações por Unidade Orçamentária (UO) - Compacto e Iluminado */}
          {pln.destinacoes && pln.destinacoes.length > 0 && (
            <div className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1.5 shadow-2xs shadow-[0_0_12px_rgba(0,51,102,0.05)]">
              <div className="flex items-center justify-between text-[9.5px] font-black uppercase tracking-wider text-[#003366]">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-[#003366]" />
                  <span>Destinações por UO ({pln.destinacoes.length})</span>
                </span>
                <span className="text-[9px] text-emerald-800 font-mono font-bold">
                  Total: {valorExibicao}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {pln.destinacoes.map((dest, idx) => (
                  <div key={idx} className="p-1.5 rounded border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition text-[9.5px] flex flex-col justify-between shadow-2xs">
                    <div>
                      <div className="text-[8px] font-mono text-slate-400 font-bold">
                        UO {dest.uoCodigo}
                      </div>
                      <div className="text-[9.5px] font-semibold text-slate-800 truncate" title={dest.uoNome}>
                        {dest.uoNome}
                      </div>
                    </div>
                    <div className="mt-1 pt-0.5 border-t border-slate-200 text-right">
                      <span className="font-mono font-bold text-emerald-800 text-[10px]">
                        {dest.valorFormatado}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Conciliação / Divergência Contábil se houver */}
          {isDivergencia && (
            <div className="p-2 rounded-lg border text-[9.5px] flex items-center gap-2 bg-amber-50 border-amber-300 text-amber-950 shadow-2xs">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <div>
                <strong>Aviso Contábil:</strong> A soma das dotações das UOs difere do valor total expresso na ementa.
              </div>
            </div>
          )}
        </div>

        {/* 3. Rodapé Compacto */}
        <div className="p-2 bg-white border-t border-slate-200 flex items-center justify-between shrink-0 text-xs shadow-inner">
          <div className="text-[9px] text-slate-500 font-mono">
            Código Matéria Senado: <strong className="text-slate-800">{pln.codigoMateria || "—"}</strong>
          </div>

          <button
            type="button"
            onClick={onFechar}
            className="px-3 py-1 bg-[#003366] hover:bg-[#002244] text-white text-[10.5px] font-bold rounded transition cursor-pointer active:scale-95 shadow-2xs"
          >
            Fechar Detalhes
          </button>
        </div>
      </div>

      {/* Modal de confirmação de download de documentos */}
      <ConfirmDownloadModal
        aberto={downloadState.aberto}
        tipoDocumento={downloadState.tipoDocumento}
        numeroPln={downloadState.numeroPln}
        url={downloadState.url}
        onFechar={() => setDownloadState(prev => ({ ...prev, aberto: false }))}
      />
    </div>
  );
};
