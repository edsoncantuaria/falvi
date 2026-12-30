import { planName } from '@shared/plans.ts';
import type { Receipt } from '@shared/types.ts';
import { shortDate } from './format.ts';
import { lang, t } from './i18n/index.ts';

export function receiptWhat(r: Receipt): string {
  const part = r.kind === 'entrada' ? t('receipt.first') : r.kind === 'restante' ? t('receipt.rest') : '';
  return `${planName(lang.value, r.planId)} · ${r.minutes} min${part}`;
}

export function receiptHow(r: Receipt): string {
  const openBalance = r.pending && r.kind === 'restante';
  const method = r.method === 'pix' ? 'Pix' : t('receipt.card', { n: r.installments });
  if (openBalance) return t('receipt.dueOn', { date: shortDate(r.dueAt) });
  if (r.refunded) return `${method} · ${t('receipt.refunded')}`;
  return r.pending ? `${method}${t('receipt.awaiting')}` : method;
}
