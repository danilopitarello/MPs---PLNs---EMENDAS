import React, { useState, useEffect, useMemo } from "react";
import { 
  X, 
  Users, 
  Trash2, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  ShieldCheck, 
  ShieldAlert, 
  Shield, 
  Search,
  UserCheck,
  UserMinus,
  RefreshCw,
  Clock
} from "lucide-react";
import { UsuarioGoogle, isUsuarioMaster } from "../utils/googleAuthUtils";
import { db } from "../lib/firebase";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import {
  sincronizarUsuariosCadastradosGlobal,
  persistirUsuarioNoProvedorELocal,
  removerUsuarioDoProvedorELocal,
  obterUsuariosBackupLocal
} from "../services/persistenciaGlobalService";

interface UsuarioCadastrado {
  id: string;
  email: string;
  nome: string;
  nivelAcesso: "usuario" | "administrador" | "master";
  criadoEm: string;
  criadoPor: string;
  status: "ativo" | "inativo";
  origem: "google" | "cadastro";
  fotoUrl?: string;
  ultimoAcessoEm?: string;
}

interface ModalGestaoUsuariosProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioAtual: UsuarioGoogle | null;
}

export const ModalGestaoUsuarios: React.FC<ModalGestaoUsuariosProps> = ({
  aberto,
  onFechar,
  usuarioAtual
}) => {
  const isMaster = isUsuarioMaster(usuarioAtual);
  const [usuarios, setUsuarios] = useState<UsuarioCadastrado[]>(() => obterUsuariosBackupLocal());
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);

  // Filtro de busca na tabela
  const [termoBusca, setTermoBusca] = useState("");

  // Campos do formulário exclusivo para NOVO ADMINISTRADOR
  const [emailAdminNovo, setEmailAdminNovo] = useState("");
  const [nomeAdminNovo, setNomeAdminNovo] = useState("");

  const carregarUsuarios = async () => {
    if (!usuarioAtual?.email) return;
    setCarregando(true);
    setMensagemErro(null);
    try {
      // 1. Sincroniza bidirecionalmente Firestore + localStorage + Servidor antes de listar
      const sincronizados = await sincronizarUsuariosCadastradosGlobal();
      if (sincronizados.length > 0) {
        setUsuarios(sincronizados);
      }

      const resp = await fetch(`/api/admin/usuarios?solicitanteEmail=${encodeURIComponent(usuarioAtual.email)}`, {
        headers: {
          "x-usuario-email": usuarioAtual.email
        }
      });
      const data = await resp.json();
      if (data.sucesso && Array.isArray(data.usuarios)) {
        setUsuarios(data.usuarios);
      } else if (sincronizados.length === 0) {
        setMensagemErro(data.erro || "Falha ao carregar lista de usuários.");
      }
    } catch (err: any) {
      const fallback = obterUsuariosBackupLocal();
      if (fallback.length > 0) {
        setUsuarios(fallback);
      } else {
        setMensagemErro(err.message || "Erro ao conectar com o servidor.");
      }
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (aberto) {
      carregarUsuarios();
      setMensagemSucesso(null);
      setMensagemErro(null);
      setEmailAdminNovo("");
      setNomeAdminNovo("");
      setTermoBusca("");
    }
  }, [aberto, usuarioAtual?.email]);

  // Cadastro exclusivo de Administrador com e-mail do Google (@gmail.com)
  const handleCadastrarAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailLimpo = emailAdminNovo.trim().toLowerCase();

    if (!emailLimpo) {
      setMensagemErro("Informe o e-mail Google do administrador.");
      return;
    }

    if (!emailLimpo.endsWith("@gmail.com")) {
      setMensagemErro("O e-mail do administrador deve ser obrigatoriamente do Google (@gmail.com).");
      return;
    }

    setSalvando(true);
    setMensagemErro(null);
    setMensagemSucesso(null);

    try {
      const resp = await fetch("/api/admin/usuarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-usuario-email": usuarioAtual?.email || ""
        },
        body: JSON.stringify({
          email: emailLimpo,
          nome: nomeAdminNovo.trim() || undefined,
          nivelAcesso: "administrador",
          solicitanteEmail: usuarioAtual?.email
        })
      });

      const data = await resp.json();
      if (resp.ok && data.sucesso) {
        await persistirUsuarioNoProvedorELocal(data.usuario);
        setMensagemSucesso(`Administrador ${data.usuario.email} registrado com sucesso!`);
        setEmailAdminNovo("");
        setNomeAdminNovo("");
        carregarUsuarios();

        // Sincroniza também no Cloud Firestore
        try {
          const userId = data.usuario.id || `usr_${Date.now()}`;
          await setDoc(doc(db, "users", userId), {
            uid: userId,
            email: data.usuario.email,
            nome: data.usuario.nome || data.usuario.email.split("@")[0],
            role: "administrador",
            criadoPor: usuarioAtual?.email || "administrador",
            criadoEm: new Date().toISOString(),
            ativo: true
          }, { merge: true });

          await setDoc(doc(db, "admins", userId), {
            email: data.usuario.email,
            atribuidoEm: new Date().toISOString()
          }, { merge: true });
        } catch (fErr) {
          console.warn("Aviso ao sincronizar administrador no Firestore:", fErr);
        }
      } else {
        setMensagemErro(data.erro || "Erro ao cadastrar novo administrador.");
      }
    } catch (err: any) {
      setMensagemErro(err.message || "Erro na comunicação com o servidor.");
    } finally {
      setSalvando(false);
    }
  };

  // Promoção de usuário comum para Administrador
  const handlePromoverAdmin = async (u: UsuarioCadastrado) => {
    if (!u.email.toLowerCase().endsWith("@gmail.com")) {
      setMensagemErro(`O usuário ${u.email} não possui conta @gmail.com. Somente contas Google @gmail.com podem ser administradoras.`);
      return;
    }

    if (!window.confirm(`Deseja promover o usuário "${u.nome || u.email}" a Administrador do sistema?`)) {
      return;
    }

    setSalvando(true);
    setMensagemErro(null);
    setMensagemSucesso(null);

    try {
      const resp = await fetch(`/api/admin/usuarios/${encodeURIComponent(u.id)}/nivel`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-usuario-email": usuarioAtual?.email || ""
        },
        body: JSON.stringify({
          novoNivel: "administrador",
          solicitanteEmail: usuarioAtual?.email
        })
      });

      const data = await resp.json();
      if (resp.ok && data.sucesso) {
        await persistirUsuarioNoProvedorELocal({
          ...u,
          nivelAcesso: "administrador"
        });
        setMensagemSucesso(`Usuário ${u.email} promovido a Administrador com sucesso!`);
        carregarUsuarios();

        // Sincroniza Firestore
        try {
          await setDoc(doc(db, "users", u.id), { role: "administrador" }, { merge: true });
          await setDoc(doc(db, "admins", u.id), {
            email: u.email,
            atribuidoEm: new Date().toISOString()
          }, { merge: true });
        } catch (fErr) {
          console.warn("Aviso ao sincronizar no Firestore:", fErr);
        }
      } else {
        setMensagemErro(data.erro || "Falha ao promover usuário.");
      }
    } catch (err: any) {
      setMensagemErro(err.message || "Erro na comunicação com o servidor.");
    } finally {
      setSalvando(false);
    }
  };

  // Revogação de privilégio administrativo para usuário comum
  const handleRevogarAdmin = async (u: UsuarioCadastrado) => {
    if (!window.confirm(`Deseja revogar o perfil de Administrador de "${u.nome || u.email}" para Usuário padrão?`)) {
      return;
    }

    setSalvando(true);
    setMensagemErro(null);
    setMensagemSucesso(null);

    try {
      const resp = await fetch(`/api/admin/usuarios/${encodeURIComponent(u.id)}/nivel`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-usuario-email": usuarioAtual?.email || ""
        },
        body: JSON.stringify({
          novoNivel: "usuario",
          solicitanteEmail: usuarioAtual?.email
        })
      });

      const data = await resp.json();
      if (resp.ok && data.sucesso) {
        await persistirUsuarioNoProvedorELocal({
          ...u,
          nivelAcesso: "usuario"
        });
        setMensagemSucesso(`Privilégio de Administrador revogado para ${u.email}. Perfil agora é Usuário.`);
        carregarUsuarios();

        // Remove do Firestore /admins
        try {
          await setDoc(doc(db, "users", u.id), { role: "usuario" }, { merge: true });
          await deleteDoc(doc(db, "admins", u.id));
        } catch (fErr) {
          console.warn("Aviso ao remover admin no Firestore:", fErr);
        }
      } else {
        setMensagemErro(data.erro || "Falha ao revogar administrador.");
      }
    } catch (err: any) {
      setMensagemErro(err.message || "Erro na comunicação com o servidor.");
    } finally {
      setSalvando(false);
    }
  };

  // Exclusão de registro
  const handleExcluir = async (id: string, email: string) => {
    if (!window.confirm(`Tem certeza de que deseja remover o usuário ${email}?`)) {
      return;
    }

    try {
      await removerUsuarioDoProvedorELocal(id, email);
      const resp = await fetch(`/api/admin/usuarios/${encodeURIComponent(id)}?solicitanteEmail=${encodeURIComponent(usuarioAtual?.email || "")}`, {
        method: "DELETE",
        headers: {
          "x-usuario-email": usuarioAtual?.email || ""
        }
      });
      const data = await resp.json();
      if (data.sucesso) {
        setMensagemSucesso(`Usuário ${email} removido com sucesso.`);
        carregarUsuarios();

        try {
          await deleteDoc(doc(db, "users", id));
          await deleteDoc(doc(db, "admins", id));
        } catch (fErr) {
          console.warn("Aviso ao remover do Firestore:", fErr);
        }
      } else {
        setMensagemErro(data.erro || "Falha ao remover usuário.");
      }
    } catch (err: any) {
      setMensagemErro(err.message || "Erro ao remover usuário.");
    }
  };

  // Usuários filtrados pela busca
  const usuariosFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    if (!termo) return usuarios;
    return usuarios.filter(u => 
      u.email.toLowerCase().includes(termo) ||
      (u.nome && u.nome.toLowerCase().includes(termo))
    );
  }, [usuarios, termoBusca]);

  // Contadores
  const totalGoogle = usuarios.filter(u => u.origem === "google").length;
  const totalAdmins = usuarios.filter(u => u.nivelAcesso === "administrador" || u.nivelAcesso === "master").length;

  if (!aberto) return null;

  return (
    <div 
      id="modal-gestao-usuarios-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div
        id="modal-gestao-usuarios-card"
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="py-3 px-4 sm:px-6 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center shadow-inner">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base tracking-tight text-white">
                Usuários
              </h3>
              <p className="text-[11px] text-blue-200 font-normal">
                Acessos com login do Google e gestão de administradores
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-gestao-usuarios"
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo com Scroll */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-5">
          {/* Alertas de Retorno */}
          {mensagemSucesso && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{mensagemSucesso}</span>
            </div>
          )}

          {mensagemErro && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-900" />
              <span>{mensagemErro}</span>
            </div>
          )}

          {/* Seção 1: Cadastro Exclusivo de Administrador (Obrigatório @gmail.com) */}
          <div className="p-4 sm:p-5 rounded-xl bg-blue-50/50 border border-blue-200/80 shadow-2xs">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#003366]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#003366]">
                  Adicionar Novo Administrador
                </h4>
              </div>
              <span className="text-[10px] font-semibold text-blue-900 bg-blue-100/80 px-2 py-0.5 rounded-md">
                E-mail do Google (@gmail.com) obrigatório
              </span>
            </div>

            <form onSubmit={handleCadastrarAdmin} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              {/* E-mail Google do Administrador */}
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  E-mail Google (@gmail.com) <span className="text-red-900">*</span>
                </label>
                <div className="relative">
                  <input
                    id="input-novo-admin-email"
                    type="email"
                    required
                    placeholder="nome@gmail.com"
                    value={emailAdminNovo}
                    onChange={(e) => setEmailAdminNovo(e.target.value.toLowerCase())}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003366] bg-white font-mono"
                  />
                </div>
              </div>

              {/* Nome do Administrador (Opcional) */}
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Nome (Opcional)
                </label>
                <input
                  id="input-novo-admin-nome"
                  type="text"
                  placeholder="Nome completo"
                  value={nomeAdminNovo}
                  onChange={(e) => setNomeAdminNovo(e.target.value)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003366] bg-white"
                />
              </div>

              {/* Botão de Envio */}
              <div className="sm:col-span-3">
                <button
                  id="btn-cadastrar-novo-admin"
                  type="submit"
                  disabled={salvando || !emailAdminNovo.trim().endsWith("@gmail.com")}
                  className="w-full py-2 px-3 rounded-lg bg-[#003366] hover:bg-[#002244] text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {salvando ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Adicionar Admin</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Seção 2: Tabela de Usuários que entraram via Google */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Usuários Registrados ({usuarios.length})
                </h4>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 ml-2">
                  <span>·</span>
                  <span><strong>{totalGoogle}</strong> via Google SSO</span>
                  <span>·</span>
                  <span><strong>{totalAdmins}</strong> administradores</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Campo de Busca Rápida */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={termoBusca}
                    onChange={(e) => setTermoBusca(e.target.value)}
                    placeholder="Filtrar usuário..."
                    className="py-1.5 pl-8 pr-3 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003366] w-44 sm:w-56"
                  />
                </div>

                {/* Botão Atualizar */}
                <button
                  onClick={carregarUsuarios}
                  disabled={carregando}
                  className="p-1.5 rounded-lg border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
                  title="Atualizar lista de usuários"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${carregando ? "animate-spin text-[#003366]" : ""}`} />
                </button>
              </div>
            </div>

            {carregando ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#003366]" />
                <span className="text-xs font-medium">Carregando usuários registrados...</span>
              </div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                {termoBusca ? "Nenhum usuário corresponde ao filtro pesquisado." : "Nenhum acesso registrado no momento."}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100/80 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Usuário</th>
                        <th className="py-2.5 px-3">E-mail</th>
                        <th className="py-2.5 px-3">Origem</th>
                        <th className="py-2.5 px-3">Último Acesso</th>
                        <th className="py-2.5 px-3">Nível de Acesso</th>
                        <th className="py-2.5 px-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-normal">
                      {usuariosFiltrados.map((u) => {
                        const isDanilo = u.email.toLowerCase() === "danilopitarello@gmail.com" || u.email.toLowerCase() === "danilo.pitarello@senado.leg.br";
                        const ehAdmin = u.nivelAcesso === "administrador" || u.nivelAcesso === "master" || isDanilo;
                        const podePromover = isMaster && !ehAdmin && u.email.toLowerCase().endsWith("@gmail.com");
                        const podeRevogar = isMaster && ehAdmin && !isDanilo;

                        // Formatação de data do último acesso
                        let dataFormatada = "—";
                        if (u.ultimoAcessoEm || u.criadoEm) {
                          try {
                            const d = new Date(u.ultimoAcessoEm || u.criadoEm);
                            dataFormatada = d.toLocaleDateString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit"
                            });
                          } catch {
                            dataFormatada = u.ultimoAcessoEm || u.criadoEm;
                          }
                        }

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/80 transition">
                            {/* Avatar + Nome */}
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                {u.fotoUrl ? (
                                  <img 
                                    src={u.fotoUrl} 
                                    alt={u.nome} 
                                    referrerPolicy="no-referrer"
                                    className="w-7 h-7 rounded-full object-cover border border-slate-200 shadow-2xs shrink-0" 
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-[#003366] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                                    {(u.nome || u.email).slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-900 leading-tight">
                                    {u.nome || u.email.split("@")[0]}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* E-mail */}
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                              {u.email}
                            </td>

                            {/* Origem */}
                            <td className="py-2.5 px-3">
                              {u.origem === "google" ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700">
                                  <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                                  </svg>
                                  Google SSO
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-500">
                                  Cadastro Manual
                                </span>
                              )}
                            </td>

                            {/* Último Acesso */}
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] text-slate-600">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{dataFormatada}</span>
                              </div>
                            </td>

                            {/* Nível de Acesso */}
                            <td className="py-2.5 px-3">
                              {isDanilo || u.nivelAcesso === "master" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  <ShieldAlert className="w-3 h-3 text-amber-700" />
                                  Administrador
                                </span>
                              ) : u.nivelAcesso === "administrador" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                  <ShieldCheck className="w-3 h-3 text-blue-600" />
                                  Administrador
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                  Usuário (Padrão)
                                </span>
                              )}
                            </td>

                            {/* Ações */}
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Ação de Promover a Administrador */}
                                {podePromover && (
                                  <button
                                    onClick={() => handlePromoverAdmin(u)}
                                    disabled={salvando}
                                    className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-[#003366] text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                    title="Promover usuário a Administrador"
                                  >
                                    <ShieldCheck className="w-3 h-3 text-[#003366]" />
                                    <span>Promover a Admin</span>
                                  </button>
                                )}

                                {/* Ação de Revogar Administrador */}
                                {podeRevogar && (
                                  <button
                                    onClick={() => handleRevogarAdmin(u)}
                                    disabled={salvando}
                                    className="px-2 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                    title="Revogar perfil de Administrador para Usuário"
                                  >
                                    <UserMinus className="w-3 h-3 text-amber-700" />
                                    <span>Revogar Admin</span>
                                  </button>
                                )}

                                {/* Excluir usuário */}
                                {isDanilo ? (
                                  <span className="text-[10px] text-slate-400 italic">Inalterável</span>
                                ) : (u.nivelAcesso === "administrador" || u.nivelAcesso === "master") && !isMaster ? (
                                  <span className="text-[10px] text-slate-400 italic">Protegido</span>
                                ) : (
                                  <button
                                    id={`btn-excluir-usuario-${u.id}`}
                                    onClick={() => handleExcluir(u.id, u.email)}
                                    className="p-1 rounded text-red-900 hover:bg-red-50 hover:text-red-950 transition cursor-pointer"
                                    title="Excluir registro"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Rodapé */}
        <div className="py-2.5 px-4 sm:px-6 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>
            Conectado como <strong className="text-slate-800">{usuarioAtual?.email}</strong> (Administrador)
          </span>
          <button
            onClick={onFechar}
            className="py-1.5 px-4 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
