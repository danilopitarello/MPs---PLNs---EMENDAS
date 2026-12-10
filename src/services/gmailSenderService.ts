/**
 * Serviço de envio de e-mails via Google Workspace Gmail API (POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send)
 * Monta mensagens em conformidade estrita com o padrão MIME RFC 2822 e envia anexos HTML autônomos.
 */

export interface AnexoEmailGenerico {
  nome: string;
  conteudoHtml?: string;
  base64?: string;
  mimeType?: string;
}

export interface MensagemEnvioEmail {
  to: string[];
  subject: string;
  bodyText?: string;
  nomeAnexo?: string;
  conteudoHtmlAnexo?: string;
  anexos?: AnexoEmailGenerico[];
}

/**
 * Converte string UTF-8 para Base64 de forma robusta
 */
export function encodeUtf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Converte base64 padrão para Base64URL-safe (exigido pela Gmail API)
 */
export function base64UrlEncode(str: string): string {
  return str.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Monta o documento MIME RFC 2822 completo contendo cabeçalhos, corpo de texto e anexos codificados
 */
export function construirMensagemMimeRfc2822(params: MensagemEnvioEmail, emailRemetente?: string): string {
  const boundary = `boundary_ptsenado_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const remetenteHeader = emailRemetente ? `From: ${emailRemetente}\r\n` : '';
  const toHeader = `To: ${params.to.join(', ')}\r\n`;
  
  // Codificação RFC 2047 do assunto
  const subjectEncoded = `=?UTF-8?B?${encodeUtf8ToBase64(params.subject)}?=`;
  const subjectHeader = `Subject: ${subjectEncoded}\r\n`;

  const corpoTexto = params.bodyText || [
    "Prezado(a),",
    "",
    "Segue em anexo o relatório analítico institucional gerado automaticamente pelo sistema de Acompanhamento Orçamentário (PT no Senado), de acordo com os filtros previamente configurados.",
    "",
    `Data/Hora de geração: ${new Date().toLocaleString("pt-BR")}`,
    "",
    "Para visualizar os dados com gráficos e tabelas completas, abra os arquivos anexos.",
    "",
    "---",
    "Liderança do PT no Senado Federal"
  ].join("\r\n");

  // Lista consolidada de anexos
  const listaAnexos: Array<{ nome: string; mimeType: string; base64: string }> = [];

  if (params.anexos && params.anexos.length > 0) {
    for (const anexo of params.anexos) {
      const b64 = anexo.base64 || (anexo.conteudoHtml ? encodeUtf8ToBase64(anexo.conteudoHtml) : '');
      if (b64) {
        listaAnexos.push({
          nome: anexo.nome,
          mimeType: anexo.mimeType || 'application/octet-stream',
          base64: b64
        });
      }
    }
  } else if (params.nomeAnexo && params.conteudoHtmlAnexo) {
    listaAnexos.push({
      nome: params.nomeAnexo,
      mimeType: 'text/html; charset=utf-8',
      base64: encodeUtf8ToBase64(params.conteudoHtmlAnexo)
    });
  }

  let mime = "";
  if (remetenteHeader) mime += remetenteHeader;
  mime += toHeader;
  mime += subjectHeader;
  mime += `MIME-Version: 1.0\r\n`;
  mime += `Content-Type: multipart/mixed; boundary="${boundary}"\r\n\r\n`;

  // Parte 1: Texto explicativo
  mime += `--${boundary}\r\n`;
  mime += `Content-Type: text/plain; charset="UTF-8"\r\n`;
  mime += `Content-Transfer-Encoding: 8bit\r\n\r\n`;
  mime += `${corpoTexto}\r\n\r\n`;

  // Parte 2: Arquivos anexos
  for (const anexo of listaAnexos) {
    const anexoLinhas = anexo.base64.match(/.{1,76}/g)?.join("\r\n") || anexo.base64;
    mime += `--${boundary}\r\n`;
    mime += `Content-Type: ${anexo.mimeType}; name="${anexo.nome}"\r\n`;
    mime += `Content-Disposition: attachment; filename="${anexo.nome}"\r\n`;
    mime += `Content-Transfer-Encoding: base64\r\n\r\n`;
    mime += `${anexoLinhas}\r\n\r\n`;
  }

  mime += `--${boundary}--\r\n`;

  return mime;
}

/**
 * Dispara e-mail com anexo HTML utilizando a API oficial do Gmail
 */
export async function enviarEmailGmailComAnexoHtml(
  params: MensagemEnvioEmail,
  accessToken: string,
  emailRemetente?: string
): Promise<{ id: string; threadId: string }> {
  if (!params.to || params.to.length === 0) {
    throw new Error("Nenhum destinatário informado para o envio do relatório.");
  }
  if (!params.conteudoHtmlAnexo && (!params.anexos || params.anexos.length === 0)) {
    throw new Error("Conteúdo ou anexo do relatório está vazio.");
  }
  if (!accessToken) {
    throw new Error("Token de autenticação do Google Workspace (Gmail) não fornecido ou expirado.");
  }

  // Monta a mensagem MIME RFC 2822
  const mimeStr = construirMensagemMimeRfc2822(params, emailRemetente);
  const rawBase64 = encodeUtf8ToBase64(mimeStr);
  const rawBase64Url = base64UrlEncode(rawBase64);

  const resposta = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      raw: rawBase64Url
    })
  });

  const json = await resposta.json();
  if (!resposta.ok) {
    const msgErro = json?.error?.message || `Falha no envio (Status ${resposta.status})`;
    console.error("[Gmail API] Erro no envio de e-mail:", json);
    throw new Error(msgErro);
  }

  return {
    id: json.id,
    threadId: json.threadId
  };
}
