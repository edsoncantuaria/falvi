import { lang } from './i18n/index.ts';

export { tc, durationLabel as dur, srtTime } from '@shared/time.ts';

export const decimal = (value: number, digits: number): string =>
  new Intl.NumberFormat(lang.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

/** Silêncio em segundos com duas casas. */
export const ms = (value: number): string => `${decimal(value / 1000, 2)} s`;

/** Valor em reais no formato do idioma; `whole` tira os centavos zerados. */
export function brl(cents: number, { whole = false } = {}): string {
  const digits = whole && cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(lang.value, {
    style: 'currency',
    currency: 'BRL',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(cents / 100);
}

const inBrazil = (at: number, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(lang.value, { timeZone: 'America/Sao_Paulo', ...options }).format(at);

export const date = (at: number): string =>
  inBrazil(at, { day: '2-digit', month: '2-digit', year: 'numeric' });
export const shortDate = (at: number): string => inBrazil(at, { day: '2-digit', month: '2-digit' });

/** Posição do gabarito 9:16 em % da própria largura, para o translateX do quadro. */
export const cropShift = (crop: number, frameRatio: number): string =>
  `translateX(${((crop / frameRatio) * 100).toFixed(2)}%)`;
