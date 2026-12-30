import type { CutStatus, ProjectStatus } from '@shared/types.ts';
import { t } from './i18n/index.ts';

export const cutChip: Record<CutStatus, string> = {
  aprovado: 'cut-chip--ok',
  revisando: 'cut-chip--warn',
  sugerido: 'cut-chip--warn',
  descartado: 'cut-chip--err',
};

export const projectChip: Record<ProjectStatus, string> = {
  exportado: 'cut-chip--ok',
  revisando: 'cut-chip--warn',
  sugerido: 'cut-chip--warn',
  processando: 'cut-chip--active',
  enviando: 'cut-chip--active',
  falhou: 'cut-chip--err',
};

export const STAGES = ['stage.upload', 'stage.audio', 'stage.transcript', 'stage.cuts'] as const;

/** O título que o servidor dá ao corte criado à mão aparece no idioma ativo; os outros são do usuário. */
export const cutTitle = (title: string): string => (title === 'Corte manual' ? t('cut.manualTitle') : title);
