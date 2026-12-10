import React, { useState, useEffect } from "react";
import { 
  ArrowLeft,
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Phone, 
  User, 
  Building2, 
  CheckCircle2, 
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Save,
  MessageSquare,
  RefreshCw
} from "lucide-react";
import { ContatoWhatsapp } from "../types/whatsapp";
import { 
  formatarTelefoneVisual, 
  limparDigitosTelefone 
} from "../utils/whatsappFormatter";
import { 
  listarContatosWhatsapp, 
  salvarContatoWhatsapp, 
  excluirContatoWhatsapp, 
  alternarStatusContatoWhatsapp 
} from "../services/whatsappService";

interface PaginaGestaoTelefonesWhatsappProps {
  onVoltar: () => void;
  usuarioEmail?: string;
}

export const PaginaGestaoTelefonesWhatsapp: React.FC<PaginaGestaoTelefonesWhatsappProps> = ({
  onVoltar,
  usuarioEmail = "",
}) => {
  const [contatos, setContatos] = useState<ContatoWhatsapp[]>([]);
  const [busca, setBusca] = useState<string>("");
  const [modoEdicao, setModoEdicao] = useState<boolean>(false);
  const [contatoEditandoId, setContatoEditandoId] = useState<string | null>(null);

  // Campos do formulário
  const [formNome, setFormNome] = useState<string>("");
  const [formTelefone, setFormTelefone] = useState<string>("");
  const [formSetorNota, setFormSetorNota] = useState<string>("");
  const [formAtivo, setFormAtivo] = useState<boolean>(true);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<boolean>(false);
  const [carregando, setCarregando] = useState<boolean>(true);

  const carregarContatos = async () => {
    setCarregando(true);
    try {
      const lista = await listarContatosWhatsapp();
      setContatos(lista);
    } catch (err) {
      console.error("[PaginaGestaoTelefones] Erro ao carregar contatos:", err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarContatos();
  }, []);

  const limparFormulario = () => {
    setModoEdicao(false);
    setContatoEditandoId(null);
    setFormNome("");
    setFormTelefone("");
    setFormSetorNota("");
    setFormAtivo(true);
    setErroForm(null);
  };

  const handleIniciarEdicao = (contato: ContatoWhatsapp) => {
    setModoEdicao(true);
    setContatoEditandoId(contato.id);
    setFormNome(contato.nome);
    setFormTelefone(contato.telefoneFormatado || formatarTelefoneVisual(contato.telefone));
    setFormSetorNota(contato.setorNota || "");
    setFormAtivo(contato.ativo);
    setErroForm(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroForm(null);

    if (!formNome.trim()) {
      setErroForm("O nome do destinatário é obrigatório.");
      return;
    }

    const digitos = limparDigitosTelefone(formTelefone);
    if (digitos.length < 10) {
      setErroForm("Informe um telefone válido com DDD (mínimo 10 dígitos).");
      return;
    }

    setSalvando(true);
    try {
      await salvarContatoWhatsapp({
        id: contatoEditandoId || undefined,
        nome: formNome,
        telefone: formTelefone,
        setorNota: formSetorNota,
        ativo: formAtivo,
        criadoPor: usuarioEmail,
      });

      setMensagemSucesso(
        modoEdicao
          ? "Contato atualizado com sucesso!"
          : "Novo contato cadastrado com sucesso!"
      );
      limparFormulario();
      await carregarContatos();

      setTimeout(() => setMensagemSucesso(null), 3500);
    } catch (err) {
      console.error("Erro ao salvar contato:", err);
      setErroForm("Ocorreu um erro ao salvar o contato. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = async (id: string, nome: string) => {
    if (window.confirm(`Deseja realmente remover o contato "${nome}"?`)) {
      await excluirContatoWhatsapp(id);
      if (contatoEditandoId === id) {
        limparFormulario();
      }
      await carregarContatos();
      setMensagemSucesso("Contato removido com sucesso.");
      setTimeout(() => setMensagemSucesso(null), 3000);
    }
  };

  const handleAlternarStatus = async (id: string, statusAtual: boolean) => {
    await alternarStatusContatoWhatsapp(id, !statusAtual);
    await carregarContatos();
  };

  const contatosFiltrados = contatos.filter((c) => {
    const termo = busca.toLowerCase();
    return (
      c.nome.toLowerCase().includes(termo) ||
      (c.setorNota && c.setorNota.toLowerCase().includes(termo)) ||
      c.telefone.includes(termo) ||
      (c.telefoneFormatado && c.telefoneFormatado.includes(termo))
    );
  });

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 pb-16">
      {/* Cabeçalho Institucional de Página Cheia */}
      <div className="bg-gradient-to-r from-[#003366] via-[#002b55] to-[#001f3f] rounded-2xl shadow-xl border border-blue-900/40 text-white p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onVoltar}
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition border border-white/20 shadow-xs cursor-pointer shrink-0"
            title="Voltar ao painel principal"
          >
            <ArrowLeft className="w-5 h-5 text-amber-300" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-900/80 text-blue-200 border border-blue-700/50">
                ADMINISTRADOR
              </span>
              <h1 className="text-lg sm:text-xl md:text-2xl font-black text-white tracking-tight">
                Cadastro de Telefones para WhatsApp
              </h1>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Gerencie a agenda institucional de destinatários para envio de resumos de MPs, PLNs e Emendas
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onVoltar}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 transition cursor-pointer shadow-xs self-start md:self-auto flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4 text-amber-300" />
          <span>Voltar ao Painel</span>
        </button>
      </div>

      {/* Feedback de Sucesso */}
      {mensagemSucesso && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
            <span>{mensagemSucesso}</span>
          </div>
          <button onClick={() => setMensagemSucesso(null)} className="text-emerald-700 hover:text-emerald-950 font-bold">
            ✕
          </button>
        </div>
      )}

      {/* Layout de 2 colunas responsivo em tela cheia */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna 1: Formulário de Cadastro / Edição */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              {modoEdicao ? <Edit2 className="w-4.5 h-4.5 text-[#003366]" /> : <Plus className="w-4.5 h-4.5 text-[#003366]" />}
              <span>{modoEdicao ? "Editar Contato" : "Novo Contato WhatsApp"}</span>
            </h2>
            {modoEdicao && (
              <button
                type="button"
                onClick={limparFormulario}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
              >
                Cancelar edição
              </button>
            )}
          </div>

          <form onSubmit={handleSalvar} className="space-y-4">
            {/* Campo 1: Nome do Destinatário */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nome do Destinatário <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ex: Senador Humberto Costa / Assessor João"
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  className="w-full text-xs font-medium pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>
            </div>

            {/* Campo 2: Telefone com DDD */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Telefone com DDD <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="(61) 98765-4321"
                  value={formTelefone}
                  onChange={(e) => setFormTelefone(formatarTelefoneVisual(e.target.value))}
                  className="w-full text-xs font-medium pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1">
                Formato com DDD e 9 dígitos (ex: Brasília 61)
              </p>
            </div>

            {/* Campo 3: Setor ou Nota */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Setor ou Nota
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Building2 className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Ex: Gabinete Liderança PT / Consultoria de Orçamento"
                  value={formSetorNota}
                  onChange={(e) => setFormSetorNota(e.target.value)}
                  className="w-full text-xs font-medium pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366]"
                />
              </div>
            </div>

            {/* Campo 4: Status do Contato */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-bold text-slate-700">Status do Contato:</span>
              <button
                type="button"
                onClick={() => setFormAtivo(!formAtivo)}
                className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              >
                {formAtivo ? (
                  <>
                    <ToggleRight className="w-6 h-6 text-emerald-600" />
                    <span className="text-emerald-700">Ativo para envio</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-6 h-6 text-slate-400" />
                    <span className="text-slate-500">Inativo</span>
                  </>
                )}
              </button>
            </div>

            {erroForm && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{erroForm}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={salvando}
                className="w-full py-2.5 bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {salvando ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{modoEdicao ? "Atualizar Contato" : "Cadastrar Contato"}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Coluna 2: Lista de Contatos Cadastrados */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            {/* Campo de Pesquisa */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Pesquisar por nome, setor ou telefone..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full text-xs font-medium pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366]"
              />
            </div>
            <span className="text-xs font-bold text-slate-500 whitespace-nowrap self-end sm:self-center">
              {contatosFiltrados.length} contato(s)
            </span>
          </div>

          {/* Lista de Contatos */}
          {carregando ? (
            <div className="text-center py-12 text-slate-500 space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin text-[#003366] mx-auto" />
              <p className="text-xs font-semibold">Carregando contatos salvos...</p>
            </div>
          ) : contatosFiltrados.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-700">Nenhum contato cadastrado</p>
              <p className="text-[11px] text-slate-400">
                Preencha o formulário ao lado para incluir novos destinatários.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {contatosFiltrados.map((contato) => (
                <div
                  key={contato.id}
                  className={`p-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${
                    contato.id === contatoEditandoId
                      ? "bg-blue-50 border-[#003366] ring-1 ring-[#003366]"
                      : contato.ativo
                      ? "bg-slate-50/80 hover:bg-slate-100/70 border-slate-200"
                      : "bg-slate-100/50 border-slate-200 opacity-60"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-xs text-slate-900 truncate">
                        {contato.nome}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.2 rounded uppercase ${
                          contato.ativo
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {contato.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </div>

                    <div className="text-xs font-mono font-bold text-[#003366]">
                      {contato.telefoneFormatado || formatarTelefoneVisual(contato.telefone)}
                    </div>

                    {contato.setorNota && (
                      <div className="text-[11px] text-slate-500 truncate">
                        {contato.setorNota}
                      </div>
                    )}
                  </div>

                  {/* Ações Rápidas */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAlternarStatus(contato.id, contato.ativo)}
                      className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                      title={contato.ativo ? "Desativar contato" : "Ativar contato"}
                    >
                      {contato.ativo ? (
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleIniciarEdicao(contato)}
                      className="p-1.5 rounded-lg hover:bg-blue-100 text-[#003366] transition cursor-pointer"
                      title="Editar contato"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExcluir(contato.id, contato.nome)}
                      className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                      title="Excluir contato"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
