import React, { useState, useEffect } from "react";
import { 
  Bot, 
  X, 
  KeyRound, 
  Copy, 
  Check, 
  Code2, 
  Terminal, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  Sparkles, 
  FileText, 
  ShieldCheck, 
  RefreshCw,
  ExternalLink,
  Cpu
} from "lucide-react";
import { UsuarioGoogle } from "../utils/googleAuthUtils";

interface ModalApiAgenteIaProps {
  aberto: boolean;
  onFechar: () => void;
  usuarioAtual?: UsuarioGoogle | null;
  onCargaSucesso?: () => void;
}

export const ModalApiAgenteIa: React.FC<ModalApiAgenteIaProps> = ({
  aberto,
  onFechar,
  usuarioAtual,
  onCargaSucesso
}) => {
  const [chaveAgente, setChaveAgente] = useState<string>("");
  const [usuarioEmail, setUsuarioEmail] = useState<string>("DaniloPitarello@gmail.com");
  const [copiadoChave, setCopiadoChave] = useState<boolean>(false);
  const [copiadoCurl, setCopiadoCurl] = useState<boolean>(false);
  const [copiadoPython, setCopiadoPython] = useState<boolean>(false);
  const [copiadoNode, setCopiadoNode] = useState<boolean>(false);
  const [abaAtiva, setAbaAtiva] = useState<"CURL" | "PYTHON" | "NODEJS" | "TESTE">("CURL");
  
  // Estado para o teste interativo
  const [moduloTeste, setModuloTeste] = useState<"MPS" | "EMENDAS">("MPS");
  const [csvTesteInput, setCsvTesteInput] = useState<string>(
    "MP;Exercicio;Acao;Dotacao;Empenhado;Pago\n999/2026;2026;0001;1000000;500000;250000"
  );
  const [testando, setTestando] = useState<boolean>(false);
  const [resultadoTeste, setResultadoTeste] = useState<any>(null);

  useEffect(() => {
    if (aberto) {
      if (usuarioAtual?.email) {
        setUsuarioEmail(usuarioAtual.email);
      }
      carregarConfigAgente();
    }
  }, [aberto, usuarioAtual]);

  const carregarConfigAgente = async () => {
    try {
      const resp = await fetch("/api/agente-ia/config");
      if (resp.ok) {
        const json = await resp.json();
        if (json.sucesso && json.config?.chaveAgenteSecret) {
          setChaveAgente(json.config.chaveAgenteSecret);
          if (json.config.usuarioEmailAutorizado) {
            setUsuarioEmail(json.config.usuarioEmailAutorizado);
          }
        }
      }
    } catch (err) {
      console.warn("Erro ao carregar chave do agente de IA:", err);
    }
  };

  if (!aberto) return null;

  const urlEndpoint = typeof window !== "undefined" 
    ? `${window.location.origin}/api/agente-ia/carga`
    : "/api/agente-ia/carga";

  const tokenExibicao = chaveAgente || "agente_ia_sec_danilopitarello_key2026";

  const codigoCurl = `curl -X POST "${urlEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${tokenExibicao}" \\
  -H "X-User-Email: ${usuarioEmail}" \\
  -d '{
    "modulo": "${moduloTeste}",
    "nomeArquivo": "consulta_siop_${moduloTeste.toLowerCase()}_2026.csv",
    "conteudo": "MP;Ano;Dotacao\\n999/2026;2026;5000000000"
  }'`;

  const codigoPython = `import requests

url = "${urlEndpoint}"
headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer ${tokenExibicao}",
    "X-User-Email": "${usuarioEmail}"
}

payload = {
    "modulo": "${moduloTeste}",
    "nomeArquivo": "carga_automática_agente.csv",
    "conteudo": """MP;Exercicio;Acao;Dotacao;Empenhado;Pago
999/2026;2026;0001;1000000000;500000000;250000000"""
}

response = requests.post(url, json=payload, headers=headers)
print("Status Code:", response.status_code)
print("Resposta do Provedor:", response.json())`;

  const codigoNode = `const fetch = require('node-fetch');

async function enviarCargaAgente() {
  const url = "${urlEndpoint}";
  const headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer ${tokenExibicao}",
    "X-User-Email": "${usuarioEmail}"
  };

  const body = JSON.stringify({
    modulo: "${moduloTeste}",
    nomeArquivo: "carga_agente_node.csv",
    conteudo: "MP;Ano;Dotacao\\n999/2026;2026;5000000"
  });

  const response = await fetch(url, { method: "POST", headers, body });
  const json = await response.json();
  console.log("Resultado da Carga:", json);
}

enviarCargaAgente();`;

  const copiarTexto = (texto: string, setCopiado: (val: boolean) => void) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  const handleExecutarTesteAgente = async () => {
    try {
      setTestando(true);
      setResultadoTeste(null);

      const resp = await fetch("/api/agente-ia/carga", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${tokenExibicao}`,
          "X-User-Email": usuarioEmail
        },
        body: JSON.stringify({
          modulo: moduloTeste,
          nomeArquivo: `teste_agente_${moduloTeste.toLowerCase()}.csv`,
          conteudo: csvTesteInput
        })
      });

      const json = await resp.json();
      setResultadoTeste(json);

      if (json.sucesso && onCargaSucesso) {
        onCargaSucesso();
      }
    } catch (err: any) {
      setResultadoTeste({
        sucesso: false,
        erro: err.message || "Falha de rede ao conectar à API do Agente."
      });
    } finally {
      setTestando(false);
    }
  };

  return (
    <div 
      id="modal-api-agente-ia-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onFechar}
    >
      <div 
        id="modal-api-agente-ia-card"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-[#003366] text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b border-[#002244] shadow-xs shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center border border-purple-300/30 shadow-inner shrink-0">
              <Bot className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-wide text-white uppercase">
                  API do Agente de IA
                </h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-400/25 text-purple-200 border border-purple-300/30">
                  Carga Automática
                </span>
              </div>
              <p className="text-xs text-blue-100/90 font-medium">
                Endpoint e autenticação para agentes de IA carregarem arquivos em nome de <strong className="text-amber-200">{usuarioEmail}</strong>
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-api-agente"
            onClick={onFechar}
            className="text-white/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo com rolagem */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-slate-700 text-xs flex-1">
          
          {/* Card de Identificação da Conta do Usuário e Token */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                  Conta Autorizada:
                </span>
                <span className="font-bold text-[#003366] bg-blue-50 px-2 py-0.5 rounded border border-blue-200 font-mono text-xs">
                  {usuarioEmail}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Permissão de Administrador Ativa
              </span>
            </div>

            {/* Chave do Agente */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-extrabold text-slate-800 flex items-center gap-1.5 text-xs">
                  <KeyRound className="w-3.5 h-3.5 text-[#003366]" />
                  <span>Chave Secret do Agente de IA (Bearer Token):</span>
                </label>
                <button
                  type="button"
                  onClick={() => copiarTexto(tokenExibicao, setCopiadoChave)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#003366] hover:underline cursor-pointer"
                >
                  {copiadoChave ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Chave Copiada!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Chave</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-300 font-mono text-xs text-slate-900 flex items-center justify-between shadow-2xs">
                <span className="truncate select-all font-semibold tracking-wider text-slate-800">
                  {tokenExibicao}
                </span>
              </div>
            </div>
          </div>

          {/* Seletor de Código de Exemplo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-[#003366]" />
                <span className="font-extrabold text-slate-800 text-xs">
                  Exemplos de Código para o Agente de IA:
                </span>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  onClick={() => setAbaAtiva("CURL")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    abaAtiva === "CURL" ? "bg-[#003366] text-white shadow-2xs" : "text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  cURL
                </button>
                <button
                  onClick={() => setAbaAtiva("PYTHON")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    abaAtiva === "PYTHON" ? "bg-[#003366] text-white shadow-2xs" : "text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  Python
                </button>
                <button
                  onClick={() => setAbaAtiva("NODEJS")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    abaAtiva === "NODEJS" ? "bg-[#003366] text-white shadow-2xs" : "text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  Node.js
                </button>
                <button
                  onClick={() => setAbaAtiva("TESTE")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                    abaAtiva === "TESTE" ? "bg-purple-700 text-white shadow-2xs" : "text-purple-800 hover:bg-purple-100"
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>Testar ao Vivo</span>
                </button>
              </div>
            </div>

            {/* Bloco de Código Exibido */}
            {abaAtiva === "CURL" && (
              <div className="relative rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto shadow-inner border border-slate-800">
                <button
                  type="button"
                  onClick={() => copiarTexto(codigoCurl, setCopiadoCurl)}
                  className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer border border-slate-700"
                >
                  {copiadoCurl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiadoCurl ? "Copiado!" : "Copiar cURL"}</span>
                </button>
                <pre>{codigoCurl}</pre>
              </div>
            )}

            {abaAtiva === "PYTHON" && (
              <div className="relative rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto shadow-inner border border-slate-800">
                <button
                  type="button"
                  onClick={() => copiarTexto(codigoPython, setCopiadoPython)}
                  className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer border border-slate-700"
                >
                  {copiadoPython ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiadoPython ? "Copiado!" : "Copiar Python"}</span>
                </button>
                <pre>{codigoPython}</pre>
              </div>
            )}

            {abaAtiva === "NODEJS" && (
              <div className="relative rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto shadow-inner border border-slate-800">
                <button
                  type="button"
                  onClick={() => copiarTexto(codigoNode, setCopiadoNode)}
                  className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer border border-slate-700"
                >
                  {copiadoNode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiadoNode ? "Copiado!" : "Copiar Node.js"}</span>
                </button>
                <pre>{codigoNode}</pre>
              </div>
            )}

            {/* Painel Interativo de Teste Direto */}
            {abaAtiva === "TESTE" && (
              <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-purple-700" />
                    <span className="font-extrabold text-purple-900 text-xs">
                      Simulador de Envios do Agente de IA:
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-700">Módulo:</label>
                    <select
                      value={moduloTeste}
                      onChange={(e) => setModuloTeste(e.target.value as "MPS" | "EMENDAS")}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-bold text-xs text-slate-800 focus:ring-2 focus:ring-purple-600"
                    >
                      <option value="MPS">Medidas Provisórias (MPS)</option>
                      <option value="EMENDAS">Emendas Parlamentares</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Conteúdo CSV do Arquivo Enviado pelo Agente:
                  </label>
                  <textarea
                    rows={4}
                    value={csvTesteInput}
                    onChange={(e) => setCsvTesteInput(e.target.value)}
                    className="w-full p-2.5 font-mono text-xs bg-white border border-purple-300 rounded-xl focus:ring-2 focus:ring-purple-600 text-slate-800"
                    placeholder="Cole aqui as linhas CSV para o teste de envio..."
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleExecutarTesteAgente}
                    disabled={testando || !csvTesteInput.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    <Send className={`w-3.5 h-3.5 ${testando ? "animate-spin" : ""}`} />
                    <span>{testando ? "Processando Carga do Agente..." : "Disparar Carga via API de Agente"}</span>
                  </button>

                  <span className="text-[10px] text-slate-500 font-medium">
                    Envia requisição autêntica para <code className="font-bold">/api/agente-ia/carga</code>
                  </span>
                </div>

                {resultadoTeste && (
                  <div className={`p-3 rounded-xl border text-xs font-mono space-y-1 animate-in fade-in duration-100 ${
                    resultadoTeste.sucesso 
                      ? "bg-emerald-50 border-emerald-300 text-emerald-950" 
                      : "bg-red-50 border-red-300 text-red-950"
                  }`}>
                    <div className="flex items-center justify-between font-bold border-b border-emerald-200/80 pb-1">
                      <span>{resultadoTeste.sucesso ? "✓ Sucesso no Processamento" : "✕ Erro na Resposta"}</span>
                      <span>{resultadoTeste.timestampCarga ? new Date(resultadoTeste.timestampCarga).toLocaleTimeString("pt-BR") : ""}</span>
                    </div>
                    <pre className="text-[10px] overflow-x-auto whitespace-pre-wrap mt-1">
                      {JSON.stringify(resultadoTeste, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Informações de Segurança */}
          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-snug space-y-1">
              <p>
                <strong>Como funciona a autorização:</strong> A API valida que a chave de autenticação pertence à sua conta de administrador (<code className="font-bold">DaniloPitarello@gmail.com</code>).
              </p>
              <p>
                Qualquer arquivo enviado pelo seu Agente de IA atualizará a base no provedor, salvará uma cópia bruta para auditoria e registrará a carga com o seu nome e timestamp em tempo real.
              </p>
            </div>
          </div>

        </div>

        {/* Rodapé com Fechar */}
        <div className="bg-slate-50 px-5 sm:px-6 py-3.5 border-t border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 font-medium">
            <Bot className="w-4 h-4 text-purple-600" />
            <span>Endpoint Oficial de Integração com Agentes de IA</span>
          </div>

          <button
            type="button"
            id="btn-fechar-modal-api-agente-rodape"
            onClick={onFechar}
            className="px-4 py-2 rounded-xl bg-[#003366] hover:bg-[#002244] text-white font-bold text-xs transition shadow-xs cursor-pointer"
          >
            Concluído
          </button>
        </div>
      </div>
    </div>
  );
};
