import { obterChaveApiDados } from "./chaveApiStorage";

/**
 * Utilitário robusto para chamadas de API com proteção contra respostas HTML acidentais (<!doctype html...),
 * timeouts adequados e retentativas automáticas em reinicializações do servidor.
 */

export interface FetchJsonOptions extends RequestInit {
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export async function fetchJson<T = any>(
  url: string,
  options: FetchJsonOptions = {}
): Promise<T> {
  const {
    maxRetries = 2,
    retryDelayMs = 1200,
    timeoutMs = 60000,
    headers = {},
    ...restOptions
  } = options;

  let lastError: any = null;

  // Injeta automaticamente a chave da CGU se cadastrada localmente pelo usuário
  const chaveLocal = obterChaveApiDados();
  const authHeaders: Record<string, string> = {};
  if (chaveLocal) {
    authHeaders["chave-api-dados"] = chaveLocal;
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const mergedHeaders = {
        Accept: "application/json",
        ...authHeaders,
        ...headers,
      };

      const response = await fetch(url, {
        ...restOptions,
        headers: mergedHeaders,
        signal: options.signal || controller.signal,
      });

      clearTimeout(timer);

      const contentType = response.headers.get("content-type") || "";
      const isJson = contentType.toLowerCase().includes("application/json");

      // Se a resposta retornou HTML (ex: 502/504 Bad Gateway ou Vite index.html durante reload/boot do dev server)
      if (!isJson) {
        const textContent = await response.text();
        const isHtml = textContent.trim().startsWith("<");

        if (isHtml || !response.ok) {
          const statusDesc = response.status ? `(HTTP ${response.status})` : "";
          
          // Quando uma rota /api retorna HTML (ex: index.html no Vite dev mode),
          // é uma condição puramente transitória de aquecimento ou reinicialização do servidor.
          // Permitimos até 6 tentativas com backoff para cobrir a janela de compilação/inicialização do tsx/Express.
          const effectiveMaxRetries = isHtml ? Math.max(maxRetries, 6) : maxRetries;

          if (attempt < effectiveMaxRetries) {
            const delay = Math.min(retryDelayMs * (attempt + 1), 3000);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }

          const msg = isHtml
            ? "O servidor está em processo de inicialização. Por favor, aguarde alguns instantes e tente novamente."
            : textContent.trim()
            ? `Erro na comunicação com a API ${statusDesc}: ${textContent.slice(0, 150)}`
            : `Erro temporário na comunicação com o servidor ${statusDesc}. Por favor, tente novamente.`;

          throw new Error(msg);
        }
      }

      // Se status HTTP não for 2xx
      if (!response.ok) {
        let errorMsg = `Erro na requisição (HTTP ${response.status})`;
        try {
          const errData = await response.json();
          if (errData && (errData.erro || errData.mensagem || errData.message)) {
            errorMsg = errData.erro || errData.mensagem || errData.message;
          }
        } catch {
          // ignora falha de parse
        }
        throw new Error(errorMsg);
      }

      // Parse JSON seguro
      const data = await response.json();
      return data as T;
    } catch (err: any) {
      lastError = err;

      // Se a requisição foi abortada pelo chamador, não tenta novamente
      if (err.name === "AbortError" && options.signal?.aborted) {
        throw err;
      }

      // Se ainda temos tentativas, aguarda antes da próxima
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastError || new Error("Falha ao comunicar com o servidor da API.");
}
