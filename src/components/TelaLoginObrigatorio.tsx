import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  UserCheck
} from "lucide-react";
import { LogoPtSenado } from "./LogoPtSenado";
import { 
  UsuarioGoogle, 
  salvarEmailHistorico,
  salvarUsuarioLogado,
  autenticarComGoogleNoServidor
} from "../utils/googleAuthUtils";
import { loginComFirebaseGoogle } from "../services/firebaseAuthService";
import { auth } from "../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";

interface TelaLoginObrigatorioProps {
  onLoginSucesso: (usuario: UsuarioGoogle) => void;
}

export const TelaLoginObrigatorio: React.FC<TelaLoginObrigatorioProps> = ({ onLoginSucesso }) => {
  // Estados de Carregamento e Mensagens
  const [erroMsg, setErroMsg] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  // Monitora se a autenticação com Google já foi concluída na instância do Firebase
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && fbUser.email && carregando) {
        const email = fbUser.email;
        const nome = fbUser.displayName || email.split('@')[0];
        const isMaster = ["danilopitarello@gmail.com", "danilo.pitarello@senado.leg.br"].includes(email.toLowerCase());
        const usuario: UsuarioGoogle = {
          id: fbUser.uid,
          uid: fbUser.uid,
          email,
          nome,
          primeiroNome: nome.split(' ')[0],
          fotoUrl: fbUser.photoURL || undefined,
          autenticadoEm: new Date().toISOString(),
          tipoProvedor: 'google',
          nivelAcesso: isMaster ? 'master' : 'usuario'
        };
        salvarUsuarioLogado(usuario);
        salvarEmailHistorico(email);
        autenticarComGoogleNoServidor(usuario).catch(() => {});
        setCarregando(false);
        onLoginSucesso(usuario);
      }
    });
    return () => unsub();
  }, [carregando, onLoginSucesso]);

  // 1. Login com Google SSO via Firebase Authentication
  const handleLoginGoogle = async () => {
    try {
      setCarregando(true);
      setErroMsg(null);
      const usuarioAutenticado = await loginComFirebaseGoogle();
      if (usuarioAutenticado.email) {
        salvarEmailHistorico(usuarioAutenticado.email);
      }
      onLoginSucesso(usuarioAutenticado);
    } catch (err: any) {
      setErroMsg(err.message || "Erro na autenticação com o Google. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  // 2. Acesso Direto como Visitante (Sem cadastro prévio)
  const handleEntrarSemCadastro = () => {
    setCarregando(true);
    setErroMsg(null);
    try {
      const usuarioVisitante: UsuarioGoogle = {
        id: `usr_visitante_${Date.now()}`,
        email: "visitante@ptsenado.leg.br",
        nome: "Visitante",
        primeiroNome: "Visitante",
        autenticadoEm: new Date().toISOString(),
        tipoProvedor: "credenciais",
        nivelAcesso: "usuario",
        fotoUrl: `https://ui-avatars.com/api/?name=Visitante&background=003366&color=ffffff&bold=true`
      };
      salvarUsuarioLogado(usuarioVisitante);
      onLoginSucesso(usuarioVisitante);
    } catch (err: any) {
      setErroMsg("Falha ao iniciar sessão. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div 
      id="tela-login-obrigatorio-root"
      className="fixed inset-0 min-h-screen w-full flex items-center justify-center bg-[#003366] text-white select-none z-50 overflow-y-auto px-4 py-8"
      style={{ backgroundColor: "#003366" }}
    >
      {/* Fundo Azul Institucional com suave gradiente de profundidade */}
      <div 
        id="fundo-azul-institucional-overlay"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-[#003e7a]/30 via-transparent to-[#002244]/40"
      />

      {/* Centro da tela: Card de Login */}
      <motion.div 
        id="conteudo-login-central"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="relative z-10 flex flex-col items-center justify-center w-full max-w-sm sm:max-w-md text-center my-auto"
      >
        {/* Logo do ptsenado em branco no centro da tela */}
        <div 
          id="logo-pt-senado-centro" 
          className="flex items-center justify-center mb-6"
        >
          <LogoPtSenado 
            cor="#FFFFFF"
            svgClassName="h-12 sm:h-14 md:h-16 w-auto overflow-visible" 
          />
        </div>

        {/* Mensagem de Erro (se houver) */}
        {erroMsg && (
          <div 
            id="alerta-erro-login"
            className="w-full mb-3 py-2.5 px-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-center font-semibold animate-in fade-in shadow-xs"
          >
            {erroMsg}
          </div>
        )}

        {/* Card Principal de Entrada */}
        <div 
          id="container-login-principal" 
          className="w-full bg-white rounded-2xl p-6 sm:p-7 shadow-2xl border border-slate-100 flex flex-col gap-4 text-slate-800"
        >
          <div className="text-center">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight leading-snug">
              Acesso ao Sistema de Acompanhamento de Emendas Parlamentares ao Orçamento e Medidas Provisórias de Crédito
            </h2>
          </div>

          {/* Opção 1: Entrar com o Google (Para usuários e administradores) */}
          <button
            id="btn-login-google-principal"
            type="button"
            onClick={() => handleLoginGoogle()}
            disabled={carregando}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 font-bold text-xs sm:text-sm border border-slate-300 shadow-xs flex items-center justify-center gap-3 transition duration-150 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.5 1.9 7.1l3.7 2.8C6.5 6.7 9 5 12 5z"/>
              <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.7 3.3-8.1z"/>
              <path fill="#FBBC05" d="M5.6 14.1c-.2-.7-.3-1.4-.3-2.1s.1-1.4.3-2.1V7.1H1.9C1.2 8.6.8 10.2.8 12s.4 3.4 1.1 4.9l3.7-2.8z"/>
              <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-3 0-5.5-2-6.4-4.7L1.9 16.9C3.7 20.5 7.5 23 12 23z"/>
            </svg>
            <span>{carregando ? "Conectando ao Google..." : "Entrar com o Google"}</span>
          </button>

          {/* Opção 2: Entrar sem cadastro */}
          <button
            id="btn-acesso-visitante"
            type="button"
            onClick={handleEntrarSemCadastro}
            disabled={carregando}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 active:scale-[0.99] text-[#003366] font-bold text-xs border border-slate-200 flex items-center justify-center gap-2 transition duration-150 cursor-pointer disabled:opacity-50"
          >
            <UserCheck className="w-4 h-4 shrink-0 text-[#003366]" />
            <span>Entrar sem cadastro</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
