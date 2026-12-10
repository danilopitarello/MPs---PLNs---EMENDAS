/**
 * Gerenciador e Definição das Etapas do Ciclo de Vida das Consultas Orçamentárias
 * 
 * Estrutura em 4 Etapas com Marcadores Visuais:
 * 1. Obtenção da Base de Dados (Download e upload se desatualizado OU leitura do arquivo local se atualizado)
 * 2. Filtragem e Agrupamento dos Dados
 * 3. Auditoria de Consistência e Conciliação Contábil
 * 4. Apresentação das Informações na Tela
 */

export type MarcadorEtapaConsulta = 
  | 'ETAPA_1_OBTENCAO_BASE'
  | 'ETAPA_2_FILTRAGEM_DADOS'
  | 'ETAPA_3_AUDITORIA_INTEGRIDADE'
  | 'ETAPA_4_APRESENTACAO_TELA';

export interface ConfiguracaoMensagemEtapa {
  marcador: MarcadorEtapaConsulta;
  numeroEtapa: number;
  totalEtapas: number;
  rotuloEtapa: string;
  rotuloCurto: string;
  titulo: string;
  mensagem: string;
  detalhe: string;
  progresso: number; // 0 a 100
  etapaAnimacao: "girando" | "desacelerando" | "concluido";
}

import { formatarMensagemBaseLocalAtualizada } from "./periodoAtualizacaoUtils";

export interface OpcoesEtapaConsulta {
  baseDesatualizada?: boolean;
  atualizadaHoje?: boolean;
  motivoDownload?: string;
  anoExercicio?: number;
  timestampCargaProvedor?: number | null;
}

export const LISTA_ETAPAS_PADRAO: Array<{
  marcador: MarcadorEtapaConsulta;
  numero: number;
  nome: string;
}> = [
  { marcador: 'ETAPA_1_OBTENCAO_BASE', numero: 1, nome: 'Obtenção' },
  { marcador: 'ETAPA_2_FILTRAGEM_DADOS', numero: 2, nome: 'Filtragem' },
  { marcador: 'ETAPA_3_AUDITORIA_INTEGRIDADE', numero: 3, nome: 'Análise' },
  { marcador: 'ETAPA_4_APRESENTACAO_TELA', numero: 4, nome: 'Apresentação' },
];

export function obterConfiguracaoEtapaConsulta(
  modulo: 'EMENDAS' | 'MPS',
  marcador: MarcadorEtapaConsulta,
  opcoes?: OpcoesEtapaConsulta
): ConfiguracaoMensagemEtapa {
  const baseDesatualizada = opcoes?.baseDesatualizada ?? false;
  const atualizadaHoje = opcoes?.atualizadaHoje ?? false;
  const ano = opcoes?.anoExercicio ?? 2026;

  if (modulo === 'EMENDAS') {
    switch (marcador) {
      case 'ETAPA_1_OBTENCAO_BASE':
        if (atualizadaHoje) {
          return {
            marcador,
            numeroEtapa: 1,
            totalEtapas: 4,
            rotuloEtapa: 'Etapa 1 de 4 • Base Local Atualizada',
            rotuloCurto: '1. Obtenção',
            titulo: 'Base Local Atualizada',
            mensagem: `${formatarMensagemBaseLocalAtualizada(opcoes?.timestampCargaProvedor)} Carregando registros da União...`,
            detalhe: '',
            progresso: 25,
            etapaAnimacao: 'girando'
          };
        } else {
          return {
            marcador,
            numeroEtapa: 1,
            totalEtapas: 4,
            rotuloEtapa: 'Etapa 1 de 4 • Atualização da Base Oficial',
            rotuloCurto: '1. Obtenção',
            titulo: 'Atualização da Base Oficial',
            mensagem: 'Base oficial desatualizada. Baixando e atualizando dados da União...',
            detalhe: '',
            progresso: 25,
            etapaAnimacao: 'girando'
          };
        }

      case 'ETAPA_2_FILTRAGEM_DADOS':
        return {
          marcador,
          numeroEtapa: 2,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 2 de 4 • Filtragem e Agrupamento',
          rotuloCurto: '2. Filtragem',
          titulo: 'Processamento Orçamentário',
          mensagem: 'Filtrando e agrupando emendas por categorias orçamentárias...',
          detalhe: '',
          progresso: 55,
          etapaAnimacao: 'girando'
        };

      case 'ETAPA_3_AUDITORIA_INTEGRIDADE':
        return {
          marcador,
          numeroEtapa: 3,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 3 de 4 • Análise de Consistência',
          rotuloCurto: '3. Análise',
          titulo: 'Análise de Consistência',
          mensagem: 'Checando integridade e consistência das informações...',
          detalhe: '',
          progresso: 82,
          etapaAnimacao: 'desacelerando'
        };

      case 'ETAPA_4_APRESENTACAO_TELA':
      default:
        return {
          marcador,
          numeroEtapa: 4,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 4 de 4 • Apresentação na Tela',
          rotuloCurto: '4. Concluído',
          titulo: 'Consulta Concluída',
          mensagem: 'Consulta atualizada com sucesso!',
          detalhe: '',
          progresso: 100,
          etapaAnimacao: 'concluido'
        };
    }
  } else {
    // Módulo: MPS
    switch (marcador) {
      case 'ETAPA_1_OBTENCAO_BASE':
        if (atualizadaHoje) {
          return {
            marcador,
            numeroEtapa: 1,
            totalEtapas: 4,
            rotuloEtapa: 'Etapa 1 de 4 • Base Local Atualizada',
            rotuloCurto: '1. Obtenção',
            titulo: 'Base Local Atualizada',
            mensagem: `${formatarMensagemBaseLocalAtualizada(opcoes?.timestampCargaProvedor)} Carregando registros de MPs...`,
            detalhe: '',
            progresso: 25,
            etapaAnimacao: 'girando'
          };
        } else if (baseDesatualizada) {
          return {
            marcador,
            numeroEtapa: 1,
            totalEtapas: 4,
            rotuloEtapa: 'Etapa 1 de 4 • Atualização da Base Local',
            rotuloCurto: '1. Obtenção',
            titulo: 'Cópia da Base do Provedor',
            mensagem: 'Atualizando base local a partir dos dados do provedor...',
            detalhe: '',
            progresso: 25,
            etapaAnimacao: 'girando'
          };
        } else {
          return {
            marcador,
            numeroEtapa: 1,
            totalEtapas: 4,
            rotuloEtapa: 'Etapa 1 de 4 • Base Local Atualizada',
            rotuloCurto: '1. Obtenção',
            titulo: 'Base Local Atualizada',
            mensagem: `${formatarMensagemBaseLocalAtualizada(opcoes?.timestampCargaProvedor)} Carregando registros de MPs...`,
            detalhe: '',
            progresso: 25,
            etapaAnimacao: 'girando'
          };
        }

      case 'ETAPA_2_FILTRAGEM_DADOS':
        return {
          marcador,
          numeroEtapa: 2,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 2 de 4 • Filtragem e Agrupamento',
          rotuloCurto: '2. Filtragem',
          titulo: 'Processamento dos Créditos',
          mensagem: 'Filtrando e agrupando créditos e despesas por Medida Provisória...',
          detalhe: '',
          progresso: 55,
          etapaAnimacao: 'girando'
        };

      case 'ETAPA_3_AUDITORIA_INTEGRIDADE':
        return {
          marcador,
          numeroEtapa: 3,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 3 de 4 • Análise de Consistência',
          rotuloCurto: '3. Análise',
          titulo: 'Análise de Consistência',
          mensagem: 'Checando integridade e consistência das informações...',
          detalhe: '',
          progresso: 82,
          etapaAnimacao: 'desacelerando'
        };

      case 'ETAPA_4_APRESENTACAO_TELA':
      default:
        return {
          marcador,
          numeroEtapa: 4,
          totalEtapas: 4,
          rotuloEtapa: 'Etapa 4 de 4 • Apresentação na Tela',
          rotuloCurto: '4. Concluído',
          titulo: 'Consulta Concluída',
          mensagem: 'Consulta atualizada com sucesso!',
          detalhe: '',
          progresso: 100,
          etapaAnimacao: 'concluido'
        };
    }
  }
}
