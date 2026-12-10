/**
 * Utilitários para captura e formatação da data e hora oficial de Brasília (America/Sao_Paulo)
 */

const FUSO_BRASILIA = "America/Sao_Paulo";

const MESES_NOMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
];

/**
 * Obtém as partes de data e hora de uma data ou timestamp no fuso de Brasília
 */
export function obterPartesDataHoraBrasilia(data: Date | number | string = new Date()): {
  dia: string;
  mes: string;
  mesNome: string;
  ano: string;
  hora: string;
  minuto: string;
  segundo: string;
} {
  const d = data instanceof Date ? data : new Date(data);
  const dataValida = !isNaN(d.getTime()) ? d : new Date();

  try {
    const formatador = new Intl.DateTimeFormat("pt-BR", {
      timeZone: FUSO_BRASILIA,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });

    const partes = formatador.formatToParts(dataValida);
    const get = (type: string) => partes.find(p => p.type === type)?.value || "";

    const dia = get("day").padStart(2, "0");
    const mes = get("month").padStart(2, "0");
    const mesNum = parseInt(mes, 10) - 1;
    const mesNome = MESES_NOMES[mesNum] || mes;
    const ano = get("year");
    const hora = get("hour").padStart(2, "0");
    const minuto = get("minute").padStart(2, "0");
    const segundo = get("second").padStart(2, "0");

    return { dia, mes, mesNome, ano, hora, minuto, segundo };
  } catch (e) {
    // Fallback caso o ambiente não suporte Intl timeZone
    const dia = String(dataValida.getDate()).padStart(2, "0");
    const mesNum = dataValida.getMonth();
    const mes = String(mesNum + 1).padStart(2, "0");
    const mesNome = MESES_NOMES[mesNum] || mes;
    const ano = String(dataValida.getFullYear());
    const hora = String(dataValida.getHours()).padStart(2, "0");
    const minuto = String(dataValida.getMinutes()).padStart(2, "0");
    const segundo = String(dataValida.getSeconds()).padStart(2, "0");
    return { dia, mes, mesNome, ano, hora, minuto, segundo };
  }
}

/**
 * Retorna a data e hora oficial de Brasília formatada no padrão DD/MM/AAAA às HH:MM
 * Exemplo: "10/09/2026 às 15:44"
 */
export function obterDataHoraLocalFormatada(data: Date = new Date()): string {
  const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(data);
  return `${dia}/${mes}/${ano} às ${hora}:${minuto}`;
}

/**
 * Normaliza qualquer data/hora recebida para o formato DD/MM/AAAA às HH:MM no fuso de Brasília
 */
export function formatarDataHoraDDMMAAAA(dataHora?: string | Date): string {
  if (!dataHora) {
    return obterDataHoraLocalFormatada();
  }

  if (dataHora instanceof Date) {
    return obterDataHoraLocalFormatada(dataHora);
  }

  const str = String(dataHora).trim();

  // Caso ISO string: "2026-09-06T19:04:08Z" ou timestamp numérico
  if (str.includes("T") || str.endsWith("Z") || /^\d{4}-\d{2}-\d{2}/.test(str) || /^\d+$/.test(str)) {
    const d = new Date(str.includes("T") || str.endsWith("Z") ? str : (isNaN(Number(str)) ? str : Number(str)));
    if (!isNaN(d.getTime())) {
      const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(d);
      return `${dia}/${mes}/${ano} às ${hora}:${minuto}`;
    }
  }

  // Caso já seja DD/MM/AAAA às HH:MM ou DD/MM/AAAA HH:MM
  const matchBr = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*(?:às|-)?\s*(\d{1,2})[:h](\d{1,2}))?/i);
  if (matchBr) {
    const dia = matchBr[1].padStart(2, "0");
    const mes = matchBr[2].padStart(2, "0");
    const ano = matchBr[3];
    const hora = matchBr[4] ? matchBr[4].padStart(2, "0") : "";
    const min = matchBr[5] ? matchBr[5].padStart(2, "0") : "";
    return hora && min ? `${dia}/${mes}/${ano} às ${hora}:${min}` : `${dia}/${mes}/${ano}`;
  }

  // Caso venha por extenso: "02 de setembro de 2026 - 18 h 18"
  const regexExtenso = /^(\d{1,2})\s+de\s+([a-zA-ZçÇãÃõÕáÁéÉíÍóÓúÚ]+)\s+de\s+(\d{4})(?:\s*-\s*(\d{1,2})\s*h\s*(\d{1,2}))?/;
  const matchExt = str.match(regexExtenso);
  if (matchExt) {
    const dia = matchExt[1].padStart(2, "0");
    const mesIndex = MESES_NOMES.indexOf(matchExt[2].toLowerCase());
    const mesNum = mesIndex >= 0 ? String(mesIndex + 1).padStart(2, "0") : "01";
    const ano = matchExt[3];
    const hora = matchExt[4] ? matchExt[4].padStart(2, "0") : "";
    const min = matchExt[5] ? matchExt[5].padStart(2, "0") : "";
    return hora && min ? `${dia}/${mesNum}/${ano} às ${hora}:${min}` : `${dia}/${mesNum}/${ano}`;
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(d);
    return `${dia}/${mes}/${ano} às ${hora}:${minuto}`;
  }

  return str;
}

/**
 * Retorna a hora oficial de Brasília no formato resumido "HH:MM"
 */
export function obterHoraLocalResumida(data: Date = new Date()): string {
  const { hora, minuto } = obterPartesDataHoraBrasilia(data);
  return `${hora}:${minuto}`;
}

/**
 * Formata a dataHoraConsulta para exibição em duas linhas (data e horário exato no formato "18h18m")
 * Sempre calculada no FUSO DE BRASÍLIA (America/Sao_Paulo).
 */
export function formatarDataHoraExibicao(dataHoraConsulta?: string): { data: string; hora: string } | null {
  if (!dataHoraConsulta) {
    const { dia, mesNome, ano, hora, minuto } = obterPartesDataHoraBrasilia(new Date());
    return {
      data: `${dia} de ${mesNome} de ${ano}`,
      hora: `${hora}h${minuto}m`
    };
  }

  const str = String(dataHoraConsulta).trim();

  // Caso venha ISO string, timestamp ou formato ISO 8601 (ex: "2026-09-10T14:44:38Z")
  if (str.includes("T") || str.endsWith("Z") || /^\d{4}-\d{2}-\d{2}/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const { dia, mesNome, ano, hora, minuto } = obterPartesDataHoraBrasilia(d);
      return {
        data: `${dia} de ${mesNome} de ${ano}`,
        hora: `${hora}h${minuto}m`
      };
    }
  }

  // Caso venha no formato brasileiro DD/MM/YYYY HH:MM:SS ou DD/MM/YYYY HH:MM
  const regexBr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/;
  const matchBr = str.match(regexBr);
  if (matchBr) {
    const dia = matchBr[1].padStart(2, "0");
    const mesNum = parseInt(matchBr[2], 10) - 1;
    const mesNome = MESES_NOMES[mesNum] || matchBr[2];
    const ano = matchBr[3];
    const hora = matchBr[4] ? matchBr[4].padStart(2, "0") : "";
    const minuto = matchBr[5] ? matchBr[5].padStart(2, "0") : "";
    return {
      data: `${dia} de ${mesNome} de ${ano}`,
      hora: hora && minuto ? `${hora}h${minuto}m` : ""
    };
  }

  // Caso venha no padrão "02 de setembro de 2026 - 18 h 18" ou com traço
  const regexExtenso = /^(\d{1,2})\s+de\s+([a-zA-ZçÇãÃõÕáÁéÉíÍóÓúÚ]+)\s+de\s+(\d{4})(?:\s*-\s*(\d{1,2})\s*h\s*(\d{1,2}))?/;
  const matchExt = str.match(regexExtenso);
  if (matchExt) {
    const dia = matchExt[1].padStart(2, "0");
    const mesNome = matchExt[2];
    const ano = matchExt[3];
    const hora = matchExt[4] ? matchExt[4].padStart(2, "0") : "00";
    const minuto = matchExt[5] ? matchExt[5].padStart(2, "0") : "00";
    return {
      data: `${dia} de ${mesNome} de ${ano}`,
      hora: `${hora}h${minuto}m`
    };
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const { dia, mesNome, ano, hora, minuto } = obterPartesDataHoraBrasilia(d);
    return {
      data: `${dia} de ${mesNome} de ${ano}`,
      hora: `${hora}h${minuto}m`
    };
  }

  return {
    data: str,
    hora: ""
  };
}

/**
 * Retorna as partes de data e hora para exibição, permitindo renderizar "às" sem negrito.
 * Exemplo de retorno: { data: "09/09/2026", hora: "10:49" }
 */
export function formatarDataHoraPartes(dataHora?: string | Date): { data: string; hora: string } {
  const str = formatarDataHoraDDMMAAAA(dataHora);
  if (!str) return { data: "", hora: "" };
  if (str.includes(" às ")) {
    const [data, hora] = str.split(" às ");
    return { data: data.trim(), hora: (hora || "").trim() };
  }
  return { data: str.trim(), hora: "" };
}

/**
 * Formata data e hora para as observações do grid de notas da tabela no padrão:
 * [data; DD/MM/AAAA], às [hora; HHhMM]
 * Exemplo: { data: "24/09/2026", hora: "12h25", textoFormatado: "24/09/2026, às 12h25" }
 */
export function formatarDataHoraObservacao(dataInput?: string | Date | number | null): {
  data: string;
  hora: string;
  textoFormatado: string;
} {
  const agora = new Date();
  if (!dataInput) {
    const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(agora);
    return {
      data: `${dia}/${mes}/${ano}`,
      hora: `${hora}h${minuto}`,
      textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${minuto}`
    };
  }

  if (dataInput instanceof Date) {
    const d = isNaN(dataInput.getTime()) ? agora : dataInput;
    const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(d);
    return {
      data: `${dia}/${mes}/${ano}`,
      hora: `${hora}h${minuto}`,
      textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${minuto}`
    };
  }

  if (typeof dataInput === "number") {
    const d = new Date(dataInput);
    const dataValida = isNaN(d.getTime()) ? agora : d;
    const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(dataValida);
    return {
      data: `${dia}/${mes}/${ano}`,
      hora: `${hora}h${minuto}`,
      textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${minuto}`
    };
  }

  const str = String(dataInput).trim();

  // Verifica se já tem padrão DD/MM/AAAA com hora HH:MM ou HHhMM
  const matchBr = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*(?:,|às|-)?\s*(\d{1,2})[:hH](\d{1,2}))?/);
  if (matchBr) {
    const dia = matchBr[1].padStart(2, "0");
    const mes = matchBr[2].padStart(2, "0");
    const ano = matchBr[3];
    const hora = (matchBr[4] || "12").padStart(2, "0");
    const min = (matchBr[5] || "00").padStart(2, "0");
    return {
      data: `${dia}/${mes}/${ano}`,
      hora: `${hora}h${min}`,
      textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${min}`
    };
  }

  // Verifica padrão de texto extenso: "24 de setembro de 2026 - 12 h 25"
  const matchExtenso = str.match(/^(\d{1,2})\s+de\s+([a-zA-ZçÇãÃ]+)\s+de\s+(\d{4})(?:\s*[-–]\s*(\d{1,2})\s*h\s*(\d{1,2}))?/i);
  if (matchExtenso) {
    const dia = matchExtenso[1].padStart(2, "0");
    const mesNome = matchExtenso[2].toLowerCase();
    const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    const idxMes = meses.indexOf(mesNome);
    const mes = (idxMes >= 0 ? idxMes + 1 : 1).toString().padStart(2, "0");
    const ano = matchExtenso[3];
    const hora = (matchExtenso[4] || "12").padStart(2, "0");
    const min = (matchExtenso[5] || "00").padStart(2, "0");
    return {
      data: `${dia}/${mes}/${ano}`,
      hora: `${hora}h${min}`,
      textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${min}`
    };
  }

  const d = new Date(str);
  const dataValida = !isNaN(d.getTime()) ? d : agora;
  const { dia, mes, ano, hora, minuto } = obterPartesDataHoraBrasilia(dataValida);
  return {
    data: `${dia}/${mes}/${ano}`,
    hora: `${hora}h${minuto}`,
    textoFormatado: `${dia}/${mes}/${ano}, às ${hora}h${minuto}`
  };
}

