import fs from 'fs';
import path from 'path';
import { SiopItem } from '../src/types';

/**
 * Módulo de Carregamento de Execução Orçamentária
 * 
 * Consultas utilizam as bases oficiais consolidadas do SIOP
 * e bases legais do Senado Federal / Congresso Nacional.
 */
const cacheAnual: Record<number, SiopItem[]> = {};

export function limparCacheLinhasOficiaisSiop(): void {
  Object.keys(cacheAnual).forEach(key => delete cacheAnual[Number(key)]);
}

export function carregarLinhasOficiaisSiop(ano: number): SiopItem[] {
  if (cacheAnual[ano]) {
    return cacheAnual[ano];
  }

  try {
    const jsonPath = path.join(process.cwd(), 'server', 'data', `siop${ano}Oficial.json`);
    if (fs.existsSync(jsonPath)) {
      const raw = fs.readFileSync(jsonPath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        cacheAnual[ano] = parsed;
        return cacheAnual[ano];
      }
    }
  } catch (err) {
    console.error(`Erro ao carregar dados oficiais do SIOP para o exercício ${ano}:`, err);
  }

  return [];
}



