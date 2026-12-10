import { PLNRegistro } from "../types/pln";
import { obterStatusPln, estaEmFaseEmendas, temRelatorDesignado } from "./plnStatusUtils";
import { obterUltimaAtualizacaoPlns } from "./periodoAtualizacaoUtils";
import { obterPartesDataHoraBrasilia } from "./dateUtils";
import { gerarLinkPlanaltoPln, gerarLinkCongressoPln, gerarLinkLeiPromulgada } from "./senadoUtils";

function escapeHtml(str?: string | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatarCentavosParaReais(centavos?: string | null): string {
  if (!centavos) return "R$ 0,00";
  try {
    const num = Number(centavos.replace(/\D/g, "") || "0") / 100;
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  } catch {
    return "R$ 0,00";
  }
}

function obterDataAtualizacaoFormatada(ano: number): string {
  try {
    const cacheAno = localStorage.getItem(`plns:${ano}:updatedAt`);
    if (cacheAno) {
      const d = new Date(cacheAno);
      if (!isNaN(d.getTime())) {
        const { dia, mes, ano: a, hora, minuto } = obterPartesDataHoraBrasilia(d);
        return `${dia}/${mes}/${a} às ${hora}:${minuto}`;
      }
    }
    const ts = obterUltimaAtualizacaoPlns();
    if (ts > 0) {
      const { dia, mes, ano: a, hora, minuto } = obterPartesDataHoraBrasilia(new Date(ts));
      return `${dia}/${mes}/${a} às ${hora}:${minuto}`;
    }
  } catch {
    // fallback
  }
  const { dia, mes, ano: a, hora, minuto } = obterPartesDataHoraBrasilia(new Date());
  return `${dia}/${mes}/${a} às ${hora}:${minuto}`;
}

function formatarDataIso(dataStr?: string | null): string {
  if (!dataStr) return "—";
  try {
    const limpo = dataStr.split("T")[0];
    const partes = limpo.split("-");
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
  } catch {
    // fallback
  }
  return dataStr;
}

/**
 * Gera o relatório HTML de PLNs inspirado rigorosamente no relatório de Medidas Provisórias (exportHtmlMpReport.ts):
 * - Tailwind CSS nativo via CDN para fidelidade visual absoluta
 * - Cabeçalho institucional com logo ptnosenado
 * - Barra de ações no-print: Imprimir (landscape), Baixar Arquivo HTML, Exportar CSV e Excel (.xls)
 * - Auto-scroll horizontal suave na aproximação do cursor do mouse das bordas da tabela
 * - Painel de Totais compacto e harmônico
 * - Grid de filtros horizontal compacto em linha única
 * - SEM botões de expansão/retração de grids (telas sempre legíveis e visíveis)
 * - Fichas técnicas com modais dossiê e gavetas inline de detalhamento orçamentário por UO
 */
export function gerarHtmlRelatorioPlns(
  plns: PLNRegistro[], 
  ano: number,
  options?: { incluirPainel?: boolean; incluirFiltros?: boolean }
): string {
  if (!plns || plns.length === 0) {
    return "<html><body><p>Nenhum PLN disponível.</p></body></html>";
  }

  const incluirPainel = options?.incluirPainel !== false;
  const incluirFiltros = options?.incluirFiltros !== false;

  const dataAtualizacao = obterDataAtualizacaoFormatada(ano);
  const dataElaboracao = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  // Cálculos financeiros e de contagem
  let totalCentavos = 0n;
  let suplementarCentavos = 0n;
  let especialCentavos = 0n;
  let outrosCentavos = 0n;

  let countSuplementar = 0;
  let countEspecial = 0;
  let countOutros = 0;

  let countConvertidos = 0;
  let countOrdemDia = 0;
  let countAprovadoCMO = 0;
  let countComRelatorio = 0;
  let countEmPauta = 0;
  let countComRelator = 0;
  let countAguardandoRelator = 0;
  let countEmendas = 0;

  const setOrgaos = new Set<string>();

  plns.forEach(p => {
    const cent = BigInt(p.valorLeiCentavos || p.valorVigenteCentavos || p.valorOriginalCentavos || "0");
    totalCentavos += cent;

    if (p.tipoCredito === "Suplementar") {
      suplementarCentavos += cent;
      countSuplementar++;
    } else if (p.tipoCredito === "Especial") {
      especialCentavos += cent;
      countEspecial++;
    } else {
      outrosCentavos += cent;
      countOutros++;
    }

    const stUpper = (p.statusOficial || "").toLowerCase();
    const possuiRelator = temRelatorDesignado(p);
    const emFaseEmendas = estaEmFaseEmendas(p) || stUpper.includes("aguardando recebimento de emendas");

    if (p.convertidoLei) {
      countConvertidos++;
    } else if (stUpper.includes("ordem do dia") || stUpper.includes("ordem_dia") || stUpper.includes("inclod")) {
      countOrdemDia++;
    } else if (p.aprovadoCongresso || p.statusNormalizado === "PRONTO_PLENARIO" || stUpper.includes("deliberação do plenário") || stUpper.includes("deliberacao do plenario")) {
      countComRelatorio++;
    } else if (p.aprovadoCMO || p.statusNormalizado === "PARECER_APROVADO_CMO" || stUpper.includes("aprovado parecer") || stUpper.includes("parecer aprovado") || stUpper.includes("aprvpar")) {
      countAprovadoCMO++;
    } else if (stUpper.includes("pauta") || stUpper.includes("votacao") || stUpper.includes("votação")) {
      countEmPauta++;
    } else if (emFaseEmendas) {
      countEmendas++;
    } else if (possuiRelator || stUpper.includes("matéria com a relatoria") || stUpper.includes("materia com a relatoria")) {
      countComRelator++;
    } else if (stUpper.includes("relat") || stUpper.includes("desig") || stUpper.includes("aguardando") || !p.relatorNome) {
      countAguardandoRelator++;
    } else {
      countEmendas++;
    }

    if (Array.isArray(p.orgaosNomes)) {
      p.orgaosNomes.forEach(o => setOrgaos.add(o));
    }
    if (Array.isArray(p.destinacoes)) {
      p.destinacoes.forEach(d => {
        if (d.orgaoNome) setOrgaos.add(d.orgaoNome);
      });
    }
  });

  const orgaosOrdenados = Array.from(setOrgaos).sort();

  const formatarMilhoesBigInt = (centavos: bigint): string => {
    const reais = Number(centavos) / 100;
    const milhoes = reais / 1_000_000;
    return `R$ ${milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const pctSuplementar = totalCentavos > 0n ? (Number(suplementarCentavos) / Number(totalCentavos)) * 100 : 0;
  const pctEspecial = totalCentavos > 0n ? (Number(especialCentavos) / Number(totalCentavos)) * 100 : 0;

  // Status Cards idênticos ao PLNSummaryMetrics.tsx
  const statusItemsDef = [
    {
      id: "st_sancionados",
      rotuloCurto: "Sancionados / Lei",
      count: countConvertidos,
      corText: "#065f46",
      corBgAtivo: "#ecfdf5",
      corBorderAtivo: "#059669",
      svgIcone: `<svg style="width:13px;height:13px;color:#059669;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="16 10 10 16 8 14"></polyline></svg>`
    },
    {
      id: "st_ordem_dia",
      rotuloCurto: "Ordem do Dia",
      count: countOrdemDia,
      corText: "#0d9488",
      corBgAtivo: "#f0fdfa",
      corBorderAtivo: "#0d9488",
      svgIcone: `<svg style="width:13px;height:13px;color:#0d9488;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/><path d="M2 21h20"/><path d="M3 10h18L12 4z"/></svg>`
    },
    {
      id: "st_aprovado_cmo",
      rotuloCurto: "Aprovado na CMO",
      count: countAprovadoCMO,
      corText: "#003366",
      corBgAtivo: "#eff6ff",
      corBorderAtivo: "#2563eb",
      svgIcone: `<svg style="width:13px;height:13px;color:#2563eb;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="16 10 10 16 8 14"></polyline></svg>`
    },
    {
      id: "st_com_relatorio",
      rotuloCurto: "Com relatório",
      count: countComRelatorio,
      corText: "#0369a1",
      corBgAtivo: "#f0f9ff",
      corBorderAtivo: "#0284c7",
      svgIcone: `<svg style="width:13px;height:13px;color:#0284c7;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/><path d="M2 21h20"/><path d="M3 10h18L12 4z"/></svg>`
    },
    {
      id: "st_em_pauta",
      rotuloCurto: "Em Pauta",
      count: countEmPauta,
      corText: "#4338ca",
      corBgAtivo: "#eef2ff",
      corBorderAtivo: "#4f46e5",
      svgIcone: `<svg style="width:13px;height:13px;color:#4f46e5;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
    },
    {
      id: "st_com_relator",
      rotuloCurto: "Com Relator",
      count: countComRelator,
      corText: "#6b21a8",
      corBgAtivo: "#faf5ff",
      corBorderAtivo: "#9333ea",
      svgIcone: `<svg style="width:13px;height:13px;color:#9333ea;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline></svg>`
    },
    {
      id: "st_aguardando_relator",
      rotuloCurto: "Aguardando Relator",
      count: countAguardandoRelator,
      corText: "#b45309",
      corBgAtivo: "#fefce8",
      corBorderAtivo: "#d97706",
      svgIcone: `<svg style="width:13px;height:13px;color:#d97706;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
    },
    {
      id: "st_emendas",
      rotuloCurto: "Emendas",
      count: countEmendas,
      corText: "#c2410c",
      corBgAtivo: "#fff7ed",
      corBorderAtivo: "#ea580c",
      svgIcone: `<svg style="width:13px;height:13px;color:#ea580c;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`
    }
  ];

  const statusVisiveis = statusItemsDef.filter(item => item.count > 0);
  const totalStatusGrid = statusVisiveis.reduce((acc, item) => acc + item.count, 0);

  const statusCardsHtml = statusVisiveis.map(item => `
    <button type="button" 
            class="card-status-item" 
            id="card-${item.id}" 
            data-status-id="${item.id}"
            data-rotulo="${item.rotuloCurto}"
            onclick="alternarStatusCard('${item.id}', '${item.rotuloCurto}')" 
            data-cor-bg="${item.corBgAtivo}" 
            data-cor-border="${item.corBorderAtivo}" 
            title="Filtrar por ${item.rotuloCurto} (${item.count} PLNs) — Clique para alternar seleção">
      <span class="badge-check-card" id="check-${item.id}" style="display:none;">✓</span>
      <div class="st-num-row">
        ${item.svgIcone}
        <strong class="st-count" style="color: ${item.corText};">${item.count}</strong>
      </div>
      <span class="st-rotulo">${item.rotuloCurto}</span>
    </button>
  `).join("");

  // Geração das linhas da tabela
  const linhasTabelaHtml = plns.map((p, idx) => {
    const st = obterStatusPln(p);
    const linkPlanalto = gerarLinkPlanaltoPln(p);
    const linkCongresso = gerarLinkCongressoPln(p.codigoMateria, p.numero, p.anoApresentacao);
    const linkLei = (p.convertidoLei || p.normaResultante) 
      ? gerarLinkLeiPromulgada(p) 
      : null;
    const idModal = `modal-dossie-pln-${p.numero}`;
    const idSubTabela = `subtabela-uo-${p.numero}`;

    const isEmRecebimentoEmendas = estaEmFaseEmendas(p);
    const isDivergencia = p.validationStatus === "DIVERGENCIA_VALORES";

    let configStatus = {
      borda: "#94a3b8",
      brilho: "0 0 8px rgba(100,116,139,0.22)",
      corTexto: "#0f172a",
      corSub: "#1e293b",
      svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
    };

    if (st.textoCurto === "Ordem do Dia") {
      configStatus = {
        borda: "#0d9488",
        brilho: "0 0 8px rgba(13,148,136,0.22)",
        corTexto: "#134e4a",
        corSub: "#115e59",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#0d9488;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/><path d="M2 21h20"/><path d="M3 10h18L12 4z"/></svg>`
      };
    } else if (st.tipo === "sucesso") {
      configStatus = {
        borda: "#059669",
        brilho: "0 0 8px rgba(5,150,105,0.22)",
        corTexto: "#064e3b",
        corSub: "#065f46",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#065f46;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="16 10 10 16 8 14"></polyline></svg>`
      };
    } else if (st.textoCurto === "Aprovado CMO" || (st.tipo === "destaque" && p.aprovadoCMO)) {
      configStatus = {
        borda: "#2563eb",
        brilho: "0 0 8px rgba(37,99,235,0.22)",
        corTexto: "#002244",
        corSub: "#002244",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#002244;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="16 10 10 16 8 14"></polyline></svg>`
      };
    } else if (st.textoCurto === "Com relatório") {
      configStatus = {
        borda: "#0284c7",
        brilho: "0 0 8px rgba(2,132,199,0.22)",
        corTexto: "#082f49",
        corSub: "#0c4a6e",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#0369a1;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/><path d="M2 21h20"/><path d="M3 10h18L12 4z"/></svg>`
      };
    } else if (st.textoCurto === "Em Pauta" || st.tipo === "aprovado") {
      configStatus = {
        borda: "#4f46e5",
        brilho: "0 0 8px rgba(79,70,229,0.22)",
        corTexto: "#1e1b4b",
        corSub: "#312e81",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#312e81;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="16 10 10 16 8 14"></polyline></svg>`
      };
    } else if (st.textoCurto === "Com Relator") {
      configStatus = {
        borda: "#9333ea",
        brilho: "0 0 8px rgba(147,51,234,0.22)",
        corTexto: "#3b0764",
        corSub: "#581c87",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#6b21a8;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline></svg>`
      };
    } else if (st.textoCurto === "Emendas") {
      configStatus = {
        borda: "#d97706",
        brilho: "0 0 8px rgba(217,119,6,0.22)",
        corTexto: "#451a03",
        corSub: "#78350f",
        svgIcone: `<svg style="width:10px;height:10px;display:inline-block;flex-shrink:0;color:#b45309;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`
      };
    }

    const dataApresentacaoFormatada = formatarDataIso(p.dataApresentacao);
    const dataInicioEmendasFormatada = formatarDataIso(p.dataInicioEmendas);
    const dataFimEmendasFormatada = formatarDataIso(p.dataFimEmendas);
    const dataPromulgacaoFormatada = p.dataPromulgacao ? formatarDataIso(p.dataPromulgacao) : (p.normaResultante || "Lei");

    let corDataEmendas = "#94a3b8";
    let isPrazoAtivo = false;
    let diasRestantes = 0;
    if (p.dataFimEmendas) {
      const hojeStr = new Date().toISOString().split("T")[0];
      const hoje = new Date(hojeStr + "T00:00:00");
      const fim = new Date(p.dataFimEmendas + "T23:59:59");
      if (p.emendasFase !== "E" && hoje.getTime() <= fim.getTime()) {
        const diffMs = fim.getTime() - hoje.getTime();
        diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        isPrazoAtivo = true;
        if (diasRestantes < 3) {
          corDataEmendas = "#e11d48";
        } else {
          corDataEmendas = "#059669";
        }
      }
    }

    const valorCentavosItem = p.valorLeiCentavos || p.valorVigenteCentavos || p.valorOriginalCentavos;
    const valorReaisNum = valorCentavosItem 
      ? (Number(valorCentavosItem.replace(/\D/g, "") || "0") / 100) 
      : 0;
    const valorMilhoesStr = valorReaisNum > 0 
      ? (valorReaisNum / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : null;

    const tipoPalavra = p.tipoCredito !== "Não Aplicável" 
      ? `CRÉDITO ${p.tipoCredito.toUpperCase()}` 
      : (p.tipoProposicao ? p.tipoProposicao.toUpperCase() : "PLN");

    const isEven = idx % 2 === 0;
    const orgaosFormatados = (p.orgaosNomes && p.orgaosNomes.length > 0) ? p.orgaosNomes.join(" · ") : "Diversos";

    // Subtabela de destinações orçamentárias detalhadas (UO)
    const destinacoesHtml = (p.destinacoes && p.destinacoes.length > 0) ? `
      <div class="mt-2.5">
        <div class="flex justify-between items-center mb-1.5 text-xs font-bold text-[#003366]">
          <span>Destinações Orçamentárias Específicas (${p.destinacoes.length} alocações)</span>
          <span class="font-mono text-emerald-700">Total: ${escapeHtml(p.valorFormatado)}</span>
        </div>
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full text-xs text-left bg-white">
            <thead class="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
              <tr>
                <th class="py-1.5 px-3">Órgão / Ministério</th>
                <th class="py-1.5 px-3">Unidade Orçamentária (UO)</th>
                <th class="py-1.5 px-2 text-center">Movimento</th>
                <th class="py-1.5 px-3 text-right">Valor</th>
                <th class="py-1.5 px-3">Programa / Ação</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${p.destinacoes.map(d => `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-1 px-3 font-bold text-slate-800">${escapeHtml(d.orgaoNome)}</td>
                  <td class="py-1 px-3">${escapeHtml(d.uoNome)} ${d.uoCodigo ? `<span class="font-mono text-slate-500 text-[10px]">(${escapeHtml(d.uoCodigo)})</span>` : ''}</td>
                  <td class="py-1 px-2 text-center">
                    <span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded ${d.tipoMovimento === 'APLICACAO' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                      ${d.tipoMovimento === 'APLICACAO' ? 'Aplicação' : 'Cancelamento'}
                    </span>
                  </td>
                  <td class="py-1 px-3 text-right font-mono font-bold text-slate-800">${escapeHtml(d.valorFormatado)}</td>
                  <td class="py-1 px-3 text-slate-500 text-[10.5px]">${escapeHtml(d.programa || d.acao || '—')}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="text-xs text-slate-500 italic py-2">
        Não há detalhamento por Unidade Orçamentária individual cadastrado nesta proposta.
      </div>
    `;

    return `
      <!-- Linha da Tabela -->
      <tr class="row-pln ${isEven ? 'bg-white' : 'bg-slate-50/60'} hover:bg-blue-50/40 transition-colors border-b border-slate-200" 
          id="row-pln-${p.numero}"
          data-numero="${p.numero}" 
          data-ano="${p.anoApresentacao}" 
          data-valor="${valorReaisNum}" 
          data-data="${p.dataApresentacao || ''}"
          data-inicio-emendas="${p.dataInicioEmendas || ''}"
          data-fim-emendas="${p.dataFimEmendas || ''}"
          data-tipo="${escapeHtml(p.tipoCredito)}"
          data-status="${escapeHtml(st.textoCurto)}"
          data-status-normalizado="${escapeHtml(p.statusNormalizado || '')}"
          data-convertido="${p.convertidoLei ? 'true' : 'false'}"
          data-aprovadocmo="${p.aprovadoCMO ? 'true' : 'false'}"
          data-relator="${escapeHtml(p.relatorNome || '')}"
          data-relator-partido="${escapeHtml(p.relatorPartidoUf || '')}"
          data-orgaos="${escapeHtml(orgaosFormatados)}">
        
        <!-- 1. Alerta / Divergência Contábil -->
        <td class="py-2 px-1 text-center align-middle w-8 min-w-[32px]">
          ${isEmRecebimentoEmendas ? `
            <span class="inline-flex items-center justify-center animate-pulse" title="PLN em período aberto de apresentação de emendas na CMO">
              <svg class="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </span>
          ` : isDivergencia ? `
            <span class="inline-flex items-center justify-center" title="Aviso de divergência contábil entre a proposta e alocações por UO">
              <svg class="w-4 h-4 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
            </span>
          ` : `
            <span class="text-slate-300 text-xs select-none">-</span>
          `}
        </td>

        <!-- 2. PLN de Crédito -->
        <td class="py-2 px-2 text-left align-middle min-w-[110px] max-w-[145px]">
          <div class="flex flex-col gap-0.5">
            <a href="${linkCongresso}" target="_blank" rel="noopener" class="font-black text-[#003366] text-xs hover:underline flex items-center gap-1 leading-tight" title="Abrir matéria PLN ${p.numero}/${p.anoApresentacao} no Congresso Nacional">
              <span>PLN ${p.numero}/${p.anoApresentacao}</span>
              <svg class="w-2.5 h-2.5 opacity-60 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            </a>

            <div class="flex items-center gap-1.5 text-[9.5px] font-bold">
              ${linkPlanalto ? `<a href="${linkPlanalto}" target="_blank" rel="noopener" class="text-sky-700 hover:underline">Planalto ↗</a>` : ''}
              ${linkPlanalto && linkCongresso ? `<span class="text-slate-300">•</span>` : ''}
              ${linkCongresso ? `<a href="${linkCongresso}" target="_blank" rel="noopener" class="text-emerald-700 hover:underline">Congresso ↗</a>` : ''}
            </div>

            <div class="mt-0.5">
              <span class="inline-block text-[8.5px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                ${escapeHtml(tipoPalavra)}
              </span>
            </div>
          </div>
        </td>

        <!-- 3. Datas -->
        <td class="py-2 px-1 text-center align-middle min-w-[85px] max-w-[100px]">
          <div class="flex flex-col gap-0.5 text-[10px]">
            <div class="flex items-center justify-center gap-1 text-slate-600 font-medium" title="Envio ao Congresso: ${dataApresentacaoFormatada}">
              <span class="text-slate-400">🗓</span>
              <span>${dataApresentacaoFormatada}</span>
            </div>

            ${p.dataInicioEmendas ? `
              <div class="flex items-center justify-center gap-1 text-[9.5px]" style="color:${corDataEmendas}; ${isPrazoAtivo ? 'font-weight:700;' : ''}" title="Início de emendas: ${dataInicioEmendasFormatada}">
                <span>Início: ${dataInicioEmendasFormatada}</span>
              </div>
            ` : ''}

            ${p.dataFimEmendas ? `
              <div class="flex items-center justify-center gap-1 text-[9.5px]" style="color:${corDataEmendas}; ${isPrazoAtivo ? 'font-weight:700;' : ''}" title="Fim de emendas: ${dataFimEmendasFormatada}${isPrazoAtivo ? ` (${diasRestantes} dias restantes)` : ' (encerrado)'}">
                <span>Fim: ${dataFimEmendasFormatada}</span>
              </div>
            ` : ''}

            ${(p.convertidoLei || p.dataPromulgacao) ? `
              <div class="text-[9.5px] font-bold text-emerald-700" title="Transformado em Lei: ${escapeHtml(p.normaResultante || 'Convertido em Lei')}">
                <span>✓ ${dataPromulgacaoFormatada}</span>
              </div>
            ` : ''}
          </div>
        </td>

        <!-- 4. Status na CMO -->
        <td class="py-2 px-1 text-center align-middle w-[170px] min-w-[165px]">
          <div class="inline-flex flex-col justify-center items-center py-1 px-2 rounded-lg border bg-white shadow-2xs w-full max-w-[165px]" style="border-color:${configStatus.borda}; box-shadow:${configStatus.brilho};">
            <div class="flex items-center justify-center gap-1 text-[11px] font-black uppercase leading-tight" style="color:${configStatus.corTexto};">
              ${configStatus.svgIcone}
              <span>${escapeHtml(st.linha1)}</span>
            </div>
            ${linkLei ? `
              <a href="${linkLei}" target="_blank" rel="noreferrer noopener" class="text-[9.5px] font-bold leading-tight mt-0.5 text-emerald-700 hover:underline inline-flex items-center gap-0.5" title="Abrir nova lei (${escapeHtml(p.normaResultante || 'Lei')}) no Planalto ↗">
                <span>${escapeHtml(st.linha2 || p.normaResultante || 'Lei')} ↗</span>
              </a>
            ` : `
              <div class="text-[9.5px] font-bold leading-tight mt-0.5" style="color:${configStatus.corSub};">
                ${escapeHtml(st.linha2)}
              </div>
            `}
          </div>
        </td>

        <!-- 5. Relatoria & Pareceres -->
        <td class="py-2 px-1.5 text-center align-middle min-w-[125px] max-w-[155px]">
          <div class="flex flex-col items-center justify-center gap-1">
            <div class="flex items-center justify-center gap-1.5">
              ${p.linkRelatorio ? `
                <a href="${p.linkRelatorio}" target="_blank" rel="noopener" class="p-1 rounded hover:bg-purple-100 text-purple-700 transition" title="Abrir Relatório / Parecer do Relator na CMO">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </a>
              ` : `
                <span class="p-1 text-slate-300" title="Relatório do relator ainda não protocolado">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </span>
              `}

              ${p.linkNotaInformativa ? `
                <a href="${p.linkNotaInformativa}" target="_blank" rel="noopener" class="p-1 rounded hover:bg-blue-100 text-blue-700 transition" title="Abrir Nota Informativa da Consultoria">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                </a>
              ` : `
                <span class="p-1 text-slate-300" title="Nota Informativa não publicada para este PLN">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                </span>
              `}
            </div>

            <div class="text-[10px] leading-tight">
              ${p.relatorNome ? `
                <div class="font-bold text-slate-800 truncate max-w-[130px]" title="Relator na CMO: ${escapeHtml(p.relatorNome)}">${escapeHtml(p.relatorNome)}</div>
                ${p.relatorPartidoUf ? `<div class="text-slate-500 font-semibold text-[9px]">${escapeHtml(p.relatorPartidoUf)}</div>` : ''}
              ` : `
                <span class="text-slate-400 italic text-[10px]">Sem relator</span>
              `}
            </div>
          </div>
        </td>

        <!-- 6. Valor -->
        <td class="py-2 px-1.5 text-center tracking-tight min-w-[90px] max-w-[110px] align-middle">
          <div class="flex flex-col items-center justify-center">
            ${valorMilhoesStr ? (
              isDivergencia && p.valorOriginalCentavos ? `
                <div class="text-[13.5px] sm:text-sm font-black text-slate-900 tracking-tight leading-none whitespace-nowrap cursor-help underline decoration-dotted decoration-amber-500 underline-offset-2" title="Valor Original do PLN: ${formatarCentavosParaReais(p.valorOriginalCentavos)}">
                  R$ ${valorMilhoesStr} mi
                </div>
              ` : `
                <div class="text-[13.5px] sm:text-sm font-black text-slate-900 tracking-tight leading-none whitespace-nowrap" title="Valor integral: ${escapeHtml(p.valorFormatado)}">
                  R$ ${valorMilhoesStr} mi
                </div>
              `
            ) : `
              <span class="text-slate-400 font-normal italic text-xs">—</span>
            `}
          </div>
        </td>

        <!-- 7. Finalidade / Ementa -->
        <td class="py-2 px-2 text-left align-middle min-w-[130px] max-w-[180px]">
          <div class="text-[10.5px] leading-tight text-slate-700 line-clamp-2" title="${escapeHtml(p.ementa || '')}">
            ${escapeHtml(p.resumoCurto || p.ementa || "Ementa oficial não disponível.")}
          </div>
        </td>

        <!-- 8. Por Órgão -->
        <td class="py-2 px-1.5 text-left align-middle min-w-[110px] max-w-[145px]">
          <div class="flex flex-wrap gap-1">
            ${(p.orgaosNomes && p.orgaosNomes.length > 0) ? `
              ${p.orgaosNomes.slice(0, 2).map(org => `
                <span class="text-[9px] font-bold bg-slate-100 border border-slate-200 text-slate-700 px-1 py-0.5 rounded truncate max-w-[110px]" title="${escapeHtml(org)}">${escapeHtml(org)}</span>
              `).join("")}
              ${p.orgaosNomes.length > 2 ? `<span class="text-[9px] font-bold text-slate-400">+${p.orgaosNomes.length - 2}</span>` : ''}
            ` : `
              <span class="text-slate-400 italic text-[10px]">Diversos</span>
            `}
          </div>
        </td>

        <!-- 9. Card & Subtabela -->
        <td class="py-2 px-1 text-center align-middle w-14 min-w-[56px] no-print">
          <div class="flex items-center justify-center gap-1">
            <button type="button" 
                    class="p-1.5 text-slate-500 hover:text-[#003366] hover:bg-slate-100 rounded-md transition cursor-pointer"
                    onclick="abrirModalCard('${idModal}')" 
                    title="Abrir ficha técnica e dossiê detalhado do PLN ${p.numero}">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 3v18h18"/>
                <path d="M18 17V9"/>
                <path d="M13 17V5"/>
                <path d="M8 17v-3"/>
              </svg>
            </button>
            <button type="button" 
                    class="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition cursor-pointer"
                    onclick="toggleSubTabela('${idSubTabela}', this)" 
                    title="Expandir/ocultar destinações orçamentárias deste PLN">
              <span class="icon-arrow text-[10px] font-bold">▼</span>
            </button>
          </div>
        </td>
      </tr>

      <!-- Subtabela de Destinações Expansível -->
      <tr id="${idSubTabela}" class="sub-table-row bg-slate-50 border-b border-slate-300" style="display: none;">
        <td colspan="9" class="p-3 sm:p-4">
          <div class="bg-white rounded-lg border border-slate-200 p-3.5 shadow-xs">
            ${destinacoesHtml}
          </div>
        </td>
      </tr>
    `;
  }).join("\n");

  // Modais Dossiê dos PLNs (posicionados no final do documento para nunca quebrar layout da tabela)
  const modaisHtml = plns.map(p => {
    const idModal = `modal-dossie-pln-${p.numero}`;
    const st = obterStatusPln(p);
    const linkPlanalto = gerarLinkPlanaltoPln(p);
    const linkCongresso = gerarLinkCongressoPln(p.codigoMateria, p.numero, p.anoApresentacao);

    return `
      <div id="${idModal}" class="modal-overlay fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" style="display: none;" onclick="fecharModalCardSeFundo(event, '${idModal}')">
        <div class="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
          
          <!-- Cabeçalho do Modal -->
          <div class="bg-[#003366] text-white p-4 sm:p-5 flex items-center justify-between border-b border-[#002244]">
            <div>
              <div class="text-lg sm:text-xl font-black">
                Projeto de Lei do Congresso Nacional nº ${p.numero}/${p.anoApresentacao}
              </div>
              <div class="text-xs text-blue-200 mt-0.5">
                Crédito ${escapeHtml(p.tipoCredito)} • ${escapeHtml(st.textoCurto || st.linha1)}
              </div>
            </div>
            <button type="button" 
                    class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base font-bold cursor-pointer transition"
                    onclick="fecharModalCard('${idModal}')">
              ✕
            </button>
          </div>

          <!-- Conteúdo do Modal -->
          <div class="p-5 overflow-y-auto space-y-4 text-xs">
            <!-- Ementa -->
            <div>
              <div class="font-bold uppercase tracking-wider text-slate-500 text-[10.5px] mb-1.5">Ementa Oficial</div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed">
                ${escapeHtml(p.ementa || "Ementa oficial não disponível.")}
              </div>
            </div>

            <!-- Resumo Financeiro & Proposta -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Valor Proposto</div>
                <div class="text-base font-black text-[#003366] mt-0.5 font-mono">${escapeHtml(p.valorFormatado)}</div>
                <div class="text-[10px] text-slate-400 font-mono">Tipo: Crédito ${escapeHtml(p.tipoCredito)}</div>
              </div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Relator na CMO</div>
                <div class="text-sm font-black text-purple-900 mt-0.5">${escapeHtml(p.relatorNome || "A designar")}</div>
                <div class="text-[10px] text-slate-500">${escapeHtml(p.relatorPartidoUf || "Comissão Mista de Orçamento")}</div>
              </div>
              <div class="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div class="text-[10px] font-bold uppercase text-slate-500">Situação Atual</div>
                <div class="text-sm font-black text-emerald-800 mt-0.5">${escapeHtml(st.textoCurto)}</div>
                <div class="text-[10px] text-slate-500">${p.convertidoLei ? 'Transformado em Lei' : 'Em tramitação legislativa'}</div>
              </div>
            </div>

            <!-- Links Oficiais -->
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              ${linkPlanalto ? `
                <a href="${linkPlanalto}" target="_blank" rel="noreferrer" class="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-md transition text-xs shadow-2xs">
                  Abrir no Planalto ↗
                </a>
              ` : ''}
              ${linkCongresso ? `
                <a href="${linkCongresso}" target="_blank" rel="noreferrer" class="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-md transition text-xs shadow-2xs">
                  Abrir no Congresso ↗
                </a>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join("\n");

  // Template HTML Completo
  const htmlCompleto = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>PLNs ${ano} • Painel de Proposições Orçamentárias</title>

  <!-- Favicon com a Estrela em Azul Escuro em SVG -->
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 818 720'%3E%3Cg transform='translate(0,720) scale(0.1,-0.1)' fill='%23003366'%3E%3Cpath d='M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z'/%3E%3Cpath d='M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z'/%3E%3C/g%3E%3C/svg%3E">

  <!-- Tailwind CSS via CDN -->
  <script src="https://cdn.tailwindcss.com"></script>

  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f1f5f9;
      color: #0f172a;
    }

    /* Cards e Subcards interativos do Sumário */
    .subcard-btn, .card-status-item {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 7px 4px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      cursor: pointer;
      transition: all 0.15s ease;
      text-align: center;
      min-width: 0;
    }
    .subcard-btn:hover, .card-status-item:hover {
      background: #f1f5f9;
    }
    .subcard-btn.ativo {
      background: #eff6ff !important;
      border: 2px solid #003366 !important;
      color: #003366 !important;
      box-shadow: 0 1px 3px rgba(0, 51, 102, 0.15) !important;
      z-index: 2;
      font-weight: 900;
    }
    .card-status-item.ativo {
      border-width: 2px !important;
      border-style: solid !important;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12) !important;
      z-index: 2;
      font-weight: 900;
    }

    .badge-check-card {
      position: absolute;
      top: -5px;
      right: -5px;
      width: 15px;
      height: 15px;
      background: #003366;
      color: #ffffff;
      border-radius: 50%;
      font-size: 9px;
      font-weight: 900;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 1px 2px rgba(0,0,0,0.2);
      border: 1.5px solid #ffffff;
      z-index: 10;
      line-height: 1;
    }

    .st-num-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      line-height: 1;
    }
    .st-count { font-size: 15px; font-weight: 900; line-height: 1; }
    .st-rotulo { font-size: 9.5px; font-weight: 700; color: #334155; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }

    /* Auto scroll horizontal */
    #container-tabela-scroll {
      scroll-behavior: auto;
    }

    /* Regras de Impressão Paisagem Idênticas ao Relatório de MPs */
    @page {
      size: landscape;
      margin: 8mm 6mm;
    }
    @media print {
      body {
        background-color: #ffffff !important;
        color: #0f172a !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      header, .filtros-container, footer, button, .no-print, .modal-overlay {
        display: none !important;
      }
      .sub-table-row {
        display: none !important;
      }
      main {
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      #container-tabela-scroll {
        overflow: visible !important;
        width: 100% !important;
        max-width: 100% !important;
      }
      table {
        width: 100% !important;
        page-break-inside: auto;
      }
      thead {
        display: table-header-group !important;
      }
      tr {
        page-break-inside: avoid !important;
      }
      th, td {
        word-break: normal;
      }
    }
  </style>
</head>
<body class="min-h-screen flex flex-col justify-between">

  <div>
    <!-- 1. Faixa Azul Superior do App com o Logo Oficial PT no Senado -->
    <header class="bg-[#003366] border-b border-[#002244] text-white py-2.5 px-4 sm:px-6 shadow-sm sticky top-0 z-40">
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        
        <!-- Esquerda: Badge do Exercício -->
        <div class="flex items-center">
          <span class="text-[11px] sm:text-xs font-semibold bg-white/10 border border-white/20 px-2.5 py-1 rounded-md text-blue-100 whitespace-nowrap">
            PLNs ${ano} • Orçamento Federal
          </span>
        </div>

        <!-- Logo Oficial PT no Senado com Glow Suave -->
        <div 
          class="flex items-center justify-center select-none"
          style="filter: drop-shadow(0 0 2px rgba(185, 28, 28, 0.95)) drop-shadow(0 0 6px rgba(153, 27, 27, 0.8));"
          title="Liderança do PT no Senado"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 72" class="h-6 sm:h-7 md:h-8 w-auto overflow-visible">
            <g transform="scale(0.1)" fill="#FFFFFF">
              <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
                <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
                <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
              </g>
            </g>
            <text x="92" y="55" fill="#FFFFFF" font-family="'Arial Rounded MT Bold', 'Helvetica Rounded', Arial, sans-serif" font-size="60" font-weight="bold" letter-spacing="-1.5">ptnosenado</text>
          </svg>
        </div>

        <!-- Direita: Data de Atualização -->
        <div class="flex items-center">
          <span class="text-[11px] sm:text-xs font-semibold bg-white/10 border border-white/20 px-2.5 py-1 rounded-md text-blue-100 whitespace-nowrap" title="Última atualização dos dados">
            Atualizado em ${dataAtualizacao}
          </span>
        </div>

      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3.5">

      <!-- 2. Grid de Título com Botões de Ação (Imprimir, Baixar HTML, CSV, Excel) -->
      <section class="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-black text-[#003366] tracking-tight flex items-center gap-2">
              <span>Projetos de Lei do Congresso Nacional (PLN)</span>
            </h2>
            <div class="text-[11px] text-slate-500 font-medium">
              Comissão Mista de Planos, Orçamentos Públicos e Fiscalização (CMO) • Exercício ${ano} • Elaborado em ${dataElaboracao}
            </div>
          </div>

          <!-- Botões de Ação Funcionais -->
          <div class="flex items-center gap-2 no-print self-end sm:self-center">
            <!-- Imprimir -->
            <button 
              id="btn-imprimir-relatorio"
              type="button" 
              onclick="imprimirRelatorio()" 
              class="p-2 text-slate-600 hover:text-[#003366] hover:bg-slate-100 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer" 
              title="Imprimir relatório em formato paisagem ou salvar como PDF"
              aria-label="Imprimir relatório"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                <rect x="6" y="14" width="12" height="8"></rect>
              </svg>
            </button>



            <!-- Exportar CSV -->
            <button 
              id="btn-exportar-csv"
              type="button" 
              onclick="exportarCsvTabela()" 
              class="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-[#003366] hover:bg-slate-100 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer flex items-center gap-1.5" 
              title="Exportar dados filtrados para CSV"
            >
              <svg class="w-3.5 h-3.5 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
              <span>CSV</span>
            </button>

            <!-- Exportar Excel (.xls) -->
            <button 
              id="btn-exportar-xls"
              type="button" 
              onclick="exportarXlsTabela()" 
              class="px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs" 
              title="Exportar dados para Excel (.xls)"
            >
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21.17 3.25Q21.5 3.25 21.76 3.5 22 3.74 22 4.08V19.92Q22 20.26 21.76 20.5 21.5 20.75 21.17 20.75H7.83Q7.5 20.75 7.24 20.5 7 20.26 7 19.92V17H2.83Q2.5 17 2.24 16.76 2 16.5 2 16.17V7.83Q2 7.5 2.24 7.24 2.5 7 2.83 7H7V4.08Q7 3.74 7.24 3.5 7.5 3.25 7.83 3.25ZM7 8.5H3.5V15.5H7ZM8.5 4.75V19.25H20.5V4.75ZM13.82 8.75 15.34 11.66Q15.54 12.04 15.69 12.38 15.84 12.04 16.03 11.66L17.55 8.75H19.5L16.89 12.97 19.55 17.25H17.55L15.95 14.19Q15.77 13.86 15.67 13.62 15.56 13.86 15.39 14.19L13.79 17.25H11.79L14.45 12.97 11.82 8.75Z"/>
              </svg>
              <span>Excel</span>
            </button>
          </div>
        </div>
      </section>

      ${incluirPainel ? `
      <!-- 3. Painel de Totais Consolidado em 3 Colunas (COMPACTO) -->
      <section class="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-3.5 shadow-md">
        <!-- Top bar do Sumário -->
        <div class="flex flex-wrap items-center justify-between gap-2.5 pb-2 mb-2 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <span class="text-xs font-black text-[#003366] tracking-tight uppercase flex items-center gap-1.5">
              <svg class="w-4 h-4 text-[#003366]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/><path d="M2 21h20"/><path d="M3 10h18L12 4z"/></svg>
              <span>PAINEL DE PROPOSIÇÕES • PLNS ${ano}</span>
            </span>
            <div id="container-chip-filtro" class="items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-blue-100 text-[#003366] border border-blue-200 shadow-2xs" style="display: none;">
              <span id="chips-lista-filtro" class="inline-flex items-center gap-1"></span>
              <button type="button" onclick="limparFiltrosPainel()" class="text-blue-800 hover:text-rose-700 font-black cursor-pointer ml-1" title="Remover filtros do painel">✕</button>
            </div>
          </div>
          <span class="text-[11px] font-bold text-slate-500" id="rotulo-proposicoes-totais">
            ${plns.length} proposição(ões) consolidada(s)
          </span>
        </div>

        <!-- 3 Colunas do Painel -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 w-full select-none">
          
          <!-- COLUNA 1: PROPOSIÇÕES POR TIPO -->
          <div class="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-xs flex flex-col justify-between">
            <button
              type="button"
              id="btn-col-prop"
              onclick="limparFiltrosPainel()"
              class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#003366] text-white hover:brightness-105"
              title="Exibir todas as proposições de PLN (limpar seleções)"
            >
              <span class="whitespace-nowrap">PROPOSIÇÕES:</span>
              <span class="text-xs font-black text-[#003366] bg-white px-2 py-0.5 rounded shadow-xs leading-none" id="card-total-plns">
                ${plns.length}
              </span>
            </button>

            <div class="pt-2 flex-1 flex flex-col justify-center">
              <div class="grid grid-cols-3 gap-1.5">
                <!-- Suplementar -->
                <button type="button" class="subcard-btn" id="card-tipo-suplementar" onclick="alternarTipoCard('tipo_suplementar', 'Suplementar')" title="Filtrar por Crédito Suplementar">
                  <span class="badge-check-card" id="check-tipo-suplementar" style="display:none;">✓</span>
                  <strong class="text-sm font-black text-[#003366] leading-none" id="card-count-suplementar">${countSuplementar}</strong>
                  <span class="text-[9px] mt-1 font-bold text-slate-600">Suplementar</span>
                </button>

                <!-- Especial -->
                <button type="button" class="subcard-btn" id="card-tipo-especial" onclick="alternarTipoCard('tipo_especial', 'Especial')" title="Filtrar por Crédito Especial">
                  <span class="badge-check-card" id="check-tipo-especial" style="display:none;">✓</span>
                  <strong class="text-sm font-black text-[#003366] leading-none" id="card-count-especial">${countEspecial}</strong>
                  <span class="text-[9px] mt-1 font-bold text-slate-600">Especial</span>
                </button>

                <!-- Outras / LDO -->
                <button type="button" class="subcard-btn" id="card-tipo-outros" onclick="alternarTipoCard('tipo_outros', 'Outras / LDO')" title="Filtrar por Outras Proposições / LDO">
                  <span class="badge-check-card" id="check-tipo-outros" style="display:none;">✓</span>
                  <strong class="text-sm font-black text-[#003366] leading-none" id="card-count-outros">${countOutros}</strong>
                  <span class="text-[9px] mt-1 font-bold text-slate-600">Outras/LDO</span>
                </button>
              </div>
            </div>
          </div>

          <!-- COLUNA 2: STATUS -->
          <div class="md:col-span-2 lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-xs flex flex-col justify-between">
            <button
              type="button"
              id="btn-col-status"
              onclick="alternarHeaderStatus()"
              class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer select-none shadow-xs bg-[#064E3B] text-white hover:brightness-105"
              title="Clique para selecionar ou desmarcar todos os status"
            >
              <div class="flex items-center gap-1.5">
                <span class="whitespace-nowrap">STATUS:</span>
                <span id="badge-status-sel-count" style="display:none;" class="text-[10px] font-bold text-emerald-200 lowercase"></span>
              </div>
              <span class="text-xs font-black text-[#064E3B] bg-white px-2 py-0.5 rounded shadow-xs leading-none" id="card-total-status">
                ${totalStatusGrid}
              </span>
            </button>

            <div class="pt-2 flex-1 flex flex-col justify-center">
              <div class="grid gap-1.5 p-0.5 w-full items-stretch" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, ${statusVisiveis.length <= 4 ? '125px' : statusVisiveis.length <= 6 ? '108px' : '95px'}), 1fr));">
                ${statusCardsHtml}
              </div>
            </div>
          </div>

          <!-- COLUNA 3: TOTAIS FINANCEIROS -->
          <div class="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-xs flex flex-col justify-between">
            <div class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider shadow-xs bg-[#0F2942] text-white select-none">
              <span class="whitespace-nowrap">TOTAIS (EM MILHÕES):</span>
              <span class="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white text-[#0F2942] font-black shadow-xs">
                <span class="font-black text-xs leading-none">R</span>
                <svg class="w-3.5 h-3.5 text-[#0F2942] -ml-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="2" x2="12" y2="22"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
              </span>
            </div>

            <div class="pt-2 flex-1 flex flex-col justify-between gap-1.5">
              <div class="grid grid-cols-[70px_1fr_auto] items-center p-1.5 rounded-lg border bg-slate-50 border-slate-200 shadow-2xs">
                <span class="text-[11px] font-bold text-[#003366]">Total</span>
                <strong class="text-xs font-black text-[#003366] text-right pr-2 leading-none whitespace-nowrap">${formatarMilhoesBigInt(totalCentavos)}</strong>
                <span class="text-[10px] font-bold text-white bg-[#003366] px-1.5 py-0.5 rounded text-center min-w-[40px]">
                  100%
                </span>
              </div>

              <div class="grid grid-cols-[70px_1fr_auto] items-center p-1.5 rounded-lg border bg-slate-50 border-slate-200 shadow-2xs">
                <span class="text-[11px] font-bold text-amber-900">Suplementar</span>
                <strong class="text-xs font-black text-amber-900 text-right pr-2 leading-none whitespace-nowrap">${formatarMilhoesBigInt(suplementarCentavos)}</strong>
                <span class="text-[10px] font-bold text-white bg-amber-800 px-1.5 py-0.5 rounded text-center min-w-[40px]">
                  ${pctSuplementar.toFixed(1)}%
                </span>
              </div>

              <div class="grid grid-cols-[70px_1fr_auto] items-center p-1.5 rounded-lg border bg-slate-50 border-slate-200 shadow-2xs">
                <span class="text-[11px] font-bold text-[#064E3B]">Especial</span>
                <strong class="text-xs font-black text-[#064E3B] text-right pr-2 leading-none whitespace-nowrap">${formatarMilhoesBigInt(especialCentavos)}</strong>
                <span class="text-[10px] font-bold text-white bg-[#064E3B] px-1.5 py-0.5 rounded text-center min-w-[40px]">
                  ${pctEspecial.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

        </div>
      </section>
      ` : ''}

      ${incluirFiltros ? `
      <!-- 4. Painel de Filtros Horizontal Compacto (SEM EXPANSÃO/RETRAÇÃO) -->
      <section class="filtros-container bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-xs">
        <div class="flex flex-wrap items-end gap-2.5">
          
          <!-- Filtro ANO -->
          <div class="flex flex-col gap-0.5 min-w-[90px] max-w-[105px]">
            <label for="filtroAno" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Exercício</label>
            <select id="filtroAno" onchange="alterarAnoFiltro(this.value)" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="${ano}">${ano}</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          </div>

          <!-- Filtro TIPO DE CRÉDITO -->
          <div class="flex flex-col gap-0.5 min-w-[110px] max-w-[135px]">
            <label for="filtroTipo" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Tipo Crédito</label>
            <select id="filtroTipo" onchange="aplicarTodosFiltros()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todos os tipos</option>
              <option value="Suplementar">Suplementar</option>
              <option value="Especial">Especial</option>
              <option value="Extraordinário">Extraordinário</option>
              <option value="Não Aplicável">Outras / LDO</option>
            </select>
          </div>

          <!-- Filtro SITUAÇÃO / STATUS -->
          <div class="flex flex-col gap-0.5 min-w-[130px] max-w-[165px]">
            <label for="filtroStatus" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Situação</label>
            <select id="filtroStatus" onchange="aplicarTodosFiltros()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todas as situações</option>
              <option value="CONVERTIDO_LEI">Transformado em Lei</option>
              <option value="PARECER_APROVADO_CMO">Parecer Aprovado na CMO</option>
              <option value="PRONTO_PLENARIO">Pronto para Plenário</option>
              <option value="APROVADO_CONGRESSO">Aprovado pelo Congresso</option>
              <option value="EM_TRAMITACAO_CMO">Em tramitação na CMO</option>
            </select>
          </div>

          <!-- Filtro ÓRGÃO BENEFICIADO -->
          <div class="flex flex-col gap-0.5 min-w-[125px] max-w-[160px]">
            <label for="filtroOrgao" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Órgão</label>
            <select id="filtroOrgao" onchange="aplicarTodosFiltros()" class="h-8 px-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none">
              <option value="TODOS">Todos os órgãos</option>
              ${orgaosOrdenados.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("")}
            </select>
          </div>

          <!-- Campo PALAVRA (Busca) -->
          <div class="flex flex-col gap-0.5 flex-1 min-w-[140px]">
            <label for="filtroBusca" class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Palavra</label>
            <input 
              type="text" 
              id="filtroBusca" 
              placeholder="Buscar por número, ementa, relator..." 
              oninput="aplicarTodosFiltros()"
              class="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-1 focus:ring-[#003366] outline-none"
            />
          </div>

          <!-- Botão Resetar -->
          <div class="flex items-center h-8">
            <button 
              type="button" 
              onclick="limparTodosFiltros()" 
              class="text-xs font-semibold text-[#003366] hover:underline whitespace-nowrap px-2 py-1 cursor-pointer"
              title="Limpar todos os filtros da tela"
            >
              Resetar
            </button>
          </div>

        </div>
      </section>
      ` : ''}

      <!-- 5. Tabela Principal de Resultados com Auto-Scroll nas Bordas -->
      <section class="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <!-- Top bar da Tabela -->
        <div class="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 text-[#003366]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 21V10M8 21V10M12 21V10M16 21V10M20 21V10"/>
              <path d="M2 21h20"/>
              <path d="M3 10h18L12 4z"/>
            </svg>
            <span class="font-extrabold text-xs text-slate-900">Resultado da Consulta de Projetos de Lei (PLN)</span>
            <span class="text-slate-300">·</span>
            <span class="text-[11px] font-mono text-slate-500">CMO</span>
          </div>
          <div class="text-[11px] font-bold text-slate-600" id="rotulo-contador-tabela">
            Exibindo <strong>${plns.length}</strong> de <strong>${plns.length}</strong> proposições
          </div>
        </div>

        <!-- Container com Auto-Scroll na aproximação do cursor -->
        <div id="container-tabela-scroll" class="w-full overflow-x-auto relative">
          <table class="w-full text-center text-xs border-collapse">
            <thead>
              <tr class="bg-[#003366] text-white uppercase font-bold tracking-wider text-[10.5px] border-b border-[#002244]">
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-8 min-w-[32px] max-w-[36px]" title="Alerta de prazos ou divergências">⚠️</th>
                <th class="py-2.5 px-2 text-left whitespace-nowrap min-w-[110px] max-w-[145px]">PLN de Crédito</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap min-w-[85px] max-w-[100px]">Datas</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-[170px] min-w-[165px]">Status na CMO</th>
                <th class="py-2.5 px-1.5 text-center whitespace-nowrap min-w-[125px] max-w-[155px]">Relatoria</th>
                <th class="py-2.5 px-2 text-center whitespace-nowrap min-w-[95px] max-w-[115px]">Valor Proposto</th>
                <th class="py-2.5 px-2 text-left whitespace-nowrap min-w-[130px] max-w-[180px]">Finalidade / Ementa</th>
                <th class="py-2.5 px-1.5 text-left whitespace-nowrap min-w-[110px] max-w-[145px]">Por órgão</th>
                <th class="py-2.5 px-1 text-center whitespace-nowrap w-14 min-w-[56px] no-print">Card</th>
              </tr>
            </thead>
            <tbody id="tabela-plns-body">
              ${linhasTabelaHtml}
            </tbody>
          </table>
        </div>
      </section>

    </main>

    <!-- Rodapé Institucional -->
    <footer class="bg-white border-t border-slate-200 mt-8 py-4 px-4 text-center text-xs text-slate-500 no-print">
      <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <span class="font-medium">Liderança do PT no Senado Federal • Assessoria Técnica Orçamentária</span>
        <span>PLNs ${ano} • Orçamento Geral da União</span>
      </div>
    </footer>
  </div>

  <!-- Modais Dossiê dos PLNs (Fora da tabela para estabilidade absoluta) -->
  ${modaisHtml}

  <!-- Scripts Interativos do Relatório -->
  <script>
    var statusSelecionadosArr = [];
    var tipoSelecionadoCard = null;

    // 1. Auto-scroll horizontal suave ao aproximar o mouse da borda esquerda ou direita da tabela
    (function initAutoScrollBordas() {
      var container = document.getElementById("container-tabela-scroll");
      if (!container) return;

      var animId = null;
      var velocidade = 0;
      var ZONA_BORDA = 80;
      var VELOCIDADE_MAX = 16;

      function loopScroll() {
        if (velocidade !== 0) {
          container.scrollLeft += velocidade;
          animId = requestAnimationFrame(loopScroll);
        } else {
          animId = null;
        }
      }

      container.addEventListener("mousemove", function(e) {
        if (container.scrollWidth <= container.clientWidth) {
          velocidade = 0;
          return;
        }

        var rect = container.getBoundingClientRect();
        var mouseX = e.clientX - rect.left;

        if (mouseX >= 0 && mouseX < ZONA_BORDA) {
          var fator = (ZONA_BORDA - mouseX) / ZONA_BORDA;
          velocidade = -Math.max(2, Math.round(fator * VELOCIDADE_MAX));
          if (!animId) animId = requestAnimationFrame(loopScroll);
        } else if (mouseX > rect.width - ZONA_BORDA && mouseX <= rect.width) {
          var fator = (mouseX - (rect.width - ZONA_BORDA)) / ZONA_BORDA;
          velocidade = Math.max(2, Math.round(fator * VELOCIDADE_MAX));
          if (!animId) animId = requestAnimationFrame(loopScroll);
        } else {
          velocidade = 0;
        }
      });

      container.addEventListener("mouseleave", function() {
        velocidade = 0;
        if (animId) {
          cancelAnimationFrame(animId);
          animId = null;
        }
      });
    })();

    // 2. Modais e Subtabelas
    function abrirModalCard(id) {
      var m = document.getElementById(id);
      if (m) m.style.display = "flex";
    }
    function fecharModalCard(id) {
      var m = document.getElementById(id);
      if (m) m.style.display = "none";
    }
    function fecharModalCardSeFundo(event, id) {
      if (event.target && event.target.id === id) {
        fecharModalCard(id);
      }
    }
    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach(function(m) { m.style.display = "none"; });
      }
    });

    function toggleSubTabela(id, btn) {
      var row = document.getElementById(id);
      if (!row) return;
      var aberto = (row.style.display !== "none");
      row.style.display = aberto ? "none" : "table-row";
      if (btn) {
        var arrow = btn.querySelector(".icon-arrow");
        if (arrow) arrow.innerText = aberto ? "▼" : "▲";
      }
    }

    // 3. Seleção e Multi-Seleção de Cards no Painel
    function alternarStatusCard(id, rotulo) {
      var idx = statusSelecionadosArr.indexOf(id);
      if (idx !== -1) {
        statusSelecionadosArr.splice(idx, 1);
      } else {
        statusSelecionadosArr.push(id);
      }
      atualizarUiDestaquesCards();
      aplicarTodosFiltros();
    }

    function alternarTipoCard(tipo, rotulo) {
      if (tipoSelecionadoCard === tipo) {
        tipoSelecionadoCard = null;
      } else {
        tipoSelecionadoCard = tipo;
      }
      atualizarUiDestaquesCards();
      aplicarTodosFiltros();
    }

    function alternarHeaderStatus() {
      var allStatusCards = document.querySelectorAll(".card-status-item");
      if (statusSelecionadosArr.length > 0) {
        statusSelecionadosArr = [];
      } else {
        statusSelecionadosArr = [];
        allStatusCards.forEach(function(c) {
          var sid = c.getAttribute("data-status-id");
          if (sid) statusSelecionadosArr.push(sid);
        });
      }
      atualizarUiDestaquesCards();
      aplicarTodosFiltros();
    }

    function limparFiltrosPainel() {
      statusSelecionadosArr = [];
      tipoSelecionadoCard = null;
      atualizarUiDestaquesCards();
      aplicarTodosFiltros();
    }

    function removerStatusCard(id) {
      var idx = statusSelecionadosArr.indexOf(id);
      if (idx !== -1) {
        statusSelecionadosArr.splice(idx, 1);
        atualizarUiDestaquesCards();
        aplicarTodosFiltros();
      }
    }

    function removerTipoCard() {
      tipoSelecionadoCard = null;
      atualizarUiDestaquesCards();
      aplicarTodosFiltros();
    }

    function atualizarUiDestaquesCards() {
      // Subcards de tipo
      ["tipo_suplementar", "tipo_especial", "tipo_outros"].forEach(function(tipo) {
        var card = document.getElementById("card-" + tipo);
        var check = document.getElementById("check-" + tipo);
        var isAtivo = (tipoSelecionadoCard === tipo);
        if (card) {
          if (isAtivo) {
            card.classList.add("ativo");
          } else {
            card.classList.remove("ativo");
          }
        }
        if (check) check.style.display = isAtivo ? "flex" : "none";
      });

      // Cards de status
      var allStatusCards = document.querySelectorAll(".card-status-item");
      allStatusCards.forEach(function(card) {
        var sid = card.getAttribute("data-status-id");
        var check = document.getElementById("check-" + sid);
        var isAtivo = statusSelecionadosArr.indexOf(sid) !== -1;
        if (isAtivo) {
          card.classList.add("ativo");
          var corBg = card.getAttribute("data-cor-bg");
          var corBorder = card.getAttribute("data-cor-border");
          if (corBg) card.style.backgroundColor = corBg;
          if (corBorder) card.style.borderColor = corBorder;
          if (check) check.style.display = "flex";
        } else {
          card.classList.remove("ativo");
          card.style.backgroundColor = "";
          card.style.borderColor = "";
          if (check) check.style.display = "none";
        }
      });

      // Header PROPOSIÇÕES
      var btnProp = document.getElementById("btn-col-prop");
      if (btnProp) {
        if (!tipoSelecionadoCard && statusSelecionadosArr.length === 0) {
          btnProp.classList.add("ring-2", "ring-blue-300/70");
        } else {
          btnProp.classList.remove("ring-2", "ring-blue-300/70");
        }
      }

      // Header STATUS
      var btnStatus = document.getElementById("btn-col-status");
      var badgeSelCount = document.getElementById("badge-status-sel-count");
      if (btnStatus) {
        if (statusSelecionadosArr.length > 0) {
          btnStatus.classList.add("ring-2", "ring-emerald-300/70");
          if (badgeSelCount) {
            badgeSelCount.style.display = "inline";
            badgeSelCount.innerText = "(" + statusSelecionadosArr.length + " sel.)";
          }
        } else {
          btnStatus.classList.remove("ring-2", "ring-emerald-300/70");
          if (badgeSelCount) badgeSelCount.style.display = "none";
        }
      }

      // Chips de Filtro Ativo
      var containerChip = document.getElementById("container-chip-filtro");
      var chipsLista = document.getElementById("chips-lista-filtro");
      if (containerChip && chipsLista) {
        var temFiltroAtivo = (tipoSelecionadoCard !== null || statusSelecionadosArr.length > 0);
        if (temFiltroAtivo) {
          containerChip.style.display = "flex";
          var htmlChips = "";
          if (tipoSelecionadoCard) {
            var rotuloTipo = tipoSelecionadoCard === "tipo_suplementar" ? "Suplementar" : tipoSelecionadoCard === "tipo_especial" ? "Especial" : "Outras/LDO";
            htmlChips += '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-200 text-blue-900 text-[10px] font-bold">' +
              '<span>' + rotuloTipo + '</span>' +
              '<button type="button" onclick="removerTipoCard()" class="text-blue-900 font-black cursor-pointer">✕</button>' +
              '</span>';
          }
          statusSelecionadosArr.forEach(function(sid) {
            var elCard = document.getElementById("card-" + sid);
            var rot = elCard ? (elCard.getAttribute("data-rotulo") || sid) : sid;
            htmlChips += '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-900 text-[10px] font-bold">' +
              '<span>' + rot + '</span>' +
              '<button type="button" onclick="removerStatusCard(\\'' + sid + '\\')" class="text-slate-900 font-black cursor-pointer">✕</button>' +
              '</span>';
          });
          chipsLista.innerHTML = htmlChips;
        } else {
          containerChip.style.display = "none";
          chipsLista.innerHTML = "";
        }
      }
    }

    // 4. Limpar todos os filtros da barra horizontal
    function limparTodosFiltros() {
      var selTipo = document.getElementById("filtroTipo");
      var selStatus = document.getElementById("filtroStatus");
      var selOrgao = document.getElementById("filtroOrgao");
      var inputBusca = document.getElementById("filtroBusca");

      if (selTipo) selTipo.value = "TODOS";
      if (selStatus) selStatus.value = "TODOS";
      if (selOrgao) selOrgao.value = "TODOS";
      if (inputBusca) inputBusca.value = "";

      limparFiltrosPainel();
    }

    // 5. Motor de Filtragem
    function aplicarTodosFiltros() {
      var selTipo = document.getElementById("filtroTipo");
      var selStatus = document.getElementById("filtroStatus");
      var selOrgao = document.getElementById("filtroOrgao");
      var inputBusca = document.getElementById("filtroBusca");

      var valTipo = selTipo ? selTipo.value : "TODOS";
      var valStatus = selStatus ? selStatus.value : "TODOS";
      var valOrgao = selOrgao ? selOrgao.value : "TODOS";
      var query = (inputBusca && inputBusca.value ? inputBusca.value.toLowerCase().trim() : "");

      var rows = document.querySelectorAll("tbody tr.row-pln");
      var countVisiveis = 0;

      rows.forEach(function(row) {
        var num = row.getAttribute("data-numero") || "";
        var tipoCredito = row.getAttribute("data-tipo") || "";
        var statusTexto = (row.getAttribute("data-status") || "").toLowerCase();
        var statusNormalizado = row.getAttribute("data-status-normalizado") || "";
        var convertido = row.getAttribute("data-convertido") === "true";
        var aprovadoCmo = row.getAttribute("data-aprovadocmo") === "true";
        var orgaos = (row.getAttribute("data-orgaos") || "").toLowerCase();
        var relator = (row.getAttribute("data-relator") || "").toLowerCase();
        var textoGeral = row.innerText.toLowerCase();

        var passaTipo = (valTipo === "TODOS" || tipoCredito === valTipo);

        var passaStatus = true;
        if (valStatus !== "TODOS") {
          if (valStatus === "CONVERTIDO_LEI") passaStatus = convertido;
          else if (valStatus === "APROVADO_CONGRESSO") passaStatus = (statusNormalizado.indexOf("APROVADO") !== -1 || statusTexto.indexOf("aprovado") !== -1);
          else if (valStatus === "PRONTO_PLENARIO") passaStatus = (statusNormalizado === "PRONTO_PLENARIO");
          else if (valStatus === "PARECER_APROVADO_CMO") passaStatus = aprovadoCmo || (statusNormalizado === "PARECER_APROVADO_CMO");
          else if (valStatus === "EM_TRAMITACAO_CMO") passaStatus = !convertido && !aprovadoCmo;
        }

        var passaOrgao = (valOrgao === "TODOS" || orgaos.indexOf(valOrgao.toLowerCase()) !== -1);

        var passaBusca = true;
        if (query) {
          passaBusca = (
            num.indexOf(query) !== -1 ||
            textoGeral.indexOf(query) !== -1 ||
            orgaos.indexOf(query) !== -1 ||
            relator.indexOf(query) !== -1
          );
        }

        var passaFiltrosBarra = passaTipo && passaStatus && passaOrgao && passaBusca;

        // Filtro do Painel: Tipo
        var passaPainelTipo = true;
        if (tipoSelecionadoCard) {
          if (tipoSelecionadoCard === "tipo_suplementar") passaPainelTipo = (tipoCredito === "Suplementar");
          else if (tipoSelecionadoCard === "tipo_especial") passaPainelTipo = (tipoCredito === "Especial");
          else if (tipoSelecionadoCard === "tipo_outros") passaPainelTipo = (tipoCredito !== "Suplementar" && tipoCredito !== "Especial");
        }

        // Filtro do Painel: Multi-Status
        var passaPainelStatus = true;
        if (statusSelecionadosArr.length > 0) {
          passaPainelStatus = statusSelecionadosArr.some(function(sid) {
            if (sid === "st_sancionados") return convertido;
            if (sid === "st_ordem_dia") return !convertido && (statusTexto.indexOf("ordem do dia") !== -1 || statusTexto.indexOf("inclod") !== -1);
            if (sid === "st_aprovado_cmo") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && (aprovadoCmo || statusNormalizado === "PARECER_APROVADO_CMO" || statusTexto.indexOf("aprovado na cmo") !== -1);
            if (sid === "st_com_relatorio") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && !aprovadoCmo && (statusNormalizado === "PRONTO_PLENARIO" || statusTexto.indexOf("relatório") !== -1 || statusTexto.indexOf("relatorio") !== -1 || statusTexto.indexOf("plenário") !== -1);
            if (sid === "st_em_pauta") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && !aprovadoCmo && (statusTexto.indexOf("pauta") !== -1 || statusTexto.indexOf("votação") !== -1);
            if (sid === "st_com_relator") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && !aprovadoCmo && statusTexto.indexOf("com relator") !== -1;
            if (sid === "st_aguardando_relator") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && !aprovadoCmo && statusTexto.indexOf("aguardando relator") !== -1;
            if (sid === "st_emendas") return !convertido && statusTexto.indexOf("ordem do dia") === -1 && !aprovadoCmo && statusTexto.indexOf("emendas") !== -1;
            return false;
          });
        }

        var visivel = passaFiltrosBarra && passaPainelTipo && passaPainelStatus;
        row.style.display = visivel ? "" : "none";

        var idSub = "subtabela-uo-" + num;
        var subRow = document.getElementById(idSub);
        if (subRow && !visivel) subRow.style.display = "none";

        if (visivel) countVisiveis++;
      });

      var rotuloContador = document.getElementById("rotulo-contador-tabela");
      if (rotuloContador) {
        rotuloContador.innerHTML = "Exibindo <strong>" + countVisiveis + "</strong> de <strong>" + rows.length + "</strong> proposições";
      }
    }

    function alterarAnoFiltro(novoAno) {
      if (novoAno && novoAno !== "${ano}") {
        alert("O relatório atual contém dados consolidados de ${ano}. Para consultar outro exercício, acesse o painel principal.");
      }
    }

    // 6. Botão Imprimir
    function imprimirRelatorio() {
      window.print();
    }



    // 8. Botão Exportar CSV
    function exportarCsvTabela() {
      var rows = document.querySelectorAll("tbody tr.row-pln");
      var lines = [
        ["PLN", "Ano", "Tipo_Credito", "Data_Apresentacao", "Inicio_Emendas", "Fim_Emendas", "Status_CMO", "Relator", "Partido_UF", "Valor_Proposto_Reais", "Orgaos", "Finalidade_Ementa"].join(";")
      ];

      rows.forEach(function(row) {
        if (row.style.display !== "none") {
          var numero = row.getAttribute("data-numero") || "";
          var anoPln = row.getAttribute("data-ano") || "${ano}";
          var valorNum = parseFloat(row.getAttribute("data-valor") || "0");
          var tipoCredito = (row.getAttribute("data-tipo") || "").replace(/"/g, '""');
          var dataApres = row.getAttribute("data-data") || "";
          var dataIni = row.getAttribute("data-inicio-emendas") || "";
          var dataFim = row.getAttribute("data-fim-emendas") || "";
          var status = (row.getAttribute("data-status") || "").replace(/"/g, '""');
          var relator = (row.getAttribute("data-relator") || "").replace(/"/g, '""');
          var partidoUf = (row.getAttribute("data-relator-partido") || "").replace(/"/g, '""');
          var orgaos = (row.getAttribute("data-orgaos") || "").replace(/"/g, '""');
          var colEmenta = row.querySelector("td:nth-child(7) div");
          var textoEmenta = (colEmenta ? (colEmenta.getAttribute("title") || colEmenta.innerText) : "").replace(/"/g, '""');

          lines.push([
            '"PLN ' + numero + '/' + anoPln + '"',
            anoPln,
            '"' + tipoCredito + '"',
            dataApres,
            dataIni,
            dataFim,
            '"' + status + '"',
            '"' + relator + '"',
            '"' + partidoUf + '"',
            valorNum.toFixed(2).replace(".", ","),
            '"' + orgaos + '"',
            '"' + textoEmenta + '"'
          ].join(";"));
        }
      });

      var conteudo = "\\ufeff" + lines.join("\\r\\n");
      var blob = new Blob([conteudo], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "PLNs_Congresso_Nacional_${ano}_" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }

    // 9. Botão Exportar Excel (.xls)
    function exportarXlsTabela() {
      var rows = document.querySelectorAll("tbody tr.row-pln");
      var parts = [];

      parts.push('<?xml version="1.0" encoding="UTF-8"?>');
      parts.push('<?mso-application progid="Excel.Sheet"?>');
      parts.push('<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"');
      parts.push(' xmlns:o="urn:schemas-microsoft-com:office:office"');
      parts.push(' xmlns:x="urn:schemas-microsoft-com:office:excel"');
      parts.push(' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">');
      parts.push(' <Worksheet ss:Name="PLNs ${ano}">');
      parts.push('  <Table>');

      parts.push('   <Row>');
      ["PLN", "Ano", "Tipo de Crédito", "Status CMO", "Relator", "Valor Proposto (R$)", "Órgãos", "Finalidade"].forEach(function(h) {
        parts.push('    <Cell><Data ss:Type="String">' + h + '</Data></Cell>');
      });
      parts.push('   </Row>');

      rows.forEach(function(row) {
        if (row.style.display !== "none") {
          var numero = row.getAttribute("data-numero") || "";
          var anoPln = row.getAttribute("data-ano") || "${ano}";
          var valorNum = parseFloat(row.getAttribute("data-valor") || "0");
          var tipoCredito = row.getAttribute("data-tipo") || "";
          var status = row.getAttribute("data-status") || "";
          var relator = row.getAttribute("data-relator") || "";
          var orgaos = row.getAttribute("data-orgaos") || "";
          var colEmenta = row.querySelector("td:nth-child(7) div");
          var ementa = colEmenta ? (colEmenta.getAttribute("title") || colEmenta.innerText) : "";

          parts.push('   <Row>');
          parts.push('    <Cell><Data ss:Type="String">PLN ' + numero + '/' + anoPln + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="Number">' + anoPln + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + tipoCredito + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + status + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + relator + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="Number">' + valorNum.toFixed(2) + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + orgaos + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + ementa.replace(/[<>&]/g, '') + '</Data></Cell>');
          parts.push('   </Row>');
        }
      });

      parts.push('  </Table>');
      parts.push(' </Worksheet>');
      parts.push('</Workbook>');

      var blob = new Blob(["\\ufeff" + parts.join("\\n")], { type: "application/vnd.ms-excel;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "PLNs_Congresso_Nacional_${ano}_" + new Date().toISOString().slice(0, 10) + ".xls";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }
  </script>
</body>
</html>`;

  return htmlCompleto;
}

export const gerarHtmlRelatorioPlnsString = gerarHtmlRelatorioPlns;

export function exportarPlnsParaHtmlReport(
  plns: PLNRegistro[], 
  ano: number,
  options?: { incluirPainel?: boolean; incluirFiltros?: boolean }
): void {
  const htmlCompleto = gerarHtmlRelatorioPlns(plns, ano, options);
  const blob = new Blob([htmlCompleto], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Relatorio_PLNs_${ano}_${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

