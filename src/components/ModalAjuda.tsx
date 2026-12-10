import React, { useState } from "react";
import { 
  HelpCircle, 
  X, 
  Search, 
  FileSpreadsheet, 
  ExternalLink, 
  CheckCircle2, 
  Building2, 
  Landmark, 
  DollarSign, 
  Download,
  Info,
  ChevronRight,
  Maximize2,
  FileText,
  Eye,
  MessageSquare,
  Check
} from "lucide-react";
import { CongressIcon } from "./icons/CongressIcon";

interface ModalAjudaProps {
  aberto: boolean;
  onFechar: () => void;
  onAbrirManualCompleto?: () => void;
}

export const ModalAjuda: React.FC<ModalAjudaProps> = ({
  aberto,
  onFechar,
  onAbrirManualCompleto
}) => {
  const [abaAtiva, setAbaAtiva] = useState<"EMENDAS" | "MPS" | "PLN" | "EXPORTACAO">("EMENDAS");

  if (!aberto) return null;

  return (
    <div 
      id="modal-ajuda-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150 overflow-y-auto"
      onClick={onFechar}
    >
      <div 
        id="modal-ajuda-card"
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] z-50 animate-in zoom-in-95 duration-150 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-[#003366] text-white px-5 py-4 flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shadow-inner text-amber-300">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-white flex items-center gap-2">
                <span>Ajuda</span>
              </h2>
              <p className="text-xs text-blue-100/90 font-medium">
                Como consultar Emendas, Medidas Provisórias (MPs), PLNs e exportar relatórios
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onAbrirManualCompleto && (
              <button
                type="button"
                onClick={onAbrirManualCompleto}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
                title="Abrir em tela cheia"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Ver em Tela Cheia</span>
              </button>
            )}
            <button
              type="button"
              id="btn-fechar-modal-ajuda"
              onClick={onFechar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Abas de Navegação Interna */}
        <div className="flex items-center border-b border-slate-200 bg-slate-50 px-4 pt-2 gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setAbaAtiva("EMENDAS")}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 border-t border-x ${
              abaAtiva === "EMENDAS"
                ? "bg-white text-[#003366] border-slate-200 border-b-white -mb-px shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5 text-[#003366] shrink-0" />
            <span>1. Emendas Parlamentares</span>
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("MPS")}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 border-t border-x ${
              abaAtiva === "MPS"
                ? "bg-white text-[#003366] border-slate-200 border-b-white -mb-px shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-[#003366] shrink-0" />
            <span>2. Medidas Provisórias (MPs)</span>
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("PLN")}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 border-t border-x ${
              abaAtiva === "PLN"
                ? "bg-white text-[#003366] border-slate-200 border-b-white -mb-px shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent"
            }`}
          >
            <CongressIcon className="w-3.5 h-3.5 text-[#003366] shrink-0" />
            <span>3. Projetos de Lei (PLNs)</span>
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("EXPORTACAO")}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 border-t border-x ${
              abaAtiva === "EXPORTACAO"
                ? "bg-white text-[#003366] border-slate-200 border-b-white -mb-px shadow-xs"
                : "text-slate-600 hover:text-slate-900 border-transparent"
            }`}
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>4. Exportar & WhatsApp</span>
          </button>
        </div>

        {/* Conteúdo das Abas */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-slate-700 text-xs">
          {/* ABA 1: EMENDAS */}
          {abaAtiva === "EMENDAS" && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-xl flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#003366] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold text-[#003366]">Filtro Padrão Automático:</strong> Ao abrir o módulo, o app seleciona automaticamente <strong>Senado ➔ Senadores ➔ Individuais (RP6) ➔ PT</strong>. Você pode alterar para outros partidos, bancadas estaduais (RP7) ou comissões (RP8) a qualquer momento.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-[#003366]" />
                    <span>Filtros Disponíveis</span>
                  </h4>
                  <ul className="space-y-1 list-disc list-inside text-slate-600">
                    <li><strong>Ano:</strong> 2026, 2025, 2024, etc.</li>
                    <li><strong>Casa:</strong> Senado Federal, Câmara dos Deputados ou ambos.</li>
                    <li><strong>Tipo de Autor:</strong> Senador, Deputado, Bancada ou Comissão.</li>
                    <li><strong>Partido / Parlamentar:</strong> Filtre individualmente pelo nome ou sigla partidária.</li>
                  </ul>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    <span>Cards de Totais e Detalhes</span>
                  </h4>
                  <p className="text-slate-600">
                    Clique nos cards no topo da tabela (Dotação, Empenhado, Liquidado, Pago) para filtrar instantaneamente apenas as emendas com valores naquela fase de execução orçamentária.
                  </p>
                  <p className="text-slate-600">
                    Clique no nome ou foto de um parlamentar para abrir o detalhamento das emendas e municípios contemplados.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: MPS */}
          {abaAtiva === "MPS" && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="font-bold text-[#003366] text-xs flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#003366]" />
                  <span>Créditos Extraordinários (CF/88 Art. 167, § 3º)</span>
                </h4>
                <p>
                  As Medidas Provisórias orçamentárias atendem despesas urgentes e imprevisíveis (calamidade pública, comoção interna). Têm eficácia imediata e vigência de 60 + 60 dias.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#003366]" />
                  <span>Rito de Tramitação das MPs</span>
                </h4>
                <ol className="space-y-1 text-[11px] list-decimal list-inside text-slate-600">
                  <li><strong>Publicação no DOU:</strong> Efeito imediato de abertura do crédito.</li>
                  <li><strong>Apresentação de Emendas:</strong> Prazo regimental na CMO.</li>
                  <li><strong>Comissão Mista de Orçamento (CMO):</strong> Análise de admissibilidade e mérito.</li>
                  <li><strong>Plenário da Câmara dos Deputados:</strong> Votação do parecer.</li>
                  <li><strong>Plenário do Senado Federal:</strong> Apreciação conclusiva no Congresso.</li>
                  <li><strong>Resultado:</strong> Promulgação, sanção ou perda de eficácia.</li>
                </ol>
              </div>
            </div>
          )}

          {/* ABA 3: PLNS */}
          {abaAtiva === "PLN" && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="font-bold text-[#003366] text-xs flex items-center gap-1.5">
                  <CongressIcon className="w-4 h-4 text-[#003366]" />
                  <span>Créditos Suplementares e Especiais</span>
                </h4>
                <p>
                  Enviados pelo Poder Executivo ao Congresso Nacional para reforçar dotações existentes (Suplementares) ou criar novas programações orçamentárias (Especiais).
                </p>
              </div>

              <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-xl space-y-2 text-purple-950">
                <h4 className="font-bold text-xs uppercase tracking-wide">
                  Decodificador dos Status na Tabela
                </h4>
                <ul className="space-y-1.5 text-[11px] font-medium">
                  <li><strong>Emendas:</strong> Período de apresentação de emendas aberto na CMO (tem prioridade mesmo sem relator).</li>
                  <li><strong>Aguardando Relator:</strong> Prazo de emendas encerrado e projeto aguardando relator na CMO.</li>
                  <li><strong>Com Relator:</strong> Relator designado oficialmente com parecer em elaboração.</li>
                  <li><strong>Em Pauta na CMO:</strong> Parecer pronto para votação na Comissão Mista.</li>
                  <li><strong>Convertido em Lei:</strong> Sancionado pela Presidência (indica o número da Lei).</li>
                </ul>
              </div>

              <div className="text-[11.5px] text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <strong>Pareceres & Links Oficiais:</strong> Na coluna <em>Relatórios</em>, acesse o Parecer do Relator e a Nota Informativa. Abaixo do número do PLN, há links para os portais do <strong>Planalto ↗</strong> e do <strong>Congresso Nacional ↗</strong>.
              </div>
            </div>
          )}

          {/* ABA 4: EXPORTACAO */}
          {abaAtiva === "EXPORTACAO" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    <span>Planilha Excel e Arquivo CSV</span>
                  </h4>
                  <p className="text-slate-600">
                    Clique em <strong>Exportar</strong> no grid de filtros para baixar a base filtrada completa em formato Excel (.xls) ou texto delimitado (.csv).
                  </p>
                </div>

                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-emerald-950">
                  <h4 className="font-bold text-xs flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-700" />
                    <span>Resumo para WhatsApp</span>
                  </h4>
                  <ul className="space-y-1 text-[11px] list-disc list-inside">
                    <li>Título padronizado: <code>*Medidas Provisórias - [Ano]*</code> ou <code>*Projetos de Lei do Congresso - [Ano]*</code>.</li>
                    <li>Subtítulo com data: <code>_Dados atualizados em [DD/MM/AAAA]_</code>.</li>
                    <li>Status de cada proposição fiel à tabela da tela.</li>
                    <li>Botão verde <strong>Enviar</strong> para disparar no WhatsApp.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-medium">
            Manual Oficial do Sistema Orçamentário e Legislativo
          </span>

          <div className="flex items-center gap-2">
            {onAbrirManualCompleto && (
              <button
                type="button"
                onClick={onAbrirManualCompleto}
                className="px-3 py-1.5 bg-[#003366] hover:bg-[#002244] text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              >
                <span>Manual Completo em Tela Cheia</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onFechar}
              className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
