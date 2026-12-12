import type { PayMethod, PlanId } from './types.ts';

/** Largura da janela 9:16 sobre um quadro 16:9, em fração da largura. */
export const FRAME_RATIO = 0.3164;
export const MIN_CUT_SECONDS = 5;
export const MAX_CUT_SECONDS = 90;
export const MAX_CROP = 1 - FRAME_RATIO;
/** Amostras da forma de onda por segundo; servidor e partitura usam a mesma escala. */
export const PEAKS_PER_SECOND = 8;

export function clampCrop(value: number): number {
  return Math.max(0, Math.min(MAX_CROP, value));
}

export interface CutRange {
  start: number;
  end: number;
}

export function validateCutRange(next: CutRange, others: CutRange[], duration: number): string | null {
  if (!Number.isFinite(next.start) || !Number.isFinite(next.end)) return 'Tempos inválidos.';
  if (next.start < 0 || next.end > duration) return 'O corte precisa ficar dentro do vídeo.';
  const length = next.end - next.start;
  if (length < MIN_CUT_SECONDS || length > MAX_CUT_SECONDS) {
    return `O corte precisa ter entre ${MIN_CUT_SECONDS} e ${MAX_CUT_SECONDS} segundos.`;
  }
  if (others.some((o) => next.start < o.end && next.end > o.start))
    return 'O corte não pode invadir outro corte.';
  return null;
}

export interface PlanDef {
  id: PlanId;
  name: string;
  minutes: number;
  priceCents: number;
}

export const PLANS: Record<PlanId, PlanDef> = {
  criador: { id: 'criador', name: 'Criador', minutes: 120, priceCents: 7900 },
  estudio: { id: 'estudio', name: 'Estúdio', minutes: 300, priceCents: 14900 },
  agencia: { id: 'agencia', name: 'Agência', minutes: 900, priceCents: 34900 },
};

export const SPLIT_PARTS = [0.3, 0.5, 0.7] as const;
export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 12;
export const BALANCE_DUE_DAYS = 30;
export const MAX_VIDEO_BYTES = 4 * 1024 ** 3;

export interface OrderQuote {
  totalCents: number;
  nowCents: number;
  laterCents: number;
  installments: number;
  perInstallmentCents: number;
}

/** Valor de hoje, saldo para 30 dias e valor de cada parcela do cartão. */
export function quoteOrder(
  priceCents: number,
  method: PayMethod,
  installments: number,
  splitPart: number | null,
): OrderQuote {
  const now = splitPart ? Math.round(priceCents * splitPart) : priceCents;
  const times = method === 'card' ? Math.max(1, installments) : 1;
  return {
    totalCents: priceCents,
    nowCents: now,
    laterCents: priceCents - now,
    installments: times,
    perInstallmentCents: Math.round(now / times),
  };
}
