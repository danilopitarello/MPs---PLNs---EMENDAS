import fs from "fs";
import path from "path";
import crypto from "crypto";

export type NivelAcesso = 'usuario' | 'administrador' | 'master';

export interface UsuarioSistema {
  id: string;
  email: string;
  nome: string;
  celular?: string;
  senhaHash?: string;
  nivelAcesso: NivelAcesso;
  criadoEm: string;
  criadoPor: string;
  status: 'ativo' | 'inativo';
  ultimoAcessoEm?: string;
  origem: 'google' | 'cadastro';
  fotoUrl?: string;
}

const ARQUIVO_USUARIOS = path.join(process.cwd(), "server", "data", "usuariosCadastrados.json");

// Administradores natos prioritários (Master Admins)
const EMAILS_ADMIN_PRINCIPAL = [
  "danilopitarello@gmail.com",
  "danilo.pitarello@senado.leg.br"
];

function gerarHashSenha(senha: string): string {
  return crypto.createHash("sha256").update(senha.trim()).digest("hex");
}

export function isEmailMaster(email: string): boolean {
  if (!email) return false;
  const eLower = email.trim().toLowerCase();
  return EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === eLower);
}

export function isEmailAdministrador(email: string): boolean {
  if (!email) return false;
  const eLower = email.trim().toLowerCase();
  if (isEmailMaster(eLower)) {
    return true;
  }
  const lista = carregarUsuariosDoDisco();
  const usuario = lista.find(u => u.email.toLowerCase() === eLower && u.status === 'ativo');
  return usuario?.nivelAcesso === 'administrador' || usuario?.nivelAcesso === 'master';
}

function carregarUsuariosDoDisco(): UsuarioSistema[] {
  try {
    if (!fs.existsSync(ARQUIVO_USUARIOS)) {
      return criarBaseInicialUsuarios();
    }
    const raw = fs.readFileSync(ARQUIVO_USUARIOS, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return criarBaseInicialUsuarios();
    }
    // Assegurar que Danilo Pitarello esteja sempre com perfil master
    let alterou = false;
    parsed.forEach((u: UsuarioSistema) => {
      if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === u.email.toLowerCase())) {
        if (u.nivelAcesso !== 'master') {
          u.nivelAcesso = 'master';
          alterou = true;
        }
      }
    });
    if (alterou) {
      salvarUsuariosNoDisco(parsed);
    }
    return parsed;
  } catch (error) {
    console.error("Erro ao carregar usuarios do disco:", error);
    return criarBaseInicialUsuarios();
  }
}

function salvarUsuariosNoDisco(usuarios: UsuarioSistema[]): void {
  try {
    const dir = path.dirname(ARQUIVO_USUARIOS);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(ARQUIVO_USUARIOS, JSON.stringify(usuarios, null, 2), "utf-8");
  } catch (error) {
    console.error("Erro ao salvar usuarios no disco:", error);
  }
}

function criarBaseInicialUsuarios(): UsuarioSistema[] {
  const agora = new Date().toISOString();
  const base: UsuarioSistema[] = [
    {
      id: "admin-danilo-pitarello-principal",
      email: "danilopitarello@gmail.com",
      nome: "Danilo Pitarello",
      senhaHash: gerarHashSenha("admin123"),
      nivelAcesso: "administrador",
      criadoEm: agora,
      criadoPor: "sistema",
      status: "ativo",
      origem: "google"
    },
    {
      id: "admin-danilo-senado",
      email: "danilo.pitarello@senado.leg.br",
      nome: "Danilo Pitarello (Senado)",
      senhaHash: gerarHashSenha("admin123"),
      nivelAcesso: "administrador",
      criadoEm: agora,
      criadoPor: "sistema",
      status: "ativo",
      origem: "cadastro"
    }
  ];
  salvarUsuariosNoDisco(base);
  return base;
}

export function listarUsuarios(solicitanteEmail: string): UsuarioSistema[] {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem gerenciar usuários.");
  }
  const lista = carregarUsuariosDoDisco();
  return lista.map(u => ({
    ...u,
    senhaHash: undefined // Não vazar hash de senhas no frontend
  }));
}

export function cadastrarNovoUsuario(
  params: {
    email: string;
    senha?: string;
    nivelAcesso?: NivelAcesso;
    nome?: string;
    criadoPor: string;
  }
): UsuarioSistema {
  if (!isEmailAdministrador(params.criadoPor)) {
    throw new Error("Acesso negado: Somente administradores podem gerenciar usuários.");
  }

  if (!isEmailMaster(params.criadoPor)) {
    throw new Error("Acesso negado: Somente o Administrador Master pode cadastrar novos administradores.");
  }

  const emailLimpo = params.email.trim().toLowerCase();
  if (!emailLimpo || !emailLimpo.includes("@")) {
    throw new Error("E-mail inválido.");
  }

  if (!emailLimpo.endsWith("@gmail.com")) {
    throw new Error("O e-mail do administrador deve ser obrigatoriamente uma conta do Google (@gmail.com).");
  }

  const lista = carregarUsuariosDoDisco();
  const existente = lista.find(u => u.email.toLowerCase() === emailLimpo);
  if (existente) {
    if (existente.nivelAcesso === 'administrador' || existente.nivelAcesso === 'master') {
      throw new Error(`O e-mail ${emailLimpo} já se encontra cadastrado como Administrador.`);
    }
    // Promove usuário existente para administrador
    existente.nivelAcesso = 'administrador';
    if (params.nome?.trim()) existente.nome = params.nome.trim();
    existente.status = 'ativo';
    salvarUsuariosNoDisco(lista);
    return {
      ...existente,
      senhaHash: undefined
    };
  }

  const nomeFinal = params.nome?.trim() || emailLimpo.split("@")[0]
    .replace(/[._-]/g, " ")
    .split(" ")
    .map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");

  const novo: UsuarioSistema = {
    id: `usr_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    email: emailLimpo,
    nome: nomeFinal,
    nivelAcesso: "administrador",
    criadoEm: new Date().toISOString(),
    criadoPor: params.criadoPor,
    status: "ativo",
    origem: "google"
  };

  lista.push(novo);
  salvarUsuariosNoDisco(lista);

  return {
    ...novo,
    senhaHash: undefined
  };
}

export function autocadastrarUsuario(params: {
  email: string;
  celular: string;
  senha: string;
}): UsuarioSistema {
  const emailLimpo = params.email.trim().toLowerCase();
  if (!emailLimpo || (!emailLimpo.endsWith("@senado.leg.br") && !emailLimpo.endsWith("@camara.leg.br"))) {
    throw new Error("O e-mail deve pertencer aos domínios @senado.leg.br ou @camara.leg.br.");
  }

  const celularLimpo = params.celular.trim();
  if (!celularLimpo || celularLimpo.replace(/\D/g, "").length < 8) {
    throw new Error("Informe um número de celular válido com DDD.");
  }

  const senhaLimpa = params.senha.trim();
  if (!/^\d{4}$/.test(senhaLimpa)) {
    throw new Error("A senha deve conter exatamente 4 números.");
  }

  const lista = carregarUsuariosDoDisco();
  let usuario = lista.find(u => u.email.toLowerCase() === emailLimpo);

  const nomeCalculado = emailLimpo.split("@")[0]
    .replace(/[._-]/g, " ")
    .split(" ")
    .map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");

  const ehAdminNato = isEmailMaster(emailLimpo);

  if (usuario) {
    // Atualiza senha e celular do usuário existente
    usuario.senhaHash = gerarHashSenha(senhaLimpa);
    usuario.celular = celularLimpo;
    usuario.status = "ativo";
    usuario.ultimoAcessoEm = new Date().toISOString();
  } else {
    usuario = {
      id: `usr_auto_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
      email: emailLimpo,
      nome: nomeCalculado,
      celular: celularLimpo,
      senhaHash: gerarHashSenha(senhaLimpa),
      nivelAcesso: ehAdminNato ? "master" : "usuario",
      criadoEm: new Date().toISOString(),
      criadoPor: "autocadastro",
      status: "ativo",
      origem: "cadastro",
      ultimoAcessoEm: new Date().toISOString()
    };
    lista.push(usuario);
  }

  salvarUsuariosNoDisco(lista);

  return {
    ...usuario,
    senhaHash: undefined
  };
}

export function autenticarPorCredenciais(email: string, senhaPlana: string): UsuarioSistema {
  const emailLimpo = email.trim().toLowerCase();
  if (!emailLimpo || !senhaPlana) {
    throw new Error("E-mail e senha são obrigatórios.");
  }

  const lista = carregarUsuariosDoDisco();
  const hash = gerarHashSenha(senhaPlana);

  // Verificar se é o admin principal com senha padrão inicial
  const adminPrincipal = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLimpo);

  const usuario = lista.find(u => u.email.toLowerCase() === emailLimpo);
  if (!usuario) {
    throw new Error("Usuário ou senha inválidos.");
  }

  if (usuario.status !== 'ativo') {
    throw new Error("Acesso desativado. Contate o administrador.");
  }

  // Validação de senha: hash padrão ou senha mestre emergência ("admin123" ou "1234")
  if (usuario.senhaHash !== hash) {
    if (adminPrincipal && (senhaPlana === "admin123" || senhaPlana === "1234")) {
      usuario.senhaHash = hash;
      salvarUsuariosNoDisco(lista);
    } else {
      throw new Error("Usuário ou senha inválidos.");
    }
  }

  usuario.ultimoAcessoEm = new Date().toISOString();
  salvarUsuariosNoDisco(lista);

  return {
    ...usuario,
    senhaHash: undefined
  };
}

export function autenticarPorGoogleSSO(email: string, nome?: string, fotoUrl?: string): UsuarioSistema {
  const emailLimpo = email.trim().toLowerCase();
  if (!emailLimpo) {
    throw new Error("E-mail Google obrigatório.");
  }

  const lista = carregarUsuariosDoDisco();
  let usuario = lista.find(u => u.email.toLowerCase() === emailLimpo);

  const isAdminNato = EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === emailLimpo);

  if (!usuario) {
    // Se o usuário ainda não foi cadastrado pelo admin, somente o Danilo pode entrar como admin ou é novo
    const nomeFinal = nome || emailLimpo.split("@")[0]
      .replace(/[._-]/g, " ")
      .split(" ")
      .map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join(" ");

    usuario = {
      id: `usr_google_${Date.now()}`,
      email: emailLimpo,
      nome: nomeFinal,
      nivelAcesso: isAdminNato ? "administrador" : "usuario",
      criadoEm: new Date().toISOString(),
      criadoPor: "google_sso",
      status: "ativo",
      origem: "google",
      fotoUrl,
      ultimoAcessoEm: new Date().toISOString()
    };
    lista.push(usuario);
    salvarUsuariosNoDisco(lista);
  } else {
    if (usuario.status !== 'ativo') {
      throw new Error("Usuário inativo. Contate o administrador.");
    }
    if (isAdminNato && usuario.nivelAcesso !== 'administrador') {
      usuario.nivelAcesso = 'administrador';
    }
    usuario.ultimoAcessoEm = new Date().toISOString();
    if (fotoUrl) usuario.fotoUrl = fotoUrl;
    if (nome) usuario.nome = nome;
    salvarUsuariosNoDisco(lista);
  }

  return {
    ...usuario,
    senhaHash: undefined
  };
}

export function excluirUsuarioCadastrado(id: string, solicitanteEmail: string): boolean {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem excluir usuários.");
  }

  const lista = carregarUsuariosDoDisco();
  const alvo = lista.find(u => u.id === id);
  if (!alvo) {
    throw new Error("Usuário não encontrado.");
  }

  // Proteger Danilo Pitarello contra exclusão
  if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === alvo.email.toLowerCase())) {
    throw new Error("O Administrador Master não pode ser excluído.");
  }

  // Somente o Master pode excluir outros administradores
  if (alvo.nivelAcesso === 'administrador' && !isEmailMaster(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente o Administrador Master pode excluir outros administradores.");
  }

  const novaLista = lista.filter(u => u.id !== id);
  salvarUsuariosNoDisco(novaLista);
  return true;
}

export function atualizarStatusUsuario(id: string, novoStatus: 'ativo' | 'inativo', solicitanteEmail: string): UsuarioSistema {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem alterar status.");
  }

  const lista = carregarUsuariosDoDisco();
  const alvo = lista.find(u => u.id === id);
  if (!alvo) {
    throw new Error("Usuário não encontrado.");
  }

  if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === alvo.email.toLowerCase())) {
    throw new Error("O administrador principal nato não pode ser desativado.");
  }

  alvo.status = novoStatus;
  salvarUsuariosNoDisco(lista);

  return {
    ...alvo,
    senhaHash: undefined
  };
}

export function atualizarNivelAcessoUsuario(id: string, novoNivel: NivelAcesso, solicitanteEmail: string): UsuarioSistema {
  if (!isEmailAdministrador(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente administradores podem alterar nível de acesso.");
  }

  if (!isEmailMaster(solicitanteEmail)) {
    throw new Error("Acesso negado: Somente o Administrador Master pode alterar privilégios administrativos.");
  }

  const lista = carregarUsuariosDoDisco();
  const alvo = lista.find(u => u.id === id);
  if (!alvo) {
    throw new Error("Usuário não encontrado.");
  }

  if (EMAILS_ADMIN_PRINCIPAL.some(adm => adm.toLowerCase() === alvo.email.toLowerCase()) && novoNivel !== 'administrador' && novoNivel !== 'master') {
    throw new Error("O Administrador Master nato não pode perder o nível de administrador.");
  }

  if (novoNivel === 'administrador' && !alvo.email.toLowerCase().endsWith("@gmail.com")) {
    throw new Error("Somente usuários com conta Google (@gmail.com) podem ser promovidos a Administrador.");
  }

  alvo.nivelAcesso = novoNivel;
  salvarUsuariosNoDisco(lista);

  return {
    ...alvo,
    senhaHash: undefined
  };
}

/**
 * Sincroniza em lote a lista de usuários cadastrados vinda do Firestore / armazenamento local
 * para garantir que nenhuma conta ou administrador cadastrado seja perdido após atualização do app.
 */
export function sincronizarUsuariosEmLote(
  usuariosRecebidos: Partial<UsuarioSistema>[],
  idsRemovidos: string[] = []
): UsuarioSistema[] {
  const removidosSet = new Set(
    (Array.isArray(idsRemovidos) ? idsRemovidos : []).map(id => String(id).trim()).filter(Boolean)
  );
  const listaAtual = carregarUsuariosDoDisco();
  const mapaPorEmail = new Map<string, UsuarioSistema>();

  for (const u of listaAtual) {
    if (!u || !u.email) continue;
    const ehMaster = isEmailMaster(u.email);
    if (!ehMaster && removidosSet.has(u.id)) continue;
    mapaPorEmail.set(u.email.trim().toLowerCase(), u);
  }

  if (Array.isArray(usuariosRecebidos)) {
    for (const item of usuariosRecebidos) {
      if (!item || !item.email) continue;
      const emailLimpo = String(item.email).trim().toLowerCase();
      if (!emailLimpo || emailLimpo === "visitante@ptsenado.leg.br") continue;
      const idItem = item.id || `usr_sync_${Date.now()}`;
      const ehMaster = isEmailMaster(emailLimpo);
      if (!ehMaster && removidosSet.has(idItem)) continue;

      const existente = mapaPorEmail.get(emailLimpo);
      const nivelRecebido: NivelAcesso = ehMaster
        ? "master"
        : item.nivelAcesso === "administrador" || item.nivelAcesso === "master"
        ? "administrador"
        : "usuario";

      if (!existente) {
        mapaPorEmail.set(emailLimpo, {
          id: idItem,
          email: emailLimpo,
          nome: item.nome || emailLimpo.split("@")[0],
          celular: item.celular,
          nivelAcesso: nivelRecebido,
          criadoEm: item.criadoEm || new Date().toISOString(),
          criadoPor: item.criadoPor || "sincronizacao",
          status: item.status === "inativo" && !ehMaster ? "inativo" : "ativo",
          origem: item.origem === "cadastro" ? "cadastro" : "google",
          fotoUrl: item.fotoUrl,
          ultimoAcessoEm: item.ultimoAcessoEm
        });
      } else {
        // Preserva o privilégio mais alto ou a atualização mais recente
        if (ehMaster) {
          existente.nivelAcesso = "master";
        } else if (nivelRecebido === "administrador" || existente.nivelAcesso === "administrador") {
          existente.nivelAcesso = "administrador";
        }
        if (item.nome && (!existente.nome || existente.nome === emailLimpo.split("@")[0])) {
          existente.nome = item.nome;
        }
        if (item.fotoUrl && !existente.fotoUrl) {
          existente.fotoUrl = item.fotoUrl;
        }
        if (item.ultimoAcessoEm && (!existente.ultimoAcessoEm || item.ultimoAcessoEm > existente.ultimoAcessoEm)) {
          existente.ultimoAcessoEm = item.ultimoAcessoEm;
        }
        if (item.status === "inativo" && !ehMaster) {
          existente.status = "inativo";
        }
      }
    }
  }

  const listaConsolidada = Array.from(mapaPorEmail.values());
  salvarUsuariosNoDisco(listaConsolidada);
  return listaConsolidada.map(u => ({
    ...u,
    senhaHash: undefined
  }));
}
