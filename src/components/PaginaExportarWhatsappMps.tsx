import React, { useState, useEffect, useMemo } from "react";
import { 
  ArrowLeft, 
  Copy, 
  Check, 
  Send, 
  Phone, 
  Users, 
  Settings, 
  MessageSquare,
  FileText,
  AlertCircle
} from "lucide-react";
import { MedidaProvisoria } from "../types";
import { PLNRegistro } from "../types/pln";
import { ContatoWhatsapp } from "../types/whatsapp";
import { 
  gerarTextoMpsWhatsapp, 
  normalizarTelefoneWhatsapp, 
  formatarTelefoneVisual,
  limparDigitosTelefone
} from "../utils/whatsappFormatter";
import { gerarTextoPlnsWhatsapp } from "../utils/exportPlnUtils";
import { listarContatosWhatsapp } from "../services/whatsappService";

const WhatsappIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984 0 1.76.459 3.474 1.333 4.988L2 22l5.133-1.343a9.963 9.963 0 004.877 1.28h.005c5.505 0 9.988-4.477 9.99-9.983a9.93 9.93 0 00-2.923-7.06A9.927 9.927 0 0012.012 2zM12.017 20.334h-.004a8.31 8.31 0 01-4.24-1.16l-.304-.18-3.155.826.842-3.076-.198-.315A8.28 8.28 0 013.7 11.984c.002-4.582 3.73-8.309 8.316-8.309a8.27 8.27 0 015.882 2.438 8.267 8.267 0 012.435 5.88c-.002 4.583-3.73 8.31-8.316 8.341zm4.56-6.225c-.25-.125-1.478-.728-1.707-.812-.228-.083-.395-.125-.562.125-.166.25-.645.812-.79 1.00-.146.187-.292.208-.542.083a6.837 6.837 0 01-2.008-1.238c-1.503-1.34-2.518-2.996-2.81-3.496-.293-.5-.031-.77.218-1.02.224-.223.5-.583.75-.875.25-.291.333-.499.5-.833.166-.333.083-.625-.042-.875s-1.0-2.41-1.375-3.3c-.365-.867-.736-.75-.999-.763l-.854-.015c-.292 0-.77.109-1.17.545-.4.437-1.528 1.493-1.528 3.642 0 2.148 1.564 4.222 1.78 4.514.217.291 3.078 4.701 7.458 6.593 1.042.45 1.855.719 2.489.921 1.047.333 1.999.286 2.752.173.84-.126 2.583-1.057 2.946-2.078.363-1.021.363-1.896.254-2.078-.108-.182-.416-.291-.666-.416z" />
  </svg>
);

export interface PaginaExportarWhatsappMpsProps {
  onVoltar: () => void;
  tipoModulo?: "MPS" | "PLNS" | "EMENDAS";
  mps?: MedidaProvisoria[];
  plns?: PLNRegistro[];
  anoExercicio?: number;
  onAbrirGerenciadorTelefones?: () => void;
  isAdministrador?: boolean;
}

export const PaginaExportarWhatsappMps: React.FC<PaginaExportarWhatsappMpsProps> = ({
  onVoltar,
  tipoModulo = "MPS",
  mps = [],
  plns = [],
  anoExercicio = 2026,
  onAbrirGerenciadorTelefones,
  isAdministrador = false,
}) => {
  const [copiado, setCopiado] = useState(false);
  const [contatos, setContatos] = useState<ContatoWhatsapp[]>([]);
  const [contatoSelecionadoId, setContatoSelecionadoId] = useState<string>("manual");
  const [telefoneManual, setTelefoneManual] = useState<string>("");
  const [incluirCabecalho, setIncluirCabecalho] = useState<boolean>(true);
  const [incluirEmentas, setIncluirEmentas] = useState<boolean>(false);
  const [erroTelefone, setErroTelefone] = useState<string | null>(null);
  const [textoEditado, setTextoEditado] = useState<string>("");

  const isPlnMode = tipoModulo === "PLNS" || (plns && plns.length > 0 && (!mps || mps.length === 0));

  // Carrega contatos
  useEffect(() => {
    setCopiado(false);
    setErroTelefone(null);
    listarContatosWhatsapp().then((lista) => {
      const ativos = lista.filter((c) => c.ativo);
      setContatos(ativos);
      if (ativos.length > 0) {
        setContatoSelecionadoId(ativos[0].id);
      } else {
        setContatoSelecionadoId("manual");
      }
    });
  }, []);

  // Gera o texto padrão baseado no módulo, incluindo/excluindo cabeçalho e ementas conforme seleção
  const textoPadraoGerado = useMemo(() => {
    if (isPlnMode) {
      return gerarTextoPlnsWhatsapp(plns, anoExercicio, {
        incluirCabecalho,
        incluirEmentas
      });
    }
    return gerarTextoMpsWhatsapp(mps, {
      incluirCabecalho,
      exercicio: anoExercicio,
      incluirEmentas
    });
  }, [isPlnMode, mps, plns, incluirCabecalho, incluirEmentas, anoExercicio]);

  // Atualiza o texto editável sempre que as opções de geração mudarem
  useEffect(() => {
    setTextoEditado(textoPadraoGerado);
  }, [textoPadraoGerado]);

  // Telefone resolvido para disparo
  const telefoneResolvido = useMemo(() => {
    if (contatoSelecionadoId === "manual") {
      return normalizarTelefoneWhatsapp(telefoneManual);
    }
    const contato = contatos.find((c) => c.id === contatoSelecionadoId);
    return contato ? contato.telefone : "";
  }, [contatoSelecionadoId, telefoneManual, contatos]);

  const handleCopiar = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoEditado);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = textoEditado;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch (err) {
      console.error("Falha ao copiar:", err);
    }
  };

  const handleDispararWhatsapp = () => {
    setErroTelefone(null);

    if (contatoSelecionadoId === "manual" && telefoneManual.trim().length > 0) {
      const digitos = limparDigitosTelefone(telefoneManual);
      if (digitos.length < 10) {
        setErroTelefone("Informe um número válido com DDD (mínimo 10 dígitos).");
        return;
      }
    }

    const textoCodificado = encodeURIComponent(textoEditado);
    let url = "";

    if (telefoneResolvido) {
      url = `https://api.whatsapp.com/send?phone=${telefoneResolvido}&text=${textoCodificado}`;
    } else {
      url = `https://api.whatsapp.com/send?text=${textoCodificado}`;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const totalItens = isPlnMode ? plns.length : mps.length;
  const rotuloItens = isPlnMode ? `${totalItens} PLN(s) selecionado(s)` : `${totalItens} MP(s) selecionada(s)`;
  const tituloPagina = isPlnMode 
    ? "Resumo de Projetos de Lei (PLN) para WhatsApp" 
    : "Resumo de Medidas Provisórias para WhatsApp";

  return (
    <div id="pagina-exportar-whatsapp-mps" className="w-full min-h-screen bg-slate-100 pb-16">
      {/* Faixa Superior Institucional com Botão Voltar */}
      <header className="bg-[#003366] text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={onVoltar}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0 flex items-center justify-center"
              title="Voltar ao módulo"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shadow-md shrink-0">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
                {tituloPagina}
              </h1>
              <p className="text-xs text-blue-100 truncate">
                {rotuloItens} · Exercício {anoExercicio}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={onVoltar}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              Voltar
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Card 1: Opções de Formatação (Checkboxes) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <FileText className="w-4 h-4 text-[#003366]" />
            <span>Opções da Mensagem</span>
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 hover:bg-slate-100 transition">
              <input
                type="checkbox"
                checked={incluirCabecalho}
                onChange={(e) => setIncluirCabecalho(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366] cursor-pointer"
              />
              <span>Incluir título no topo</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 hover:bg-slate-100 transition">
              <input
                type="checkbox"
                checked={incluirEmentas}
                onChange={(e) => setIncluirEmentas(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#003366] focus:ring-[#003366] cursor-pointer"
              />
              <span>Incluir ementas de cada {isPlnMode ? "PLN" : "MP"}</span>
            </label>
          </div>
        </div>

        {/* Card 2: Área do Texto da Mensagem */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#003366]" />
              <span>Texto da Mensagem</span>
            </h2>

            <button
              type="button"
              onClick={handleCopiar}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-xs cursor-pointer ${
                copiado
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-98"
              }`}
            >
              {copiado ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-600" />
                  <span>Copiar Texto</span>
                </>
              )}
            </button>
          </div>

          <textarea
            value={textoEditado}
            onChange={(e) => setTextoEditado(e.target.value)}
            rows={12}
            className="w-full font-mono text-xs sm:text-sm text-slate-800 bg-slate-50/50 border border-slate-300 rounded-xl p-3.5 sm:p-4 focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white shadow-inner leading-relaxed whitespace-pre-wrap"
            placeholder="Digite ou edite o texto a ser enviado..."
          />
        </div>

        {/* Card 3: Destinatário & Ação de Disparo */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-[#003366]" />
              <span>Destinatário para Envio</span>
            </h2>

            {onAbrirGerenciadorTelefones && (
              <button
                type="button"
                onClick={onAbrirGerenciadorTelefones}
                className="text-xs font-bold text-[#003366] hover:text-[#002244] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Cadastrar Telefones</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Seleção de Contatos Salvos */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Contato Cadastrado
              </label>
              <select
                value={contatoSelecionadoId}
                onChange={(e) => {
                  setContatoSelecionadoId(e.target.value);
                  setErroTelefone(null);
                }}
                className="w-full text-xs font-medium bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003366]"
              >
                {contatos.length > 0 && (
                  <optgroup label="Contatos do Administrador">
                    {contatos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} {c.setorNota ? `(${c.setorNota})` : ""} - {c.telefoneFormatado}
                      </option>
                    ))}
                  </optgroup>
                )}
                <option value="manual">Outro telefone / Digitar número</option>
                <option value="sem_numero">Sem número predefinido (Escolher no WhatsApp)</option>
              </select>
            </div>

            {/* Campo para Digitar Telefone Manual */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Número do Telefone com DDD
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  disabled={contatoSelecionadoId !== "manual"}
                  placeholder="(61) 98765-4321"
                  value={
                    contatoSelecionadoId === "manual"
                      ? telefoneManual
                      : contatoSelecionadoId === "sem_numero"
                      ? "Escolher contato no WhatsApp Web"
                      : contatos.find((c) => c.id === contatoSelecionadoId)?.telefoneFormatado || ""
                  }
                  onChange={(e) => {
                    setTelefoneManual(formatarTelefoneVisual(e.target.value));
                    setErroTelefone(null);
                  }}
                  className={`w-full text-xs font-medium pl-9 pr-3 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366] ${
                    contatoSelecionadoId !== "manual"
                      ? "bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                      : "bg-white text-slate-800 border-slate-300"
                  }`}
                />
              </div>
            </div>
          </div>

          {erroTelefone && (
            <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{erroTelefone}</span>
            </div>
          )}

          {/* Botões de Ação */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onVoltar}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition shadow-xs cursor-pointer"
            >
              Voltar ao Módulo
            </button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleCopiar}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 transition shadow-xs cursor-pointer"
              >
                {copiado ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
                <span>{copiado ? "Copiado!" : "Copiar Texto"}</span>
              </button>



              <button
                type="button"
                onClick={handleDispararWhatsapp}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebd5a] active:bg-[#128C7E] text-white text-xs font-bold transition shadow-md hover:shadow-lg active:scale-98 cursor-pointer"
              >
                <WhatsappIcon className="w-4 h-4 text-white" />
                <span>Enviar</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
