/**
 * Utilitários para Autenticação Single Sign-On (SSO) com o Google e Credenciais
 * Suporta Google Identity Services (GIS), controle de níveis de acesso (RBAC)
 * e gerenciamento de perfis de usuário e administrador.
 */

export type NivelAcesso = 'usuario' | 'administrador' | 'master';

export interface UsuarioGoogle {
  id: string;
  uid?: string;
  email: string;
  nome: string;
  primeiroNome?: string;
  sobrenome?: string;
  fotoUrl?: string;
  dominioHospedado?: string;
  autenticadoEm: string;
  tipoProvedor: 'google' | 'credenciais';
  nivelAcesso: NivelAcesso;
}

const CHAVE_STORAGE_USUARIO = 'ptsenado_usuario_google';
const CHAVE_STORAGE_EMAILS_HISTORICO = 'ptsenado_historico_emails';

export function obterEmailsHistorico(): string[] {
  try {
    const raw = localStorage.getItem(CHAVE_STORAGE_EMAILS_HISTORICO);
    if (!raw) {
      return ['danilo.pitarello@senado.leg.br', 'danilopitarello@gmail.com'];
    }
    const lista = JSON.parse(raw);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return ['danilo.pitarello@senado.leg.br', 'danilopitarello@gmail.com'];
  }
}

export function salvarEmailHistorico(email: string): void {
  try {
    const limpo = email.trim().toLowerCase();
    if (!limpo || !limpo.includes('@')) return;
    const lista = obterEmailsHistorico();
    const filtrada = [limpo, ...lista.filter(e => e.toLowerCase() !== limpo)].slice(0, 10);
    localStorage.setItem(CHAVE_STORAGE_EMAILS_HISTORICO, JSON.stringify(filtrada));
  } catch (err) {
    console.warn('Erro ao salvar email no historico:', err);
  }
}

export const EMAILS_ADMIN_PRINCIPAL = [
  'danilopitarello@gmail.com',
  'danilo.pitarello@senado.leg.br'
];

/**
 * Verifica se um usuário é o Administrador Master (acesso total e exclusivo para gerenciar administradores)
 */
export function isUsuarioMaster(usuario: UsuarioGoogle | null): boolean {
  if (!usuario || !usuario.email) return false;
  const emailLower = usuario.email.trim().toLowerCase();
  if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLower)) {
    return true;
  }
  return usuario.nivelAcesso === 'master';
}

export function isUsuarioAdministrador(usuario: UsuarioGoogle | null): boolean {
  if (!usuario || !usuario.email) return false;
  const emailLower = usuario.email.trim().toLowerCase();
  if (emailLower === 'visitante@ptsenado.leg.br' || usuario.id?.startsWith('usr_visitante_')) {
    return false;
  }
  if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLower)) {
    return true;
  }
  return usuario.nivelAcesso === 'administrador' || usuario.nivelAcesso === 'master';
}

/**
 * Decodifica o JWT retornado pelo Google Identity Services sem requerer biblioteca pesada
 */
export function decodificarJwtGoogle(token: string): Partial<UsuarioGoogle> | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);

    const email = payload.email || '';
    const isMaster = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === email.toLowerCase());

    return {
      id: payload.sub,
      email,
      nome: payload.name || payload.given_name || 'Usuário Google',
      primeiroNome: payload.given_name,
      sobrenome: payload.family_name,
      fotoUrl: payload.picture,
      dominioHospedado: payload.hd,
      autenticadoEm: new Date().toISOString(),
      tipoProvedor: 'google',
      nivelAcesso: isMaster ? 'master' : 'usuario'
    };
  } catch (err) {
    console.error('Erro ao decodificar token do Google:', err);
    return null;
  }
}

/**
 * Sincroniza e autentica o usuário Google com o servidor (atribui perfil e RBAC preservando cadastro no provedor)
 */
export async function autenticarComGoogleNoServidor(usuarioParcial: Partial<UsuarioGoogle>): Promise<UsuarioGoogle> {
  const email = (usuarioParcial.email || '').trim().toLowerCase();
  const nome = usuarioParcial.nome || '';
  const fotoUrl = usuarioParcial.fotoUrl;
  const isMaster = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === email);

  // Verifica se já existe registro de administrador no backup local antes de bater no servidor
  let nivelBackup: NivelAcesso = isMaster ? 'master' : (usuarioParcial.nivelAcesso || 'usuario');
  try {
    const rawBackup = localStorage.getItem('ptsenado_usuarios_cadastrados_backup');
    if (rawBackup) {
      const listaBackup = JSON.parse(rawBackup);
      if (Array.isArray(listaBackup)) {
        const encontrado = listaBackup.find((u: any) => u?.email?.trim().toLowerCase() === email);
        if (encontrado && (encontrado.nivelAcesso === 'administrador' || encontrado.nivelAcesso === 'master')) {
          nivelBackup = isMaster ? 'master' : 'administrador';
        }
      }
    }
  } catch (_) {}

  try {
    const { sincronizarUsuariosCadastradosGlobal, persistirUsuarioNoProvedorELocal } = await import('../services/persistenciaGlobalService');
    const listaSincronizada = await sincronizarUsuariosCadastradosGlobal();
    const registroSinc = listaSincronizada.find(u => u.email.trim().toLowerCase() === email);
    if (registroSinc && (registroSinc.nivelAcesso === 'administrador' || registroSinc.nivelAcesso === 'master')) {
      nivelBackup = isMaster ? 'master' : 'administrador';
    }

    const resp = await fetch('/api/auth/login-google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, nome, fotoUrl })
    });

    const data = await resp.json();
    if (data.sucesso && data.usuario) {
      const u = data.usuario;
      const nivelEfetivo: NivelAcesso = isMaster
        ? 'master'
        : u.nivelAcesso === 'administrador' || nivelBackup === 'administrador'
        ? 'administrador'
        : 'usuario';

      const usuarioFinal: UsuarioGoogle = {
        id: u.id,
        email: u.email,
        nome: u.nome,
        primeiroNome: usuarioParcial.primeiroNome || u.nome.split(' ')[0],
        sobrenome: usuarioParcial.sobrenome,
        fotoUrl: u.fotoUrl || usuarioParcial.fotoUrl,
        autenticadoEm: u.ultimoAcessoEm || new Date().toISOString(),
        tipoProvedor: 'google',
        nivelAcesso: nivelEfetivo
      };
      salvarUsuarioLogado(usuarioFinal);
      await persistirUsuarioNoProvedorELocal({
        id: usuarioFinal.id,
        email: usuarioFinal.email,
        nome: usuarioFinal.nome,
        nivelAcesso: usuarioFinal.nivelAcesso,
        criadoEm: u.criadoEm || new Date().toISOString(),
        criadoPor: u.criadoPor || 'google_sso',
        status: 'ativo',
        origem: 'google',
        fotoUrl: usuarioFinal.fotoUrl,
        ultimoAcessoEm: usuarioFinal.autenticadoEm
      });
      return usuarioFinal;
    }
  } catch (err) {
    console.warn('Servidor offline ou aviso no login Google, usando fallback local seguro:', err);
  }

  // Fallback caso a requisição falhe
  const usuarioFallback: UsuarioGoogle = {
    id: usuarioParcial.id || `usr_google_${Date.now()}`,
    email,
    nome: nome || email.split('@')[0],
    primeiroNome: usuarioParcial.primeiroNome || nome.split(' ')[0],
    sobrenome: usuarioParcial.sobrenome,
    fotoUrl,
    dominioHospedado: usuarioParcial.dominioHospedado,
    autenticadoEm: new Date().toISOString(),
    tipoProvedor: 'google',
    nivelAcesso: nivelBackup
  };
  salvarUsuarioLogado(usuarioFallback);
  return usuarioFallback;
}

/**
 * Autentica o usuário com E-mail e Senha cadastrados pelo administrador
 */
export async function autenticarComCredenciais(email: string, senha: string): Promise<UsuarioGoogle> {
  const resp = await fetch('/api/auth/login-credenciais', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha })
  });

  const data = await resp.json();
  if (!resp.ok || !data.sucesso) {
    throw new Error(data.erro || 'Falha ao autenticar com email e senha');
  }

  const u = data.usuario;
  const usuario: UsuarioGoogle = {
    id: u.id,
    email: u.email,
    nome: u.nome,
    primeiroNome: u.nome.split(' ')[0],
    autenticadoEm: u.ultimoAcessoEm || new Date().toISOString(),
    tipoProvedor: 'credenciais',
    nivelAcesso: u.nivelAcesso || 'usuario',
    fotoUrl: u.fotoUrl
  };

  salvarUsuarioLogado(usuario);
  salvarEmailHistorico(email);
  return usuario;
}

/**
 * Realiza o autocadastro do usuário com e-mail (@senado.leg.br ou @camara.leg.br), celular e senha de 4 dígitos
 */
export async function autocadastrarComCredenciais(email: string, celular: string, senha: string): Promise<UsuarioGoogle> {
  const resp = await fetch('/api/auth/autocadastro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, celular, senha })
  });

  const data = await resp.json();
  if (!resp.ok || !data.sucesso) {
    throw new Error(data.erro || 'Falha ao realizar autocadastro.');
  }

  const u = data.usuario;
  const usuario: UsuarioGoogle = {
    id: u.id,
    email: u.email,
    nome: u.nome,
    primeiroNome: u.nome.split(' ')[0],
    autenticadoEm: u.ultimoAcessoEm || new Date().toISOString(),
    tipoProvedor: 'credenciais',
    nivelAcesso: u.nivelAcesso || 'usuario',
    fotoUrl: u.fotoUrl
  };

  salvarUsuarioLogado(usuario);
  salvarEmailHistorico(email);
  return usuario;
}

/**
 * Obtém o usuário atualmente logado a partir do localStorage
 */
export function obterUsuarioLogado(): UsuarioGoogle | null {
  try {
    const salvo = localStorage.getItem(CHAVE_STORAGE_USUARIO);
    if (!salvo) return null;
    const u = JSON.parse(salvo) as UsuarioGoogle;
    if (!u || !u.email) return null;
    const emailLower = u.email.trim().toLowerCase();
    // Visitante ("Entrar sem cadastro") sempre é usuário comum
    if (emailLower === 'visitante@ptsenado.leg.br' || u.id?.startsWith('usr_visitante_')) {
      u.nivelAcesso = 'usuario';
      return u;
    }
    // Se alguém ficou com a sessão de fallback simulada sem login real do Firebase, invalida caso não seja o admin real
    if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLower)) {
      u.nivelAcesso = 'master';
    } else if (u.nivelAcesso !== 'administrador' && u.nivelAcesso !== 'master') {
      u.nivelAcesso = 'usuario';
    }
    return u;
  } catch (e) {
    console.error('Erro ao ler usuário logado:', e);
    return null;
  }
}

/**
 * Salva o usuário logado no localStorage e dispara evento de sincronização
 */
export function salvarUsuarioLogado(usuario: UsuarioGoogle): void {
  try {
    localStorage.setItem(CHAVE_STORAGE_USUARIO, JSON.stringify(usuario));
    window.dispatchEvent(new CustomEvent('ptsenado_auth_change', { detail: usuario }));
  } catch (e) {
    console.error('Erro ao salvar usuário logado:', e);
  }
}

/**
 * Realiza logout / remoção do usuário logado
 */
export function deslogarUsuario(): void {
  try {
    localStorage.removeItem(CHAVE_STORAGE_USUARIO);
    if (typeof window !== 'undefined' && (window as any).google?.accounts?.id) {
      (window as any).google.accounts.id.disableAutoSelect();
    }
    window.dispatchEvent(new CustomEvent('ptsenado_auth_change', { detail: null }));
  } catch (e) {
    console.error('Erro ao deslogar usuário:', e);
  }
}

/**
 * Registra ouvinte para alterações no estado de autenticação
 */
export function escutarAlteracaoUsuario(callback: (usuario: UsuarioGoogle | null) => void): () => void {
  const handler = (event: any) => {
    callback(event.detail !== undefined ? event.detail : obterUsuarioLogado());
  };

  window.addEventListener('ptsenado_auth_change', handler);
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE_STORAGE_USUARIO) {
      callback(obterUsuarioLogado());
    }
  });

  return () => {
    window.removeEventListener('ptsenado_auth_change', handler);
  };
}
