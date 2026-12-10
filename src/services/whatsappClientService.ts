/**
 * Serviço de Conexão e Gerenciamento do WhatsApp no Cliente (Frontend)
 * Conecta-se às rotas /api/whatsapp do servidor Node.js
 */

export interface WhatsAppStatusCliente {
  conectado: boolean;
  status: 'DESCONECTADO' | 'AGUARDANDO_QR' | 'CONECTADO';
  telefoneConectado?: string;
  nomeConectado?: string;
  conectadoEm?: string;
  ultimoQrCode?: string;
  qrCodeGeradoEm?: string;
  tokenPareamento?: string;
}

/**
 * Obtém o status da sessão do WhatsApp no servidor
 */
export async function obterStatusWhatsAppServidor(): Promise<WhatsAppStatusCliente | null> {
  try {
    const res = await fetch('/api/whatsapp/status');
    if (res.ok) {
      const json = await res.json();
      return json?.dados || null;
    }
  } catch (err) {
    console.warn('[WhatsAppClient] Erro ao obter status:', err);
  }
  return null;
}

/**
 * Solicita a geração de um novo QR Code para pareamento
 */
export async function gerarQrCodeWhatsAppServidor(): Promise<{ qrCodeDataUrl: string; token: string }> {
  const res = await fetch('/api/whatsapp/gerar-qr', { method: 'POST' });
  const json = await res.json();
  if (!res.ok || !json.sucesso) {
    throw new Error(json.erro || 'Falha ao gerar QR Code do WhatsApp.');
  }
  return json.dados;
}

/**
 * Confirma pareamento simulado ou imediato (ex: teste rápido ou webhook)
 */
export async function confirmarPareamentoWhatsAppServidor(params: {
  telefone: string;
  nome?: string;
}): Promise<WhatsAppStatusCliente> {
  const res = await fetch('/api/whatsapp/confirmar-pareamento', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  const json = await res.json();
  if (!res.ok || !json.sucesso) {
    throw new Error(json.erro || 'Falha ao confirmar pareamento do WhatsApp.');
  }
  return json.dados;
}

/**
 * Desconecta a sessão ativa do WhatsApp no servidor
 */
export async function desconectarWhatsAppServidor(): Promise<WhatsAppStatusCliente> {
  const res = await fetch('/api/whatsapp/desconectar', { method: 'POST' });
  const json = await res.json();
  if (!res.ok || !json.sucesso) {
    throw new Error(json.erro || 'Falha ao desconectar WhatsApp.');
  }
  return json.dados;
}

/**
 * Dispara mensagem de teste via WhatsApp
 */
export async function testarEnvioWhatsAppServidor(params: {
  telefone: string;
  mensagem?: string;
}): Promise<{ sucesso: boolean; mensagem: string; detalhes?: any }> {
  const res = await fetch('/api/whatsapp/testar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  return await res.json();
}
