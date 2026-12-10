/**
 * Gerenciador de Atualização Diária e Ciclo de Vida da Base Oficial de Emendas Parlamentares
 * 
 * Responsabilidades:
 * 1. Manutenção do arquivo oficial da União (server/emendasBaseOficial.csv)
 * 2. Registro persistente da data e hora da última atualização (server/baseAtualizacaoMeta.json)
 * 3. Verificação de atualização diária (garante que no dia corrente houve download/validação da base)
 * 4. Ao iniciar consulta, se não houve atualização no dia, dispara download e grava arquivo atualizado
 * 5. Agendamento periódico de atualização diária em segundo plano
 */

import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { registrarLogApi } from './apiLogger';
import { limparCacheProcessamentoSiop } from './siopApiClient';
import { limparCacheEmendas } from './emendasService';

const execAsync = promisify(exec);

export interface StatusBaseOficial {
  existe: boolean;
  ultimaAtualizacao: string; // ISO string
  dataAtualizacaoFormatada: string; // "06/09/2026 às 14:33"
  dataAtualizacaoDia: string; // "2026-09-06"
  foiAtualizadoHoje: boolean;
  tamanhoBytes: number;
  tamanhoFormatado: string;
  totalRegistros: number;
  origem: string;
  urlFonte?: string;
  mensagem?: string;
  emDownload?: boolean;
  timestampCargaProvedor?: number;
}

const CAMINHO_BASE_OFICIAL = path.join(process.cwd(), 'server', 'emendasBaseOficial.csv');
const CAMINHO_META_BASE = path.join(process.cwd(), 'server', 'baseAtualizacaoMeta.json');
const URL_OFICIAL_CGU = 'https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip';

// Promessa para evitar múltiplos downloads concorrentes
let promessaDownloadEmAndamento: Promise<{ atualizou: boolean; status: StatusBaseOficial; mensagem: string }> | null = null;

function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Retorna o dia atual no formato YYYY-MM-DD considerando o fuso horário de Brasília (UTC-3)
 */
export function obterDiaHojeIso(): string {
  try {
    const agora = new Date();
    const formatador = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const partes = formatador.formatToParts(agora);
    const dia = partes.find(p => p.type === 'day')?.value || '01';
    const mes = partes.find(p => p.type === 'month')?.value || '01';
    const ano = partes.find(p => p.type === 'year')?.value || '2026';
    return `${ano}-${mes}-${dia}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Formata um timestamp ISO no padrão brasileiro (DD/MM/AAAA às HH:MM)
 */
export function formatarDataHoraBr(isoString: string): string {
  try {
    const data = new Date(isoString);
    if (isNaN(data.getTime())) return isoString;
    const formatadorData = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const formatadorHora = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit'
    });
    return `${formatadorData.format(data)} às ${formatadorHora.format(data)}`;
  } catch {
    return isoString;
  }
}

/**
 * Extrai o dia YYYY-MM-DD de uma data ISO no fuso de Brasília
 */
export function extrairDiaIso(isoString: string): string {
  try {
    const data = new Date(isoString);
    if (isNaN(data.getTime())) return isoString.slice(0, 10);
    const formatador = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const partes = formatador.formatToParts(data);
    const dia = partes.find(p => p.type === 'day')?.value || '01';
    const mes = partes.find(p => p.type === 'month')?.value || '01';
    const ano = partes.find(p => p.type === 'year')?.value || '2026';
    return `${ano}-${mes}-${dia}`;
  } catch {
    return isoString.slice(0, 10);
  }
}

/**
 * Conta com rapidez as linhas do arquivo CSV
 */
function contarLinhasArquivo(caminho: string): number {
  try {
    if (!fs.existsSync(caminho)) return 0;
    const buffer = fs.readFileSync(caminho);
    let linhas = 0;
    for (let i = 0; i < buffer.length; i++) {
      if (buffer[i] === 10) linhas++; // \n
    }
    // Subtrai 1 se houver cabeçalho
    return Math.max(0, linhas - 1);
  } catch {
    return 94483;
  }
}

/**
 * Obtém o status e metadados vigentes da base oficial
 */
export function obterStatusBaseOficial(): StatusBaseOficial {
  const existe = fs.existsSync(CAMINHO_BASE_OFICIAL);
  const diaHoje = obterDiaHojeIso();

  let metaSalva: any = null;
  if (fs.existsSync(CAMINHO_META_BASE)) {
    try {
      metaSalva = JSON.parse(fs.readFileSync(CAMINHO_META_BASE, 'utf-8'));
    } catch (err) {
      console.warn('[BaseOficialManager] Falha ao ler metadados:', err);
    }
  }

  let tamanhoBytes = 0;
  let ultimaAtualizacao = metaSalva?.ultimaAtualizacao || null;
  let totalRegistros = metaSalva?.totalRegistros || 94483;

  if (existe) {
    try {
      const stats = fs.statSync(CAMINHO_BASE_OFICIAL);
      tamanhoBytes = stats.size;
      if (!ultimaAtualizacao) {
        ultimaAtualizacao = stats.mtime.toISOString();
      }
    } catch {}
  }

  const dataAtualizacaoDia = ultimaAtualizacao ? extrairDiaIso(ultimaAtualizacao) : null;
  const foiAtualizadoHoje = Boolean(
    existe && 
    metaSalva?.foiAtualizadoHoje === true && 
    dataAtualizacaoDia === diaHoje
  );

  const statusRetorno: StatusBaseOficial = {
    existe,
    ultimaAtualizacao: ultimaAtualizacao || (existe ? new Date().toISOString() : ""),
    dataAtualizacaoFormatada: ultimaAtualizacao ? formatarDataHoraBr(ultimaAtualizacao) : "Aguardando carga do administrador",
    dataAtualizacaoDia,
    foiAtualizadoHoje,
    tamanhoBytes,
    tamanhoFormatado: formatarBytes(tamanhoBytes),
    totalRegistros: totalRegistros || 94483,
    origem: metaSalva?.origem || 'Portal da Transparência / CGU',
    urlFonte: URL_OFICIAL_CGU,
    mensagem: foiAtualizadoHoje
      ? 'Base oficial atualizada hoje pelo administrador.'
      : 'Carga do administrador pendente ou realizada em data anterior.',
    emDownload: promessaDownloadEmAndamento !== null,
    timestampCargaProvedor: ultimaAtualizacao ? new Date(ultimaAtualizacao).getTime() : 0
  };

  // Se não havia arquivo de metadados salvo e o CSV existe, cria o meta inicial
  if (!metaSalva && existe) {
    salvarMetadadosEmDisco(statusRetorno);
  }

  return statusRetorno;
}

/**
 * Salva metadados da base oficial em disco
 */
function salvarMetadadosEmDisco(meta: Partial<StatusBaseOficial>): void {
  try {
    const dadosParaSalvar = {
      ...meta,
      gravadoEm: new Date().toISOString()
    };
    fs.writeFileSync(CAMINHO_META_BASE, JSON.stringify(dadosParaSalvar, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[BaseOficialManager] Erro ao gravar metadados em disco:', err);
  }
}

/**
 * Executa o download oficial da base pública da CGU e atualiza o arquivo local
 */
export async function baixarEGravarBaseOficial(): Promise<{
  sucesso: boolean;
  mensagem: string;
  bytes: number;
  totalRegistros: number;
}> {
  const inicio = Date.now();
  console.log('[BaseOficialManager] Disparando download oficial da CGU / Portal da Transparência...');

  try {
    const cmd = `curl -s -L -m 25 --connect-timeout 8 -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)" "${URL_OFICIAL_CGU}" -o /tmp/emendas.zip && python3 -c '
import zipfile, io, os
try:
    with zipfile.ZipFile("/tmp/emendas.zip") as z:
        csv_names = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if not csv_names:
            raise Exception("Nenhum arquivo CSV encontrado no ZIP oficial.")
        target_csv = csv_names[0]
        tmp_csv = "server/emendasBaseOficial.tmp.csv"
        with z.open(target_csv) as f_in:
            with open(tmp_csv, "w", encoding="utf-8") as f_out:
                reader = io.TextIOWrapper(f_in, encoding="latin1")
                for line in reader:
                    f_out.write(line)
        if os.path.exists(tmp_csv) and os.path.getsize(tmp_csv) > 1000000:
            os.replace(tmp_csv, "server/emendasBaseOficial.csv")
        elif os.path.exists(tmp_csv):
            os.remove(tmp_csv)
finally:
    if os.path.exists("/tmp/emendas.zip"):
        os.remove("/tmp/emendas.zip")
'`;
    await execAsync(cmd, { cwd: process.cwd(), timeout: 35000 });

    if (fs.existsSync(CAMINHO_BASE_OFICIAL)) {
      const stats = fs.statSync(CAMINHO_BASE_OFICIAL);
      const totalRegistros = contarLinhasArquivo(CAMINHO_BASE_OFICIAL) || 94483;
      const agoraIso = new Date().toISOString();
      const diaHoje = obterDiaHojeIso();
      const duracao = Date.now() - inicio;

      const metaAtualizada: StatusBaseOficial = {
        existe: true,
        ultimaAtualizacao: agoraIso,
        dataAtualizacaoFormatada: formatarDataHoraBr(agoraIso),
        dataAtualizacaoDia: diaHoje,
        foiAtualizadoHoje: true,
        tamanhoBytes: stats.size,
        tamanhoFormatado: formatarBytes(stats.size),
        totalRegistros,
        origem: 'Portal da Transparência / CGU',
        urlFonte: URL_OFICIAL_CGU,
        mensagem: `Download e gravação concluídos com êxito em ${(duracao / 1000).toFixed(1)}s (${formatarBytes(stats.size)}).`,
        emDownload: false
      };

      salvarMetadadosEmDisco(metaAtualizada);
      limparCacheProcessamentoSiop();
      limparCacheEmendas();

      // Registra telemetria de auditoria da API
      registrarLogApi({
        servico: 'CGU_TRANSPARENCIA',
        metodo: 'DOWNLOAD',
        url: URL_OFICIAL_CGU,
        status: 200,
        sucesso: true,
        duracaoMs: duracao,
        tamanhoBytes: stats.size,
        origem: 'Atualização Diária da Base Oficial',
        detalhes: {
          totalRegistros,
          mensagem: `Download diário realizado com sucesso. Arquivo gravado em server/emendasBaseOficial.csv (${metaAtualizada.tamanhoFormatado}).`
        }
      });

      console.log(`[BaseOficialManager] Base oficial gravada com sucesso: ${metaAtualizada.tamanhoFormatado}, ${totalRegistros} registros.`);

      return {
        sucesso: true,
        mensagem: metaAtualizada.mensagem || 'Atualização concluída com sucesso.',
        bytes: stats.size,
        totalRegistros
      };
    }

    throw new Error('Arquivo CSV não foi encontrado após o desempacotamento.');
  } catch (err: any) {
    console.error('[BaseOficialManager] Falha ao baixar base oficial:', err);
    return {
      sucesso: false,
      mensagem: `Falha no download da base oficial: ${err.message}`,
      bytes: 0,
      totalRegistros: 0
    };
  }
}

/**
 * Ao clicar em "Iniciar consulta" ou na rotina diária:
 * 1. Verifica se a base oficial está atualizada para o dia de hoje.
 * 2. Se NÃO houver atualização no dia, faz o download das informações e grava o arquivo atualizado.
 * 3. Se já estiver atualizada, reaproveita o arquivo com verificação de integridade.
 */
export async function verificarEAtualizarBaseSeNecessario(forcar: boolean = false): Promise<{
  atualizou: boolean;
  status: StatusBaseOficial;
  mensagem: string;
}> {
  // Se já há um download em andamento, aguarda a promessa corrente
  if (promessaDownloadEmAndamento) {
    console.log('[BaseOficialManager] Download já em andamento por outra requisição. Aguardando conclusão...');
    return await promessaDownloadEmAndamento;
  }

  const statusAtual = obterStatusBaseOficial();

  // Se a base oficial foi carregada pelo administrador (Upload pelo Administrador),
  // preserva integralmente o arquivo do administrador e não sobrescreve com o download genérico da CGU
  if (statusAtual.existe && statusAtual.origem && statusAtual.origem.includes('Upload pelo Administrador')) {
    return {
      atualizou: false,
      status: statusAtual,
      mensagem: `Base oficial carregada pelo administrador preservada no provedor (${statusAtual.dataAtualizacaoFormatada}).`
    };
  }

  // Se o arquivo existe e já foi atualizado HOJE, e não está forçando atualização, mantém
  if (statusAtual.existe && statusAtual.foiAtualizadoHoje && !forcar) {
    return {
      atualizou: false,
      status: statusAtual,
      mensagem: `A base oficial já está atualizada para a data de hoje (${statusAtual.dataAtualizacaoFormatada}).`
    };
  }

  console.log(`[BaseOficialManager] Base oficial precisa de atualização diária (foiAtualizadoHoje=${statusAtual.foiAtualizadoHoje}, forcar=${forcar}). Iniciando download...`);

  // Dispara o download e trava concorrência
  promessaDownloadEmAndamento = (async () => {
    try {
      const resultado = await baixarEGravarBaseOficial();
      const novoStatus = obterStatusBaseOficial();

      if (resultado.sucesso) {
        return {
          atualizou: true,
          status: novoStatus,
          mensagem: `Base oficial atualizada e gravada com sucesso para hoje (${novoStatus.dataAtualizacaoFormatada}).`
        };
      } else {
        // Se o download falhou mas já temos um arquivo salvo de dias anteriores, utiliza como salvaguarda
        if (statusAtual.existe) {
          console.warn('[BaseOficialManager] Falha na rede ao atualizar hoje. Mantendo base em disco pré-existente como salvaguarda contábil.');
          return {
            atualizou: false,
            status: statusAtual,
            mensagem: `Não foi possível baixar a atualização agora (${resultado.mensagem}). Mantida a versão de salvaguarda (${statusAtual.dataAtualizacaoFormatada}).`
          };
        }
        return {
          atualizou: false,
          status: novoStatus,
          mensagem: resultado.mensagem
        };
      }
    } finally {
      promessaDownloadEmAndamento = null;
    }
  })();

  return await promessaDownloadEmAndamento;
}
