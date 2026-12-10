import { RespostaConsultaEmendas, SenadorPtEmendas } from "../types";
import { obterSiglaOrgao } from "./siglaOrgaoUtils";

function escapeHtml(str?: string | number | null): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatBRL(valor: number): string {
  return "R$ " + (valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatMilhoes(valor: number): string {
  const milhoes = (valor || 0) / 1_000_000;
  return milhoes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Gera o documento HTML autônomo, completo e executivo do relatório de Emendas Parlamentares
 * Paridade absoluta com a tabela principal de emendas da aplicação (EmendasTable.tsx)
 */
export function gerarHtmlRelatorioEmendas(
  dados: RespostaConsultaEmendas | any,
  anoExercicio: number = 2026
): string {
  // Suporte flexível para array direto ou objeto RespostaConsultaEmendas
  const senadores: SenadorPtEmendas[] = Array.isArray(dados) 
    ? dados 
    : (dados?.senadores || []);

  const anoRef = anoExercicio || dados?.anoExercicio || 2026;

  // Cálculo estrito e fidedigno dos totais sobre os parlamentares da tabela atual
  const dotTotal = senadores.reduce((acc, s) => acc + (s.dotacaoTotal || 0), 0);
  const empTotal = senadores.reduce((acc, s) => acc + (s.valorEmpenhado || 0), 0);
  const liqTotal = senadores.reduce((acc, s) => acc + (s.valorLiquidado || 0), 0);
  const pagTotal = senadores.reduce((acc, s) => acc + (s.valorPago || 0), 0);
  const saldoAEmpenharTotal = Math.max(0, dotTotal - empTotal);
  const saldoAPagarTotal = empTotal - pagTotal;

  const pctEmpTotal = dotTotal > 0 ? (empTotal / dotTotal) * 100 : 0;
  const pctPagTotal = dotTotal > 0 ? (pagTotal / dotTotal) * 100 : 0;

  const dataHoraConsulta = dados?.dataHoraConsulta || new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  // Conjuntos para popular filtros dinâmicos
  const conjuntoCasas = new Set<string>();
  const conjuntoPartidos = new Set<string>();
  const conjuntoUfs = new Set<string>();
  const conjuntoStatus = new Set<string>();

  // Geração do HTML de cada parlamentar com sua sub-linha detalhada de destinações
  const linhasTabelaHtml: string[] = [];

  senadores.forEach((s, idx) => {
    const eBancada = s.tipoAutor === "BANCADA" || (s.nomeParlamentar || "").startsWith("Bancada");
    const eComissao = s.tipoAutor === "COMISSAO" || (s.nomeParlamentar || "").startsWith("Comissão") || (s.tipoEmenda === "RP8");
    const eCamara = !eBancada && !eComissao && (s.casa === "CAMARA");
    const eSenador = !eBancada && !eComissao && !eCamara;

    const casaRotulo = eBancada 
      ? "Bancada Estadual" 
      : eComissao 
      ? "Comissão" 
      : eCamara 
      ? "Deputado(a) Federal" 
      : "Senador(a)";
    
    const categoriaFiltro = eBancada 
      ? "BANCADA" 
      : eComissao 
      ? "COMISSAO" 
      : eCamara 
      ? "CAMARA" 
      : "SENADO";

    conjuntoCasas.add(categoriaFiltro);

    const partidoLimpo = (s.partido || "S/PARTIDO").toUpperCase().trim();
    if (partidoLimpo) conjuntoPartidos.add(partidoLimpo);

    const ufLimpa = (s.uf || "BR").toUpperCase().trim();
    if (ufLimpa) conjuntoUfs.add(ufLimpa);

    const statusCob = s.statusCobertura === "CAMPO_OFICIALMENTE_VAZIO"
      ? "SEM_EXECUCAO"
      : s.statusCobertura === "RECONCILIACAO_PENDENTE"
      ? "EM_CONCILIACAO"
      : "CAPTURADA";
    
    conjuntoStatus.add(statusCob);

    const dot = s.dotacaoTotal || 0;
    const emp = s.valorEmpenhado || 0;
    const liq = s.valorLiquidado || 0;
    const pag = s.valorPago || 0;
    const salEmp = s.saldoAEmpenhar !== undefined ? s.saldoAEmpenhar : Math.max(0, dot - emp);
    const salPag = s.saldoAPagar !== undefined ? s.saldoAPagar : (emp - pag);

    const pctEmp = dot > 0 ? (emp / dot) * 100 : (s.percentualEmpenhado || 0);
    const pctPag = dot > 0 ? (pag / dot) * 100 : (s.percentualPago || 0);

    const badgeCasaClass = eBancada 
      ? "badge-bancada" 
      : eComissao 
      ? "badge-comissao" 
      : eCamara 
      ? "badge-deputado" 
      : "badge-senador";

    const badgeStatusClass = statusCob === "CAPTURADA"
      ? "badge-status-verde"
      : statusCob === "EM_CONCILIACAO"
      ? "badge-status-ambar"
      : "badge-status-cinza";

    const badgeStatusTexto = statusCob === "CAPTURADA"
      ? "Capturada (SIAFI)"
      : statusCob === "EM_CONCILIACAO"
      ? "Em Conciliação"
      : "Sem Execução";

    const destinos = Array.isArray(s.destinos) ? s.destinos : [];
    const qtdEmendas = s.quantidadeEmendas || destinos.length || 0;
    const subRowId = `sub-emendas-${idx + 1}`;

    // Termo de busca abrangente para o filtro de texto
    const destinosBusca = destinos.map(d => `${d.nomeFavorecido || ''} ${d.municipioFavorecido || ''} ${d.orgao || ''} ${d.siglaOrgao || ''} ${d.acao || ''}`).join(" ");
    const buscaTextoLinha = `${s.nomeParlamentar || ''} ${s.nomeCompleto || ''} ${s.partido || ''} ${s.uf || ''} ${casaRotulo} ${s.codigoAutorOrcamento || s.codigoParlamentar || ''} ${destinosBusca}`.toLowerCase();

    // Linha Principal
    linhasTabelaHtml.push(`
      <tr class="row-parlamentar" 
          id="row-parlamentar-${idx + 1}"
          data-casa="${escapeHtml(categoriaFiltro)}" 
          data-partido="${escapeHtml(partidoLimpo)}" 
          data-uf="${escapeHtml(ufLimpa)}" 
          data-status="${escapeHtml(statusCob)}"
          data-search="${escapeHtml(buscaTextoLinha)}"
          data-dotacao="${dot}"
          data-empenhado="${emp}"
          data-liquidado="${liq}"
          data-pago="${pag}"
          data-saldo-empenhar="${salEmp}"
          data-saldo-pagar="${salPag}">
        
        <td class="col-seq" style="text-align: center; color: #94a3b8; font-weight: 700; width: 38px;">
          ${idx + 1}
        </td>

        <td class="col-autor" style="min-width: 220px;">
          <div style="display: flex; flex-direction: column; gap: 3px;">
            <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
              <span class="badge ${badgeCasaClass}">${escapeHtml(casaRotulo)}</span>
              <span class="badge badge-partido">${escapeHtml(partidoLimpo)}-${escapeHtml(ufLimpa)}</span>
              ${s.codigoAutorOrcamento ? `<span class="badge badge-cmo" title="Código Autor no Orçamento Geral">CMO: ${escapeHtml(s.codigoAutorOrcamento)}</span>` : ""}
            </div>
            <div style="font-size: 13px; font-weight: 800; color: #003366; margin-top: 1px;">
              ${escapeHtml(s.nomeParlamentar || s.nomeCompleto || "Sem identificação")}
            </div>
            ${s.nomeCompleto && s.nomeCompleto !== s.nomeParlamentar ? `<div style="font-size: 10.5px; color: #64748b;">${escapeHtml(s.nomeCompleto)}</div>` : ""}
          </div>
        </td>

        <td class="col-num" style="text-align: right; min-width: 125px;">
          <div class="val-mi">R$ ${formatMilhoes(dot)} mi</div>
          <div class="val-full">${formatBRL(dot)}</div>
        </td>

        <td class="col-num" style="text-align: right; min-width: 140px;">
          <div style="display: flex; align-items: center; justify-content: flex-end; gap: 6px;">
            <div class="val-mi" style="color: #0f766e;">R$ ${formatMilhoes(emp)} mi</div>
            <span class="badge badge-pct ${pctEmp >= 80 ? 'badge-pct-green' : 'badge-pct-amber'}">${pctEmp.toFixed(1)}%</span>
          </div>
          <div class="val-full">${formatBRL(emp)}</div>
          <div class="prog-track"><div class="prog-fill ${pctEmp >= 80 ? 'bg-emerald' : 'bg-teal'}" style="width: ${Math.min(100, Math.max(0, pctEmp))}%;"></div></div>
        </td>

        <td class="col-num" style="text-align: right; min-width: 125px;">
          <div class="val-mi" style="color: #475569;">R$ ${formatMilhoes(salEmp)} mi</div>
          <div class="val-full">${formatBRL(salEmp)}</div>
        </td>

        <td class="col-num" style="text-align: right; min-width: 140px;">
          <div style="display: flex; align-items: center; justify-content: flex-end; gap: 6px;">
            <div class="val-mi" style="color: #047857;">R$ ${formatMilhoes(pag)} mi</div>
            <span class="badge badge-pct ${pctPag >= 80 ? 'badge-pct-green' : 'badge-pct-emerald'}">${pctPag.toFixed(1)}%</span>
          </div>
          <div class="val-full">${formatBRL(pag)}</div>
          <div class="prog-track"><div class="prog-fill bg-emerald" style="width: ${Math.min(100, Math.max(0, pctPag))}%;"></div></div>
        </td>

        <td class="col-num" style="text-align: right; min-width: 125px;">
          <div class="val-mi" style="color: #b45309;">R$ ${formatMilhoes(salPag)} mi</div>
          <div class="val-full">${formatBRL(salPag)}</div>
        </td>

        <td class="col-emendas" style="text-align: center; min-width: 110px;">
          ${destinos.length > 0 ? `
            <button type="button" class="btn-detalhes" onclick="toggleSubRow('${subRowId}', this)" title="Ver destinações e favorecidos">
              <span>${qtdEmendas} emenda(s)</span>
              <span class="arrow-icon">▼</span>
            </button>
          ` : `
            <span style="font-size: 11px; font-weight: 700; color: #94a3b8;">${qtdEmendas} emenda(s)</span>
          `}
        </td>
      </tr>
    `);

    // Sub-linha de destinações detalhadas
    if (destinos.length > 0) {
      const subLinhasHtml = destinos.map((d, dIdx) => {
        const dEmp = d.empenhado ?? d.valorEmpenhado ?? 0;
        const dLiq = d.liquidado ?? d.valorLiquidado ?? 0;
        const dPag = d.pago ?? d.valorPago ?? 0;
        const dDot = (d.dotacaoAtual && d.dotacaoAtual > 0)
          ? d.dotacaoAtual
          : ((d.dotacaoTotal && d.dotacaoTotal > 0)
            ? d.dotacaoTotal
            : dEmp);
        const dSalPag = Math.max(0, dEmp - dPag);
        const sigla = d.siglaOrgao || obterSiglaOrgao(d.orgao || d.nomeOrgao || d.nomeOrgaoUge || "");

        return `
          <tr class="sub-detail-tr">
            <td style="text-align: center; color: #64748b; font-weight: 600;">${d.nroEmenda || d.numeroEmenda || `#${dIdx + 1}`}</td>
            <td>
              <div style="font-weight: 700; color: #0f172a;">${escapeHtml(d.nomeFavorecido || "Favorecido não identificado")}</div>
              ${d.cnpjFavorecido ? `<div style="font-size: 10px; color: #64748b; font-family: monospace;">CNPJ: ${escapeHtml(d.cnpjFavorecido)}</div>` : ""}
            </td>
            <td>${escapeHtml(d.municipioFavorecido || "-")}${d.ufFavorecido ? `/${escapeHtml(d.ufFavorecido)}` : ""}</td>
            <td><span class="badge badge-ente">${escapeHtml(d.tipoEnte || "Público")}</span></td>
            <td>
              <span class="badge badge-orgao" title="${escapeHtml(d.orgao || d.nomeOrgao || '')}">${escapeHtml(sigla || d.orgao || '-')}</span>
            </td>
            <td style="max-width: 200px; white-space: normal; font-size: 10.5px; color: #334155;">${escapeHtml(d.acao || d.acaoOrcamentaria || "-")}</td>
            <td style="text-align: center;"><span class="badge badge-rp">${escapeHtml(d.rp || d.tipoEmenda || "RP6")}</span></td>
            <td style="text-align: right; font-weight: 600;">${formatBRL(dDot)}</td>
            <td style="text-align: right; color: #0f766e; font-weight: 600;">${formatBRL(dEmp)}</td>
            <td style="text-align: right; color: #047857; font-weight: 600;">${formatBRL(dPag)}</td>
            <td style="text-align: right; color: #b45309; font-weight: 600;">${formatBRL(dSalPag)}</td>
          </tr>
        `;
      }).join("\n");

      linhasTabelaHtml.push(`
        <tr id="${subRowId}" class="sub-table-row" style="display: none;" data-parent-parlamentar="${idx + 1}">
          <td colspan="9" style="padding: 12px 18px; background-color: #f8fafc; border-bottom: 2px solid #cbd5e1;">
            <div style="margin-bottom: 8px; display: flex; items-center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
              <span style="font-size: 11.5px; font-weight: 800; color: #003366; text-transform: uppercase;">
                Destinações e Favorecidos &bull; ${escapeHtml(s.nomeParlamentar || s.nomeCompleto || '')} (${destinos.length} item(ns))
              </span>
              <span style="font-size: 11px; color: #64748b;">Exercício Orçamentário ${anoRef}</span>
            </div>
            <div style="overflow-x: auto;">
              <table class="sub-table">
                <thead>
                  <tr>
                    <th style="width: 80px; text-align: center;">Nº Emenda</th>
                    <th>Favorecido / Beneficiário</th>
                    <th>Município/UF</th>
                    <th>Ente</th>
                    <th>Órgão Executor</th>
                    <th>Ação Orçamentária</th>
                    <th style="width: 55px; text-align: center;">RP</th>
                    <th style="text-align: right;">Dotação</th>
                    <th style="text-align: right;">Empenhado</th>
                    <th style="text-align: right;">Pago</th>
                    <th style="text-align: right;">Saldo a Pagar</th>
                  </tr>
                </thead>
                <tbody>
                  ${subLinhasHtml}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      `);
    }
  });

  const listaCasas = Array.from(conjuntoCasas);
  const listaPartidos = Array.from(conjuntoPartidos).sort();
  const listaUfs = Array.from(conjuntoUfs).sort();

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relatório Executivo de Emendas Parlamentares - LOA ${anoRef}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    body { background-color: #f1f5f9; color: #0f172a; padding: 16px; line-height: 1.45; font-size: 12px; }
    .container { max-width: 1600px; margin: 0 auto; background: #ffffff; border-radius: 16px; box-shadow: 0 4px 24px rgba(0,0,0,0.08); overflow: hidden; border: 1px solid #cbd5e1; }
    
    /* Header Institucional */
    .header { background: #003366; color: #ffffff; padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; border-bottom: 4px solid #b91c1c; }
    .header-left { display: flex; align-items: center; gap: 14px; }
    .logo-badge { width: 44px; height: 44px; background: #b91c1c; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 18px; color: #fff; letter-spacing: -0.5px; box-shadow: 0 2px 6px rgba(0,0,0,0.25); }
    .header-title h1 { font-size: 18px; font-weight: 900; letter-spacing: -0.3px; line-height: 1.2; }
    .header-title p { font-size: 11px; opacity: 0.88; margin-top: 2px; font-weight: 500; }
    .header-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    
    /* Botões de Ação */
    .btn { display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 8px; font-size: 11px; font-weight: 800; text-transform: uppercase; cursor: pointer; border: 1px solid transparent; transition: all 0.15s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
    .btn-excel { background: #059669; color: #ffffff; border-color: #047857; }
    .btn-excel:hover { background: #047857; }
    .btn-csv { background: #0284c7; color: #ffffff; border-color: #0369a1; }
    .btn-csv:hover { background: #0369a1; }
    .btn-print { background: #475569; color: #ffffff; border-color: #334155; }
    .btn-print:hover { background: #334155; }
    .btn-toggle { background: #3b82f6; color: #ffffff; border-color: #2563eb; }
    .btn-toggle:hover { background: #2563eb; }

    /* Painel de Métricas Resumo */
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; padding: 16px 24px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
    .kpi-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); display: flex; flex-direction: column; justify-content: space-between; }
    .kpi-card-title { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 4px; }
    .kpi-val-mi { font-size: 17px; font-weight: 900; line-height: 1.1; }
    .kpi-val-full { font-size: 10.5px; color: #64748b; font-weight: 600; margin-top: 2px; }
    .kpi-badge-pct { display: inline-block; padding: 1px 6px; border-radius: 9999px; font-size: 9.5px; font-weight: 800; margin-left: 4px; }

    /* Barra de Filtros */
    .filters-bar { padding: 14px 24px; background: #ffffff; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .search-input { flex: 1; min-width: 220px; padding: 7px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 11.5px; outline: none; transition: border-color 0.15s; }
    .search-input:focus { border-color: #003366; box-shadow: 0 0 0 2px rgba(0,51,102,0.1); }
    .filter-select { padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 11.5px; background: #ffffff; color: #1e293b; font-weight: 600; outline: none; cursor: pointer; }
    .filter-select:focus { border-color: #003366; }
    .btn-reset { padding: 7px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 11px; font-weight: 700; color: #475569; cursor: pointer; transition: background 0.15s; }
    .btn-reset:hover { background: #e2e8f0; color: #0f172a; }
    .counter-tag { font-size: 11px; font-weight: 700; color: #64748b; margin-left: auto; padding: 4px 8px; background: #f8fafc; border-radius: 6px; border: 1px solid #e2e8f0; }

    /* Tabela Principal */
    .table-container { width: 100%; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    thead th { background: #f1f5f9; color: #334155; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; padding: 10px 12px; border-bottom: 2px solid #cbd5e1; white-space: nowrap; }
    tbody td { padding: 9px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    tbody tr.row-parlamentar:hover { background-color: #f8fafc; }

    /* Valores e Tipografia */
    .val-mi { font-size: 12.5px; font-weight: 800; line-height: 1.2; }
    .val-full { font-size: 10px; color: #64748b; font-weight: 500; font-family: -apple-system, BlinkMacSystemFont, monospace; }
    
    /* Barras de Progresso */
    .prog-track { width: 100%; height: 4px; background: #e2e8f0; border-radius: 2px; overflow: hidden; margin-top: 3px; }
    .prog-fill { height: 100%; border-radius: 2px; transition: width 0.2s ease; }
    .bg-emerald { background: #059669; }
    .bg-teal { background: #0f766e; }

    /* Badges */
    .badge { display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 4px; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.3px; }
    .badge-senador { background: #eff6ff; color: #003366; border: 1px solid #bfdbfe; }
    .badge-deputado { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .badge-bancada { background: #faf5ff; color: #581c87; border: 1px solid #e9d5ff; }
    .badge-comissao { background: #fff7ed; color: #9a3412; border: 1px solid #ffedd5; }
    .badge-partido { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    .badge-cmo { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; font-family: monospace; }
    .badge-ente { background: #e0f2fe; color: #0369a1; }
    .badge-orgao { background: #f1f5f9; color: #475569; font-family: monospace; }
    .badge-rp { background: #fef3c7; color: #78350f; font-weight: 800; }
    .badge-pct { font-size: 9px; padding: 1px 5px; border-radius: 9999px; }
    .badge-pct-green { background: #dcfce7; color: #166534; }
    .badge-pct-amber { background: #fef3c7; color: #92400e; }
    .badge-pct-emerald { background: #d1fae5; color: #065f46; }

    .badge-status-verde { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .badge-status-ambar { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
    .badge-status-cinza { background: #f1f5f9; color: #64748b; border: 1px solid #e2e8f0; }

    .badge-status-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 9999px; font-size: 10px; font-weight: 800; white-space: nowrap; box-shadow: none; }
    .badge-status-pill-capturada { background-color: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
    .badge-status-pill-semexec { background-color: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    .badge-status-pill-concilia { background-color: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }

    /* Botão de Expandir Emendas */
    .btn-detalhes { background: #eff6ff; color: #003366; border: 1px solid #bfdbfe; padding: 4px 8px; border-radius: 6px; font-size: 10px; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.15s; }
    .btn-detalhes:hover { background: #003366; color: #ffffff; border-color: #003366; }
    .arrow-icon { font-size: 8px; transition: transform 0.2s; }

    /* Sub-tabela de destinações */
    .sub-table { width: 100%; border-collapse: collapse; font-size: 11px; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); border: 1px solid #cbd5e1; }
    .sub-table thead th { background: #e2e8f0; color: #1e293b; font-size: 9.5px; padding: 7px 10px; border-bottom: 1px solid #cbd5e1; font-weight: 800; }
    .sub-table tbody td { padding: 6px 10px; border-bottom: 1px solid #f1f5f9; font-size: 11px; }
    .sub-detail-tr:hover { background-color: #f8fafc; }

    /* Rodapé */
    .footer { padding: 14px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; color: #64748b; flex-wrap: wrap; gap: 8px; }

    /* Impressão */
    @media print {
      body { background: #ffffff; padding: 0; }
      .container { border: none; box-shadow: none; max-width: 100%; }
      .header-actions, .filters-bar, .btn-detalhes, .footer { display: none !important; }
      .header { border-bottom: 2px solid #003366; padding: 12px; }
      .kpi-grid { grid-template-columns: repeat(6, 1fr); padding: 8px; gap: 6px; }
      .kpi-card { padding: 6px; border: 1px solid #ccc; }
      .kpi-val-mi { font-size: 12px; }
      tbody td { padding: 5px 8px; font-size: 10px; }
      thead th { font-size: 9px; padding: 6px 8px; }
      .sub-table-row { display: table-row !important; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Cabeçalho -->
    <header class="header">
      <div class="header-left">
        <div class="logo-badge">PT</div>
        <div class="header-title">
          <h1>Relatório Executivo de Emendas Parlamentares &bull; LOA ${anoRef}</h1>
          <p>Liderança do Partido dos Trabalhadores no Senado Federal &bull; Orçamento Geral da União</p>
        </div>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-toggle" onclick="toggleExpandirTodos(this)">
          <span>↕ Expandir Emendas</span>
        </button>
        <button type="button" class="btn btn-excel" onclick="exportarExcelTabela()">
          <span>Excel (.xls)</span>
        </button>
        <button type="button" class="btn btn-csv" onclick="exportarCsvTabela()">
          <span>CSV (.csv)</span>
        </button>
        <button type="button" class="btn btn-print" onclick="window.print()">
          <span>Imprimir / PDF</span>
        </button>
      </div>
    </header>

    <!-- Métricas Resumo (KPIs) -->
    <section class="kpi-grid" id="painel-kpis">
      <div class="kpi-card">
        <div class="kpi-card-title">Dotação Total LOA</div>
        <div class="kpi-val-mi" id="kpi-dot-mi" style="color: #003366;">R$ ${formatMilhoes(dotTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-dot-full">${formatBRL(dotTotal)}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card-title">
          <span>Empenhado Total</span>
          <span class="kpi-badge-pct badge-pct-green" id="kpi-emp-pct">${pctEmpTotal.toFixed(1)}%</span>
        </div>
        <div class="kpi-val-mi" id="kpi-emp-mi" style="color: #0f766e;">R$ ${formatMilhoes(empTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-emp-full">${formatBRL(empTotal)}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card-title">Saldo a Empenhar</div>
        <div class="kpi-val-mi" id="kpi-salemp-mi" style="color: #475569;">R$ ${formatMilhoes(saldoAEmpenharTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-salemp-full">${formatBRL(saldoAEmpenharTotal)}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card-title">Liquidado Total</div>
        <div class="kpi-val-mi" id="kpi-liq-mi" style="color: #1e293b;">R$ ${formatMilhoes(liqTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-liq-full">${formatBRL(liqTotal)}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card-title">
          <span>Pago Total</span>
          <span class="kpi-badge-pct badge-pct-green" id="kpi-pag-pct">${pctPagTotal.toFixed(1)}%</span>
        </div>
        <div class="kpi-val-mi" id="kpi-pag-mi" style="color: #047857;">R$ ${formatMilhoes(pagTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-pag-full">${formatBRL(pagTotal)}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card-title">Saldo a Pagar</div>
        <div class="kpi-val-mi" id="kpi-salpag-mi" style="color: #b45309;">R$ ${formatMilhoes(saldoAPagarTotal)} mi</div>
        <div class="kpi-val-full" id="kpi-salpag-full">${formatBRL(saldoAPagarTotal)}</div>
      </div>
    </section>

    <!-- Barra de Filtros e Busca -->
    <section class="filters-bar">
      <input 
        type="text" 
        id="filtro-busca" 
        class="search-input" 
        placeholder="Buscar por parlamentar, partido, UF, município favorecido, órgão..." 
        oninput="aplicarFiltros()"
      />

      <select id="filtro-casa" class="filter-select" onchange="aplicarFiltros()">
        <option value="TODOS">Todas as Origens</option>
        ${listaCasas.map(c => `<option value="${escapeHtml(c)}">${c === 'SENADO' ? 'Senado Federal' : c === 'CAMARA' ? 'Câmara dos Deputados' : c === 'BANCADA' ? 'Bancadas Estaduais' : 'Comissões'}</option>`).join("")}
      </select>

      <select id="filtro-partido" class="filter-select" onchange="aplicarFiltros()">
        <option value="TODOS">Todos os Partidos</option>
        ${listaPartidos.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}
      </select>

      <select id="filtro-uf" class="filter-select" onchange="aplicarFiltros()">
        <option value="TODOS">Todas as UFs</option>
        ${listaUfs.map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join("")}
      </select>

      <select id="filtro-status" class="filter-select" onchange="aplicarFiltros()">
        <option value="TODOS">Todos os Status</option>
        <option value="CAPTURADA">Capturada (SIAFI)</option>
        <option value="EM_CONCILIACAO">Em Conciliação</option>
        <option value="SEM_EXECUCAO">Sem Execução</option>
      </select>

      <button type="button" class="btn-reset" onclick="resetarFiltros()">
        Limpar Filtros
      </button>

      <div class="counter-tag" id="contador-linhas">
        Exibindo ${senadores.length} parlamentar(es)
      </div>
    </section>

    <!-- Tabela Principal com Todas as Colunas -->
    <div class="table-container">
      <table id="tabela-principal-emendas">
        <thead>
          <tr>
            <th style="width: 38px; text-align: center;">#</th>
            <th>Parlamentar / Autor</th>
            <th style="text-align: right;">Dotação LOA</th>
            <th style="text-align: right;">Empenhado</th>
            <th style="text-align: right;">Saldo a Empenhar</th>
            <th style="text-align: right;">Pago</th>
            <th style="text-align: right;">Saldo a Pagar</th>
            <th style="text-align: center;">Emendas</th>
          </tr>
        </thead>
        <tbody id="tbody-emendas">
          ${linhasTabelaHtml.join("\n")}
        </tbody>
      </table>
    </div>

    <!-- Rodapé -->
    <footer class="footer">
      <div>Fonte Oficial: SIOP - Sistema Integrado de Planejamento e Orçamento &bull; SIAFI &bull; LOA ${anoRef}</div>
      <div>Consulta emitida em: ${escapeHtml(dataHoraConsulta)} &bull; PT no Senado</div>
    </footer>
  </div>

  <script>
    function formatMoedaBRL(val) {
      return "R$ " + (val || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatMoedaMi(val) {
      return (val / 1000000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function toggleSubRow(subRowId, btn) {
      var row = document.getElementById(subRowId);
      if (!row) return;
      var estaOculto = (row.style.display === "none" || row.style.display === "");
      row.style.display = estaOculto ? "table-row" : "none";
      if (btn) {
        var seta = btn.querySelector(".arrow-icon");
        if (seta) {
          seta.innerText = estaOculto ? "▲" : "▼";
        }
      }
    }

    var todosExpandidos = false;
    function toggleExpandirTodos(btn) {
      todosExpandidos = !todosExpandidos;
      var subRows = document.querySelectorAll("tr.sub-table-row");
      subRows.forEach(function(r) {
        var parentId = r.getAttribute("data-parent-parlamentar");
        var parentRow = document.getElementById("row-parlamentar-" + parentId);
        if (parentRow && parentRow.style.display !== "none") {
          r.style.display = todosExpandidos ? "table-row" : "none";
        }
      });

      var setas = document.querySelectorAll(".arrow-icon");
      setas.forEach(function(s) {
        s.innerText = todosExpandidos ? "▲" : "▼";
      });

      if (btn) {
        btn.querySelector("span").innerText = todosExpandidos ? "↕ Recolher Emendas" : "↕ Expandir Emendas";
      }
    }

    function aplicarFiltros() {
      var busca = (document.getElementById("filtro-busca").value || "").toLowerCase().trim();
      var casa = document.getElementById("filtro-casa").value;
      var partido = document.getElementById("filtro-partido").value;
      var uf = document.getElementById("filtro-uf").value;
      var status = document.getElementById("filtro-status").value;

      var rows = document.querySelectorAll("tr.row-parlamentar");
      var countVisiveis = 0;

      var somaDot = 0;
      var somaEmp = 0;
      var somaLiq = 0;
      var somaPag = 0;
      var somaSalEmp = 0;
      var somaSalPag = 0;

      rows.forEach(function(row) {
        var rowCasa = row.getAttribute("data-casa") || "";
        var rowPartido = row.getAttribute("data-partido") || "";
        var rowUf = row.getAttribute("data-uf") || "";
        var rowStatus = row.getAttribute("data-status") || "";
        var rowSearch = row.getAttribute("data-search") || "";

        var passBusca = !busca || rowSearch.indexOf(busca) !== -1;
        var passCasa = (casa === "TODOS") || (rowCasa === casa);
        var passPartido = (partido === "TODOS") || (rowPartido === partido);
        var passUf = (uf === "TODOS") || (rowUf === uf);
        var passStatus = (status === "TODOS") || (rowStatus === status);

        var idSeq = row.id.replace("row-parlamentar-", "");
        var subRow = document.getElementById("sub-emendas-" + idSeq);

        if (passBusca && passCasa && passPartido && passUf && passStatus) {
          row.style.display = "";
          countVisiveis++;
          
          somaDot += parseFloat(row.getAttribute("data-dotacao") || "0");
          somaEmp += parseFloat(row.getAttribute("data-empenhado") || "0");
          somaLiq += parseFloat(row.getAttribute("data-liquidado") || "0");
          somaPag += parseFloat(row.getAttribute("data-pago") || "0");
          somaSalEmp += parseFloat(row.getAttribute("data-saldo-empenhar") || "0");
          somaSalPag += parseFloat(row.getAttribute("data-saldo-pagar") || "0");
        } else {
          row.style.display = "none";
          if (subRow) subRow.style.display = "none";
        }
      });

      // Atualizar contador
      var elCont = document.getElementById("contador-linhas");
      if (elCont) {
        elCont.innerText = "Exibindo " + countVisiveis + " de " + rows.length + " parlamentar(es)";
      }

      // Recalcular KPIs com os dados visíveis
      var pctEmp = somaDot > 0 ? (somaEmp / somaDot) * 100 : 0;
      var pctPag = somaDot > 0 ? (somaPag / somaDot) * 100 : 0;

      var elDotMi = document.getElementById("kpi-dot-mi");
      var elDotFull = document.getElementById("kpi-dot-full");
      if (elDotMi) elDotMi.innerText = "R$ " + formatMoedaMi(somaDot) + " mi";
      if (elDotFull) elDotFull.innerText = formatMoedaBRL(somaDot);

      var elEmpMi = document.getElementById("kpi-emp-mi");
      var elEmpFull = document.getElementById("kpi-emp-full");
      var elEmpPct = document.getElementById("kpi-emp-pct");
      if (elEmpMi) elEmpMi.innerText = "R$ " + formatMoedaMi(somaEmp) + " mi";
      if (elEmpFull) elEmpFull.innerText = formatMoedaBRL(somaEmp);
      if (elEmpPct) elEmpPct.innerText = pctEmp.toFixed(1) + "%";

      var elSalEmpMi = document.getElementById("kpi-salemp-mi");
      var elSalEmpFull = document.getElementById("kpi-salemp-full");
      if (elSalEmpMi) elSalEmpMi.innerText = "R$ " + formatMoedaMi(somaSalEmp) + " mi";
      if (elSalEmpFull) elSalEmpFull.innerText = formatMoedaBRL(somaSalEmp);

      var elLiqMi = document.getElementById("kpi-liq-mi");
      var elLiqFull = document.getElementById("kpi-liq-full");
      if (elLiqMi) elLiqMi.innerText = "R$ " + formatMoedaMi(somaLiq) + " mi";
      if (elLiqFull) elLiqFull.innerText = formatMoedaBRL(somaLiq);

      var elPagMi = document.getElementById("kpi-pag-mi");
      var elPagFull = document.getElementById("kpi-pag-full");
      var elPagPct = document.getElementById("kpi-pag-pct");
      if (elPagMi) elPagMi.innerText = "R$ " + formatMoedaMi(somaPag) + " mi";
      if (elPagFull) elPagFull.innerText = formatMoedaBRL(somaPag);
      if (elPagPct) elPagPct.innerText = pctPag.toFixed(1) + "%";

      var elSalPagMi = document.getElementById("kpi-salpag-mi");
      var elSalPagFull = document.getElementById("kpi-salpag-full");
      if (elSalPagMi) elSalPagMi.innerText = "R$ " + formatMoedaMi(somaSalPag) + " mi";
      if (elSalPagFull) elSalPagFull.innerText = formatMoedaBRL(somaSalPag);
    }

    function resetarFiltros() {
      document.getElementById("filtro-busca").value = "";
      document.getElementById("filtro-casa").value = "TODOS";
      document.getElementById("filtro-partido").value = "TODOS";
      document.getElementById("filtro-uf").value = "TODOS";
      document.getElementById("filtro-status").value = "TODOS";
      aplicarFiltros();
    }

    // Exportação Excel (.xls SpreadsheetML)
    function exportarExcelTabela() {
      var rows = document.querySelectorAll("tr.row-parlamentar");
      var parts = [
        '<?xml version="1.0"?>',
        '<?mso-application progid="Excel.Sheet"?>',
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
        ' xmlns:o="urn:schemas-microsoft-com:office:office"',
        ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
        ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
        ' <Styles>',
        '  <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#003366" ss:Pattern="Solid"/><Alignment ss:Horizontal="Center"/></Style>',
        '  <Style ss:ID="Money"><NumberFormat ss:Format="&quot;R$&quot;\\ #,##0.00"/></Style>',
        '  <Style ss:ID="Percent"><NumberFormat ss:Format="0.0%"/></Style>',
        ' </Styles>',
        ' <Worksheet ss:Name="Emendas_Parlamentares">',
        '  <Table>',
        '   <Row>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">#</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Casa / Origem</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Parlamentar / Autor</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Partido</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">UF</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Dotação LOA</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Empenhado</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Saldo a Empenhar</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Liquidado</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Pago</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">Saldo a Pagar</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">% Empenhado</Data></Cell>',
        '    <Cell ss:StyleID="Header"><Data ss:Type="String">% Pago</Data></Cell>',
        '   </Row>'
      ];

      var count = 1;
      rows.forEach(function(row) {
        if (row.style.display !== "none") {
          var casa = row.getAttribute("data-casa") || "";
          var partido = row.getAttribute("data-partido") || "";
          var uf = row.getAttribute("data-uf") || "";
          var nome = row.querySelector(".col-autor div div:nth-child(2)") ? row.querySelector(".col-autor div div:nth-child(2)").innerText : "";
          var dot = parseFloat(row.getAttribute("data-dotacao") || "0");
          var emp = parseFloat(row.getAttribute("data-empenhado") || "0");
          var salEmp = parseFloat(row.getAttribute("data-saldo-empenhar") || "0");
          var liq = parseFloat(row.getAttribute("data-liquidado") || "0");
          var pag = parseFloat(row.getAttribute("data-pago") || "0");
          var salPag = parseFloat(row.getAttribute("data-saldo-pagar") || "0");
          var pctEmp = dot > 0 ? (emp / dot) : 0;
          var pctPag = dot > 0 ? (pag / dot) : 0;

          parts.push('   <Row>');
          parts.push('    <Cell><Data ss:Type="Number">' + count + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + casa + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + (nome || '').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + partido + '</Data></Cell>');
          parts.push('    <Cell><Data ss:Type="String">' + uf + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + dot + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + emp + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + salEmp + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + liq + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + pag + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Money"><Data ss:Type="Number">' + salPag + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Percent"><Data ss:Type="Number">' + pctEmp.toFixed(4) + '</Data></Cell>');
          parts.push('    <Cell ss:StyleID="Percent"><Data ss:Type="Number">' + pctPag.toFixed(4) + '</Data></Cell>');
          parts.push('   </Row>');
          count++;
        }
      });

      parts.push('  </Table>');
      parts.push(' </Worksheet>');
      parts.push('</Workbook>');

      var blob = new Blob(["\\ufeff" + parts.join("\\n")], { type: "application/vnd.ms-excel;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "Relatorio_Emendas_Parlamentares_LOA_${anoRef}.xls";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }

    // Exportação CSV
    function exportarCsvTabela() {
      var rows = document.querySelectorAll("tr.row-parlamentar");
      var lines = [
        ["#", "Casa", "Parlamentar", "Partido", "UF", "Dotacao_LOA", "Empenhado", "Saldo_A_Empenhar", "Liquidado", "Pago", "Saldo_A_Pagar", "Perc_Empenhado", "Perc_Pago"].join(";")
      ];

      var count = 1;
      rows.forEach(function(row) {
        if (row.style.display !== "none") {
          var casa = row.getAttribute("data-casa") || "";
          var partido = row.getAttribute("data-partido") || "";
          var uf = row.getAttribute("data-uf") || "";
          var nome = row.querySelector(".col-autor div div:nth-child(2)") ? row.querySelector(".col-autor div div:nth-child(2)").innerText : "";
          var dot = parseFloat(row.getAttribute("data-dotacao") || "0");
          var emp = parseFloat(row.getAttribute("data-empenhado") || "0");
          var salEmp = parseFloat(row.getAttribute("data-saldo-empenhar") || "0");
          var liq = parseFloat(row.getAttribute("data-liquidado") || "0");
          var pag = parseFloat(row.getAttribute("data-pago") || "0");
          var salPag = parseFloat(row.getAttribute("data-saldo-pagar") || "0");
          var pctEmp = dot > 0 ? ((emp / dot) * 100).toFixed(2) + "%" : "0%";
          var pctPag = dot > 0 ? ((pag / dot) * 100).toFixed(2) + "%" : "0%";

          lines.push([
            count,
            '"' + casa + '"',
            '"' + (nome || '').replace(/"/g, '""') + '"',
            '"' + partido + '"',
            '"' + uf + '"',
            dot.toFixed(2),
            emp.toFixed(2),
            salEmp.toFixed(2),
            liq.toFixed(2),
            pag.toFixed(2),
            salPag.toFixed(2),
            '"' + pctEmp + '"',
            '"' + pctPag + '"'
          ].join(";"));
          count++;
        }
      });

      var blob = new Blob(["\\ufeff" + lines.join("\\r\\n")], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "Relatorio_Emendas_Parlamentares_LOA_${anoRef}.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
    }
  </script>
</body>
</html>`;
}

/**
 * Dispara o download imediato do relatório HTML executivo de Emendas Parlamentares
 */
export function exportarEmendasToHtml(dados: RespostaConsultaEmendas | any, anoExercicio: number = 2026): void {
  if (!dados) {
    console.warn("Nenhum dado de emendas fornecido para exportação em HTML.");
    return;
  }
  
  const ano = anoExercicio || dados?.anoExercicio || 2026;
  const html = gerarHtmlRelatorioEmendas(dados, ano);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const urlBlob = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlBlob;
  link.download = `Relatorio_Emendas_Parlamentares_LOA_${ano}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(urlBlob), 3000);
}

// Exportações adicionais para compatibilidade de nomenclatura
export const exportToHtml = exportarEmendasToHtml;
