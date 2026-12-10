import React from "react";
import { PLNRegistro } from "../../types/pln";
import { gerarLinkLeiPromulgada } from "../../utils/senadoUtils";
import { FileText, CheckCircle2, AlertTriangle, ChevronRight, Clock, ShieldCheck, Landmark } from "lucide-react";

interface PLNCardProps {
  pln: PLNRegistro;
  onSelecionar: (pln: PLNRegistro) => void;
}

export const PLNCard: React.FC<PLNCardProps> = ({ pln, onSelecionar }) => {
  const isDivergencia = pln.validationStatus === "DIVERGENCIA_VALORES";

  // Obter até 3 órgãos com maiores valores para o preview
  const topOrgaos = React.useMemo(() => {
    if (!pln.destinacoes || pln.destinacoes.length === 0) return [];
    const mapa = new Map<string, bigint>();
    for (const d of pln.destinacoes) {
      if (d.tipoMovimento === "APLICACAO") {
        const atual = mapa.get(d.orgaoNome) || BigInt(0);
        mapa.set(d.orgaoNome, atual + BigInt(d.valorCentavos || "0"));
      }
    }
    const arr = Array.from(mapa.entries()).map(([nome, centavos]) => ({
      nome,
      centavos,
      formatado: formatarCentavosCurto(centavos.toString())
    }));
    arr.sort((a, b) => (b.centavos > a.centavos ? 1 : -1));
    return arr.slice(0, 3);
  }, [pln.destinacoes]);

  function formatarCentavosCurto(centavosStr: string): string {
    const centavos = BigInt(centavosStr || "0");
    const reais = Number(centavos) / 100;
    if (reais >= 1_000_000_000) {
      return `R$ ${(reais / 1_000_000_000).toFixed(1).replace(".", ",")} bi`;
    }
    if (reais >= 1_000_000) {
      return `R$ ${(reais / 1_000_000).toFixed(1).replace(".", ",")} mi`;
    }
    if (reais >= 1_000) {
      return `R$ ${(reais / 1_000).toFixed(0)} mil`;
    }
    return `R$ ${reais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
  }

  // Cor sutil da situação legislativa
  const situacaoBadge = React.useMemo(() => {
    if (pln.convertidoLei) {
      return { texto: "Convertido em Lei", classe: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    }
    if (pln.aprovadoCongresso) {
      return { texto: "Aprovado no Congresso", classe: "bg-blue-50 text-blue-800 border-blue-200" };
    }
    if (pln.statusNormalizado === "PRONTO_PLENARIO") {
      return { texto: "Pronto p/ Plenário", classe: "bg-amber-50 text-amber-800 border-amber-200" };
    }
    if (pln.aprovadoCMO || pln.statusNormalizado === "PARECER_APROVADO_CMO") {
      return { texto: "Aprovado na CMO", classe: "bg-blue-50 text-[#003366] border-blue-200" };
    }
    if (pln.statusNormalizado === "REJEITADO" || pln.statusNormalizado === "ARQUIVADO") {
      return { texto: pln.statusNormalizado === "REJEITADO" ? "Rejeitado" : "Arquivado", classe: "bg-slate-100 text-slate-700 border-slate-200" };
    }
    return { texto: "Em Tramitação CMO", classe: "bg-slate-50 text-slate-700 border-slate-200" };
  }, [pln]);

  return (
    <div 
      onClick={() => onSelecionar(pln)}
      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4 group relative overflow-hidden"
    >
      {/* Topo: Identificação e Situação */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-black text-sm text-[#003366] bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
              PLN {pln.numero}/{pln.anoApresentacao}
            </span>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {pln.tipoCredito !== "Não Aplicável" ? `Crédito ${pln.tipoCredito}` : pln.tipoProposicao}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(() => {
              const linkLei = (pln.convertidoLei || pln.normaResultante) 
                ? gerarLinkLeiPromulgada(pln) 
                : null;
              return linkLei ? (
                <a 
                  href={linkLei}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[11px] font-bold px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-800 border-emerald-200 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  title={`Abrir nova lei (${pln.normaResultante || "Lei"}) no Planalto ↗`}
                >
                  <span>{pln.normaResultante || situacaoBadge.texto} ↗</span>
                </a>
              ) : (
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${situacaoBadge.classe}`}>
                  {situacaoBadge.texto}
                </span>
              );
            })()}
          </div>
        </div>

        {/* Valor Total Destaque */}
        <div className="pt-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Valor Proposto:
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-slate-900 tabular-nums">
            {pln.valorFormatado !== "Não aplicável" ? pln.valorFormatado : "Não aplicável"}
          </div>
        </div>

        {/* Ementa Resumida */}
        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {pln.ementa}
        </p>

        {/* Resumo de Órgãos Beneficiados */}
        {topOrgaos.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
              Principais Beneficiários:
            </div>
            <div className="space-y-1">
              {topOrgaos.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                  <span className="truncate pr-2 font-medium">{item.nome}</span>
                  <span className="font-mono font-bold text-slate-900 shrink-0 tabular-nums">
                    {item.formatado}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Rodapé do Cartão */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          {isDivergencia ? (
            <span className="flex items-center gap-1 text-amber-700 font-semibold text-[11px]" title="Soma das unidades orçamentárias difere do valor da ementa">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Divergência de soma</span>
            </span>
          ) : pln.destinacoes.length > 0 ? (
            <span className="flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{pln.destinacoes.length} {pln.destinacoes.length === 1 ? "unidade" : "unidades"} conciliadas</span>
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">Sem discriminação individual</span>
          )}
        </div>

        <button 
          type="button"
          className="text-xs font-bold text-blue-700 group-hover:text-blue-900 flex items-center gap-1 transition"
        >
          <span>Ver Detalhes</span>
          <ChevronRight className="w-4 h-4 transform group-hover:translate-x-0.5 transition" />
        </button>
      </div>
    </div>
  );
};
