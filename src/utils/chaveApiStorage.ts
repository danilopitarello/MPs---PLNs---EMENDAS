/**
 * Gerenciador de Chave de API do Portal da Transparência (CGU)
 * 
 * Responsabilidades:
 * 1. Armazenar localmente a chave exclusiva do usuário no navegador (localStorage).
 * 2. Disponibilizar a chave para todas as requisições enviadas às APIs do Portal da Transparência.
 * 3. Gerar os cabeçalhos HTTP necessários no padrão exigido pela CGU:
 *    [{"key":"chave-api-dados","value":"[chave cadastrada pelo usuário]"}]
 * 4. Notificar componentes via eventos quando a chave for atualizada ou removida.
 */

const STORAGE_KEY = 'portal_transparencia_chave_api';
const EVENT_NAME = 'portal_transparencia_chave_alterada';

export interface StatusChaveApi {
  configurada: boolean;
  chaveMascarada: string;
  tamanho: number;
}

/**
 * Obtém a chave de API cadastrada pelo usuário no armazenamento local
 */
export function obterChaveApiDados(): string {
  try {
    const chave = localStorage.getItem(STORAGE_KEY);
    return chave ? chave.trim() : '';
  } catch (err) {
    console.warn('[ChaveApiStorage] Não foi possível acessar localStorage:', err);
    return '';
  }
}

/**
 * Salva localmente a chave de API exclusiva do usuário
 */
export function salvarChaveApiDados(chave: string): void {
  try {
    const chaveLimpa = (chave || '').trim();
    if (chaveLimpa) {
      localStorage.setItem(STORAGE_KEY, chaveLimpa);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    dispararEventoAlteracao();
    import('../services/persistenciaGlobalService')
      .then(m => m.salvarPreferenciasEConfiguracoesNoProvedor())
      .catch(() => {});
  } catch (err) {
    console.error('[ChaveApiStorage] Erro ao salvar chave no localStorage:', err);
  }
}

/**
 * Remove a chave de API do armazenamento local
 */
export function removerChaveApiDados(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    dispararEventoAlteracao();
  } catch (err) {
    console.error('[ChaveApiStorage] Erro ao remover chave do localStorage:', err);
  }
}

/**
 * Verifica se o usuário possui uma chave cadastrada localmente
 */
export function temChaveApiDados(): boolean {
  return obterChaveApiDados().length > 0;
}

/**
 * Retorna o status e máscara da chave cadastrada
 */
export function obterStatusChave(): StatusChaveApi {
  const chave = obterChaveApiDados();
  if (!chave) {
    return {
      configurada: false,
      chaveMascarada: '',
      tamanho: 0
    };
  }

  const tamanho = chave.length;
  let mascarada = '';
  if (tamanho <= 8) {
    mascarada = '••••••••';
  } else {
    const inicio = chave.substring(0, 4);
    const fim = chave.substring(tamanho - 4);
    mascarada = `${inicio}${'•'.repeat(Math.max(4, tamanho - 8))}${fim}`;
  }

  return {
    configurada: true,
    chaveMascarada: mascarada,
    tamanho
  };
}

/**
 * Retorna os headers HTTP formatados para envio na requisição.
 * Em conformidade com a especificação:
 * [{"key":"chave-api-dados","value":"[chave cadastrada pelo usuário]"}]
 */
export function obterHeaderChaveApi(): Record<string, string> {
  const chave = obterChaveApiDados();
  if (!chave) {
    return {};
  }
  return {
    'chave-api-dados': chave
  };
}

/**
 * Alias para obterHeaderChaveApi
 */
export const obterHeadersComChaveApiDados = obterHeaderChaveApi;

/**
 * Mescla headers padrão com o header de autenticação da CGU
 */
export function mesclarHeadersComChaveApi(headersIniciais: Record<string, string> = {}): Record<string, string> {
  const headerChave = obterHeaderChaveApi();
  return {
    ...headersIniciais,
    ...headerChave
  };
}

/**
 * Dispara evento global de atualização da chave
 */
function dispararEventoAlteracao(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { configurada: temChaveApiDados() } }));
    }
  } catch {
    // ignore
  }
}

/**
 * Registra ouvinte para alterações da chave de API
 */
export function escutarAlteracaoChaveApi(callback: (status: StatusChaveApi) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const listener = () => {
    callback(obterStatusChave());
  };

  window.addEventListener(EVENT_NAME, listener);
  window.addEventListener('storage', listener);

  return () => {
    window.removeEventListener(EVENT_NAME, listener);
    window.removeEventListener('storage', listener);
  };
}
