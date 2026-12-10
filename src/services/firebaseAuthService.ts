import { 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged, 
  GoogleAuthProvider,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  getDocs, 
  deleteDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { 
  auth, 
  db, 
  googleAuthProvider, 
  gmailAuthProvider,
  handleFirestoreError, 
  OperationType,
  setCachedAccessToken,
  getCachedAccessToken
} from '../lib/firebase';
import { 
  UsuarioGoogle, 
  obterUsuarioLogado,
  salvarUsuarioLogado, 
  deslogarUsuario, 
  isUsuarioAdministrador,
  autenticarComGoogleNoServidor 
} from '../utils/googleAuthUtils';

export interface UsuarioFirestore {
  uid: string;
  email: string;
  nome: string;
  role: 'master' | 'administrador' | 'usuario';
  criadoPor?: string;
  criadoEm: string;
  ativo: boolean;
  fotoUrl?: string;
}

const ROOT_ADMIN_EMAILS = [
  'danilopitarello@gmail.com',
  'danilo.pitarello@senado.leg.br'
];

// Flag para indicar que uma autenticação OAuth via popup está em andamento
let isSigningInGmail = false;

/**
 * Obtém o token de acesso Google ativo ou solicita autorização via popup do Firebase Auth com o escopo do Gmail.
 * Segue o padrão oficial da Workspace Integration Skill (signInWithPopup + GoogleAuthProvider.credentialFromResult).
 * @param forcarNovo Se deve forçar a abertura do popup mesmo se houver token em cache.
 * @param interativo Se false, não abre popup em chamadas automáticas/background para evitar bloqueio pelo navegador.
 */
export async function obterTokenAcessoGoogle(forcarNovo: boolean = false, interativo: boolean = true): Promise<string | null> {
  const tokenAtual = getCachedAccessToken();
  if (tokenAtual && !forcarNovo) {
    return tokenAtual;
  }
  if (!interativo) {
    // Chamadas automáticas de fundo não devem tentar abrir popups bloqueados
    return null;
  }

  const usuarioLocal = obterUsuarioLogado();
  const emailSugerido = auth.currentUser?.email || usuarioLocal?.email || 'danilopitarello@gmail.com';

  try {
    isSigningInGmail = true;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/gmail.send');
    if (forcarNovo) {
      provider.setCustomParameters({
        prompt: 'consent'
      });
    }

    const cred = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(cred);
    if (credential?.accessToken) {
      setCachedAccessToken(credential.accessToken);
      const emailUsuario = cred.user?.email || emailSugerido;
      fetch('/api/agendamentos/token-gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: credential.accessToken,
          email: emailUsuario,
          expiresInSecs: 3600
        })
      }).catch(() => {});
      return credential.accessToken;
    } else {
      throw new Error('O login foi concluído, mas o token de permissão de envio do Gmail não foi retornado. Certifique-se de marcar a caixa de seleção de permissão de envio de e-mail na tela do Google.');
    }
  } catch (err: any) {
    console.warn('Erro ao obter token de acesso Google para Gmail:', err);
    const codigo = err?.code || '';
    if (codigo === 'auth/unauthorized-domain') {
      throw new Error(
        `O domínio atual (${typeof window !== 'undefined' ? window.location.hostname : 'produção'}) ainda não está na lista de domínios autorizados do Firebase Auth. Adicione-o em Firebase Console > Authentication > Settings > Authorized domains, ou utilize a aba "Servidor SMTP" (Senha de App Google de 16 letras) que funciona em qualquer domínio sem pop-up.`
      );
    }
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') {
      throw new Error(
        'A janela do Google foi fechada antes da conclusão. IMPORTANTE: Se o Google exibir o aviso "O Google não verificou este app" (app em modo de teste), clique em "Avançado" -> "Acessar Danilo Pitarello\'s Apps (não seguro)" -> "Continuar" com a conta DaniloPitarello@gmail.com.'
      );
    }
    if (codigo === 'auth/popup-blocked') {
      throw new Error(
        'O navegador bloqueou a abertura da janela pop-up do Google. Permita pop-ups no navegador para este site ou utilize a aba "Servidor SMTP" para envio direto.'
      );
    }
    throw new Error(`Falha ao autorizar o Gmail${codigo ? ` (${codigo})` : ''}: ${err?.message || 'Erro desconhecido'}`);
  } finally {
    isSigningInGmail = false;
  }
}

/**
 * Autentica o usuário com o Google via Firebase Authentication
 * de forma ultra-rápida, não-bloqueante e protegida contra travamentos
 */
export async function loginComFirebaseGoogle(): Promise<UsuarioGoogle> {
  try {
    // Timeout de 15 segundos para evitar que a promessa do popup fique suspensa indefinidamente
    const loginPromise = signInWithPopup(auth, googleAuthProvider);
    const timeoutPromise = new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error('TIMEOUT_POPUP')), 15000)
    );

    let cred: any;
    try {
      cred = await Promise.race([loginPromise, timeoutPromise]);
    } catch (raceErr: any) {
      // Se deu timeout mas o usuário já foi autenticado no cliente Firebase, aproveita
      if (auth.currentUser && auth.currentUser.email) {
        cred = { user: auth.currentUser };
      } else {
        throw raceErr;
      }
    }

    const user = cred.user || auth.currentUser;

    if (!user || !user.email) {
      throw new Error("Não foi possível identificar o e-mail da conta Google conectada.");
    }

    const email = user.email || '';
    const nome = user.displayName || email.split('@')[0];
    const fotoUrl = user.photoURL || undefined;

    const ehRootAdmin = ROOT_ADMIN_EMAILS.some(adm => adm.toLowerCase() === email.toLowerCase());
    const nivelAcesso: 'master' | 'administrador' | 'usuario' = ehRootAdmin ? 'master' : 'usuario';

    // Cria e salva imediatamente o usuário local para transição instantânea da interface
    const usuarioFinal: UsuarioGoogle = {
      id: user.uid,
      uid: user.uid,
      email,
      nome,
      primeiroNome: nome.split(' ')[0],
      fotoUrl,
      autenticadoEm: new Date().toISOString(),
      tipoProvedor: 'google',
      nivelAcesso
    };

    salvarUsuarioLogado(usuarioFinal);

    // Sincronizações com Servidor e Firestore em segundo plano para carregar eventual perfil de administrador secundário cadastrado
    (async () => {
      let nivelFinal: 'master' | 'administrador' | 'usuario' = nivelAcesso;
      try {
        const usuarioSincronizado = await autenticarComGoogleNoServidor({
          id: user.uid,
          email,
          nome,
          fotoUrl,
          nivelAcesso
        });
        if (usuarioSincronizado?.nivelAcesso) {
          nivelFinal = usuarioSincronizado.nivelAcesso;
        }
      } catch (errServidor) {
        console.warn('Aviso ao sincronizar perfil com o servidor local:', errServidor);
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        // Verifica se já existe registro de administrador no Firestore
        if (!ehRootAdmin && nivelFinal === 'usuario') {
          const snapExistente = await getDoc(userRef);
          if (snapExistente.exists()) {
            const roleExistente = snapExistente.data()?.role;
            if (roleExistente === 'administrador' || roleExistente === 'master') {
              nivelFinal = roleExistente;
              salvarUsuarioLogado({
                ...usuarioFinal,
                nivelAcesso: nivelFinal
              });
            }
          }
        }

        const dadosPerfil: Record<string, any> = {
          uid: user.uid,
          email,
          nome,
          role: nivelFinal,
          criadoEm: new Date().toISOString(),
          ativo: true
        };
        if (fotoUrl) dadosPerfil.fotoUrl = fotoUrl;

        await setDoc(userRef, dadosPerfil, { merge: true });

        if (ehRootAdmin || nivelFinal === 'administrador' || nivelFinal === 'master') {
          const adminRef = doc(db, 'admins', user.uid);
          await setDoc(adminRef, {
            email,
            atribuidoEm: new Date().toISOString()
          }, { merge: true });
        }
      } catch (errFirestore) {
        console.warn('Aviso ao sincronizar perfil assíncrono no Firestore:', errFirestore);
      }
    })();

    return usuarioFinal;
  } catch (error: any) {
    console.warn('Aviso no fluxo popup do Firebase Auth:', error);

    // Se o usuário atual no Firebase já existe, aproveita-o com seu próprio e-mail e nível
    if (auth.currentUser && auth.currentUser.email) {
      const u = auth.currentUser;
      const isAdm = ROOT_ADMIN_EMAILS.some(adm => adm.toLowerCase() === u.email!.toLowerCase());
      const usuarioRecuperado: UsuarioGoogle = {
        id: u.uid,
        uid: u.uid,
        email: u.email!,
        nome: u.displayName || u.email!.split('@')[0],
        primeiroNome: (u.displayName || u.email!).split(' ')[0],
        fotoUrl: u.photoURL || undefined,
        autenticadoEm: new Date().toISOString(),
        tipoProvedor: 'google',
        nivelAcesso: isAdm ? 'master' : 'usuario'
      };
      salvarUsuarioLogado(usuarioRecuperado);
      autenticarComGoogleNoServidor(usuarioRecuperado).catch(() => {});
      return usuarioRecuperado;
    }

    const codigo = error?.code || '';
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') {
      throw new Error('A janela de login do Google foi fechada antes da conclusão. Tente novamente ou clique em "Entrar sem cadastro".');
    }
    if (codigo === 'auth/popup-blocked') {
      throw new Error('O navegador bloqueou a janela pop-up de login do Google. Permita pop-ups para este site ou utilize "Entrar sem cadastro".');
    }
    throw new Error(error?.message || 'Não foi possível concluir a autenticação com o Google.');
  }
}

export async function salvarUsuarioAutocadastroNoFirestore(
  usuario: { id: string; email: string; nome: string; nivelAcesso: string },
  celular?: string,
  senha?: string
): Promise<void> {
  try {
    const userRef = doc(db, 'users', usuario.id);
    await setDoc(userRef, {
      uid: usuario.id,
      email: usuario.email,
      nome: usuario.nome,
      celular: celular || '',
      senha: senha || '',
      role: usuario.nivelAcesso === 'master' ? 'master' : usuario.nivelAcesso === 'administrador' ? 'administrador' : 'usuario',
      criadoEm: new Date().toISOString(),
      criadoPor: 'autocadastro',
      ativo: true
    }, { merge: true });
  } catch (err) {
    console.warn('Aviso ao sincronizar autocadastro no Firestore:', err);
  }
}

/**
 * Registra histórico de auditoria de carga no Firestore
 */
export async function registrarCargaNoFirestore(
  modulo: 'MPS' | 'EMENDAS',
  nomeArquivo: string,
  totalRegistros: number,
  usuarioEmail: string,
  hashArquivo?: string,
  timestampCarga?: number
): Promise<void> {
  const ts = timestampCarga || Date.now();
  const cargaId = `carga_${modulo.toLowerCase()}_${ts}`;

  // 1. Atualiza primeiramente o documento público de status das bases para garantir sincronização de timestamps
  await salvarStatusBaseNoFirestore(modulo, ts, {
    nomeArquivo,
    usuarioEmail,
    totalRegistros
  });

  try {
    const cargaRef = doc(db, 'cargas', cargaId);
    await setDoc(cargaRef, {
      modulo,
      nomeArquivo: nomeArquivo.slice(0, 255),
      totalRegistros,
      dataCarga: new Date(ts).toISOString(),
      usuarioResponsavel: usuarioEmail,
      hashArquivo: hashArquivo || ''
    });
  } catch (err) {
    console.warn(`[Firestore] Aviso ao registrar log de auditoria em cargas/${cargaId}:`, err);
  }
}

export interface MetadadosStatusBase {
  nomeArquivo?: string;
  usuarioEmail?: string;
  totalRegistros?: number;
  dataHoraConsulta?: string;
}

/**
 * Salva o timestamp da última carga do administrador para sincronizar entre todos os usuários
 */
export async function salvarStatusBaseNoFirestore(
  modulo: 'MPS' | 'EMENDAS',
  timestamp: number = Date.now(),
  metadados?: MetadadosStatusBase
): Promise<void> {
  try {
    const docRef = doc(db, 'status_bases', 'atualizacao');
    const campoTimestamp = modulo === 'MPS' ? 'timestampCargaMps' : 'timestampCargaEmendas';
    const campoNomeArquivo = modulo === 'MPS' ? 'nomeArquivoMps' : 'nomeArquivoEmendas';
    const campoTotal = modulo === 'MPS' ? 'totalMedidasMps' : 'totalRegistrosEmendas';
    const campoDataHora = modulo === 'MPS' ? 'dataHoraConsultaMps' : 'dataHoraConsultaEmendas';

    const payload: Record<string, any> = {
      [campoTimestamp]: timestamp,
      dataUltimaAlteracao: new Date().toISOString()
    };

    if (metadados?.nomeArquivo) payload[campoNomeArquivo] = metadados.nomeArquivo;
    if (metadados?.usuarioEmail) payload.usuarioResponsavel = metadados.usuarioEmail;
    if (metadados?.totalRegistros !== undefined) payload[campoTotal] = metadados.totalRegistros;
    if (metadados?.dataHoraConsulta) payload[campoDataHora] = metadados.dataHoraConsulta;

    await setDoc(docRef, payload, { merge: true });
  } catch (err) {
    console.warn('Aviso ao salvar status de bases no Firestore:', err);
  }
}

/**
 * Obtém o status e timestamps de sincronização das bases diretamente do Firestore
 */
export async function obterStatusBasesFirestore(): Promise<{
  timestampCargaMps?: number;
  timestampCargaEmendas?: number;
  dataUltimaAlteracao?: string;
  nomeArquivoMps?: string;
  nomeArquivoEmendas?: string;
  usuarioResponsavel?: string;
  totalMedidasMps?: number;
  totalRegistrosEmendas?: number;
  dataHoraConsultaMps?: string;
  dataHoraConsultaEmendas?: string;
} | null> {
  try {
    const docRef = doc(db, 'status_bases', 'atualizacao');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as any;
    }
  } catch (err) {
    console.warn('[Firestore] Aviso ao obter status_bases:', err);
  }
  return null;
}

const TAMANHO_MAX_CHUNK_FIRESTORE = 600000; // ~600 KB por documento para nunca exceder o limite de 1 MiB do Firestore

/**
 * Persiste a base consolidada ativa no Firestore para replicação instantânea entre computadores,
 * navegadores e republicações de código do aplicativo (suporta particionamento automático em chunks).
 */
export async function salvarBaseConsolidadaNoFirestore(
  modulo: 'MPS' | 'EMENDAS',
  dados: any,
  metadados?: {
    nomeArquivo?: string;
    usuarioEmail?: string;
    timestampCarga?: number;
    dataHoraConsulta?: string;
  }
): Promise<void> {
  const ts = metadados?.timestampCarga || Date.now();
  const totalReg = dados?.medidas?.length || dados?.totalMedidas || dados?.totalRegistros || 0;
  const dataHora = metadados?.dataHoraConsulta || dados?.dataHoraConsulta || new Date(ts).toISOString();

  // 1. Atualiza IMEDIATAMENTE o documento global de status para que o timestamp nunca se perca
  await salvarStatusBaseNoFirestore(modulo, ts, {
    nomeArquivo: metadados?.nomeArquivo,
    usuarioEmail: metadados?.usuarioEmail,
    totalRegistros: totalReg,
    dataHoraConsulta: dataHora
  });

  try {
    const moduloId = modulo.toLowerCase();
    const docRef = doc(db, 'bases_consolidadas', moduloId);

    // Para MPs, evita duplicar linhasSiopDetalhadas na raiz se cada MP já possui suas linhasSiop
    let objetoParaSerializar = dados;
    if (
      modulo === 'MPS' &&
      dados &&
      typeof dados === 'object' &&
      Array.isArray(dados.medidas) &&
      Array.isArray(dados.linhasSiopDetalhadas) &&
      dados.medidas.some((m: any) => Array.isArray(m.linhasSiop) && m.linhasSiop.length > 0)
    ) {
      objetoParaSerializar = {
        ...dados,
        linhasSiopDetalhadas: []
      };
    }

    const dadosSerializados = typeof objetoParaSerializar === 'string'
      ? objetoParaSerializar
      : JSON.stringify(objetoParaSerializar);

    const usuarioUpload = metadados?.usuarioEmail || auth.currentUser?.email || 'DaniloPitarello@gmail.com';
    const nomeArquivoOriginal = metadados?.nomeArquivo || (modulo === 'MPS' ? 'consulta_siop.csv' : 'emendas_siop.csv');

    if (dadosSerializados.length <= TAMANHO_MAX_CHUNK_FIRESTORE) {
      await setDoc(docRef, {
        modulo,
        timestampCarga: ts,
        dataHoraConsulta: dataHora,
        nomeArquivoOriginal,
        usuarioUpload,
        totalRegistros: totalReg,
        isChunked: false,
        totalChunks: 1,
        dadosJson: dadosSerializados,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
    } else {
      // Particiona em múltiplos documentos de até 600 KB para suportar bases grandes sem erro de 1 MiB
      const chunks: string[] = [];
      for (let i = 0; i < dadosSerializados.length; i += TAMANHO_MAX_CHUNK_FIRESTORE) {
        chunks.push(dadosSerializados.slice(i, i + TAMANHO_MAX_CHUNK_FIRESTORE));
      }

      await Promise.all(
        chunks.map((chunkStr, idx) => {
          const chunkRef = doc(db, 'bases_consolidadas', `${moduloId}_chunk_${idx}`);
          return setDoc(chunkRef, {
            modulo,
            chunkIndex: idx,
            totalChunks: chunks.length,
            timestampCarga: ts,
            dadosChunk: chunkStr,
            atualizadoEm: new Date().toISOString()
          });
        })
      );

      await setDoc(docRef, {
        modulo,
        timestampCarga: ts,
        dataHoraConsulta: dataHora,
        nomeArquivoOriginal,
        usuarioUpload,
        totalRegistros: totalReg,
        isChunked: true,
        totalChunks: chunks.length,
        dadosJson: '',
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
    }
  } catch (err) {
    console.warn(`[Firestore] Aviso ao salvar base consolidada ${modulo} na nuvem:`, err);
  }
}

/**
 * Recupera a base consolidada persistida no provedor Firestore (remontando chunks se necessário)
 */
export async function obterBaseConsolidadaDoFirestore(
  modulo: 'MPS' | 'EMENDAS' = 'MPS'
): Promise<{
  dados: any;
  timestamp: number;
  dataHoraConsulta: string;
  nomeArquivo?: string;
} | null> {
  try {
    const moduloId = modulo.toLowerCase();
    const docRef = doc(db, 'bases_consolidadas', moduloId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      let dadosParseados = null;

      if (data?.isChunked && Number(data?.totalChunks) > 0) {
        const totalChunks = Number(data.totalChunks);
        const promessasChunks = [];
        for (let idx = 0; idx < totalChunks; idx++) {
          promessasChunks.push(getDoc(doc(db, 'bases_consolidadas', `${moduloId}_chunk_${idx}`)));
        }
        const snapsChunks = await Promise.all(promessasChunks);
        let jsonCompleto = '';
        for (const cSnap of snapsChunks) {
          if (cSnap.exists()) {
            jsonCompleto += String(cSnap.data()?.dadosChunk || '');
          }
        }
        if (jsonCompleto) {
          dadosParseados = JSON.parse(jsonCompleto);
        }
      } else if (data?.dadosJson) {
        dadosParseados = JSON.parse(data.dadosJson);
      } else if (data?.dados) {
        dadosParseados = data.dados;
      }

      if (dadosParseados) {
        // Recompõe linhasSiopDetalhadas a partir das medidas caso tenha sido compactado
        if (
          modulo === 'MPS' &&
          Array.isArray(dadosParseados.medidas) &&
          (!Array.isArray(dadosParseados.linhasSiopDetalhadas) || dadosParseados.linhasSiopDetalhadas.length === 0)
        ) {
          dadosParseados.linhasSiopDetalhadas = dadosParseados.medidas.flatMap((m: any) => m.linhasSiop || []);
        }

        let tsFinal = Number(data.timestampCarga) || 0;
        try {
          const statusGlobal = await obterStatusBasesFirestore();
          const tsStatus = modulo === 'MPS' ? statusGlobal?.timestampCargaMps : statusGlobal?.timestampCargaEmendas;
          if (tsStatus && tsStatus > tsFinal) {
            tsFinal = tsStatus;
          }
        } catch (_) {}

        return {
          dados: dadosParseados,
          timestamp: tsFinal,
          dataHoraConsulta: data.dataHoraConsulta || dadosParseados.dataHoraConsulta || '',
          nomeArquivo: data.nomeArquivoOriginal
        };
      }
    }
  } catch (err) {
    console.warn(`[Firestore] Falha ao recuperar base consolidada ${modulo}:`, err);
  }
  return null;
}

/**
 * Escuta atualizações dos timestamps de carga das bases no Firestore
 */
export function escutarStatusBasesFirestore(
  callback: (status: { 
    timestampCargaMps?: number; 
    timestampCargaEmendas?: number;
    dataHoraConsultaMps?: string;
    nomeArquivoMps?: string;
    nomeArquivoEmendas?: string;
    usuarioResponsavel?: string;
  }) => void
): () => void {
  try {
    const docRef = doc(db, 'status_bases', 'atualizacao');
    return onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.data() as any);
      }
    }, (err) => {
      console.warn('Aviso no listener de status_bases:', err);
    });
  } catch (e) {
    console.warn('Erro ao configurar listener de status_bases:', e);
    return () => {};
  }
}

/**
 * Escuta atualizações de cargas em tempo real
 */
export function escutarCargasEmTempoReal(callback: (cargas: any[]) => void): () => void {
  try {
    const colRef = collection(db, 'cargas');
    return onSnapshot(colRef, (snapshot) => {
      const lista = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(lista);
    }, (err) => {
      console.warn('Aviso no listener de cargas:', err);
    });
  } catch (e) {
    console.warn('Erro ao configurar listener de cargas:', e);
    return () => {};
  }
}

/**
 * Realiza logout tanto do Firebase quanto do armazenamento local
 */
export async function deslogarFirebase(): Promise<void> {
  try {
    await firebaseSignOut(auth);
  } catch (e) {
    console.warn('Erro ao deslogar do Firebase Auth:', e);
  }
  deslogarUsuario();
}
