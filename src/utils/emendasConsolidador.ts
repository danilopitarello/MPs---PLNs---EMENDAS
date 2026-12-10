import { 
  SenadorPtEmendas, 
  DestinoEmendaItem, 
  VisaoOrigemTipo, 
  VisaoDestinoTipo, 
  ItemConsolidadoDestino 
} from "../types";
import { resolverOrgaoOrcamentario } from "./orgaosOrcamentarios";
import { extrairENormalizarMunicipio } from "./municipioNormalizer";

export interface OpcaoDropdownDinamica {
  valor: string;
  label: string;
  qtdItens?: number;
}

/**
 * Normaliza textos para comparação insensível a acentos e maiúsculas
 */
export function normalizar(str: string): string {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Filtra a lista de parlamentares com base no Filtro 1 (Origem)
 */
export function filtrarSenadoresPorOrigem(
  senadores: SenadorPtEmendas[],
  tipo: VisaoOrigemTipo,
  valor: string
): SenadorPtEmendas[] {
  if (!senadores || senadores.length === 0) return [];
  if (!valor || valor === "TODOS") return senadores;

  switch (tipo) {
    case "PARTIDO":
      return senadores.filter(s => normalizar(s.partido) === normalizar(valor));
    case "PARLAMENTAR":
      return senadores.filter(s => 
        normalizar(s.nomeParlamentar) === normalizar(valor) || 
        s.codigoParlamentar === valor ||
        s.codigoAutorOrcamento === valor
      );
    case "BANCADA_UF":
      return senadores.filter(s => normalizar(s.uf) === normalizar(valor));
    case "CASA":
      if (valor === "SENADO") {
        return senadores.filter(s => s.casa === "SENADO" || !s.casa);
      }
      if (valor === "CAMARA") {
        return senadores.filter(s => s.casa === "CAMARA");
      }
      return senadores;
    case "TIPO_EMENDA":
      if (valor === "RP6") return senadores.filter(s => s.tipoEmenda === "RP6" || s.marcadorResultadoPrimario === 6);
      if (valor === "RP7") return senadores.filter(s => s.tipoEmenda === "RP7" || s.marcadorResultadoPrimario === 7);
      if (valor === "RP8") return senadores.filter(s => s.tipoEmenda === "RP8" || s.marcadorResultadoPrimario === 8);
      return senadores;
    default:
      return senadores;
  }
}

/**
 * Extrai opções dinâmicas para a lista suspensa do Filtro 1
 */
export function obterOpcoesFiltroOrigem(
  senadores: SenadorPtEmendas[],
  tipo: VisaoOrigemTipo
): OpcaoDropdownDinamica[] {
  if (!senadores || senadores.length === 0) return [{ valor: "TODOS", label: "Todos" }];

  switch (tipo) {
    case "PARTIDO": {
      const partidos = Array.from(new Set(senadores.map(s => s.partido))).sort();
      return [
        { valor: "TODOS", label: "Todos os Partidos", qtdItens: senadores.length },
        ...partidos.map(p => {
          const qtd = senadores.filter(s => s.partido === p).length;
          return {
            valor: p,
            label: `${p} (${qtd} ${qtd === 1 ? "parlamentar" : "parlamentares"})`,
            qtdItens: qtd
          };
        })
      ];
    }
    case "PARLAMENTAR": {
      const ordenados = [...senadores].sort((a, b) => a.nomeParlamentar.localeCompare(b.nomeParlamentar));
      return [
        { valor: "TODOS", label: "Todos os Autores / Parlamentares", qtdItens: senadores.length },
        ...ordenados.map(s => ({
          valor: s.nomeParlamentar,
          label: `${s.nomeParlamentar} (${s.partido || 'S/PARTIDO'}/${s.uf}) - ${s.casa === "CAMARA" ? "Câmara" : "Senado"}`,
          qtdItens: s.quantidadeEmendas
        }))
      ];
    }
    case "BANCADA_UF": {
      const ufs = Array.from(new Set(senadores.map(s => s.uf))).sort();
      return [
        { valor: "TODOS", label: "Todas as Bancadas Estaduais (UFs)", qtdItens: senadores.length },
        ...ufs.map(uf => {
          const sensDaUf = senadores.filter(s => s.uf === uf);
          return {
            valor: uf,
            label: `${uf} (${sensDaUf.length} autores)`,
            qtdItens: sensDaUf.length
          };
        })
      ];
    }
    case "CASA": {
      const qtdSenado = senadores.filter(s => (s.casa === "SENADO" || !s.casa) && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
      const qtdCamara = senadores.filter(s => s.casa === "CAMARA" && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
      return [
        { valor: "TODOS", label: `Congresso Nacional (${qtdSenado + qtdCamara} parlamentares)`, qtdItens: qtdSenado + qtdCamara },
        { valor: "SENADO", label: `Senado Federal (${qtdSenado} senadores)`, qtdItens: qtdSenado },
        { valor: "CAMARA", label: `Câmara dos Deputados (${qtdCamara} deputados)`, qtdItens: qtdCamara }
      ];
    }
    case "TIPO_EMENDA": {
      const qtdRp6 = senadores.filter(s => s.tipoEmenda === "RP6" || s.marcadorResultadoPrimario === 6).length;
      const qtdRp7 = senadores.filter(s => s.tipoEmenda === "RP7" || s.marcadorResultadoPrimario === 7).length;
      const qtdRp8 = senadores.filter(s => s.tipoEmenda === "RP8" || s.marcadorResultadoPrimario === 8).length;
      return [
        { valor: "TODOS", label: "Todos os Tipos de Emenda (RP)", qtdItens: senadores.length },
        { valor: "RP6", label: `RP6 - Emendas Individuais (${qtdRp6} parlamentares)`, qtdItens: qtdRp6 },
        { valor: "RP7", label: `RP7 - Emendas de Bancada Estadual (${qtdRp7} bancadas)`, qtdItens: qtdRp7 },
        { valor: "RP8", label: `RP8 - Emendas de Comissão e CMO (${qtdRp8} comissões)`, qtdItens: qtdRp8 }
      ];
    }
    default:
      return [{ valor: "TODOS", label: "Todos" }];
  }
}

export const NOMES_PARTIDOS_COMPLETOS: Record<string, string> = {
  PT: "Partido dos Trabalhadores",
  PL: "Partido Liberal",
  PSD: "Partido Social Democrático",
  MDB: "Movimento Democrático Brasileiro",
  UNIÃO: "União Brasil",
  PP: "Progressistas",
  PODEMOS: "Podemos",
  PODE: "Podemos",
  REPUBLICANOS: "Republicanos",
  PSB: "Partido Socialista Brasileiro",
  PDT: "Partido Democrático Trabalhista",
  PSOL: "Partido Socialismo e Liberdade",
  PCdoB: "Partido Comunista do Brasil",
  PV: "Partido Verde",
  CIDADANIA: "Cidadania",
  REDE: "Rede Sustentabilidade",
  AVANTE: "Avante",
  SOLIDARIEDADE: "Solidariedade",
  NOVO: "Partido Novo",
  PSDB: "Partido da Social Democracia Brasileira",
  PRD: "Partido Renovação Democrática"
};

export const NOMES_UFS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso",
  MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná",
  PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina",
  SP: "São Paulo", SE: "Sergipe", TO: "Tocantins"
};

export const SIGLAS_UFS_POR_NOME: Record<string, string> = {
  "ACRE": "AC", "ALAGOAS": "AL", "AMAPÁ": "AP", "AMAZONAS": "AM", "BAHIA": "BA", "CEARÁ": "CE",
  "DISTRITO FEDERAL": "DF", "ESPÍRITO SANTO": "ES", "GOIÁS": "GO", "MARANHÃO": "MA", "MATO GROSSO": "MT",
  "MATO GROSSO DO SUL": "MS", "MINAS GERAIS": "MG", "PARÁ": "PA", "PARAÍBA": "PB", "PARANÁ": "PR",
  "PERNAMBUCO": "PE", "PIAUÍ": "PI", "RIO DE JANEIRO": "RJ", "RIO GRANDE DO NORTE": "RN",
  "RIO GRANDE DO SUL": "RS", "RONDÔNIA": "RO", "RORAIMA": "RR", "SANTA CATARINA": "SC",
  "SÃO PAULO": "SP", "SERGIPE": "SE", "TOCANTINS": "TO"
};

export function normalizarSiglaUf(rawUf?: string, fallbackUf?: string): string {
  const limpo = (rawUf || fallbackUf || "").trim().toUpperCase();
  if (SIGLAS_UFS_POR_NOME[limpo]) return SIGLAS_UFS_POR_NOME[limpo];
  if (limpo.length === 2 && NOMES_UFS[limpo]) return limpo;
  return limpo || (fallbackUf || "BR");
}

export function resolverInfoMunicipioDestino(
  d: DestinoEmendaItem,
  s?: SenadorPtEmendas
): {
  chave: string;
  titulo: string;
  subtitulo: string;
  uf: string;
  codigoIbge: string;
  tipoClassificacao: 'MUNICIPIO_ESPECIFICO' | 'MULTIPLO' | 'ESTADUAL' | 'NAO_INFORMADO';
} {
  const norm = extrairENormalizarMunicipio(
    (d as any).municipioDestino || (d as any).municipioAplicacao || d.municipioFavorecido || (d as any).municipio || (d as any).nomeMunicipio,
    d.localidadeGasto,
    d.nomeFavorecido,
    (d as any).ufDestino || (d as any).ufAplicacao || d.ufFavorecido || d.uf || s?.uf,
    (d as any).codigoIbgeDestino || d.codigoIbge || (d as any).codigoIbgeAplicacao,
    s?.uf
  );

  const ufSigla = norm.uf;
  const nomeEstado = NOMES_UFS[ufSigla] || ufSigla;
  const ibge = norm.codigoIbge || '';

  if (norm.tipoClassificacao === 'NAO_INFORMADO') {
    return {
      chave: `SEM_MUN_${ufSigla}`,
      titulo: `Recursos a Definir (${ufSigla})`,
      subtitulo: `Recursos sem indicação de município na fonte oficial • ${nomeEstado} (${ufSigla})`,
      uf: ufSigla,
      codigoIbge: '',
      tipoClassificacao: 'NAO_INFORMADO'
    };
  }

  if (norm.tipoClassificacao === 'MULTIPLO') {
    return {
      chave: `MULTIPLO_${ufSigla}`,
      titulo: `Múltiplos Municípios (${ufSigla})`,
      subtitulo: `Destinação intermunicipal / regional • ${nomeEstado} (${ufSigla})`,
      uf: ufSigla,
      codigoIbge: '',
      tipoClassificacao: 'MULTIPLO'
    };
  }

  if (norm.tipoClassificacao === 'ESTADUAL') {
    return {
      chave: `ESTADUAL_${ufSigla}`,
      titulo: `Aplicação Estadual (${ufSigla})`,
      subtitulo: `Governo Estadual / Administração Direta • ${nomeEstado} (${ufSigla})`,
      uf: ufSigla,
      codigoIbge: '',
      tipoClassificacao: 'ESTADUAL'
    };
  }

  // 4. Município Específico Contemplado
  const chave = ibge ? `IBGE_${ibge}` : `MUN_${normalizar(norm.nomeMunicipio)}_${ufSigla}`;
  const subtitulo = ibge
    ? `Código IBGE: ${ibge} • ${nomeEstado} (${ufSigla})`
    : `Município de Aplicação • ${nomeEstado} (${ufSigla})`;

  return {
    chave,
    titulo: norm.nomeMunicipio,
    subtitulo,
    uf: ufSigla,
    codigoIbge: ibge,
    tipoClassificacao: 'MUNICIPIO_ESPECIFICO'
  };
}

/**
 * Extrai opções dinâmicas para a lista suspensa do Filtro 2
 * que se atualizam com base no recorte do Filtro 1
 */
export function obterOpcoesFiltroDestino(
  senadoresFiltrados: SenadorPtEmendas[],
  tipoDestino: VisaoDestinoTipo
): OpcaoDropdownDinamica[] {
  if (!senadoresFiltrados || senadoresFiltrados.length === 0) {
    return [{ valor: "TODOS", label: "Todos os Destinos" }];
  }

  // Coleta todos os itens de destino dos senadores do recorte
  const todosDestinos: Array<DestinoEmendaItem & { nomeSenador: string; ufSenador: string }> = [];
  senadoresFiltrados.forEach(s => {
    (s.destinos || []).forEach(d => {
      todosDestinos.push({
        ...d,
        nomeSenador: s.nomeParlamentar,
        ufSenador: s.uf
      });
    });
  });

  switch (tipoDestino) {
    case "PARTIDO": {
      const mapaPartidos = new Map<string, number>();
      senadoresFiltrados.forEach(s => {
        const part = (s.partido || "S/PARTIDO").toUpperCase().trim();
        mapaPartidos.set(part, (mapaPartidos.get(part) || 0) + 1);
      });
      const partidosOrdenados = Array.from(mapaPartidos.entries()).sort((a, b) => b[1] - a[1]);
      return [
        { valor: "TODOS", label: `Todos os Partidos (${mapaPartidos.size})`, qtdItens: senadoresFiltrados.length },
        ...partidosOrdenados.map(([part, count]) => {
          const nomeLongo = NOMES_PARTIDOS_COMPLETOS[part] ? ` - ${NOMES_PARTIDOS_COMPLETOS[part]}` : "";
          return {
            valor: part,
            label: `${part}${nomeLongo} (${count} parlamentar${count > 1 ? "es" : ""})`,
            qtdItens: count
          };
        })
      ];
    }
    case "ACAO": {
      const mapaAcoes = new Map<string, number>();
      todosDestinos.forEach(d => {
        const acao = d.acaoOrcamentaria || "Ação não especificada";
        mapaAcoes.set(acao, (mapaAcoes.get(acao) || 0) + 1);
      });
      const acoesOrdenadas = Array.from(mapaAcoes.entries()).sort((a, b) => b[1] - a[1]);
      return [
        { valor: "TODOS", label: `Todas as Ações Orçamentárias (${mapaAcoes.size})`, qtdItens: todosDestinos.length },
        ...acoesOrdenadas.map(([acao, count]) => ({
          valor: acao,
          label: `${acao} (${count} destinações)`,
          qtdItens: count
        }))
      ];
    }
    case "MUNICIPIO": {
      const mapaMun = new Map<string, { count: number; uf: string; nome: string }>();
      todosDestinos.forEach(d => {
        const info = resolverInfoMunicipioDestino(d);
        if (info.tipoClassificacao !== 'NAO_INFORMADO') {
          const atual = mapaMun.get(info.chave) || { count: 0, uf: info.uf, nome: info.titulo };
          mapaMun.set(info.chave, { count: atual.count + 1, uf: info.uf, nome: info.titulo });
        }
      });
      const munOrdenados = Array.from(mapaMun.entries()).sort((a, b) => b[1].count - a[1].count);
      return [
        { valor: "TODOS", label: `Todos os Municípios de Aplicação (${mapaMun.size})`, qtdItens: todosDestinos.length },
        ...munOrdenados.map(([chave, info]) => ({
          valor: chave,
          label: `${info.nome}${info.uf ? ` (${info.uf})` : ""} - ${info.count} destinações`,
          qtdItens: info.count
        }))
      ];
    }
    case "ORGAO": {
      const mapaOrg = new Map<string, { nome: string; codigo: string; count: number }>();
      todosDestinos.forEach(d => {
        const info = resolverOrgaoOrcamentario(
          d.codigoOrgao && d.codigoOrgao !== "10000" && d.codigoOrgao !== "00000"
            ? `${d.codigoOrgao} - ${d.nomeOrgao || d.nomeOrgaoUge}`
            : (d.nomeOrgao && d.nomeOrgao !== "Supremo Tribunal Federal" ? (d.nomeOrgao || d.nomeOrgaoUge) : undefined),
          (d as any).codigoFuncao,
          (d as any).nomeFuncao,
          (d as any).nomeSubfuncao,
          d.acao || (d as any).nomeAcao,
          (d as any).codigoAcao,
          (d as any).nomePrograma
        );
        const chave = info.nome;
        const atual = mapaOrg.get(chave) || { nome: info.nome, codigo: info.codigo, count: 0 };
        atual.count++;
        mapaOrg.set(chave, atual);
      });
      const orgOrdenados = Array.from(mapaOrg.values()).sort((a, b) => b.count - a.count);
      return [
        { valor: "TODOS", label: `Todos os Órgãos / Ministérios (${mapaOrg.size})`, qtdItens: todosDestinos.length },
        ...orgOrdenados.map(item => ({
          valor: item.nome,
          label: `${item.nome} (${item.count} indicações)`,
          qtdItens: item.count
        }))
      ];
    }
    case "TIPO_ENTE": {
      const mapaTipo = new Map<string, number>();
      todosDestinos.forEach(d => {
        const tipo = d.tipoEnte || "Entidade Pública";
        mapaTipo.set(tipo, (mapaTipo.get(tipo) || 0) + 1);
      });
      const tiposOrdenados = Array.from(mapaTipo.entries()).sort((a, b) => b[1] - a[1]);
      return [
        { valor: "TODOS", label: `Todos os Tipos de Ente (${mapaTipo.size})`, qtdItens: todosDestinos.length },
        ...tiposOrdenados.map(([tipo, count]) => ({
          valor: tipo,
          label: `${tipo} (${count} indicações)`,
          qtdItens: count
        }))
      ];
    }
    case "ESTADO": {
      const mapaUfs = new Map<string, number>();
      senadoresFiltrados.forEach(s => {
        const uf = (s.uf || "BR").toUpperCase().trim();
        mapaUfs.set(uf, (mapaUfs.get(uf) || 0) + 1);
      });
      const ufsOrdenadas = Array.from(mapaUfs.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      return [
        { valor: "TODOS", label: `Todas as Bancadas Estaduais (${mapaUfs.size})`, qtdItens: senadoresFiltrados.length },
        ...ufsOrdenadas.map(([uf, count]) => {
          const nomeUf = NOMES_UFS[uf] || uf;
          return {
            valor: uf,
            label: `${uf} - ${nomeUf} (${count} parlamentar${count > 1 ? "es" : ""})`,
            qtdItens: count
          };
        })
      ];
    }
    case "CASA": {
      const qtdSenado = senadoresFiltrados.filter(s => (s.casa === "SENADO" || !s.casa) && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
      const qtdCamara = senadoresFiltrados.filter(s => s.casa === "CAMARA" && (s.tipoAutor === "INDIVIDUAL" || !s.tipoAutor)).length;
      return [
        { valor: "TODOS", label: `Congresso Nacional (${qtdSenado + qtdCamara} parlamentares)`, qtdItens: qtdSenado + qtdCamara },
        { valor: "SENADO", label: `Senado Federal (${qtdSenado} senadores)`, qtdItens: qtdSenado },
        { valor: "CAMARA", label: `Câmara dos Deputados (${qtdCamara} deputados)`, qtdItens: qtdCamara }
      ];
    }
    case "PARLAMENTAR": {
      const ordenados = [...senadoresFiltrados].sort((a, b) => a.nomeParlamentar.localeCompare(b.nomeParlamentar));
      return [
        { valor: "TODOS", label: `Todos os Autores / Parlamentares (${senadoresFiltrados.length})`, qtdItens: senadoresFiltrados.length },
        ...ordenados.map(s => ({
          valor: s.nomeParlamentar,
          label: `${s.nomeParlamentar} (${s.partido || 'S/PARTIDO'}/${s.uf}) - ${s.casa === "CAMARA" ? "Câmara" : "Senado"}`,
          qtdItens: s.quantidadeEmendas
        }))
      ];
    }
    case "TIPO_EMENDA": {
      const qtdRp6 = todosDestinos.filter(d => (d.tipoEmenda || 'RP6') === 'RP6' || d.marcadorResultadoPrimario === 6).length;
      const qtdRp7 = todosDestinos.filter(d => d.tipoEmenda === 'RP7' || d.marcadorResultadoPrimario === 7).length;
      const qtdRp8 = todosDestinos.filter(d => d.tipoEmenda === 'RP8' || d.marcadorResultadoPrimario === 8).length;
      return [
        { valor: "TODOS", label: `Todos os Tipos de Emenda (${todosDestinos.length} destinações)`, qtdItens: todosDestinos.length },
        { valor: "RP6", label: `RP6 - Emendas Individuais (${qtdRp6} destinações)`, qtdItens: qtdRp6 },
        { valor: "RP7", label: `RP7 - Emendas de Bancada Estadual (${qtdRp7} destinações)`, qtdItens: qtdRp7 },
        { valor: "RP8", label: `RP8 - Emendas de Comissão e CMO (${qtdRp8} destinações)`, qtdItens: qtdRp8 }
      ];
    }
    default:
      return [{ valor: "TODOS", label: "Todos os Destinos" }];
  }
}

/**
 * Consolida e calcula valores orçamentários agregados pela Visão de Destino
 */
export function consolidarEmendasPorDestino(
  senadoresFiltrados: SenadorPtEmendas[],
  tipoDestino: VisaoDestinoTipo,
  valorDestino: string,
  buscaTextual: string = "",
  filtroOrigemTipo?: VisaoOrigemTipo,
  filtroOrigemValor?: string
): ItemConsolidadoDestino[] {
  if (!senadoresFiltrados || senadoresFiltrados.length === 0) return [];

  // Se o filtro for "Por casa legislativa" (todas as casas ou específica) e o destino for "Partido",
  // separa a visão partidária por casa legislativa (Câmara e Senado separadamente)
  const deveSepararPorCasa = tipoDestino === "PARTIDO" && (filtroOrigemTipo === "CASA");

  // Mapear cada destino individual com seu rateio orçamentário proporcional dentro da quota do parlamentar
  const itensComValores: Array<{
    destino: DestinoEmendaItem;
    senador: SenadorPtEmendas;
    dotacaoItem: number;
    empenhadoItem: number;
    pagoItem: number;
    saldoAPagarItem: number;
  }> = [];

  senadoresFiltrados.forEach(sen => {
    const destinos = sen.destinos || [];
    const totalDestinos = Math.max(destinos.length, 1);
    const hasExplicitValues = destinos.some(d => ((d.valorEmpenhado ?? d.empenhado) || 0) > 0);
    
    // Rigor oficial (Regra 9 e 29 da Nota Técnica):
    // A dotação pertence à emenda no nível superior; a destinação pertence ao município.
    // O valor do município é estritamente o valor executado/destinado a ele.
    destinos.forEach(d => {
      const empenhadoItem = hasExplicitValues ? ((d.valorEmpenhado ?? d.empenhado) || 0) : (sen.valorEmpenhado / totalDestinos);
      const pagoItem = hasExplicitValues ? ((d.valorPago ?? d.pago) || 0) : (sen.valorPago / totalDestinos);
      // Dotação do destino: se o destino tem dotação própria informada, utiliza; caso contrário, utiliza o valor empenhado
      const dotacaoItem = (d.dotacaoAtual ?? d.dotacaoTotal) ? (Number(d.dotacaoAtual ?? d.dotacaoTotal) || 0) : empenhadoItem;
      const saldoAPagarItem = (d.saldoAPagar !== undefined && d.saldoAPagar !== null)
        ? Number(d.saldoAPagar)
        : Math.max(0, empenhadoItem - pagoItem);

      itensComValores.push({
        destino: d,
        senador: sen,
        dotacaoItem,
        empenhadoItem,
        pagoItem,
        saldoAPagarItem
      });
    });
  });

  // Agrupamento conforme o Filtro 2
  const gruposMap = new Map<string, {
    chave: string;
    titulo: string;
    subtitulo: string;
    tipo: VisaoDestinoTipo;
    orgaoUge: string;
    uf: string;
    cnpjFavorecido?: string;
    tipoEnte?: string;
    notaEmpenho?: string;
    casa?: "SENADO" | "CAMARA" | "AMBAS";
    partido?: string;
    partidoCompleto?: string;
    codigoOrgao?: string;
    nomeOrgao?: string;
    dotacaoTotal: number;
    valorEmpenhado: number;
    valorPago: number;
    saldoAPagar: number;
    autoresMap: Map<string, { nome: string; uf: string; foto?: string; codigoAutorOrcamento?: string; partido?: string; casa?: string }>;
    destinosItens: Array<DestinoEmendaItem & { nomeSenador?: string; ufSenador?: string; fotoSenador?: string }>;
    tipoClassificacao?: 'MUNICIPIO_ESPECIFICO' | 'MULTIPLO' | 'ESTADUAL' | 'NAO_INFORMADO';
  }>();

  itensComValores.forEach(item => {
    const d = item.destino;
    const s = item.senador;

    let chaveGrupo = "";
    let titulo = "";
    let subtitulo = "";
    let orgaoUge = d.nomeOrgaoUge || "Ministério Executor";
    let uf = d.ufFavorecido || s.uf;
    let cnpj = d.cnpjFavorecido;
    let tipoEnte = d.tipoEnte;
    let notaEmpenho = d.notaEmpenho;
    let casaItem: "SENADO" | "CAMARA" | "AMBAS" = s.casa === "CAMARA" ? "CAMARA" : "SENADO";
    let partidoItem = (s.partido || "S/PARTIDO").toUpperCase().trim();
    let partidoCompletoItem = NOMES_PARTIDOS_COMPLETOS[partidoItem] || partidoItem;
    let tipoClassificacaoItem: 'MUNICIPIO_ESPECIFICO' | 'MULTIPLO' | 'ESTADUAL' | 'NAO_INFORMADO' | undefined = undefined;

    if (tipoDestino === "PARTIDO") {
      const part = partidoItem;
      // Nas consolidações por partido, exibe apenas a sigla na tabela
      titulo = part;
      if (deveSepararPorCasa) {
        chaveGrupo = `${part}_${casaItem}`;
        subtitulo = `Bancada Partidária`;
      } else {
        chaveGrupo = part;
        subtitulo = `Bancada Partidária`;
      }
    } else if (tipoDestino === "ESTADO") {
      const ufItem = (uf || s.uf || "BR").toUpperCase().trim();
      chaveGrupo = ufItem;
      const nomeEstado = NOMES_UFS[ufItem] || ufItem;
      titulo = `${ufItem} - ${nomeEstado}`;
      subtitulo = `Bancada Estadual (${ufItem})`;
    } else if (tipoDestino === "CASA") {
      chaveGrupo = casaItem;
      titulo = casaItem === "CAMARA" ? "Câmara dos Deputados" : "Senado Federal";
      subtitulo = `Congresso Nacional`;
    } else if (tipoDestino === "ACAO") {
      chaveGrupo = d.acaoOrcamentaria || "Ação Orçamentária Geral";
      titulo = d.acaoOrcamentaria || "Ação Orçamentária Geral";
      subtitulo = d.nomeOrgaoUge || "Órgão Executor Federal";
    } else if (tipoDestino === "MUNICIPIO") {
      const infoMun = resolverInfoMunicipioDestino(d, s);
      chaveGrupo = infoMun.chave;
      titulo = infoMun.titulo;
      subtitulo = infoMun.subtitulo;
      uf = infoMun.uf;
      casaItem = undefined as any;
      partidoItem = "";
      partidoCompletoItem = "";
      tipoClassificacaoItem = infoMun.tipoClassificacao;
    } else if (tipoDestino === "ORGAO") {
      const infoOrgao = resolverOrgaoOrcamentario(
        d.codigoOrgao && d.codigoOrgao !== "10000" && d.codigoOrgao !== "00000"
          ? `${d.codigoOrgao} - ${d.nomeOrgao || d.nomeOrgaoUge}`
          : (d.nomeOrgao && d.nomeOrgao !== "Supremo Tribunal Federal" ? (d.nomeOrgao || d.nomeOrgaoUge) : undefined),
        (d as any).codigoFuncao,
        (d as any).nomeFuncao,
        (d as any).nomeSubfuncao,
        d.acao || (d as any).nomeAcao,
        (d as any).codigoAcao,
        (d as any).nomePrograma
      );
      // Guarda o código oficial do órgão orçamentário (ex: "26000") para cruzamentos com outras bases
      chaveGrupo = infoOrgao.codigo !== "00000" ? infoOrgao.codigo : infoOrgao.nome;
      // Mostra SOMENTE o nome na tabela
      titulo = infoOrgao.nome;
      subtitulo = "Órgão Orçamentário da União";
      orgaoUge = infoOrgao.nome;
      // Órgão Orçamentário pertence à União/Executivo, NÃO ao Senado nem à Câmara, e NÃO tem partido
      casaItem = undefined as any;
      partidoItem = "";
      partidoCompletoItem = "";
    } else if (tipoDestino === "TIPO_ENTE") {
      chaveGrupo = d.tipoEnte || "Entidade Pública";
      titulo = d.tipoEnte || "Entidade Pública";
      subtitulo = "Classificação Federativa / Institucional";
    } else if (tipoDestino === "TIPO_EMENDA") {
      const rp = d.tipoEmenda || s.tipoEmenda || "RP6";
      chaveGrupo = rp;
      if (rp === "RP6") {
        titulo = "RP 6 - Emendas Individuais";
        subtitulo = "Art. 166, § 9º da CF/88 • Impositivas (Orçamento Geral da União)";
      } else if (rp === "RP7") {
        titulo = "RP 7 - Emendas de Bancada Estadual";
        subtitulo = "Art. 166, § 12 da CF/88 • Bancadas Estaduais no Senado e Câmara";
      } else {
        titulo = "RP 8 - Emendas de Comissão Temática e CMO";
        subtitulo = "Comissões Temáticas das Casas e Comissão Mista de Orçamento";
      }
    } else {
      // Visão por Parlamentar
      chaveGrupo = s.nomeParlamentar;
      titulo = s.nomeParlamentar;
      subtitulo = `${s.casa === "CAMARA" ? "Câmara" : "Senado"} • ${s.partido || 'S/PARTIDO'}-${s.uf}`;
    }

    if (!gruposMap.has(chaveGrupo)) {
      const infoOrgaoItem = tipoDestino === "ORGAO" ? resolverOrgaoOrcamentario(
        d.codigoOrgao && d.codigoOrgao !== "10000" && d.codigoOrgao !== "00000"
          ? `${d.codigoOrgao} - ${d.nomeOrgao || d.nomeOrgaoUge}`
          : (d.nomeOrgao && d.nomeOrgao !== "Supremo Tribunal Federal" ? (d.nomeOrgao || d.nomeOrgaoUge) : undefined),
        (d as any).codigoFuncao,
        (d as any).nomeFuncao,
        (d as any).nomeSubfuncao,
        d.acao || (d as any).nomeAcao,
        (d as any).codigoAcao,
        (d as any).nomePrograma
      ) : null;

      gruposMap.set(chaveGrupo, {
        chave: chaveGrupo,
        titulo,
        subtitulo,
        tipo: tipoDestino,
        orgaoUge,
        uf,
        cnpjFavorecido: cnpj,
        tipoEnte,
        notaEmpenho,
        casa: (tipoDestino === "ORGAO" || tipoDestino === "MUNICIPIO") ? undefined : casaItem,
        partido: (tipoDestino === "ORGAO" || tipoDestino === "MUNICIPIO") ? undefined : partidoItem,
        partidoCompleto: (tipoDestino === "ORGAO" || tipoDestino === "MUNICIPIO") ? undefined : partidoCompletoItem,
        codigoOrgao: tipoDestino === "ORGAO" ? (infoOrgaoItem?.codigo !== "00000" ? infoOrgaoItem?.codigo : undefined) : d.codigoOrgao,
        nomeOrgao: tipoDestino === "ORGAO" ? infoOrgaoItem?.nome : (d.nomeOrgao || d.nomeOrgaoUge),
        dotacaoTotal: 0,
        valorEmpenhado: 0,
        valorPago: 0,
        saldoAPagar: 0,
        autoresMap: new Map(),
        destinosItens: [],
        tipoClassificacao: tipoClassificacaoItem
      });
    }

    const grupo = gruposMap.get(chaveGrupo)!;
    grupo.dotacaoTotal += item.dotacaoItem;
    grupo.valorEmpenhado += item.empenhadoItem;
    grupo.valorPago += item.pagoItem;
    grupo.saldoAPagar += item.saldoAPagarItem;

    // Registrar autor com partido e casa
    if (!grupo.autoresMap.has(s.nomeParlamentar)) {
      grupo.autoresMap.set(s.nomeParlamentar, {
        nome: s.nomeParlamentar,
        uf: s.uf,
        foto: s.foto,
        codigoAutorOrcamento: s.codigoAutorOrcamento,
        partido: s.partido,
        casa: s.casa || "SENADO"
      });
    }

    // Registrar destino com autoria
    grupo.destinosItens.push({
      ...d,
      nomeSenador: s.nomeParlamentar,
      ufSenador: s.uf,
      fotoSenador: s.foto
    });
  });

  // Converter para lista de ItemConsolidadoDestino
  let listaConsolidada: ItemConsolidadoDestino[] = Array.from(gruposMap.values()).map(g => {
    const dot = Number(g.dotacaoTotal.toFixed(2));
    const emp = Number(g.valorEmpenhado.toFixed(2));
    const pag = Number(g.valorPago.toFixed(2));
    const sal = Number(Math.max(0, emp - pag).toFixed(2));
    const pctEmp = dot > 0 ? Number(((emp / dot) * 100).toFixed(2)) : 0;
    const pctPag = dot > 0 ? Number(((pag / dot) * 100).toFixed(2)) : 0;

    let subtituloFinal = g.subtitulo;
    if (g.tipo === "PARTIDO") {
      const autoresList = Array.from(g.autoresMap.values());
      const totalAutores = autoresList.length;
      if (deveSepararPorCasa) {
        const isCamara = g.casa === "CAMARA";
        const rotuloCargo = isCamara 
          ? (totalAutores === 1 ? "deputado(a) federal" : "deputados(as) federais")
          : (totalAutores === 1 ? "senador(a)" : "senadores(as)");
        subtituloFinal = `${totalAutores} ${rotuloCargo}`;
      } else {
        const qtdSen = autoresList.filter(a => a.casa === "SENADO").length;
        const qtdDep = autoresList.filter(a => a.casa === "CAMARA").length;
        let comp = "";
        if (qtdSen > 0 && qtdDep > 0) {
          comp = `(${qtdSen} ${qtdSen === 1 ? "Senador" : "Senadores"}, ${qtdDep} ${qtdDep === 1 ? "Deputado" : "Deputados"})`;
        } else if (qtdSen > 0) {
          comp = `(${qtdSen} ${qtdSen === 1 ? "Senador" : "Senadores"})`;
        } else if (qtdDep > 0) {
          comp = `(${qtdDep} ${qtdDep === 1 ? "Deputado" : "Deputados"})`;
        }
        subtituloFinal = `${totalAutores} ${totalAutores === 1 ? "parlamentar" : "parlamentares"} ${comp}`;
      }
    } else if (g.tipo === "ESTADO" || g.tipo === "CASA") {
      const autoresList = Array.from(g.autoresMap.values());
      const totalAutores = autoresList.length;
      const qtdSen = autoresList.filter(a => a.casa === "SENADO").length;
      const qtdDep = autoresList.filter(a => a.casa === "CAMARA").length;
      let comp = "";
      if (qtdSen > 0 && qtdDep > 0) {
        comp = `(${qtdSen} ${qtdSen === 1 ? "Senador" : "Senadores"}, ${qtdDep} ${qtdDep === 1 ? "Deputado" : "Deputados"})`;
      } else if (qtdSen > 0) {
        comp = `(${qtdSen} ${qtdSen === 1 ? "Senador" : "Senadores"})`;
      } else if (qtdDep > 0) {
        comp = `(${qtdDep} ${qtdDep === 1 ? "Deputado" : "Deputados"})`;
      }
      subtituloFinal = `${totalAutores} ${totalAutores === 1 ? "parlamentar" : "parlamentares"} ${comp}`;
    }

    return {
      id: g.chave,
      chave: g.chave,
      titulo: g.tipo === "ORGAO" ? (g.nomeOrgao || g.titulo) : g.titulo,
      subtitulo: subtituloFinal,
      tipo: g.tipo,
      codigoOrgao: g.codigoOrgao || (g.tipo === "ORGAO" ? g.chave : undefined),
      nomeOrgao: g.nomeOrgao || g.titulo,
      orgaoUge: g.orgaoUge,
      uf: g.uf,
      cnpjFavorecido: g.cnpjFavorecido,
      tipoEnte: g.tipoEnte,
      notaEmpenho: g.notaEmpenho,
      casa: (g.tipo === "ORGAO" || g.tipo === "MUNICIPIO") ? undefined : g.casa,
      partido: (g.tipo === "ORGAO" || g.tipo === "MUNICIPIO") ? undefined : g.partido,
      partidoCompleto: (g.tipo === "ORGAO" || g.tipo === "MUNICIPIO") ? undefined : (g.partidoCompleto || NOMES_PARTIDOS_COMPLETOS[g.partido || ""] || g.titulo),
      qtdIndicacoes: g.destinosItens.length,
      autores: Array.from(g.autoresMap.values()),
      dotacaoTotal: dot,
      valorEmpenhado: emp,
      percentualEmpenhado: pctEmp,
      valorPago: pag,
      percentualPago: pctPag,
      saldoAPagar: sal,
      destinosItens: g.destinosItens,
      tipoClassificacao: g.tipoClassificacao
    };
  });

  // Filtro específico do Filtro 2 se selecionou um item em vez de "TODOS"
  if (valorDestino && valorDestino !== "TODOS") {
    const vNorm = normalizar(valorDestino);
    listaConsolidada = listaConsolidada.filter(item => {
      if (tipoDestino === "PARTIDO") {
        const pNorm = normalizar(item.partido || item.chave.split("_")[0]);
        return pNorm === vNorm || normalizar(item.chave) === vNorm || normalizar(item.titulo).startsWith(vNorm);
      }
      if (tipoDestino === "ESTADO") {
        return normalizar(item.uf || "") === vNorm || normalizar(item.chave) === vNorm;
      }
      if (tipoDestino === "CASA") {
        return normalizar(item.casa || "") === vNorm || normalizar(item.chave) === vNorm;
      }
      if (tipoDestino === "TIPO_EMENDA") {
        return normalizar(item.chave) === vNorm || normalizar(item.titulo).includes(vNorm);
      }
      if (tipoDestino === "ORGAO") {
        return normalizar(item.nomeOrgao || item.titulo).includes(vNorm) ||
               normalizar(item.codigoOrgao || "") === vNorm ||
               normalizar(item.chave) === vNorm;
      }
      if (tipoDestino === "MUNICIPIO") {
        return normalizar(item.titulo).includes(vNorm) ||
               normalizar(item.chave) === vNorm ||
               normalizar(item.uf || "") === vNorm;
      }
      return (
        normalizar(item.titulo) === vNorm ||
        normalizar(item.chave) === vNorm
      );
    });
  }

  // Filtro de Busca Livre
  if (buscaTextual && buscaTextual.trim() !== "") {
    const termo = normalizar(buscaTextual);
    listaConsolidada = listaConsolidada.filter(item => {
      const noTitulo = normalizar(item.titulo).includes(termo);
      const noSubtitulo = normalizar(item.subtitulo || "").includes(termo);
      const noOrgao = normalizar(item.orgaoUge || "").includes(termo);
      const noCnpj = (item.cnpjFavorecido || "").includes(termo);
      const nosAutores = item.autores.some(a => 
        normalizar(a.nome).includes(termo) || normalizar(a.uf).includes(termo)
      );
      const nosDestinos = item.destinosItens.some(d => 
        normalizar(d.nomeFavorecido).includes(termo) ||
        normalizar(d.acaoOrcamentaria).includes(termo) ||
        (d.cnpjFavorecido && d.cnpjFavorecido.includes(termo))
      );
      return noTitulo || noSubtitulo || noOrgao || noCnpj || nosAutores || nosDestinos;
    });
  }

  // Ordenação decrescente: prioriza municípios específicos no topo quando for visão por Município
  return listaConsolidada.sort((a, b) => {
    if (tipoDestino === "MUNICIPIO") {
      const aEsp = a.tipoClassificacao === 'MUNICIPIO_ESPECIFICO' ? 1 : 0;
      const bEsp = b.tipoClassificacao === 'MUNICIPIO_ESPECIFICO' ? 1 : 0;
      if (aEsp !== bEsp) return bEsp - aEsp;
    }
    return (b.valorEmpenhado || b.dotacaoTotal) - (a.valorEmpenhado || a.dotacaoTotal);
  });
}

/**
 * Retorna classe CSS do Tailwind para o badge do partido com cores oficiais de cada legenda
 */
export function obterEstiloBadgePartido(partido?: string): string {
  const p = (partido || "").toUpperCase().trim();
  switch (p) {
    case "PT":
    case "PCDOB":
      return "bg-red-900 text-white";
    case "PL":
      return "bg-blue-800 text-white";
    case "PSD":
      return "bg-amber-600 text-white";
    case "MDB":
      return "bg-emerald-700 text-white";
    case "UNIÃO":
    case "UNIAO":
      return "bg-indigo-700 text-white";
    case "PP":
      return "bg-sky-700 text-white";
    case "REPUBLICANOS":
      return "bg-blue-900 text-white";
    case "PSB":
      return "bg-orange-600 text-white";
    case "PDT":
      return "bg-rose-700 text-white";
    case "PSOL":
      return "bg-yellow-500 text-slate-950 font-black";
    case "PODEMOS":
    case "PODE":
      return "bg-teal-700 text-white";
    case "NOVO":
      return "bg-orange-500 text-white";
    case "CIDADANIA":
      return "bg-pink-700 text-white";
    case "PSDB":
      return "bg-blue-600 text-white";
    case "REDE":
      return "bg-emerald-600 text-white";
    case "SOLIDARIEDADE":
      return "bg-amber-700 text-white";
    case "AVANTE":
      return "bg-cyan-700 text-white";
    case "PRD":
      return "bg-indigo-600 text-white";
    case "PV":
      return "bg-emerald-800 text-white";
    default:
      return "bg-slate-700 text-white";
  }
}

export type VariavelConsolidacao = 
  | "NENHUMA"
  | "CASA"
  | "TIPO_EMENDA"
  | "TIPO_AUTOR"
  | "PARTIDO"
  | "AUTOR"
  | "ORGAO"
  | "ACAO"
  | "MUNICIPIO";

/**
 * Consolida os dados dos parlamentares estritamente pela variável única selecionada pelo usuário.
 * Adota rigor matemático absoluto para garantir que a soma dos grupos feche perfeitamente
 * com os totais dinâmicos filtrados.
 */
export function consolidarPorVariavelHierarquica(
  senadoresFiltrados: SenadorPtEmendas[],
  variavel: VariavelConsolidacao,
  buscaTextual: string = ""
): ItemConsolidadoDestino[] {
  if (!senadoresFiltrados || senadoresFiltrados.length === 0) return [];
  if (variavel === "NENHUMA") return [];

  // =========================================================================
  // 1. CONSOLIDAÇÃO POR PARTIDO (Lista única somando ambas as casas legislativas)
  // =========================================================================
  if (variavel === "PARTIDO") {
    const mapaPartidos = new Map<string, {
      titulo: string;
      autores: SenadorPtEmendas[];
      dotacaoTotal: number;
      valorEmpenhado: number;
      valorPago: number;
      saldoAPagar: number;
      qtdIndicacoes: number;
      destinosItens: DestinoEmendaItem[];
    }>();

    senadoresFiltrados.forEach(p => {
      const part = (p.partido || "SEM PARTIDO").toUpperCase().trim();
      if (!mapaPartidos.has(part)) {
        mapaPartidos.set(part, {
          titulo: part,
          autores: [],
          dotacaoTotal: 0,
          valorEmpenhado: 0,
          valorPago: 0,
          saldoAPagar: 0,
          qtdIndicacoes: 0,
          destinosItens: []
        });
      }
      const g = mapaPartidos.get(part)!;
      g.autores.push(p);
      g.dotacaoTotal += Number(p.dotacaoTotal || 0);
      g.valorEmpenhado += Number(p.valorEmpenhado || 0);
      g.valorPago += Number(p.valorPago || 0);
      g.saldoAPagar += Number(p.saldoAPagar || 0);
      g.qtdIndicacoes += Number(p.quantidadeEmendas || p.destinos?.length || 1);
      if (p.destinos && p.destinos.length > 0) {
        g.destinosItens.push(...p.destinos);
      }
    });

    let resultado: ItemConsolidadoDestino[] = Array.from(mapaPartidos.entries()).map(([part, g]) => {
      const qtdSen = g.autores.filter(a => a.casa === "SENADO" || (!a.casa && (a.tipoAutor || "").toUpperCase() === "SENADOR")).length;
      const qtdDep = g.autores.filter(a => a.casa === "CAMARA" || (a.tipoAutor || "").toUpperCase() === "DEPUTADO").length;
      const totalAutores = g.autores.length;

      let subtitulo = `${totalAutores} ${totalAutores === 1 ? 'parlamentar' : 'parlamentares'}`;
      if (qtdSen > 0 && qtdDep > 0) {
        subtitulo += ` (${qtdSen} Senadores, ${qtdDep} Deputados)`;
      } else if (qtdSen > 0) {
        subtitulo += ` (${qtdSen} ${qtdSen === 1 ? 'Senador' : 'Senadores'})`;
      } else if (qtdDep > 0) {
        subtitulo += ` (${qtdDep} ${qtdDep === 1 ? 'Deputado' : 'Deputados'})`;
      }

      const casa: "SENADO" | "CAMARA" | "AMBAS" = (qtdSen > 0 && qtdDep > 0) ? "AMBAS" : (qtdSen > 0 ? "SENADO" : "CAMARA");

      const pctEmp = g.dotacaoTotal > 0 ? (g.valorEmpenhado / g.dotacaoTotal) * 100 : 0;
      const pctPago = g.dotacaoTotal > 0 ? (g.valorPago / g.dotacaoTotal) * 100 : 0;

      const chave = `partido_${part}`;
      return {
        id: chave,
        chave,
        titulo: part,
        subtitulo,
        tipo: "PARTIDO" as const,
        partido: part,
        partidoCompleto: NOMES_PARTIDOS_COMPLETOS[part] || part,
        casa,
        autores: g.autores.map(a => ({
          nome: a.nomeParlamentar || a.nomeCompleto || "Parlamentar",
          uf: a.uf || "",
          foto: a.foto,
          codigoAutorOrcamento: a.codigoAutorOrcamento || a.codigoParlamentar,
          partido: a.partido,
          casa: a.casa || "SENADO"
        })),
        qtdIndicacoes: g.qtdIndicacoes,
        dotacaoTotal: g.dotacaoTotal,
        valorEmpenhado: g.valorEmpenhado,
        valorPago: g.valorPago,
        percentualEmpenhado: pctEmp,
        percentualPago: pctPago,
        saldoAPagar: g.saldoAPagar,
        destinosItens: g.destinosItens
      };
    });

    if (buscaTextual && buscaTextual.trim()) {
      const termo = normalizar(buscaTextual);
      resultado = resultado.filter(item => 
        normalizar(item.titulo).includes(termo) || 
        normalizar(item.subtitulo || "").includes(termo) ||
        item.autores.some(a => normalizar(a.nome).includes(termo))
      );
    }

    return resultado.sort((a, b) => b.dotacaoTotal - a.dotacaoTotal);
  }

  // =========================================================================
  // 2. CONSOLIDAÇÃO POR CASA LEGISLATIVA (Senado Federal vs Câmara dos Deputados)
  // =========================================================================
  if (variavel === "CASA") {
    const mapaCasas = new Map<string, {
      titulo: string;
      casa: "SENADO" | "CAMARA";
      autores: SenadorPtEmendas[];
      dotacaoTotal: number;
      valorEmpenhado: number;
      valorPago: number;
      saldoAPagar: number;
      qtdIndicacoes: number;
      destinosItens: DestinoEmendaItem[];
    }>();

    mapaCasas.set("SENADO", {
      titulo: "Senado Federal",
      casa: "SENADO",
      autores: [],
      dotacaoTotal: 0,
      valorEmpenhado: 0,
      valorPago: 0,
      saldoAPagar: 0,
      qtdIndicacoes: 0,
      destinosItens: []
    });

    mapaCasas.set("CAMARA", {
      titulo: "Câmara dos Deputados",
      casa: "CAMARA",
      autores: [],
      dotacaoTotal: 0,
      valorEmpenhado: 0,
      valorPago: 0,
      saldoAPagar: 0,
      qtdIndicacoes: 0,
      destinosItens: []
    });

    senadoresFiltrados.forEach(p => {
      const isSenador = p.casa === "SENADO" || (!p.casa && (p.tipoAutor || "").toUpperCase() === "SENADOR");
      const chaveCasa = isSenador ? "SENADO" : "CAMARA";
      const g = mapaCasas.get(chaveCasa)!;
      g.autores.push(p);
      g.dotacaoTotal += Number(p.dotacaoTotal || 0);
      g.valorEmpenhado += Number(p.valorEmpenhado || 0);
      g.valorPago += Number(p.valorPago || 0);
      g.saldoAPagar += Number(p.saldoAPagar || 0);
      g.qtdIndicacoes += Number(p.quantidadeEmendas || p.destinos?.length || 1);
      if (p.destinos && p.destinos.length > 0) {
        g.destinosItens.push(...p.destinos);
      }
    });

    return Array.from(mapaCasas.values())
      .filter(g => g.autores.length > 0)
      .map(g => {
        const pctEmp = g.dotacaoTotal > 0 ? (g.valorEmpenhado / g.dotacaoTotal) * 100 : 0;
        const pctPago = g.dotacaoTotal > 0 ? (g.valorPago / g.dotacaoTotal) * 100 : 0;
        const chave = `casa_${g.casa}`;
        return {
          id: chave,
          chave,
          titulo: g.titulo,
          subtitulo: `${g.autores.length} parlamentares`,
          tipo: "CASA" as const,
          casa: g.casa,
          autores: g.autores.map(a => ({
            nome: a.nomeParlamentar || a.nomeCompleto || "Parlamentar",
            uf: a.uf || "",
            foto: a.foto,
            codigoAutorOrcamento: a.codigoAutorOrcamento || a.codigoParlamentar,
            partido: a.partido,
            casa: a.casa || "SENADO"
          })),
          qtdIndicacoes: g.qtdIndicacoes,
          dotacaoTotal: g.dotacaoTotal,
          valorEmpenhado: g.valorEmpenhado,
          valorPago: g.valorPago,
          percentualEmpenhado: pctEmp,
          percentualPago: pctPago,
          saldoAPagar: g.saldoAPagar,
          destinosItens: g.destinosItens
        };
      })
      .sort((a, b) => b.dotacaoTotal - a.dotacaoTotal);
  }

  // =========================================================================
  // 3. CONSOLIDAÇÃO POR TIPO DE EMENDA (RP6 Individual, RP7 Bancada, RP8 Comissão)
  // =========================================================================
  if (variavel === "TIPO_EMENDA") {
    const mapaRp = new Map<string, {
      titulo: string;
      chave: string;
      autores: SenadorPtEmendas[];
      dotacaoTotal: number;
      valorEmpenhado: number;
      valorPago: number;
      saldoAPagar: number;
      qtdIndicacoes: number;
      destinosItens: DestinoEmendaItem[];
    }>();

    senadoresFiltrados.forEach(p => {
      const rp = (p.tipoEmenda || "").toUpperCase().trim();
      let chave = "RP6";
      let titulo = "Emendas Individuais (RP 6)";
      if (rp === "RP7" || (p.tipoAutor || "").toUpperCase() === "BANCADA") {
        chave = "RP7";
        titulo = "Emendas de Bancada Estadual (RP 7)";
      } else if (rp === "RP8" || (p.tipoAutor || "").toUpperCase() === "COMISSAO") {
        chave = "RP8";
        titulo = "Emendas de Comissão (RP 8)";
      }

      if (!mapaRp.has(chave)) {
        mapaRp.set(chave, {
          titulo,
          chave,
          autores: [],
          dotacaoTotal: 0,
          valorEmpenhado: 0,
          valorPago: 0,
          saldoAPagar: 0,
          qtdIndicacoes: 0,
          destinosItens: []
        });
      }

      const g = mapaRp.get(chave)!;
      g.autores.push(p);
      g.dotacaoTotal += Number(p.dotacaoTotal || 0);
      g.valorEmpenhado += Number(p.valorEmpenhado || 0);
      g.valorPago += Number(p.valorPago || 0);
      g.saldoAPagar += Number(p.saldoAPagar || 0);
      g.qtdIndicacoes += Number(p.quantidadeEmendas || p.destinos?.length || 1);
      if (p.destinos && p.destinos.length > 0) {
        g.destinosItens.push(...p.destinos);
      }
    });

    return Array.from(mapaRp.values()).map(g => {
      const pctEmp = g.dotacaoTotal > 0 ? (g.valorEmpenhado / g.dotacaoTotal) * 100 : 0;
      const pctPago = g.dotacaoTotal > 0 ? (g.valorPago / g.dotacaoTotal) * 100 : 0;
      const chave = `rp_${g.chave}`;
      return {
        id: chave,
        chave,
        titulo: g.titulo,
        subtitulo: `${g.autores.length} autores / parlamentares`,
        tipo: "TIPO_EMENDA" as const,
        autores: g.autores.map(a => ({
          nome: a.nomeParlamentar || a.nomeCompleto || "Parlamentar",
          uf: a.uf || "",
          foto: a.foto,
          codigoAutorOrcamento: a.codigoAutorOrcamento || a.codigoParlamentar,
          partido: a.partido,
          casa: a.casa || "SENADO"
        })),
        qtdIndicacoes: g.qtdIndicacoes,
        dotacaoTotal: g.dotacaoTotal,
        valorEmpenhado: g.valorEmpenhado,
        valorPago: g.valorPago,
        percentualEmpenhado: pctEmp,
        percentualPago: pctPago,
        saldoAPagar: g.saldoAPagar,
        destinosItens: g.destinosItens
      };
    }).sort((a, b) => b.dotacaoTotal - a.dotacaoTotal);
  }

  // =========================================================================
  // 4. CONSOLIDAÇÃO POR TIPO DE AUTOR (Deputados, Senadores, Bancada, Comissão)
  // =========================================================================
  if (variavel === "TIPO_AUTOR") {
    const mapaTipos = new Map<string, {
      titulo: string;
      chave: string;
      autores: SenadorPtEmendas[];
      dotacaoTotal: number;
      valorEmpenhado: number;
      valorPago: number;
      saldoAPagar: number;
      qtdIndicacoes: number;
      destinosItens: DestinoEmendaItem[];
    }>();

    senadoresFiltrados.forEach(p => {
      const tipoRaw = (p.tipoAutor || "").toUpperCase();
      const nome = (p.nomeParlamentar || "").toUpperCase();
      const cod = (p.codigoParlamentar || "").toUpperCase();
      const rp = (p.tipoEmenda || "").toUpperCase();
      const casa = (p.casa || "").toUpperCase();

      let chave = "DEPUTADO";
      let titulo = "Deputados Federais";

      if (tipoRaw === "COMISSAO" || rp === "RP8" || cod.startsWith("COM_") || nome.startsWith("COMISSÃO")) {
        chave = "COMISSAO";
        titulo = "Comissões Permanentes";
      } else if (tipoRaw === "BANCADA" || rp === "RP7" || cod.startsWith("BANC_") || nome.startsWith("BANCADA")) {
        chave = "BANCADA";
        titulo = "Bancadas Estaduais";
      } else if (casa === "SENADO" || tipoRaw === "SENADOR") {
        chave = "SENADOR";
        titulo = "Senadores da República";
      }

      if (!mapaTipos.has(chave)) {
        mapaTipos.set(chave, {
          titulo,
          chave,
          autores: [],
          dotacaoTotal: 0,
          valorEmpenhado: 0,
          valorPago: 0,
          saldoAPagar: 0,
          qtdIndicacoes: 0,
          destinosItens: []
        });
      }

      const g = mapaTipos.get(chave)!;
      g.autores.push(p);
      g.dotacaoTotal += Number(p.dotacaoTotal || 0);
      g.valorEmpenhado += Number(p.valorEmpenhado || 0);
      g.valorPago += Number(p.valorPago || 0);
      g.saldoAPagar += Number(p.saldoAPagar || 0);
      g.qtdIndicacoes += Number(p.quantidadeEmendas || p.destinos?.length || 1);
      if (p.destinos && p.destinos.length > 0) {
        g.destinosItens.push(...p.destinos);
      }
    });

    return Array.from(mapaTipos.values()).map(g => {
      const pctEmp = g.dotacaoTotal > 0 ? (g.valorEmpenhado / g.dotacaoTotal) * 100 : 0;
      const pctPago = g.dotacaoTotal > 0 ? (g.valorPago / g.dotacaoTotal) * 100 : 0;
      const chave = `tipo_autor_${g.chave}`;
      return {
        id: chave,
        chave,
        titulo: g.titulo,
        subtitulo: `${g.autores.length} registros`,
        tipo: "TIPO_AUTOR" as const,
        autores: g.autores.map(a => ({
          nome: a.nomeParlamentar || a.nomeCompleto || "Parlamentar",
          uf: a.uf || "",
          foto: a.foto,
          codigoAutorOrcamento: a.codigoAutorOrcamento || a.codigoParlamentar,
          partido: a.partido,
          casa: a.casa || "SENADO"
        })),
        qtdIndicacoes: g.qtdIndicacoes,
        dotacaoTotal: g.dotacaoTotal,
        valorEmpenhado: g.valorEmpenhado,
        valorPago: g.valorPago,
        percentualEmpenhado: pctEmp,
        percentualPago: pctPago,
        saldoAPagar: g.saldoAPagar,
        destinosItens: g.destinosItens
      };
    }).sort((a, b) => b.dotacaoTotal - a.dotacaoTotal);
  }

  // =========================================================================
  // 5. CONSOLIDAÇÃO POR AUTOR, ÓRGÃO OU POR AÇÃO
  // =========================================================================
  if (variavel === "AUTOR") {
    return consolidarEmendasPorDestino(
      senadoresFiltrados,
      "PARLAMENTAR",
      "TODOS",
      buscaTextual
    );
  }

  if (variavel === "ORGAO" || variavel === "ACAO") {
    return consolidarEmendasPorDestino(
      senadoresFiltrados,
      variavel === "ORGAO" ? "ORGAO" : "ACAO",
      "TODOS",
      buscaTextual
    );
  }

  if (variavel === "MUNICIPIO") {
    return consolidarEmendasPorDestino(
      senadoresFiltrados,
      "MUNICIPIO",
      "TODOS",
      buscaTextual
    );
  }

  return [];
}

