import { MedidaProvisoria } from "../types";
import { obterInfoMateriaSenado, obterDescricaoSituacaoSenado } from "./senadoUtils";

function formatBRL(valor: number): string {
  return "R$ " + (valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatMilhoesOuBilhoes(valor: number): string {
  if (Math.abs(valor) >= 1e9) {
    return `R$ ${(valor / 1e9).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} bi`;
  }
  if (Math.abs(valor) >= 1e6) {
    return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mi`;
  }
  return formatBRL(valor);
}

/**
 * Gera e abre a Ficha Executiva Completa da MP em Folha A4 Retrato (Portrait).
 * Compatível com ambientes de Desenvolvimento e Produção (Cloud Run / Vercel / iframes).
 * Inclui proteção contra bloqueadores de pop-up e fallback via iframe invisível.
 */
export function exportarCardMpParaPdf(mp: MedidaProvisoria): void {
  const infoMateria = obterInfoMateriaSenado(mp.numero, mp.ano);
  const situacaoSenado = (mp.situacaoAtual && mp.situacaoAtual.trim() && mp.situacaoAtual.trim() !== 'Em tramitação') 
    ? mp.situacaoAtual.trim()
    : ((mp.status_descricao && mp.status_descricao.trim() && mp.status_descricao.trim() !== 'Em tramitação') 
      ? mp.status_descricao.trim() 
      : (obterDescricaoSituacaoSenado(mp.numero, mp.ano) || mp.status || mp.statusLegislativo || 'EM TRAMITAÇÃO'));

  const dotacaoTotal = mp.dotacaoTotalOriginal || mp.dotacaoAnoConsultado || 0;
  const empenhadoTotal = mp.empenhadoAcumuladoTotal || mp.empenhado || 0;
  const pagoTotal = mp.pagoAcumuladoTotal || mp.pago || 0;
  const liquidadoBruto = (mp.empenholiquidado !== undefined && mp.empenholiquidado > 0)
    ? mp.empenholiquidado 
    : (Array.isArray(mp.linhasSiop) ? mp.linhasSiop.reduce((acc, l) => acc + (l.empenholiquidado || 0), 0) : pagoTotal);
  const liquidadoTotal = Math.min(liquidadoBruto > 0 ? liquidadoBruto : pagoTotal, empenhadoTotal);
  const saldoAEmpenhar = Math.max(0, dotacaoTotal - empenhadoTotal);

  const percEmpenhado = dotacaoTotal > 0 ? ((empenhadoTotal / dotacaoTotal) * 100) : 0;
  const percLiquidadoEmp = empenhadoTotal > 0 ? ((liquidadoTotal / empenhadoTotal) * 100) : 0;
  const percPagoEmp = empenhadoTotal > 0 ? ((pagoTotal / empenhadoTotal) * 100) : 0;
  const percSaldoEmpenhar = dotacaoTotal > 0 ? ((saldoAEmpenhar / dotacaoTotal) * 100) : 0;

  // Agrupamento de órgãos
  const mapOrgaos = new Map<string, { dotacao: number; empenhado: number; liquidado: number; pago: number }>();
  (mp.linhasSiop || []).forEach((linha) => {
    const nome = linha.descricaoorgao || "Outros Órgãos";
    const atual = mapOrgaos.get(nome) || { dotacao: 0, empenhado: 0, liquidado: 0, pago: 0 };
    atual.dotacao += linha.dotacaoatual || 0;
    atual.empenhado += linha.empenhado || 0;
    atual.liquidado += linha.empenholiquidado || 0;
    atual.pago += linha.pago || 0;
    mapOrgaos.set(nome, atual);
  });

  const listaOrgaos = Array.from(mapOrgaos.entries()).map(([nome, val]) => ({
    nome,
    dotacao: val.dotacao,
    empenhado: val.empenhado,
    liquidado: Math.min(val.liquidado > 0 ? val.liquidado : val.pago, val.empenhado),
    aEmpenhar: Math.max(0, val.dotacao - val.empenhado),
    pago: val.pago,
    percEmp: val.dotacao > 0 ? (val.empenhado / val.dotacao) * 100 : 0,
    percAEmp: val.dotacao > 0 ? ((Math.max(0, val.dotacao - val.empenhado) / val.dotacao) * 100) : 0,
    percDaMp: dotacaoTotal > 0 ? (val.dotacao / dotacaoTotal) * 100 : 0
  })).sort((a, b) => b.dotacao - a.dotacao);

  const normaPromulgada = mp.normaPromulgada || mp.normaGerada || mp.leiConversao || infoMateria?.normaPromulgada || infoMateria?.normaGerada;
  const dataPromulgacao = mp.dataPromulgacao || infoMateria?.dataPromulgacao;

  // Determinação de cor do badge de situação
  const normSit = situacaoSenado.toUpperCase();
  let badgeClass = "badge-tramitando";
  if (normSit.includes("TRANSFORMADA") || normSit.includes("CONVERTIDA") || normSit.includes("PROMULGADA")) {
    badgeClass = "badge-promulgada";
  } else if (normSit.includes("SEM EFICÁCIA") || normSit.includes("PERDA") || normSit.includes("REJEITADA") || normSit.includes("REVOGADA")) {
    badgeClass = "badge-encerrada";
  }

  // Geração do SVG do Donut Chart (vetorial nítido)
  const radius = 38;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const empOffset = circumference * (1 - Math.min(percEmpenhado, 100) / 100);

  const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Card Executivo A4 Retrato • MP ${mp.numero}/${mp.ano}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #334155;
      color: #0f172a;
      line-height: 1.35;
      font-size: 10px;
    }

    .top-action-bar {
      position: sticky;
      top: 0;
      z-index: 999;
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 4px 16px rgba(0,0,0,0.3);
    }
    .top-title {
      font-size: 13px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .top-badge {
      background: #2563eb;
      color: #fff;
      font-size: 10px;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 700;
    }
    .btn-row {
      display: flex;
      gap: 10px;
    }
    .btn {
      cursor: pointer;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      border: none;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .btn-close {
      background: #475569;
      color: #fff;
    }
    .btn-close:hover {
      background: #64748b;
    }
    .btn-print {
      background: #2563eb;
      color: #fff;
    }
    .btn-print:hover {
      background: #1d4ed8;
    }

    .page-preview-wrapper {
      display: flex;
      justify-content: center;
      padding: 20px 10px;
    }

    .a4-portrait-page {
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      background: #ffffff;
      padding: 7mm 8mm 6mm 8mm;
      box-shadow: 0 10px 30px rgba(0,0,0,0.35);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      box-sizing: border-box;
      position: relative;
    }

    .card-container {
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #ffffff;
    }

    .card-header {
      background: #003366;
      color: #ffffff;
      padding: 9px 12px;
      border-bottom: 2px solid #002244;
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 3px;
    }
    .tags-container {
      display: flex;
      gap: 5px;
      align-items: center;
      flex-wrap: wrap;
    }
    .pill {
      font-size: 8.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 1.5px 6px;
      border-radius: 3px;
      background: rgba(255,255,255,0.18);
      color: #ffffff;
      border: 1px solid rgba(255,255,255,0.3);
      white-space: nowrap;
    }
    .pill-reaberta {
      background: #b45309;
      border-color: #d97706;
      color: #fef3c7;
    }
    
    .mp-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .mp-title {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .mp-situacao-badge {
      font-size: 9px;
      font-weight: 800;
      padding: 2.5px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      max-width: 280px;
      text-align: right;
      white-space: nowrap;
    }
    .badge-tramitando {
      background: #1e3a8a;
      color: #bfdbfe;
      border: 1px solid #3b82f6;
    }
    .badge-promulgada {
      background: #065f46;
      color: #a7f3d0;
      border: 1px solid #10b981;
    }
    .badge-encerrada {
      background: #7f1d1d;
      color: #fecaca;
      border: 1px solid #ef4444;
    }

    .meta-bar {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      background: rgba(0, 0, 0, 0.22);
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 8.5px;
      color: #e2e8f0;
      margin-top: 4px;
    }
    .meta-item strong {
      color: #ffffff;
      font-weight: 700;
    }

    .card-body {
      padding: 8px 11px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      flex: 1;
      justify-content: space-between;
    }

    .section-block {
      display: flex;
      flex-direction: column;
      gap: 2.5px;
    }
    .section-title {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #003366;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 1.5px;
      margin-bottom: 2px;
    }
    .section-title-left {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .section-tag {
      font-size: 8px;
      font-weight: 700;
      color: #64748b;
      text-transform: none;
      letter-spacing: normal;
    }

    .ementa-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3.5px solid #003366;
      border-radius: 4px;
      padding: 5px 8px;
      font-size: 9.5px;
      line-height: 1.4;
      color: #1e293b;
      font-weight: 500;
    }

    .budget-section-grid {
      display: grid;
      grid-template-columns: 145px 1fr;
      gap: 8px;
      align-items: stretch;
    }

    .donut-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .donut-svg-wrap {
      position: relative;
      width: 88px;
      height: 88px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .donut-svg {
      transform: rotate(-90deg);
      width: 88px;
      height: 88px;
    }
    .donut-center-text {
      position: absolute;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .donut-val {
      font-size: 11px;
      font-weight: 800;
      color: #003366;
      font-family: 'JetBrains Mono', monospace;
      line-height: 1;
    }
    .donut-lbl {
      font-size: 7px;
      font-weight: 800;
      text-transform: uppercase;
      color: #64748b;
      margin-top: 1px;
    }
    .donut-legend {
      width: 100%;
      margin-top: 4px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 7.5px;
    }
    .donut-leg-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .dot-emp { width: 6px; height: 6px; border-radius: 50%; background: #003366; display: inline-block; }
    .dot-sal { width: 6px; height: 6px; border-radius: 50%; background: #f59e0b; display: inline-block; }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 5px;
    }
    .metric-card {
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      padding: 4.5px 7px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .metric-card.navy { background: #eff6ff; border-color: #bfdbfe; }
    .metric-card.green { background: #f0fdf4; border-color: #bbf7d0; }
    .metric-card.indigo { background: #f5f3ff; border-color: #ddd6fe; }
    .metric-card.amber { background: #fffbeb; border-color: #fde68a; }

    .m-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 2px;
    }
    .m-label {
      font-size: 7.5px;
      font-weight: 800;
      text-transform: uppercase;
      color: #64748b;
    }
    .m-badge {
      font-size: 7.5px;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .m-badge-blue { background: #dbeafe; color: #1e40af; }
    .m-badge-green { background: #dcfce7; color: #166534; }
    .m-badge-indigo { background: #ede9fe; color: #5b21b6; }
    .m-badge-amber { background: #fef3c7; color: #92400e; }

    .m-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 10.5px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
    }
    .m-sub-info {
      font-size: 7.5px;
      color: #64748b;
      margin-top: 2px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px dashed rgba(0,0,0,0.06);
      padding-top: 2px;
    }

    .bars-container {
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      background: #ffffff;
      padding: 5px 7px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .bar-row {
      display: grid;
      grid-template-columns: 140px 1fr 145px;
      gap: 6px;
      align-items: center;
      font-size: 8px;
    }
    .bar-org-name {
      font-weight: 700;
      color: #1e293b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar-track {
      height: 12px;
      background: #f1f5f9;
      border-radius: 3px;
      overflow: hidden;
      display: flex;
      position: relative;
    }
    .bar-fill-emp {
      background: #003366;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-size: 6.5px;
      font-weight: 800;
    }
    .bar-fill-sal {
      background: #f59e0b;
      height: 100%;
    }
    .bar-tooltip-vals {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.5px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5px;
    }
    th {
      background: #003366;
      color: #ffffff;
      padding: 3.5px 6px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      font-size: 7.5px;
    }
    td {
      padding: 3.5px 6px;
      border-bottom: 1px solid #f1f5f9;
      color: #334155;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    .text-right { text-align: right; }
    .font-mono { font-family: 'JetBrains Mono', monospace; font-weight: 700; }
    .font-bold { font-weight: 700; }

    .bottom-dual-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .info-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      padding: 5px 7px;
      font-size: 8px;
    }
    .info-card-navy {
      background: #eff6ff;
      border-color: #bfdbfe;
    }
    .info-card-header {
      font-weight: 800;
      color: #003366;
      text-transform: uppercase;
      font-size: 8px;
      margin-bottom: 2px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .info-card-body {
      color: #334155;
      line-height: 1.35;
    }

    .card-footer {
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 5px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 7.5px;
      color: #64748b;
      font-weight: 600;
    }
    .footer-brand {
      color: #003366;
      font-weight: 800;
    }

    @media print {
      body {
        background: transparent !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .top-action-bar {
        display: none !important;
      }
      .page-preview-wrapper {
        padding: 0 !important;
        margin: 0 !important;
      }
      .a4-portrait-page {
        width: 100% !important;
        height: 100% !important;
        max-height: 297mm !important;
        box-shadow: none !important;
        padding: 0 !important;
        border-radius: 0 !important;
      }
      .card-container {
        border: 1px solid #cbd5e1 !important;
        height: 100% !important;
      }
      @page {
        size: A4 portrait;
        margin: 5mm 5mm 5mm 5mm;
      }
    }
  </style>
</head>
<body>

  <div class="top-action-bar">
    <div class="top-title">
      <span>📄</span>
      <span>Card Executivo A4 Retrato • Medida Provisória ${mp.numero}/${mp.ano}</span>
      <span class="top-badge">1 Página A4 com Gráficos</span>
    </div>
    <div class="btn-row">
      <button class="btn btn-close" onclick="window.close()">✕ Fechar</button>
      <button class="btn btn-print" onclick="window.print()">🖨️ Salvar como PDF / Imprimir</button>
    </div>
  </div>

  <div class="page-preview-wrapper">
    <div class="a4-portrait-page">
      <div class="card-container">

        <!-- CABEÇALHO COMPACTO DO CARD -->
        <div class="card-header">
          <div class="header-top">
            <div class="tags-container">
              <span class="pill">Crédito ${mp.tipoCredito || "Extraordinário"} (${mp.origemCredito})</span>
              <span class="pill">${mp.statusLegislativo}</span>
              ${mp.isReaberta ? '<span class="pill pill-reaberta">Reabertura Art. 167 §2º CF</span>' : ''}
            </div>
            <div class="mp-situacao-badge ${badgeClass}">
              ${situacaoSenado}
            </div>
          </div>

          <div class="mp-title-row">
            <h1 class="mp-title">Medida Provisória nº ${mp.numero}/${mp.ano}</h1>
            ${normaPromulgada ? `
              <span style="font-size: 9px; font-weight: 700; color: #a7f3d0;">
                ✓ Convertida em Lei: <strong>${normaPromulgada}</strong> ${dataPromulgacao ? `(${dataPromulgacao})` : ''}
              </span>
            ` : ''}
          </div>

          <div class="meta-bar">
            <div class="meta-item">Publicação: <strong>${mp.dataPublicacao || "N/D"}</strong></div>
            <div class="meta-item">Vencimento: <strong>${mp.dataVencimento || "N/D"}</strong></div>
            <div class="meta-item">Prazo: <strong>${mp.prazoProrrogado ? "120 dias (Prorrogado)" : "60 dias"}</strong></div>
            <div class="meta-item">Órgão Atual: <strong>${mp.colegiadoAtual?.sigla || mp.orgaoLocalAtual || "Congresso Nacional"}</strong></div>
          </div>
        </div>

        <!-- CORPO DO CARD -->
        <div class="card-body">

          <!-- 1. Ementa Oficial -->
          <div class="section-block">
            <div class="section-title">
              <div class="section-title-left">📝 Ementa Oficial da Medida Provisória</div>
            </div>
            <div class="ementa-box">
              ${mp.ementa}
            </div>
          </div>

          <!-- 2. Gráfico Donut + Grid dos 4 Totais -->
          <div class="section-block">
            <div class="section-title">
              <div class="section-title-left">💰 Execução Orçamentária e Composição dos Totais</div>
              <span class="section-tag">Total = Empenhado + A Empenhar</span>
            </div>

            <div class="budget-section-grid">
              
              <div class="donut-panel">
                <div class="donut-svg-wrap">
                  <svg class="donut-svg" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#f59e0b" stroke-width="${strokeWidth}" />
                    <circle 
                      cx="50" 
                      cy="50" 
                      r="${radius}" 
                      fill="none" 
                      stroke="#003366" 
                      stroke-width="${strokeWidth}" 
                      stroke-dasharray="${circumference}" 
                      stroke-dashoffset="${empOffset}" 
                    />
                  </svg>
                  <div class="donut-center-text">
                    <span class="donut-val">${percEmpenhado.toFixed(1)}%</span>
                    <span class="donut-lbl">Empenhado</span>
                  </div>
                </div>

                <div class="donut-legend">
                  <div class="donut-leg-row">
                    <span><span class="dot-emp"></span> Empenhado:</span>
                    <strong style="color: #003366;">${formatMilhoesOuBilhoes(empenhadoTotal)}</strong>
                  </div>
                  <div class="donut-leg-row">
                    <span><span class="dot-sal"></span> A Empenhar:</span>
                    <strong style="color: #b45309;">${formatMilhoesOuBilhoes(saldoAEmpenhar)}</strong>
                  </div>
                </div>
              </div>

              <div class="metrics-grid">
                
                <div class="metric-card navy">
                  <div class="m-top">
                    <span class="m-label">Dotação Total</span>
                    <span class="m-badge m-badge-blue">100% da MP</span>
                  </div>
                  <div class="m-val" style="color: #003366;">${formatBRL(dotacaoTotal)}</div>
                  <div class="m-sub-info">
                    <span>Autorização Orçamentária</span>
                    <strong>100%</strong>
                  </div>
                </div>

                <div class="metric-card green">
                  <div class="m-top">
                    <span class="m-label">Total Empenhado</span>
                    <span class="m-badge m-badge-green">${percEmpenhado.toFixed(1)}% dot.</span>
                  </div>
                  <div class="m-val" style="color: #166534;">${formatBRL(empenhadoTotal)}</div>
                  <div class="m-sub-info">
                    <span>↳ Sendo Liquidado:</span>
                    <strong style="color: #166534;">${formatBRL(liquidadoTotal)} (${percLiquidadoEmp.toFixed(1)}%)</strong>
                  </div>
                </div>

                <div class="metric-card indigo">
                  <div class="m-top">
                    <span class="m-label">Total Pago Efetivo</span>
                    <span class="m-badge m-badge-indigo">${percPagoEmp.toFixed(1)}% emp.</span>
                  </div>
                  <div class="m-val" style="color: #4338ca;">${formatBRL(pagoTotal)}</div>
                  <div class="m-sub-info">
                    <span>Execução Financeira</span>
                    <strong style="color: #4338ca;">${dotacaoTotal > 0 ? ((pagoTotal / dotacaoTotal) * 100).toFixed(1) : 0}% dot.</strong>
                  </div>
                </div>

                <div class="metric-card amber">
                  <div class="m-top">
                    <span class="m-label">Dotação a Empenhar</span>
                    <span class="m-badge m-badge-amber">${percSaldoEmpenhar.toFixed(1)}% saldo</span>
                  </div>
                  <div class="m-val" style="color: #b45309;">${formatBRL(saldoAEmpenhar)}</div>
                  <div class="m-sub-info">
                    <span>Saldo Disponível</span>
                    <strong style="color: #b45309;">${formatMilhoesOuBilhoes(saldoAEmpenhar)}</strong>
                  </div>
                </div>

              </div>

            </div>
          </div>

          <!-- 3. Gráfico de Barras de Distribuição por Órgão -->
          <div class="section-block">
            <div class="section-title">
              <div class="section-title-left">📊 Gráfico de Distribuição e Execução por Órgão (${listaOrgaos.length})</div>
              <span class="section-tag">Barras: Empenhado (Azul) + A Empenhar (Âmbar)</span>
            </div>

            <div class="bars-container">
              ${listaOrgaos.slice(0, 4).map((org) => `
                <div class="bar-row">
                  <div class="bar-org-name" title="${org.nome}">
                    ${org.nome}
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill-emp" style="width: ${org.percEmp}%;">
                      ${org.percEmp >= 20 ? `${org.percEmp.toFixed(0)}%` : ''}
                    </div>
                    <div class="bar-fill-sal" style="width: ${org.percAEmp}%;"></div>
                  </div>
                  <div class="bar-tooltip-vals">
                    <span style="color: #003366; font-weight: 700;">Emp: ${formatMilhoesOuBilhoes(org.empenhado)}</span>
                    <span style="color: #b45309; font-weight: 700;">Saldo: ${formatMilhoesOuBilhoes(org.aEmpenhar)}</span>
                    <span style="color: #64748b;">(${org.percDaMp.toFixed(0)}% MP)</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- 4. Tabela de Detalhamento por Órgão -->
          <div class="section-block">
            <div class="section-title">
              <div class="section-title-left">🏛️ Detalhamento Orçamentário e Financeiro dos Órgãos</div>
              <span class="section-tag">Dotação = Empenhado + A Empenhar</span>
            </div>

            <div style="border: 1px solid #e2e8f0; border-radius: 5px; overflow: hidden;">
              <table>
                <thead>
                  <tr>
                    <th>Órgão Beneficiado</th>
                    <th class="text-right">Dotação Total</th>
                    <th class="text-right">Empenhado (% emp.)</th>
                    <th class="text-right">Liquidado (% emp.)</th>
                    <th class="text-right">Pago Efetivo</th>
                    <th class="text-right">A Empenhar</th>
                  </tr>
                </thead>
                <tbody>
                  ${listaOrgaos.length > 0 ? listaOrgaos.slice(0, 5).map(org => `
                    <tr>
                      <td class="font-bold">${org.nome}</td>
                      <td class="text-right font-mono">${formatBRL(org.dotacao)}</td>
                      <td class="text-right font-mono" style="color: #003366;">
                        ${formatBRL(org.empenhado)}
                        <span style="font-size: 7px; color: #1e40af;">(${org.percEmp.toFixed(1)}%)</span>
                      </td>
                      <td class="text-right font-mono" style="color: #4338ca;">
                        ${formatBRL(org.liquidado)}
                      </td>
                      <td class="text-right font-mono" style="color: #065f46;">
                        ${formatBRL(org.pago)}
                      </td>
                      <td class="text-right font-mono" style="color: #b45309;">
                        ${formatBRL(org.aEmpenhar)}
                        <span style="font-size: 7px; color: #92400e;">(${org.percAEmp.toFixed(1)}%)</span>
                      </td>
                    </tr>
                  `).join('') : `
                    <tr>
                      <td colspan="6" style="text-align: center; color: #94a3b8; padding: 8px;">Nenhum detalhamento de órgão cadastrado.</td>
                    </tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 5. Tramitação Senado + Validação Constitucional -->
          <div class="bottom-dual-grid">
            <div class="info-card">
              <div class="info-card-header">
                <span>⚖️ Tramitação Oficial (Senado)</span>
                <span style="font-size: 7px; color: #64748b;">${mp.data_status || mp.dataSituacaoAtual ? `Atualizado: ${mp.data_status || mp.dataSituacaoAtual}` : ''}</span>
              </div>
              <div class="info-card-body">
                <div>Estado: <strong style="color: #003366;">${situacaoSenado}</strong></div>
                <div style="margin-top: 1px;">Colegiado: <strong>${mp.colegiadoAtual ? `${mp.colegiadoAtual.sigla} - ${mp.colegiadoAtual.nome}` : (mp.orgaoLocalAtual || 'Congresso Nacional')}</strong></div>
                <div style="margin-top: 1px;">Em tramitação: <strong>${mp.tramitando ? 'Sim' : 'Não'}</strong></div>
              </div>
            </div>

            <div class="info-card info-card-navy">
              <div class="info-card-header">
                <span>📜 Art. 167, § 2º da CF/88</span>
                <span style="font-size: 7px; color: #1e40af; font-weight: 700;">Conformidade</span>
              </div>
              <div class="info-card-body">
                <div>${mp.validacaoConstitucional ? mp.validacaoConstitucional.parecerJuridico : 'Crédito Extraordinário auditado com base nos registros orçamentários oficiais.'}</div>
                ${mp.validacaoConstitucional?.formulaTexto ? `
                  <div style="margin-top: 2px; font-family: 'JetBrains Mono', monospace; font-size: 7px; background: #ffffff; padding: 1px 4px; border-radius: 3px; border: 1px solid #bfdbfe; color: #003366; font-weight: 700;">
                    ${mp.validacaoConstitucional.formulaTexto}
                  </div>
                ` : ''}
              </div>
            </div>
          </div>

        </div>

        <!-- RODAPÉ DO CARD -->
        <div class="card-footer">
          <div><span class="footer-brand">Painel de Medidas Provisórias de Crédito</span> • Dados Oficiais: Congresso Nacional & Execução Orçamentária</div>
          <div>Ficha Executiva A4 Retrato • Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</div>
        </div>

      </div>
    </div>
  </div>

  <script>
    window.addEventListener('load', () => {
      setTimeout(() => {
        try {
          window.print();
        } catch(e) {
          console.error(e);
        }
      }, 350);
    });
  </script>
</body>
</html>`;

  // Disparo com compatibilidade total para Ambientes de Desenvolvimento e Produção (Cloud Run / Vercel / iframes)
  try {
    // 1. Tentar abrir uma nova aba/janela no evento síncrono do clique
    const printWindow = window.open("", "_blank");
    if (printWindow && !printWindow.closed) {
      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      return;
    }
  } catch (err) {
    console.warn("window.open foi restrito pelo navegador, acionando fallback via iframe...", err);
  }

  // 2. Fallback via Iframe invisível (Garante funcionamento se houver bloqueio de pop-up pelo navegador em produção)
  try {
    const existingIframe = document.getElementById("pdf-print-iframe");
    if (existingIframe) {
      existingIframe.remove();
    }

    const iframe = document.createElement("iframe");
    iframe.id = "pdf-print-iframe";
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "none";
    iframe.style.zIndex = "-9999";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }, 500);
      return;
    }
  } catch (err) {
    console.warn("Fallback iframe falhou, baixando arquivo HTML direto...", err);
  }

  // 3. Fallback final via Blob / Download se popup e iframe estiverem desabilitados
  try {
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Ficha_Executiva_MP_${mp.numero}_${mp.ano}.html`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 5000);
  } catch (err) {
    console.error("Erro fatal ao gerar exportação da MP:", err);
  }
}
