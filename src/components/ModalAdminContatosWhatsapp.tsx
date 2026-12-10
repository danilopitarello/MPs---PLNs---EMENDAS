import React, { useState, useEffect } from "react";
import { 
  X, 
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
  MessageSquare
} from "lucide-react";
import { ContatoWhatsapp } from "../types/whatsapp";
import { 
  formatarTelefoneVisual, 
  limparDigitosTelefone, 
  normalizarTelefoneWhatsapp 
} from "../utils/whatsappFormatter";
import { 
  listarContatosWhatsapp, 
  salvarContatoWhatsapp, 
  excluirContatoWhatsapp, 
  alternarStatusContatoWhatsapp 
} from "../services/whatsappService";

interface ModalAdminContatosWhatsappProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioEmail?: string;
}

export const ModalAdminContatosWhatsapp: React.FC<ModalAdminContatosWhatsappProps> = ({
  aberto,
  onFechar,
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

  const carregarContatos = async () => {
    const lista = await listarContatosWhatsapp();
    setContatos(lista);
  };

  useEffect(() => {
    if (aberto) {
      carregarContatos();
      limparFormulario();
      setMensagemSucesso(null);
      setErroForm(null);
    }
  }, [aberto]);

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

      setTimeout(() => setMensagemSucesso(null), 3000);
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
      setTimeout(() => setMensagemSucesso(null), 2500);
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
      c.telefoneFormatado.includes(termo)
    );
  });

  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-admin-whatsapp-titulo"
      >
        {/* Cabeçalho Institucional */}
        <div className="bg-[#003366] text-white px-6 py-4 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shadow-md">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-900/80 text-blue-200 border border-blue-700/50">
                  Administrador
                </span>
                <h2 id="modal-admin-whatsapp-titulo" className="text-base font-bold text-white tracking-tight">
                  Cadastro de Telefones para WhatsApp
                </h2>
              </div>
              <p className="text-xs text-blue-100 mt-0.5">
                Gerencie a agenda institucional de destinatários para disparo de relatórios e resumos de MPs
              </p>
            </div>
          </div>
          <button
            onClick={onFechar}
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback de Sucesso */}
        {mensagemSucesso && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{mensagemSucesso}</span>
          </div>
        )}

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Coluna 1: Formulário de Cadastro / Edição */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  {modoEdicao ? <Edit2 className="w-4 h-4 text-[#003366]" /> : <Plus className="w-4 h-4 text-[#003366]" />}
                  {modoEdicao ? "Editar Contato" : "Novo Contato WhatsApp"}
                </h3>
                {modoEdicao && (
                  <button
                    type="button"
                    onClick={limparFormulario}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 hover:underline cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <form onSubmit={handleSalvar} className="space-y-3.5">
                {/* Campo 1: Nome do Destinatário */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome do Destinatário <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Senador Humberto Costa / Assessor João"
                      value={formNome}
                      onChange={(e) => setFormNome(e.target.value)}
                      className="w-full text-xs font-medium pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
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
                      <Phone className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="(61) 98765-4321"
                      value={formTelefone}
                      onChange={(e) => setFormTelefone(formatarTelefoneVisual(e.target.value))}
                      className="w-full text-xs font-medium pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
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
                      <Building2 className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      placeholder="Ex: Gabinete Liderança PT / Consultoria de Orçamento"
                      value={formSetorNota}
                      onChange={(e) => setFormSetorNota(e.target.value)}
                      className="w-full text-xs font-medium pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </div>
                </div>

                {/* Campo 4: Status Ativo/Inativo */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-slate-700">Status do Contato:</span>
                  <button
                    type="button"
                    onClick={() => setFormAtivo(!formAtivo)}
                    className="flex items-center gap-1.5 text-xs font-bold transition cursor-pointer select-none"
                  >
                    {formAtivo ? (
                      <>
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                        <span className="text-emerald-700">Ativo para envio</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                        <span className="text-slate-500">Inativo</span>
                      </>
                    )}
                  </button>
                </div>

                {erroForm && (
                  <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 mt-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{erroForm}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={salvando}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#003366] hover:bg-[#002244] text-white text-xs font-bold transition shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{salvando ? "Salvando..." : modoEdicao ? "Atualizar Contato" : "Cadastrar Contato"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Coluna 2: Lista dos Telefones Cadastrados */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div className="space-y-3">
              {/* Barra de Pesquisa */}
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    placeholder="Pesquisar por nome, setor ou telefone..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className="w-full text-xs font-medium pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003366] shadow-xs"
                  />
                </div>
                <span className="text-xs font-bold text-slate-500 whitespace-nowrap">
                  {contatosFiltrados.length} contato(s)
                </span>
              </div>

              {/* Tabela / Lista de Contatos */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs max-h-[360px] overflow-y-auto">
                {contatosFiltrados.length === 0 ? (
                  <div className="p-8 text-center">
                    <Phone className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600">Nenhum telefone encontrado</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {busca ? "Tente buscar com outro termo." : "Cadastre o primeiro telefone usando o formulário ao lado."}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {contatosFiltrados.map((contato) => (
                      <div
                        key={contato.id}
                        className={`p-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition ${
                          !contato.ativo ? "opacity-60 bg-slate-50/50" : ""
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {contato.nome}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                contato.ativo
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {contato.ativo ? "Ativo" : "Inativo"}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                            <span className="font-mono font-bold text-slate-700">
                              {contato.telefoneFormatado || formatarTelefoneVisual(contato.telefone)}
                            </span>
                            {contato.setorNota && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="truncate">{contato.setorNota}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Ações */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAlternarStatus(contato.id, contato.ativo)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                            title={contato.ativo ? "Desativar contato" : "Ativar contato"}
                          >
                            {contato.ativo ? (
                              <ToggleRight className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-4 h-4 text-slate-400" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleIniciarEdicao(contato)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#003366] hover:bg-blue-50 transition cursor-pointer"
                            title="Editar contato"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExcluir(contato.id, contato.nome)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Excluir contato"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="bg-slate-100 px-6 py-3.5 flex items-center justify-between border-t border-slate-200">
          <span className="text-xs text-slate-500">
            Total de {contatos.length} contato(s) cadastrado(s)
          </span>
          <button
            type="button"
            onClick={onFechar}
            className="px-5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition shadow-xs cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
