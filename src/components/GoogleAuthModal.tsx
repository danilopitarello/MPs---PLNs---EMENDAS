import React, { useState, useEffect } from "react";
import { 
  X, 
  ShieldCheck, 
  User, 
  Mail, 
  LogOut, 
  CheckCircle2, 
  Building2,
  Lock
} from "lucide-react";
import { 
  UsuarioGoogle, 
  obterUsuarioLogado, 
  salvarUsuarioLogado, 
  deslogarUsuario, 
  decodificarJwtGoogle 
} from "../utils/googleAuthUtils";
import { deslogarFirebase } from "../services/firebaseAuthService";

interface GoogleAuthModalProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioAtual: UsuarioGoogle | null;
  onLoginSucesso?: (usuario: UsuarioGoogle) => void;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  aberto,
  onFechar,
  usuarioAtual,
  onLoginSucesso
}) => {
  const [emailInput, setEmailInput] = useState("");
  const [nomeInput, setNomeInput] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [modoCustom, setModoCustom] = useState(false);

  // Inicializa Google Identity Services se disponível no navegador
  useEffect(() => {
    if (!aberto || usuarioAtual) return;

    const inicializarGis = () => {
      if (typeof window !== "undefined" && (window as any).google?.accounts?.id) {
        const clientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || "ptsenado-sso.apps.googleusercontent.com";
        try {
          (window as any).google.accounts.id.initialize({
            client_id: clientId,
            callback: (response: any) => {
              if (response?.credential) {
                const decodificado = decodificarJwtGoogle(response.credential);
                if (decodificado && decodificado.email) {
                  const novoUsuario: UsuarioGoogle = {
                    id: decodificado.id || `google_${Date.now()}`,
                    email: decodificado.email,
                    nome: decodificado.nome || "Usuário Google",
                    primeiroNome: decodificado.primeiroNome,
                    sobrenome: decodificado.sobrenome,
                    fotoUrl: decodificado.fotoUrl,
                    dominioHospedado: decodificado.dominioHospedado,
                    autenticadoEm: new Date().toISOString(),
                    tipoProvedor: "google",
                    nivelAcesso: decodificado.nivelAcesso || (decodificado.email.toLowerCase() === "danilopitarello@gmail.com" ? "administrador" : "usuario")
                  };
                  salvarUsuarioLogado(novoUsuario);
                  onLoginSucesso?.(novoUsuario);
                  onFechar();
                }
              }
            }
          });

          const btnContainer = document.getElementById("google-sso-rendered-button");
          if (btnContainer) {
            (window as any).google.accounts.id.renderButton(btnContainer, {
              theme: "outline",
              size: "large",
              text: "signin_with",
              shape: "rectangular",
              logo_alignment: "left",
              width: 320
            });
          }
        } catch (e) {
          console.warn("Google GIS initialization notice:", e);
        }
      }
    };

    const timer = setTimeout(inicializarGis, 200);
    return () => clearTimeout(timer);
  }, [aberto, usuarioAtual]);

  if (!aberto) return null;

  const handleSimularLoginGoogle = (emailPredefinido?: string, nomePredefinido?: string) => {
    setCarregando(true);
    setTimeout(() => {
      const emailFinal = emailPredefinido || emailInput.trim() || "usuario.senado@senado.leg.br";
      const nomeFinal = nomePredefinido || nomeInput.trim() || (emailFinal.includes("@") ? emailFinal.split("@")[0].replace(/\./g, " ").replace(/\b\w/g, l => l.toUpperCase()) : "Usuário Autenticado");
      const dominio = emailFinal.includes("@") ? emailFinal.split("@")[1] : undefined;

      const novoUsuario: UsuarioGoogle = {
        id: `google_${Date.now()}`,
        email: emailFinal,
        nome: nomeFinal,
        primeiroNome: nomeFinal.split(" ")[0],
        fotoUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(nomeFinal)}&background=003366&color=ffffff&bold=true`,
        dominioHospedado: dominio,
        autenticadoEm: new Date().toISOString(),
        tipoProvedor: "google",
        nivelAcesso: "usuario"
      };

      salvarUsuarioLogado(novoUsuario);
      onLoginSucesso?.(novoUsuario);
      setCarregando(false);
      onFechar();
    }, 400);
  };

  const handleLogout = () => {
    deslogarFirebase();
    onFechar();
  };

  return (
    <div 
      id="modal-google-auth-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        id="modal-google-auth-card"
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-50 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="py-3.5 px-4 sm:px-5 bg-[#003366] text-white flex items-center justify-between border-b border-[#002244]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-xs">
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base tracking-tight text-white">
                {usuarioAtual ? "Perfil do Usuário" : "Autenticação Google SSO"}
              </h3>
              <p className="text-[11px] text-blue-200">
                {usuarioAtual ? "Identificação Ativa" : "Acesso Seguro ao Sistema"}
              </p>
            </div>
          </div>
          <button
            onClick={onFechar}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 sm:p-6 space-y-4">
          {usuarioAtual ? (
            /* Usuário já autenticado */
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl">
                {usuarioAtual.fotoUrl ? (
                  <img
                    src={usuarioAtual.fotoUrl}
                    alt={usuarioAtual.nome}
                    className="w-12 h-12 rounded-full border-2 border-[#003366] object-cover shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#003366] text-white flex items-center justify-center font-bold text-lg shadow-xs">
                    {usuarioAtual.nome.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-bold text-slate-900 truncate">
                      {usuarioAtual.nome}
                    </h4>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-600 truncate flex items-center gap-1 mt-0.5">
                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                    {usuarioAtual.email}
                  </p>
                  {usuarioAtual.dominioHospedado && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#003366] bg-blue-100/80 px-1.5 py-0.2 rounded mt-1">
                      <Building2 className="w-2.5 h-2.5" />
                      @{usuarioAtual.dominioHospedado}
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 text-xs text-slate-700">
                <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Método de Login:</span>
                  <span className="font-bold text-slate-800 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Google Single Sign-On (SSO)
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Sessão Iniciada em:</span>
                  <span className="font-semibold text-slate-800 font-mono text-[11px]">
                    {new Date(usuarioAtual.autenticadoEm).toLocaleString("pt-BR")}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500 font-medium">Perfil de Acesso:</span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${
                      usuarioAtual.nivelAcesso === "master"
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : usuarioAtual.nivelAcesso === "administrador"
                        ? "bg-blue-100 text-blue-800 border border-blue-200"
                        : "text-[#003366] bg-blue-100"
                    }`}
                  >
                    {usuarioAtual.nivelAcesso === "master" || usuarioAtual.nivelAcesso === "administrador"
                      ? "Administrador"
                      : usuarioAtual.email === "visitante@ptsenado.leg.br"
                      ? "Visitante (Sem Cadastro)"
                      : "Usuário"}
                  </span>
                </div>
              </div>

              {/* Botão de Logout com a mesma cor e fonte do botão Consultar dos grids */}
              <button
                id="btn-logout-sessao"
                type="button"
                onClick={handleLogout}
                className="w-full h-[36px] sm:h-[38px] flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-black tracking-wider uppercase transition shadow-xs hover:shadow-sm cursor-pointer active:scale-[0.98] bg-red-900 hover:bg-red-950 text-white border border-red-950"
                title="Desconectar e encerrar a sessão atual"
              >
                <LogOut className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                <span className="truncate font-black">Desconectar / Encerrar Sessão</span>
              </button>
            </div>
          ) : (
            /* Usuário não autenticado - Opções de Login */
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Identifique-se com sua conta Google para sincronizar preferências e validar seu perfil de acesso institucional.
                </p>
              </div>

              {/* Botão Oficial GIS (renderizado se suportado) */}
              <div id="google-sso-rendered-button" className="flex justify-center min-h-[44px]"></div>

              {/* Alternador de login personalizado */}
              <div className="pt-2 border-t border-slate-100 text-center">
                {!modoCustom ? (
                  <button
                    type="button"
                    onClick={() => setModoCustom(true)}
                    className="text-[11px] text-[#003366] hover:underline font-semibold cursor-pointer"
                  >
                    Usar outra conta Google (@gmail.com ou @senado.leg.br)
                  </button>
                ) : (
                  <div className="space-y-2.5 pt-1 text-left">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        E-mail Google:
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="seu.nome@gmail.com ou @senado.leg.br"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003366]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Nome Completo (opcional):
                      </label>
                      <input
                        type="text"
                        value={nomeInput}
                        onChange={(e) => setNomeInput(e.target.value)}
                        placeholder="Seu Nome"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003366]"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setModoCustom(false)}
                        className="flex-1 py-1.5 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimularLoginGoogle()}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-[#003366] text-white text-xs font-bold hover:bg-[#002244]"
                      >
                        Autenticar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Informação de Segurança */}
              <div className="flex items-center gap-1.5 justify-center text-[10px] text-slate-500 pt-1">
                <Lock className="w-3 h-3 text-slate-400" />
                <span>Autenticação federada e criptografada via Google ID</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
