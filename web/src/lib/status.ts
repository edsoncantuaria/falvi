import type { CutStatus, ProjectStatus } from '@shared/types.ts';

export const cutChip: Record<CutStatus, string> = {
  aprovado: 'cut-chip--ok',
  revisando: 'cut-chip--active',
  sugerido: 'cut-chip--warn',
  descartado: 'cut-chip--err',
};

export const projectChip: Record<ProjectStatus, string> = {
  exportado: 'cut-chip--ok',
  revisando: 'cut-chip--active',
  sugerido: 'cut-chip--warn',
  processando: 'cut-chip--active',
  enviando: 'cut-chip--active',
  falhou: 'cut-chip--err',
};

export const STAGES = ['Envio', 'Áudio extraído', 'Transcrição', 'Cortes sugeridos'] as const;
