export interface ContatoWhatsapp {
  id: string;
  nome: string;
  telefone: string;          // Formato normalizado com código do país: ex 5561999999999
  telefoneFormatado: string; // Formato legível: (61) 99999-9999
  setorNota?: string;        // Setor, comissão, gabinete ou observação
  ativo: boolean;
  criadoEm: string;
  atualizadoEm?: string;
  criadoPor?: string;
}
