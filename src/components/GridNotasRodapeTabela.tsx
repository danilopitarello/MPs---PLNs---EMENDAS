import React, { useMemo } from 'react';
import { Landmark, FileSpreadsheet, UserCheck } from 'lucide-react';
import { formatarDataHoraObservacao } from '../utils/dateUtils';
import { obterUsuarioLogado } from '../utils/googleAuthUtils';
import { obterUltimaAtualizacaoMps, obterUltimaAtualizacaoEmendas } from '../utils/periodoAtualizacaoUtils';

export interface GridNotasRodapeTabelaProps {
  dataSenado?: string | Date | number | null;
  dataArquivoBase?: string | Date | number | null;
  nomeUsuario?: string | null;
  className?: string;
  id?: string;
}

function normalizarEntradaData(entrada?: string | Date | number | null): { data: string; hora: string } | null {
  if (entrada === undefined || entrada === null || entrada === "") {
    return null;
  }
  if (typeof entrada === "number") {
    if (!isNaN(entrada) && entrada > 0) {
      const res = formatarDataHoraObservacao(entrada);
      return res ? { data: res.data, hora: res.hora } : null;
    }
    return null;
  }
  if (entrada instanceof Date) {
    if (!isNaN(entrada.getTime())) {
      const res = formatarDataHoraObservacao(entrada);
      return res ? { data: res.data, hora: res.hora } : null;
    }
    return null;
  }
  if (typeof entrada === "string") {
    const trimmed = entrada.trim();
    if (!trimmed || trimmed === "Aguardando carga do administrador" || trimmed === "--:--") {
      return null;
    }
    const num = Number(trimmed);
    if (!isNaN(num) && num > 1000000000) {
      const res = formatarDataHoraObservacao(num);
      return res ? { data: res.data, hora: res.hora } : null;
    }
    const res = formatarDataHoraObservacao(trimmed);
    if (res && res.data && res.data !== "Aguardando carga do administrador") {
      return { data: res.data, hora: res.hora || "00h00" };
    }
  }
  return null;
}

export const GridNotasRodapeTabela: React.FC<GridNotasRodapeTabelaProps> = ({
  dataSenado,
  dataArquivoBase,
  nomeUsuario: nomeUsuarioProp,
  className = "",
  id = "grid-notas-rodape-tabela"
}) => {
  const usuario = obterUsuarioLogado();
  const nomeUsuario = (nomeUsuarioProp || usuario?.nome || usuario?.primeiroNome || "Visitante").trim();

  // 1. Data do arquivo de Emendas / Empenho, Liquidação e Pagamento (Dados Financeiros SIOP)
  const notaBase = useMemo(() => {
    const dataResolvida = normalizarEntradaData(dataArquivoBase) || normalizarEntradaData(dataSenado);
    if (dataResolvida) return dataResolvida;

    const tsMps = obterUltimaAtualizacaoMps();
    if (tsMps > 0) {
      return formatarDataHoraObservacao(tsMps);
    }
    const tsEmendas = obterUltimaAtualizacaoEmendas();
    if (tsEmendas > 0) {
      return formatarDataHoraObservacao(tsEmendas);
    }

    return { data: "Aguardando carga do administrador", hora: "--:--" };
  }, [dataArquivoBase, dataSenado]);

  // 2. Data das Informações sobre dotação e tramitação no Congresso Nacional
  // REGRA: As informações sobre tramitação de MPs são atualizadas quando feita a carga dos dados financeiros do SIOP.
  // Assim, esse aviso apresentado no app deve ter a mesma data da atualização dos dados financeiros.
  const notaSenado = useMemo(() => {
    // Sincroniza diretamente com a data da carga dos dados financeiros do SIOP
    if (notaBase && notaBase.hora !== "--:--") {
      return notaBase;
    }
    const dataResolvida = normalizarEntradaData(dataSenado) || normalizarEntradaData(dataArquivoBase);
    if (dataResolvida) return dataResolvida;

    const tsMps = obterUltimaAtualizacaoMps();
    if (tsMps > 0) {
      return formatarDataHoraObservacao(tsMps);
    }
    return { data: "Aguardando carga do administrador", hora: "--:--" };
  }, [notaBase, dataSenado, dataArquivoBase]);

  // 3. Relatório produzido por [nomeUsuario/Visitante] na data e hora atual da consulta/emissão
  const notaRelatorio = useMemo(() => {
    return formatarDataHoraObservacao(new Date());
  }, []);

  return (
    <div 
      id={id}
      className={`mt-4 mb-6 p-2.5 sm:p-3 bg-slate-50/90 border border-slate-200/90 rounded-xl shadow-2xs select-none ${className}`}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 text-[10px] sm:text-[11px] text-slate-700 leading-snug">
        {/* Observação 1: Dotação e tramitação no Congresso Nacional (APIs do Senado Federal) */}
        <div className="flex items-start gap-2 bg-white p-2.5 sm:p-3 rounded-lg border border-slate-200 shadow-3xs transition hover:border-slate-300">
          <span className="p-1 rounded-md bg-blue-50 text-[#003366] shrink-0 mt-0.5 border border-blue-100">
            <Landmark className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-slate-700 leading-snug">
              Informações sobre dotação e tramitação no Congresso Nacional atualizadas em{" "}
              {notaSenado.hora !== "--:--" ? (
                <>
                  <strong className="font-bold text-slate-900">{notaSenado.data}</strong>, às{" "}
                  <strong className="font-bold text-slate-900">{notaSenado.hora}</strong>.
                </>
              ) : (
                <strong className="font-bold text-slate-900">{notaSenado.data}</strong>
              )}
            </p>
          </div>
        </div>

        {/* Observação 2: Empenho, liquidação e pagamento (Arquivo carregado na base) */}
        <div className="flex items-start gap-2 bg-white p-2.5 sm:p-3 rounded-lg border border-slate-200 shadow-3xs transition hover:border-slate-300">
          <span className="p-1 rounded-md bg-emerald-50 text-emerald-800 shrink-0 mt-0.5 border border-emerald-100">
            <FileSpreadsheet className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-slate-700 leading-snug">
              Informações sobre empenho, liquidação e pagamento atualizadas em{" "}
              {notaBase.hora !== "--:--" ? (
                <>
                  <strong className="font-bold text-slate-900">{notaBase.data}</strong>, às{" "}
                  <strong className="font-bold text-slate-900">{notaBase.hora}</strong>.
                </>
              ) : (
                <strong className="font-bold text-slate-900">{notaBase.data}</strong>
              )}
            </p>
          </div>
        </div>

        {/* Observação 3: Relatório produzido por [nome] (Nome informado pelo usuário no cadastro) */}
        <div className="flex items-start gap-2 bg-white p-2.5 sm:p-3 rounded-lg border border-slate-200 shadow-3xs transition hover:border-slate-300">
          <span className="p-1 rounded-md bg-indigo-50 text-indigo-800 shrink-0 mt-0.5 border border-indigo-100">
            <UserCheck className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-slate-700 leading-snug">
              Relatório produzido por{" "}
              <strong className="font-bold text-slate-900">{nomeUsuario}</strong> em{" "}
              <strong className="font-bold text-slate-900">{notaRelatorio.data}</strong>, às{" "}
              <strong className="font-bold text-slate-900">{notaRelatorio.hora}</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
