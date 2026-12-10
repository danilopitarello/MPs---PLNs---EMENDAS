import { DestinoEmendaItem } from "../types";
import { obterSiglaOrgao } from "./siglaOrgaoUtils";
import { 
  classificarEnteFederativo,
  formatarMunicipioEnte,
  formatarFavorecidoDestino
} from "./classificacaoEntesUtils";

export interface DadosHtmlTemplateEntes {
  titulo: string;
  subtitulo?: string;
  anoExercicio: number;
  destinos: DestinoEmendaItem[];
  fotoBase64: string | null;
  totaisPorEnte: any;
  totalGeralDotacao: number;
  totalGeralEmpenhado: number;
  totalGeralLiquidado: number;
  totalGeralPago: number;
  totalGeralSaldo: number;
  dataHoraEmissao: string;
  nomeArquivoBase: string;
  destinosJson: string;
}

function formatarMoeda(valor: number): string {
  return (valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatarMilhoes(valor: number): string {
  if (!valor || isNaN(valor) || valor === 0) return "0,00";
  const mi = valor / 1_000_000;
  const abs = Math.abs(mi);
  if (abs < 0.01 && abs >= 0.0001) {
    return mi.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  }
  return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(str?: string | number | null): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function gerarHtmlRelatorioEntes(dados: DadosHtmlTemplateEntes): string {
  const {
    titulo,
    subtitulo,
    anoExercicio,
    destinos,
    fotoBase64,
    totaisPorEnte,
    totalGeralDotacao,
    totalGeralEmpenhado,
    totalGeralLiquidado,
    totalGeralPago,
    totalGeralSaldo,
    dataHoraEmissao,
    nomeArquivoBase,
    destinosJson
  } = dados;

  const percGeralEmp = totalGeralDotacao > 0 ? (totalGeralEmpenhado / totalGeralDotacao) * 100 : 0;
  const percGeralPag = totalGeralDotacao > 0 ? (totalGeralPago / totalGeralDotacao) * 100 : 0;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Visão por Entes Federativos - ${escapeHtml(titulo)} (${anoExercicio})</title>
  
  <!-- Favicon SVG Oficial Embutido -->
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 818 720'%3E%3Cg transform='translate(0,720) scale(0.1,-0.1)' fill='%23003366'%3E%3Cpath d='M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z'/%3E%3Cpath d='M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z'/%3E%3C/g%3E%3C/svg%3E">

  <!-- Estilos CSS 100% Embutidos e Autônomos (Sem links externos, sem CDN, funciona totalmente offline) -->
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background-color: #f1f5f9;
      color: #0f172a;
      line-height: 1.4;
      height: 100vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    .font-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace !important;
      font-variant-numeric: tabular-nums;
    }

    /* Cabeçalho Compacto */
    header.header-compacto {
      background-color: #003366;
      border-bottom: 1px solid #002244;
      color: #ffffff;
      padding: 6px 14px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.08);
      z-index: 30;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .header-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.85);
      object-cover: cover;
      background-color: #ffffff;
      flex-shrink: 0;
    }

    .header-avatar-fallback {
      width: 34px;
      height: 34px;
      border-radius: 6px;
      border: 1px solid #002244;
      background-color: rgba(255,255,255,0.15);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }

    .header-titles {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .header-badge-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .badge-exercicio {
      font-size: 9.5px;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 1px 6px;
      border-radius: 4px;
      color: #e0f2fe;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }

    .header-sub-text {
      font-size: 10.5px;
      color: #bae6fd;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .header-title-text {
      font-size: 14px;
      font-weight: 800;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      letter-spacing: -0.01em;
    }

    .header-center {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      filter: drop-shadow(0 0 2px rgba(185, 28, 28, 0.95)) drop-shadow(0 0 6px rgba(153, 27, 27, 0.8));
      user-select: none;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .header-data-tag {
      font-size: 10px;
      font-weight: 600;
      color: #bae6fd;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.2);
      padding: 3px 7px;
      border-radius: 5px;
      white-space: nowrap;
    }

    /* Botões de Ação do Cabeçalho */
    .btn-action {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 9px;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      color: #ffffff;
      transition: background-color 0.15s ease, transform 0.05s ease;
      text-decoration: none;
      user-select: none;
    }

    .btn-action:hover {
      opacity: 0.92;
    }

    .btn-action:active {
      transform: scale(0.98);
    }

    .btn-print {
      background: rgba(255, 255, 255, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.3);
      padding: 4px 7px;
    }

    .btn-print:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    .btn-word {
      background-color: #1e40af;
      border: 1px solid #1d4ed8;
    }

    .btn-excel {
      background-color: #065f46;
      border: 1px solid #047857;
    }

    /* 4. Barra Unificada Compacta: Filtros de Categoria + Badges de Totais + Escala/Busca */
    .bar-filtros-totais {
      background-color: #ffffff;
      border-bottom: 1px solid #cbd5e1;
      padding: 5px 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
      box-shadow: 0 1px 3px rgba(0,0,0,0.03);
    }

    .tabs-categoria {
      display: inline-flex;
      background-color: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
    }

    .btn-tab {
      background: transparent;
      border: none;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      color: #475569;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .btn-tab:hover {
      color: #0f172a;
      background-color: #e2e8f0;
    }

    .btn-tab.active {
      background-color: #003366 !important;
      color: #ffffff !important;
    }

    /* Badges de Totais Compactados na mesma barra */
    .totais-compact-group {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
    }

    .badge-tot-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 11px;
      border: 1px solid #e2e8f0;
      background-color: #f8fafc;
      white-space: nowrap;
    }

    .badge-tot-item .lbl {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.02em;
    }

    .badge-tot-item .val {
      font-weight: 800;
      font-size: 11px;
    }

    .badge-tot-item.tot-dot {
      background-color: #eff6ff;
      border-color: #bfdbfe;
    }
    .badge-tot-item.tot-dot .val { color: #1e3a8a; }

    .badge-tot-item.tot-emp {
      background-color: #fffbeb;
      border-color: #fde68a;
    }
    .badge-tot-item.tot-emp .val { color: #92400e; }

    .badge-tot-item.tot-pag {
      background-color: #ecfdf5;
      border-color: #a7f3d0;
    }
    .badge-tot-item.tot-pag .val { color: #065f46; }

    .badge-tot-item.tot-sal {
      background-color: #f8fafc;
      border-color: #cbd5e1;
    }
    .badge-tot-item.tot-sal .val { color: #334155; }

    .badge-pct-mini {
      font-size: 9px;
      font-weight: 800;
      padding: 0.5px 3.5px;
      border-radius: 3px;
    }

    .pct-amber {
      background-color: #fef3c7;
      color: #78350f;
      border: 1px solid #fcd34d;
    }

    .pct-emerald {
      background-color: #d1fae5;
      color: #064e3b;
      border: 1px solid #6ee7b7;
    }

    /* Controles de Escala e Busca */
    .controls-right {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .unit-selector {
      display: inline-flex;
      align-items: center;
      background-color: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
    }

    .unit-selector .unit-lbl {
      font-size: 9px;
      font-weight: 700;
      color: #64748b;
      padding: 0 4px;
      text-transform: uppercase;
    }

    .btn-unit {
      background: transparent;
      border: none;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      padding: 2.5px 6px;
      color: #475569;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-unit:hover {
      color: #0f172a;
      background-color: #e2e8f0;
    }

    .btn-unit.active {
      background-color: #003366 !important;
      color: #ffffff !important;
    }

    .search-input-wrapper {
      position: relative;
      width: 175px;
    }

    .search-input {
      width: 100%;
      height: 27px;
      padding: 0 8px;
      font-size: 11px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background-color: #f8fafc;
      color: #0f172a;
      outline: none;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }

    .search-input:focus {
      background-color: #ffffff;
      border-color: #003366;
      box-shadow: 0 0 0 1px #003366;
    }

    /* Contêiner da Tabela Principal com Rolagem Interna */
    main.main-viewport {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      background-color: #f8fafc;
      overflow: hidden;
    }

    .table-scroll-container {
      width: 100%;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: auto;
      position: relative;
      background-color: #ffffff;
    }

    table.tabela-entes {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 11.5px;
      text-align: center;
    }

    /* Cabeçalho thead Fixo no Topo da Rolagem */
    thead.thead-fixo {
      position: sticky;
      top: 0;
      z-index: 20;
      background-color: #003366;
      color: #ffffff;
      box-shadow: 0 1px 2px rgba(0,0,0,0.15);
    }

    thead.thead-fixo th {
      padding: 7px 6px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      border-bottom: 1px solid #002244;
      white-space: nowrap;
    }

    /* Linhas da Tabela */
    tbody tr.ente-row {
      border-bottom: 1px solid #e2e8f0;
      transition: background-color 0.12s ease;
    }

    tbody tr.ente-row:nth-child(even) {
      background-color: #f8fafc;
    }

    tbody tr.ente-row:hover {
      background-color: #eff6ff !important;
    }

    td {
      padding: 6px;
      vertical-align: middle;
    }

    /* Células de Valores em 2 Linhas */
    .val-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .val-main {
      font-size: 15px;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }

    .val-sub {
      font-size: 11px;
      color: #64748b;
      font-weight: 500;
      white-space: nowrap;
    }

    /* Empenhado e Pago com Fonte MAIOR que os outros valores + Negrito + Barra + Badge */
    .col-emp .val-main, 
    .col-pag .val-main, 
    #totEmp .val-main, 
    #totPag .val-main {
      font-size: 17.5px !important;
      font-weight: 800 !important;
    }

    .col-emp .val-sub, 
    .col-pag .val-sub, 
    #totEmp .val-sub, 
    #totPag .val-sub {
      font-size: 12px !important;
      font-weight: 600 !important;
    }

    .val-metric-wrapper {
      max-width: 185px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .metric-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 5px;
    }

    .metric-values {
      text-align: left;
    }

    .progress-track {
      width: 100%;
      background-color: #e2e8f0;
      border-radius: 9999px;
      height: 5px;
      overflow: hidden;
    }

    .progress-bar {
      height: 100%;
      border-radius: 9999px;
      transition: width 0.25s ease;
    }

    .bar-amber { background-color: #f59e0b; }
    .bar-emerald { background-color: #10b981; }

    /* Badges de Categoria Reduzidos e Compactos */
    .badge-ente {
      display: inline-flex;
      align-items: center;
      padding: 1px 4.5px;
      border-radius: 3px;
      font-size: 7.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      line-height: 1.15;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .badge-uniao {
      background-color: #eff6ff;
      color: #1e3a8a;
      border-color: #bfdbfe;
    }

    .badge-estado {
      background-color: #ecfdf5;
      color: #064e3b;
      border-color: #a7f3d0;
    }

    .badge-municipio {
      background-color: #fff7ed;
      color: #7c2d12;
      border-color: #fed7aa;
    }

    .badge-privada {
      background-color: #faf5ff;
      color: #581c87;
      border-color: #e9d5ff;
    }

    .badge-adefinir {
      background-color: #f1f5f9;
      color: #475569;
      border-color: #cbd5e1;
    }

    .badge-orgao {
      font-size: 8px;
      font-weight: 700;
      background-color: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      padding: 1.5px 5px;
      border-radius: 4px;
      white-space: nowrap;
    }

    /* Linha de Totais da Tabela (PARTE NATURAL DA TABELA - NÃO FIXA NA TELA!) */
    tfoot.tfoot-tabela {
      position: static !important; /* Totalmente natural, rola junto com a tabela! */
      background-color: #003366;
      color: #ffffff;
      border-top: 2px solid #002244;
      font-weight: 700;
    }

    tfoot.tfoot-tabela td {
      padding: 8px 6px;
      color: #ffffff;
      font-size: 11.5px;
      border-top: 1px solid #002244;
    }

    tfoot .val-sub {
      color: #93c5fd;
      opacity: 0.85;
    }

    /* Rodapé da Aplicação */
    footer.footer-app {
      background-color: #003366;
      border-top: 1px solid #002244;
      color: #ffffff;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      flex-shrink: 0;
      font-size: 10px;
      user-select: none;
    }

    footer .footer-left {
      color: #bae6fd;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    /* Impressão */
    @page {
      size: landscape;
      margin: 6mm 6mm;
    }

    @media print {
      body, html {
        height: auto !important;
        overflow: visible !important;
        background-color: #ffffff !important;
        color: #0f172a !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      header.header-compacto, .bar-filtros-totais, footer.footer-app, .no-print, button {
        display: none !important;
      }

      .print-banner {
        display: block !important;
        padding: 6px 0;
        margin-bottom: 8px;
        border-bottom: 2px solid #003366;
      }

      main.main-viewport {
        overflow: visible !important;
        height: auto !important;
      }

      .table-scroll-container {
        overflow: visible !important;
        height: auto !important;
        width: 100% !important;
      }

      table.tabela-entes {
        width: 100% !important;
        page-break-inside: auto;
      }

      thead.thead-fixo {
        display: table-header-group !important;
        position: static !important;
      }

      tfoot.tfoot-tabela {
        display: table-footer-group !important;
        position: static !important;
      }

      tr {
        page-break-inside: avoid !important;
      }
    }

    .print-banner {
      display: none;
    }
  </style>
</head>
<body>

  <!-- Banner Visível Exclusivamente na Impressão -->
  <div class="print-banner">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <div>
        <h1 style="font-size: 14pt; font-weight: bold; color: #003366; margin: 0;">VISÃO POR ENTES FEDERATIVOS - DESTINAÇÕES DE EMENDAS</h1>
        <div style="font-size: 10pt; color: #334155; margin-top: 2px;">
          <b>${escapeHtml(titulo)}</b> ${subtitulo ? `• ${escapeHtml(subtitulo)}` : ""} • Exercício ${anoExercicio}
        </div>
      </div>
      <div style="font-size: 8pt; color: #64748b; text-align: right;">
        Emitido em: ${dataHoraEmissao}<br>Fonte: SIOP / Liderança do PT no Senado
      </div>
    </div>
  </div>

  <!-- 1. Cabeçalho Compacto (Autor + Título + Logo Oficial + Ações) -->
  <header class="header-compacto">
    
    <!-- Esquerda: Foto, Título e Exercício -->
    <div class="header-left">
      ${fotoBase64 
        ? `<img src="${fotoBase64}" alt="${escapeHtml(titulo)}" class="header-avatar">` 
        : `<div class="header-avatar-fallback">🏛️</div>`
      }
      <div class="header-titles">
        <div class="header-badge-row">
          <span class="badge-exercicio">${anoExercicio}</span>
          <span class="header-sub-text">Visão por Entes Federativos</span>
        </div>
        <h1 class="header-title-text" title="${escapeHtml(titulo)}">
          ${escapeHtml(titulo)} ${subtitulo ? `<span style="font-size: 11px; font-weight: 500; opacity: 0.85;">(${escapeHtml(subtitulo)})</span>` : ""}
        </h1>
      </div>
    </div>

    <!-- Centro: Logo Oficial PT no Senado com Glow Suave -->
    <div class="header-center" title="Liderança do PT no Senado">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 72" style="height: 26px; width: auto; overflow: visible;">
        <g transform="scale(0.1)" fill="#FFFFFF">
          <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
            <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
            <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
          </g>
        </g>
        <text x="92" y="55" fill="#FFFFFF" font-family="'Arial Rounded MT Bold', 'Helvetica Rounded', Arial, sans-serif" font-size="60" font-weight="bold" letter-spacing="-1.5">ptnosenado</text>
      </svg>
    </div>

    <!-- Direita: Ações Rápidas (Imprimir, Word, Excel) e Data -->
    <div class="header-right no-print">
      <span class="header-data-tag" title="Data de emissão">Elaborado em ${dataHoraEmissao}</span>
      
      <!-- Imprimir -->
      <button 
        type="button" 
        onclick="window.print()" 
        class="btn-action btn-print" 
        title="Imprimir relatório em formato paisagem"
        aria-label="Imprimir relatório em formato paisagem"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 6 2 18 2 18 9"></polyline>
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
          <rect x="6" y="14" width="12" height="8"></rect>
        </svg>
      </button>

      <!-- Word -->
      <button 
        type="button" 
        onclick="gerarWordEmbutido()" 
        class="btn-action btn-word"
        title="Baixar documento Word (.doc) em formato paisagem"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
        </svg>
        <span>Word</span>
      </button>

      <!-- Excel -->
      <button 
        type="button" 
        onclick="gerarExcelEmbutido()" 
        class="btn-action btn-excel"
        title="Baixar planilha Excel (.xls) formatada"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        <span>Excel</span>
      </button>
    </div>

  </header>

  <!-- 2. Barra Única: Filtros de Categoria + Badges de Totais Compactados + Escala e Busca -->
  <section class="bar-filtros-totais no-print">
    
    <!-- Abas de Filtro de Categoria -->
    <div class="tabs-categoria">
      <button type="button" class="btn-tab active" onclick="filtrarCategoria('TODOS', this)">
        Todos (${destinos.length})
      </button>
      <button type="button" class="btn-tab" onclick="filtrarCategoria('UNIAO', this)">
        União (${totaisPorEnte.UNIAO.qtdDestinos})
      </button>
      <button type="button" class="btn-tab" onclick="filtrarCategoria('ESTADO', this)">
        Estados (${totaisPorEnte.ESTADO.qtdDestinos})
      </button>
      <button type="button" class="btn-tab" onclick="filtrarCategoria('MUNICIPIO', this)">
        Municípios (${totaisPorEnte.MUNICIPIO.qtdDestinos})
      </button>
      <button type="button" class="btn-tab" onclick="filtrarCategoria('PRIVADA_FUNDACAO', this)">
        Privadas (${totaisPorEnte.PRIVADA_FUNDACAO.qtdDestinos})
      </button>
      ${totaisPorEnte.A_DEFINIR && totaisPorEnte.A_DEFINIR.qtdDestinos > 0 ? `
      <button type="button" class="btn-tab" onclick="filtrarCategoria('A_DEFINIR', this)">
        A Definir (${totaisPorEnte.A_DEFINIR.qtdDestinos})
      </button>` : ''}
    </div>

    <!-- Badges com Totais Compactos Integrados na Mesma Barra -->
    <div class="totais-compact-group" id="totais-compact-bar">
      <!-- Dotação -->
      <div class="badge-tot-item tot-dot" title="Dotação Atualizada: ${formatarMoeda(totalGeralDotacao)}">
        <span class="lbl">Dotação:</span>
        <span class="val font-mono" id="badge-tot-dot">R$ ${formatarMilhoes(totalGeralDotacao)} mi</span>
      </div>

      <!-- Empenhado com % -->
      <div class="badge-tot-item tot-emp" title="Valor Empenhado: ${formatarMoeda(totalGeralEmpenhado)} (${percGeralEmp.toFixed(1)}%)">
        <span class="lbl">Empenhado:</span>
        <span class="val font-mono" id="badge-tot-emp">R$ ${formatarMilhoes(totalGeralEmpenhado)} mi</span>
        <span class="badge-pct-mini pct-amber font-mono" id="badge-tot-pct-emp">${percGeralEmp.toFixed(1)}%</span>
      </div>

      <!-- Pago com % -->
      <div class="badge-tot-item tot-pag" title="Valor Pago: ${formatarMoeda(totalGeralPago)} (${percGeralPag.toFixed(1)}%)">
        <span class="lbl">Pago:</span>
        <span class="val font-mono" id="badge-tot-pag">R$ ${formatarMilhoes(totalGeralPago)} mi</span>
        <span class="badge-pct-mini pct-emerald font-mono" id="badge-tot-pct-pag">${percGeralPag.toFixed(1)}%</span>
      </div>

      <!-- Saldo a Pagar -->
      <div class="badge-tot-item tot-sal" title="Saldo a Pagar: ${formatarMoeda(totalGeralSaldo)}">
        <span class="lbl">Saldo:</span>
        <span class="val font-mono" id="badge-tot-sal">R$ ${formatarMilhoes(totalGeralSaldo)} mi</span>
      </div>
    </div>

    <!-- Direita: Seletor de Escala e Campo de Busca -->
    <div class="controls-right">
      <div class="unit-selector">
        <span class="unit-lbl">Unidade:</span>
        <button type="button" id="btnEscalaMi" class="btn-unit active" onclick="definirEscala('mi')">R$ Mi</button>
        <button type="button" id="btnEscalaReal" class="btn-unit" onclick="definirEscala('real')">R$ Int</button>
      </div>

      <div class="search-input-wrapper">
        <input 
          type="text" 
          id="filtro-busca" 
          class="search-input" 
          placeholder="Buscar favorecido, CNPJ..." 
          oninput="filtrarTexto(this.value)"
        />
      </div>
    </div>

  </section>

  <!-- 3. Contêiner Principal da Tabela com Rolagem Interna -->
  <main class="main-viewport">
    <div id="container-tabela-scroll" class="table-scroll-container">
      <table class="tabela-entes">
        <thead class="thead-fixo">
          <tr>
            <th style="width: 24%; text-align: left; padding-left: 10px;">Favorecido / Destinatário</th>
            <th style="width: 6%;">Órgão</th>
            <th style="width: 13%;" title="Dotação Atualizada">Dotação</th>
            <th style="width: 19%;" title="Valor Empenhado com % de Execução">Empenhado</th>
            <th style="width: 12%;" title="Valor Liquidado">Liquidado</th>
            <th style="width: 19%;" title="Valor Pago com % de Execução">Pago</th>
            <th style="width: 13%;" title="Saldo a Pagar">Saldo a Pagar</th>
          </tr>
        </thead>
        <tbody id="tabela-entes-body">
          ${destinos.map((d, index) => {
            const dotAtual = d.dotacaoAtual ?? d.dotacaoTotal ?? 0;
            const emp = d.empenhado ?? d.valorEmpenhado ?? 0;
            const liq = d.liquidado ?? d.valorLiquidado ?? 0;
            const pag = d.pago ?? d.valorPago ?? 0;
            const saldo = emp - pag;
            const pctEmp = dotAtual > 0 ? (emp / dotAtual) * 100 : (emp > 0 ? 100 : 0);
            const pctEmpClamped = Math.min(100, Math.max(0, pctEmp));
            const pctPag = dotAtual > 0 ? (pag / dotAtual) * 100 : (pag > 0 ? 100 : 0);
            const pctPagClamped = Math.min(100, Math.max(0, pctPag));
            const infoEnte = classificarEnteFederativo(d);
            const categoria = infoEnte.categoria;
            const rotulo = infoEnte.rotuloCurto || infoEnte.rotulo;
            const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");

            let badgeClasse = "badge-municipio";
            if (categoria === "UNIAO") { badgeClasse = "badge-uniao"; }
            else if (categoria === "ESTADO") { badgeClasse = "badge-estado"; }
            else if (categoria === "PRIVADA_FUNDACAO") { badgeClasse = "badge-privada"; }
            else if (categoria === "A_DEFINIR") { badgeClasse = "badge-adefinir"; }

            const nomeFormatado = formatarFavorecidoDestino(d).principal;
            const munFormatado = formatarMunicipioEnte(d);

            return `
            <tr 
              id="ente-row-${index}"
              class="ente-row"
              data-categoria="${categoria}"
              data-dot="${dotAtual}"
              data-emp="${emp}"
              data-liq="${liq}"
              data-pag="${pag}"
              data-sal="${saldo}"
              data-busca="${escapeHtml((nomeFormatado || '') + ' ' + (d.cnpjFavorecido || '') + ' ' + (munFormatado || '') + ' ' + sigla).toLowerCase()}"
            >
              <!-- 1. Favorecido / Destinatário com Badge de Ente Federativo Reduzido e CNPJ abaixo do nome -->
              <td style="text-align: left; padding-left: 10px;">
                <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px;">
                  <span style="font-weight: 700; color: #0f172a; font-size: 12px; line-height: 1.25; word-break: break-word;" title="${escapeHtml(nomeFormatado)}">
                    ${escapeHtml(nomeFormatado)}
                  </span>
                  <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 1px;">
                    <span class="badge-ente ${badgeClasse}" title="Ente Federativo: ${escapeHtml(rotulo)}">
                      ${rotulo}
                    </span>
                    ${d.cnpjFavorecido ? `
                    <span class="font-mono" style="font-size: 9.5px; color: #64748b; font-weight: 500;">
                      CNPJ: ${escapeHtml(d.cnpjFavorecido)}
                    </span>` : ''}
                    ${d.ehSaldoPendente ? `
                    <span style="font-size: 9px; color: #64748b; font-style: italic;">
                      (Aguardando nota de empenho)
                    </span>` : ''}
                  </div>
                </div>
              </td>

              <!-- 2. Órgão -->
              <td>
                <span class="badge-orgao" title="${escapeHtml(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "")}">
                  ${escapeHtml(sigla)}
                </span>
              </td>

              <!-- 3. Dotação (Duas Linhas: Mi em Cima, R$ Integral em Baixo, Não Negrito) -->
              <td class="col-dot">
                <div class="val-container" title="Dotação Integral: ${formatarMoeda(dotAtual)}">
                  <div class="val-main font-mono" style="font-weight: 600; color: #0f172a;">
                    R$ ${formatarMilhoes(dotAtual)} mi
                  </div>
                  <div class="val-sub font-mono">
                    ${formatarMoeda(dotAtual)}
                  </div>
                </div>
              </td>

              <!-- 4. Empenhado (FONTE MAIOR + EM NEGRITO: Mi + Integral + Badge % + Mini Barra de Progresso Âmbar) -->
              <td class="col-emp">
                <div class="val-metric-wrapper" title="Empenhado: ${formatarMoeda(emp)} (${pctEmp.toFixed(1)}% da dotação)">
                  <div class="metric-row">
                    <div class="metric-values">
                      <div class="val-main font-mono" style="font-weight: 800; color: #b45309;">
                        R$ ${formatarMilhoes(emp)} mi
                      </div>
                      <div class="val-sub font-mono" style="color: #92400e; font-weight: 600;">
                        ${formatarMoeda(emp)}
                      </div>
                    </div>
                    <span class="badge-pct-mini pct-amber font-mono">${pctEmp.toFixed(1)}%</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-bar bar-amber" style="width: ${pctEmpClamped.toFixed(1)}%;"></div>
                  </div>
                </div>
              </td>

              <!-- 5. Liquidado (Duas Linhas, Não Negrito) -->
              <td class="col-liq">
                <div class="val-container" title="Liquidado Integral: ${formatarMoeda(liq)}">
                  <div class="val-main font-mono" style="font-weight: 600; color: #0f172a;">
                    R$ ${formatarMilhoes(liq)} mi
                  </div>
                  <div class="val-sub font-mono">
                    ${formatarMoeda(liq)}
                  </div>
                </div>
              </td>

              <!-- 6. Pago (FONTE MAIOR + EM NEGRITO: Mi + Integral + Badge % + Mini Barra de Progresso Verde Esmeralda) -->
              <td class="col-pag">
                <div class="val-metric-wrapper" title="Pago: ${formatarMoeda(pag)} (${pctPag.toFixed(1)}% da dotação)">
                  <div class="metric-row">
                    <div class="metric-values">
                      <div class="val-main font-mono" style="font-weight: 800; color: #047857;">
                        R$ ${formatarMilhoes(pag)} mi
                      </div>
                      <div class="val-sub font-mono" style="color: #064e3b; font-weight: 600;">
                        ${formatarMoeda(pag)}
                      </div>
                    </div>
                    <span class="badge-pct-mini pct-emerald font-mono">${pctPag.toFixed(1)}%</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-bar bar-emerald" style="width: ${pctPagClamped.toFixed(1)}%;"></div>
                  </div>
                </div>
              </td>

              <!-- 7. Saldo a Pagar (Duas Linhas, Não Negrito) -->
              <td class="col-sal">
                <div class="val-container" title="Saldo a Pagar Integral: ${formatarMoeda(saldo)}">
                  <div class="val-main font-mono" style="font-weight: 600; color: #0f172a;">
                    R$ ${formatarMilhoes(saldo)} mi
                  </div>
                  <div class="val-sub font-mono">
                    ${formatarMoeda(saldo)}
                  </div>
                </div>
              </td>
            </tr>`;
          }).join("")}
        </tbody>

        <!-- Linha de Totais: PARTE NATURAL DA TABELA (NÃO FIXA NA TELA, ROLA JUNTO COM O CONTEÚDO!) -->
        <tfoot class="tfoot-tabela">
          <tr>
            <td colspan="2" id="totLabel" style="text-align: left; padding-left: 10px; font-weight: 800; font-size: 12px; text-transform: uppercase;">
              TOTAL GERAL (${destinos.length} destinações)
            </td>

            <!-- Total Dotação -->
            <td id="totDot">
              <div class="val-container" title="Dotação Total: ${formatarMoeda(totalGeralDotacao)}">
                <div class="val-main font-mono" style="font-weight: 700; color: #ffffff;">
                  R$ ${formatarMilhoes(totalGeralDotacao)} mi
                </div>
                <div class="val-sub font-mono">
                  ${formatarMoeda(totalGeralDotacao)}
                </div>
              </div>
            </td>

            <!-- Total Empenhado (Negrito + Barra Âmbar) -->
            <td id="totEmp">
              <div class="val-metric-wrapper" title="Empenhado Total: ${formatarMoeda(totalGeralEmpenhado)} (${percGeralEmp.toFixed(1)}%)">
                <div class="metric-row">
                  <div class="metric-values">
                    <div class="val-main font-mono" style="font-weight: 900; color: #fde68a;">
                      R$ ${formatarMilhoes(totalGeralEmpenhado)} mi
                    </div>
                    <div class="val-sub font-mono" style="color: #fef08a; font-weight: 600;">
                      ${formatarMoeda(totalGeralEmpenhado)}
                    </div>
                  </div>
                  <span id="totPctEmp" class="badge-pct-mini font-mono" style="background-color: #fde68a; color: #78350f; font-weight: 800;">
                    ${percGeralEmp.toFixed(1)}%
                  </span>
                </div>
                <div class="progress-track" style="background-color: rgba(255,255,255,0.25);">
                  <div id="totBarEmp" class="progress-bar" style="background-color: #fde68a; width: ${Math.min(100, Math.max(0, percGeralEmp)).toFixed(1)}%;"></div>
                </div>
              </div>
            </td>

            <!-- Total Liquidado -->
            <td id="totLiq">
              <div class="val-container" title="Liquidado Total: ${formatarMoeda(totalGeralLiquidado)}">
                <div class="val-main font-mono" style="font-weight: 700; color: #ffffff;">
                  R$ ${formatarMilhoes(totalGeralLiquidado)} mi
                </div>
                <div class="val-sub font-mono">
                  ${formatarMoeda(totalGeralLiquidado)}
                </div>
              </div>
            </td>

            <!-- Total Pago (Negrito + Barra Verde Esmeralda) -->
            <td id="totPag">
              <div class="val-metric-wrapper" title="Pago Total: ${formatarMoeda(totalGeralPago)} (${percGeralPag.toFixed(1)}%)">
                <div class="metric-row">
                  <div class="metric-values">
                    <div class="val-main font-mono" style="font-weight: 900; color: #a7f3d0;">
                      R$ ${formatarMilhoes(totalGeralPago)} mi
                    </div>
                    <div class="val-sub font-mono" style="color: #bbf7d0; font-weight: 600;">
                      ${formatarMoeda(totalGeralPago)}
                    </div>
                  </div>
                  <span id="totPctPag" class="badge-pct-mini font-mono" style="background-color: #a7f3d0; color: #064e3b; font-weight: 800;">
                    ${percGeralPag.toFixed(1)}%
                  </span>
                </div>
                <div class="progress-track" style="background-color: rgba(255,255,255,0.25);">
                  <div id="totBarPag" class="progress-bar" style="background-color: #a7f3d0; width: ${Math.min(100, Math.max(0, percGeralPag)).toFixed(1)}%;"></div>
                </div>
              </div>
            </td>

            <!-- Total Saldo -->
            <td id="totSal">
              <div class="val-container" title="Saldo Total: ${formatarMoeda(totalGeralSaldo)}">
                <div class="val-main font-mono" style="font-weight: 700; color: #e2e8f0;">
                  R$ ${formatarMilhoes(totalGeralSaldo)} mi
                </div>
                <div class="val-sub font-mono">
                  ${formatarMoeda(totalGeralSaldo)}
                </div>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </main>

  <!-- 4. Rodapé Oficial PT no Senado com a Estrela em SVG Embutida -->
  <footer class="footer-app">
    <div class="footer-left">
      <span>Relatório emitido em: <strong>${dataHoraEmissao}</strong></span>
      <span>•</span>
      <span>Fonte: SIOP / Congresso Nacional</span>
    </div>

    <!-- Estrela Oficial em SVG Embutido -->
    <div 
      style="display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 0 2px rgba(185, 28, 28, 0.95)) drop-shadow(0 0 6px rgba(153, 27, 27, 0.8));"
      title="Liderança do PT no Senado"
    >
      <svg version="1.0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 818 720" style="width: 14px; height: 14px;" fill="#FFFFFF">
        <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
          <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
          <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
        </g>
      </svg>
    </div>
  </footer>

  <!-- 5. Scripts JavaScript 100% Embutidos e Autônomos (Sem dependências externas) -->
  <script>
    var DADOS_DESTINOS = ${destinosJson};
    var TITULO_RELATORIO = "${escapeHtml(titulo)}";
    var SUBTITULO_RELATORIO = "${escapeHtml(subtitulo || '')}";
    var ANO_EXERCICIO = "${anoExercicio}";
    var categoriaAtiva = 'TODOS';
    var textoFiltro = '';
    var escalaAtiva = 'mi'; // 'mi' (padrão) ou 'real'

    function formatarMilhoesJs(valor) {
      if (!valor || isNaN(valor) || valor === 0) return "0,00";
      var mi = valor / 1000000;
      var abs = Math.abs(mi);
      if (abs < 0.01 && abs >= 0.0001) {
        return mi.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
      }
      return mi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatarMoedaJs(valor) {
      return (valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }

    function definirEscala(tipo) {
      escalaAtiva = tipo;
      var btnMi = document.getElementById('btnEscalaMi');
      var btnReal = document.getElementById('btnEscalaReal');
      if (btnMi && btnReal) {
        btnMi.classList.toggle('active', tipo === 'mi');
        btnReal.classList.toggle('active', tipo === 'real');
      }

      var linhas = document.querySelectorAll('.ente-row');
      linhas.forEach(function(linha) {
        var dot = parseFloat(linha.getAttribute('data-dot') || '0');
        var emp = parseFloat(linha.getAttribute('data-emp') || '0');
        var liq = parseFloat(linha.getAttribute('data-liq') || '0');
        var pag = parseFloat(linha.getAttribute('data-pag') || '0');
        var sal = parseFloat(linha.getAttribute('data-sal') || '0');

        var atualizarCelula = function(colSelector, val) {
          var celula = linha.querySelector(colSelector);
          if (!celula) return;
          var main = celula.querySelector('.val-main');
          var sub = celula.querySelector('.val-sub');
          if (main && sub) {
            if (tipo === 'mi') {
              main.textContent = 'R$ ' + formatarMilhoesJs(val) + ' mi';
              sub.textContent = formatarMoedaJs(val);
            } else {
              main.textContent = formatarMoedaJs(val);
              sub.textContent = 'R$ ' + formatarMilhoesJs(val) + ' mi';
            }
          }
        };

        atualizarCelula('.col-dot', dot);
        atualizarCelula('.col-emp', emp);
        atualizarCelula('.col-liq', liq);
        atualizarCelula('.col-pag', pag);
        atualizarCelula('.col-sal', sal);
      });

      aplicarFiltros();
    }

    function filtrarCategoria(cat, btn) {
      categoriaAtiva = cat;
      document.querySelectorAll('.btn-tab').forEach(function(b) { b.classList.remove('active'); });
      if (btn) btn.classList.add('active');
      aplicarFiltros();
    }

    function filtrarTexto(val) {
      textoFiltro = (val || '').toLowerCase().trim();
      aplicarFiltros();
    }

    function aplicarFiltros() {
      var linhas = document.querySelectorAll('.ente-row');
      var totalDot = 0, totalEmp = 0, totalLiq = 0, totalPag = 0, totalSal = 0, count = 0;

      linhas.forEach(function(linha) {
        var catLinha = linha.getAttribute('data-categoria');
        var buscaLinha = linha.getAttribute('data-busca') || '';

        var matchCat = (categoriaAtiva === 'TODOS' || catLinha === categoriaAtiva);
        var matchTexto = (!textoFiltro || buscaLinha.indexOf(textoFiltro) > -1);

        if (matchCat && matchTexto) {
          linha.style.display = '';
          count++;
          totalDot += parseFloat(linha.getAttribute('data-dot') || '0');
          totalEmp += parseFloat(linha.getAttribute('data-emp') || '0');
          totalLiq += parseFloat(linha.getAttribute('data-liq') || '0');
          totalPag += parseFloat(linha.getAttribute('data-pag') || '0');
          totalSal += parseFloat(linha.getAttribute('data-sal') || '0');
        } else {
          linha.style.display = 'none';
        }
      });

      var pctEmp = totalDot > 0 ? (totalEmp / totalDot) * 100 : 0;
      var pctPag = totalDot > 0 ? (totalPag / totalDot) * 100 : 0;

      // 1. Atualizar Badges Compactos na Barra de Filtros
      var badgeDot = document.getElementById('badge-tot-dot');
      var badgeEmp = document.getElementById('badge-tot-emp');
      var badgePctEmp = document.getElementById('badge-tot-pct-emp');
      var badgePag = document.getElementById('badge-tot-pag');
      var badgePctPag = document.getElementById('badge-tot-pct-pag');
      var badgeSal = document.getElementById('badge-tot-sal');

      if (escalaAtiva === 'mi') {
        if (badgeDot) badgeDot.textContent = 'R$ ' + formatarMilhoesJs(totalDot) + ' mi';
        if (badgeEmp) badgeEmp.textContent = 'R$ ' + formatarMilhoesJs(totalEmp) + ' mi';
        if (badgePag) badgePag.textContent = 'R$ ' + formatarMilhoesJs(totalPag) + ' mi';
        if (badgeSal) badgeSal.textContent = 'R$ ' + formatarMilhoesJs(totalSal) + ' mi';
      } else {
        if (badgeDot) badgeDot.textContent = formatarMoedaJs(totalDot);
        if (badgeEmp) badgeEmp.textContent = formatarMoedaJs(totalEmp);
        if (badgePag) badgePag.textContent = formatarMoedaJs(totalPag);
        if (badgeSal) badgeSal.textContent = formatarMoedaJs(totalSal);
      }

      if (badgePctEmp) badgePctEmp.textContent = pctEmp.toFixed(1) + '%';
      if (badgePctPag) badgePctPag.textContent = pctPag.toFixed(1) + '%';

      // 2. Atualizar Linha de Totais da Tabela (no final do documento)
      var totLabel = document.getElementById('totLabel');
      if (totLabel) {
        totLabel.textContent = (categoriaAtiva !== 'TODOS' || textoFiltro ? 'TOTAL FILTRADO' : 'TOTAL GERAL') + ' (' + count + ' destinações)';
      }

      var atualizarTotal = function(id, val) {
        var el = document.getElementById(id);
        if (!el) return;
        var main = el.querySelector('.val-main');
        var sub = el.querySelector('.val-sub');
        if (main && sub) {
          if (escalaAtiva === 'mi') {
            main.textContent = 'R$ ' + formatarMilhoesJs(val) + ' mi';
            sub.textContent = formatarMoedaJs(val);
          } else {
            main.textContent = formatarMoedaJs(val);
            sub.textContent = 'R$ ' + formatarMilhoesJs(val) + ' mi';
          }
        }
      };

      atualizarTotal('totDot', totalDot);
      atualizarTotal('totEmp', totalEmp);
      atualizarTotal('totLiq', totalLiq);
      atualizarTotal('totPag', totalPag);
      atualizarTotal('totSal', totalSal);

      var totPctEmp = document.getElementById('totPctEmp');
      var totBarEmp = document.getElementById('totBarEmp');
      if (totPctEmp) totPctEmp.textContent = pctEmp.toFixed(1) + '%';
      if (totBarEmp) totBarEmp.style.width = Math.min(100, Math.max(0, pctEmp)) + '%';

      var totPctPag = document.getElementById('totPctPag');
      var totBarPag = document.getElementById('totBarPag');
      if (totPctPag) totPctPag.textContent = pctPag.toFixed(1) + '%';
      if (totBarPag) totBarPag.style.width = Math.min(100, Math.max(0, pctPag)) + '%';
    }

    function gerarWordEmbutido() {
      var htmlWord = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
        '<head><meta charset="utf-8"><title>Relatório Word - Entes</title>' +
        '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:DoNotOptimizeForBrowser/><w:Orientation>Landscape</w:Orientation></w:WordDocument></xml><![endif]-->' +
        '<style>' +
        '@page Section1 { size: 841.9pt 595.3pt; mso-page-orientation: landscape; margin: 1.0cm; }' +
        'div.Section1 { page: Section1; }' +
        'body { font-family: "Segoe UI", Arial, sans-serif; font-size: 8.5pt; color: #0f172a; }' +
        'table { border-collapse: collapse; width: 100%; }' +
        'th { background-color: #003366; color: #ffffff; font-size: 8pt; font-weight: bold; padding: 4pt; border: 0.5pt solid #002244; }' +
        'td { padding: 4pt; border: 0.5pt solid #cbd5e1; font-size: 8pt; vertical-align: middle; }' +
        '</style></head><body><div class="Section1">' +
        '<h2 style="color: #003366; margin: 0 0 4pt 0;">VISÃO POR ENTES FEDERATIVOS - DESTINO DE EMENDAS</h2>' +
        '<div style="font-size: 9pt; margin-bottom: 8pt;"><b>' + TITULO_RELATORIO + '</b> • ' + SUBTITULO_RELATORIO + ' • Exercício ' + ANO_EXERCICIO + '</div>' +
        '<table><thead><tr>' +
        '<th>Favorecido / Destinatário</th><th>Órgão</th><th style="text-align:right;">Dotação</th><th style="text-align:right;">Empenhado</th><th style="text-align:right;">Liquidado</th><th style="text-align:right;">Pago</th><th style="text-align:right;">Saldo</th>' +
        '</tr></thead><tbody>';

      DADOS_DESTINOS.forEach(function(d) {
        htmlWord += '<tr>' +
          '<td><b>' + d.favorecido + '</b><br><span style="font-size:7pt;color:#1e3a8a;font-weight:bold;">[' + d.categoriaRotulo + ']</span> <span style="font-size:7pt;color:#64748b;">CNPJ: ' + d.cnpj + '</span></td>' +
          '<td>' + d.siglaOrgao + '</td>' +
          '<td style="text-align:right;">' + d.dotacao.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;color:#b45309;font-weight:bold;">' + d.empenhado.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;">' + d.liquidado.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;color:#047857;font-weight:bold;">' + d.pago.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '<td style="text-align:right;color:#b45309;">' + d.saldo.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + '</td>' +
          '</tr>';
      });

      htmlWord += '</tbody></table></div></body></html>';

      var blob = new Blob(["\\ufeff", htmlWord], { type: "application/msword;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "${nomeArquivoBase}.doc";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }

    function gerarExcelEmbutido() {
      var parts = [
        '<?xml version="1.0"?>',
        '<?mso-application progid="Excel.Sheet"?>',
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
        '<Styles>',
        '  <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#003366" ss:Pattern="Solid"/></Style>',
        '  <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="14" ss:Color="#003366"/></Style>',
        '  <Style ss:ID="Money"><NumberFormat ss:Format="R$ #,##0.00"/></Style>',
        '</Styles>',
        '<Worksheet ss:Name="Entes_Federativos">',
        '<Table>',
        '<Row><Cell ss:StyleID="Title"><Data ss:Type="String">Visão de Destinos por Ente da Federação - ' + TITULO_RELATORIO + '</Data></Cell></Row>',
        '<Row><Cell><Data ss:Type="String">' + SUBTITULO_RELATORIO + ' | Exercício ' + ANO_EXERCICIO + '</Data></Cell></Row>',
        '<Row></Row>',
        '<Row>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Favorecido</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">CNPJ</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Ente Federativo</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Município</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">UF</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Órgão (Sigla)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Dotação (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Empenhado (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Liquidado (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Pago (R$)</Data></Cell>',
        '  <Cell ss:StyleID="Header"><Data ss:Type="String">Saldo a Pagar (R$)</Data></Cell>',
        '</Row>'
      ];

      DADOS_DESTINOS.forEach(function(d) {
        parts.push('<Row>');
        parts.push('  <Cell><Data ss:Type="String">' + d.favorecido + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.cnpj + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.categoriaRotulo + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.municipio + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.uf + '</Data></Cell>');
        parts.push('  <Cell><Data ss:Type="String">' + d.siglaOrgao + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.dotacao + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.empenhado + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.liquidado + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.pago + '</Data></Cell>');
        parts.push('  <Cell ss:StyleID="Money"><Data ss:Type="Number">' + d.saldo + '</Data></Cell>');
        parts.push('</Row>');
      });

      parts.push('</Table></Worksheet></Workbook>');

      var blob = new Blob(["\\ufeff" + parts.join("\\n")], { type: "application/vnd.ms-excel;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "${nomeArquivoBase}.xls";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }

    // Inicialização ao carregar
    document.addEventListener("DOMContentLoaded", function() {
      aplicarFiltros();
    });
  </script>
</body>
</html>`;
}
