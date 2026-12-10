import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Settings, 
  X, 
  Save, 
  CheckCircle2, 
  Clock,
  ChevronDown
} from "lucide-react";
import { 
  obterConfigInicialMps, 
  salvarConfigInicialMps 
} from "../utils/configuracoesUtils";
import { 
  obterConfigAtualizacaoBases, 
  salvarConfigAtualizacaoBases, 
  FrequenciaAtualizacaoMinutos 
} from "../utils/periodoAtualizacaoUtils";

interface ConfiguracoesModalProps {
  aberto: boolean;
  onFechar: () => void;
  onConfiguracaoSalva?: () => void;
  onAbrirChaveApi?: () => void;
  abaPadrao?: string;
  dadosMps?: any;
  dadosEmendas?: any;
  usuarioAtual?: any;
  onDadosMpsCarregados?: (dados: any) => void;
  onDadosEmendasCarregados?: (dados: any) => void;
}

const ANO_CORRENTE_VIGENTE = new Date().getFullYear(); // 2026

const OPCOES_PERIODICIDADE: { valor: FrequenciaAtualizacaoMinutos; rotulo: string }[] = [
  { valor: 0, rotulo: "Nunca (desativada)" },
  { valor: 5, rotulo: "A cada 5 minutos" },
  { valor: 15, rotulo: "A cada 15 minutos" },
  { valor: 30, rotulo: "A cada 30 minutos" },
  { valor: 60, rotulo: "A cada 1 hora" },
  { valor: 120, rotulo: "A cada 2 horas" },
  { valor: 360, rotulo: "A cada 6 horas" },
  { valor: 720, rotulo: "A cada 12 horas" },
  { valor: 1440, rotulo: "Diária (a cada 24 horas)" },
  { valor: 10080, rotulo: "Semanal (a cada 7 dias)" }
];

export const ConfiguracoesModal: React.FC<ConfiguracoesModalProps> = ({
  aberto,
  onFechar,
  onConfiguracaoSalva
}) => {
  // Padrão: atualizações periódicas desativadas (0)
  const [periodicidade, setPeriodicidade] = useState<FrequenciaAtualizacaoMinutos>(0);
  const [salvoFeedback, setSalvoFeedback] = useState(false);

  // Carrega configurações ao abrir
  useEffect(() => {
    if (aberto) {
      const configAtualizacao = obterConfigAtualizacaoBases();
      if (configAtualizacao?.modo === "MANUAL" || configAtualizacao?.frequenciaMinutos === 0) {
        setPeriodicidade(0);
      } else if (configAtualizacao?.frequenciaMinutos !== undefined) {
        setPeriodicidade(configAtualizacao.frequenciaMinutos);
      } else {
        setPeriodicidade(0);
      }
      setSalvoFeedback(false);
    }
  }, [aberto]);

  const handleSalvar = () => {
    // 1. Considera o ano/exercício principal sempre o ano corrente
    const configAtual = obterConfigInicialMps();
    salvarConfigInicialMps({
      ...configAtual,
      anoExercicio: ANO_CORRENTE_VIGENTE
    });

    // 2. Salva periodicidade das atualizações
    const cfgAtualizacao = obterConfigAtualizacaoBases();
    salvarConfigAtualizacaoBases({
      ...cfgAtualizacao,
      modo: periodicidade === 0 ? "MANUAL" : "AUTOMATICA",
      frequenciaMinutos: periodicidade,
      atualizarMpsAuto: periodicidade > 0,
      atualizarEmendasAuto: periodicidade > 0
    });

    setSalvoFeedback(true);
    if (onConfiguracaoSalva) {
      onConfiguracaoSalva();
    }

    setTimeout(() => {
      setSalvoFeedback(false);
      onFechar();
    }, 800);
  };

  if (!aberto) return null;

  return (
    <AnimatePresence>
      <div 
        id="modal-configuracoes-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs select-none"
        onClick={onFechar}
      >
        <motion.div
          id="modal-configuracoes-container"
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden flex flex-col"
        >
          {/* Cabeçalho */}
          <div className="bg-slate-50/95 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#003366] text-white flex items-center justify-center shadow-xs">
                <Settings className="w-4 h-4 text-amber-300" />
              </div>
              <h2 className="text-sm font-black text-[#003366] uppercase tracking-wider">
                Configurações do Sistema
              </h2>
            </div>
            <button
              type="button"
              id="btn-fechar-configuracoes"
              onClick={onFechar}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
              title="Fechar configurações"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Conteúdo Principal */}
          <div className="p-5 sm:p-6 space-y-5">
            {/* Campo: Periodicidade para Atualização Automática */}
            <div className="space-y-1.5">
              <label 
                htmlFor="select-config-periodicidade"
                className="text-xs font-black text-[#003366] uppercase tracking-wider flex items-center gap-1.5"
              >
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Periodicidade de Atualização Automática</span>
              </label>
              <div className="relative">
                <select
                  id="select-config-periodicidade"
                  value={periodicidade}
                  onChange={(e) => setPeriodicidade(parseInt(e.target.value, 10) as FrequenciaAtualizacaoMinutos)}
                  className="w-full px-3.5 py-2.5 pr-9 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 shadow-[0_2px_4px_rgba(0,0,0,0.12)] hover:border-[#003366] focus:border-[#003366] focus:ring-2 focus:ring-[#003366]/20 focus:outline-none transition cursor-pointer appearance-none"
                >
                  {OPCOES_PERIODICIDADE.map((opcao) => (
                    <option key={opcao.valor} value={opcao.valor} className="text-slate-900 font-bold">
                      {opcao.rotulo}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Por padrão, as atualizações periódicas permanecem desativadas. Você pode ativá-las selecionando um intervalo.
              </p>
            </div>

            {salvoFeedback && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Configurações salvas com sucesso!</span>
              </motion.div>
            )}
          </div>

          {/* Rodapé com Ações */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              id="btn-cancelar-configuracoes"
              onClick={onFechar}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              id="btn-salvar-configuracoes"
              onClick={handleSalvar}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#003366] hover:bg-[#002244] text-white text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer active:scale-95"
            >
              <Save className="w-3.5 h-3.5 text-amber-300" />
              <span>Salvar</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
