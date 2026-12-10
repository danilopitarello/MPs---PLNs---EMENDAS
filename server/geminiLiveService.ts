import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { consultarSiopMedidasProvisorias } from "./siopService";

let genAiClient: GoogleGenAI | null = null;

function getGenAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  if (!genAiClient) {
    genAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return genAiClient;
}

export function setupGeminiLiveWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ server, path: "/live" });

  wss.on("error", (err) => {
    console.error("[Live API] Erro no servidor WebSocket:", err?.message || err);
  });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    console.log("[Live API] Novo cliente WebSocket conectado para chat por voz ao vivo.");

    const ai = getGenAiClient();

    if (!ai) {
      console.warn("[Live API] GEMINI_API_KEY não configurada. Notificando cliente para modo de voz assistido com voz feminina.");
      clientWs.send(JSON.stringify({
        type: "status",
        status: "fallback_available",
        message: "Chave Gemini não detectada no ambiente. Ativando síntese e reconhecimento de voz de alta fidelidade com voz feminina."
      }));

      clientWs.on("message", async (raw) => {
        try {
          const data = JSON.parse(raw.toString());
          if (data.text) {
            // Consulta rápida para voz
            const res = await consultarSiopMedidasProvisorias([2026, 2025]);
            clientWs.send(JSON.stringify({
              type: "text_response",
              text: `Olá! Sou Alle. Mapeei ${res.totalMedidas} Medidas Provisórias no SIOP totalizando R$ ${(res.totaisGerais.dotacaoTotal / 1e9).toFixed(2)} bilhões. Como posso orientar sobre o orçamento?`
            }));
          }
        } catch (e) {}
      });
      return;
    }

    let liveSession: any = null;

    try {
      // Iniciar sessão de voz ao vivo com voz feminina ("Aoede" ou "Kore")
      liveSession = await ai.live.connect({
        model: "gemini-2.0-flash-exp",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Aoede", // Voz Feminina expressiva, suave e clara
              },
            },
          },
          systemInstruction: `Você é Alle, Assessora Legislativa Automatizada com voz feminina calorosa, segura, ágil e profissional.
Você é especialista em Orçamento Público da União, SIOP, Medidas Provisórias de Crédito Extraordinário, Suplementar e Especial, além de Direito Constitucional Orçamentário (Art. 167, § 2º e Art. 62 da CF/88 e Lei 4.320/64).

DIRETRIZES DE VOZ AO VIVO:
1. Responda sempre em Português do Brasil com entonação fluida, natural, concisa e de fácil compreensão auditiva.
2. Evite falar símbolos complexos ou URLs longas em áudio; fale os números de forma arredondada ou clara (ex: "duzentos e quarenta e seis milhões de reais", "trinta e oito bilhões").
3. Você tem total autoridade para explicar a execução orçamentária dos anos de 2024, 2025 e 2026.
4. Se o usuário interromper ou perguntar algo novo, adapte-se imediatamente.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            try {
              // Áudio recebido do Gemini Live
              const audioBase64 = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
              if (audioBase64) {
                clientWs.send(JSON.stringify({
                  type: "audio",
                  audio: audioBase64
                }));
              }

              // Interrupção quando o usuário fala por cima
              if (message.serverContent?.interrupted) {
                clientWs.send(JSON.stringify({
                  type: "interrupted",
                  interrupted: true
                }));
              }

              // Transcrição ou mensagem de texto do modelo
              const textPart = message.serverContent?.modelTurn?.parts?.find(p => p.text)?.text;
              if (textPart) {
                clientWs.send(JSON.stringify({
                  type: "transcript",
                  text: textPart
                }));
              }
            } catch (err) {
              console.error("[Live API] Erro ao repassar mensagem ao cliente:", err);
            }
          },
          onclose: () => {
            console.log("[Live API] Sessão Live encerrada pelo Gemini.");
            try {
              clientWs.send(JSON.stringify({ type: "status", status: "closed" }));
            } catch (e) {}
          },
          onerror: (err) => {
            console.error("[Live API] Erro na sessão Live:", err);
            try {
              clientWs.send(JSON.stringify({
                type: "error",
                error: err.message || "Erro na conexão de voz ao vivo com Gemini"
              }));
            } catch (e) {}
          }
        },
      });

      clientWs.send(JSON.stringify({
        type: "status",
        status: "connected",
        voice: "Aoede (Feminina)",
        model: "gemini-2.0-flash-exp (Live Real-Time Audio)"
      }));

      // Receber áudio do microfone do usuário e repassar para a sessão Live
      clientWs.on("message", (data) => {
        try {
          const payload = JSON.parse(data.toString());

          if (payload.audio && liveSession) {
            liveSession.sendRealtimeInput({
              audio: {
                data: payload.audio,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          } else if (payload.text && liveSession) {
            liveSession.sendRealtimeInput({
              text: payload.text
            });
          }
        } catch (err) {
          console.error("[Live API] Erro ao processar áudio do cliente:", err);
        }
      });

      clientWs.on("close", () => {
        console.log("[Live API] Cliente WebSocket desconectado.");
        if (liveSession) {
          try {
            liveSession.close();
          } catch (e) {}
        }
      });

    } catch (error: any) {
      console.error("[Live API] Falha ao inicializar Gemini Live Connect:", error);
      clientWs.send(JSON.stringify({
        type: "error",
        error: error.message || "Falha ao conectar à API de voz em tempo real",
        fallback: true
      }));
    }
  });
}
