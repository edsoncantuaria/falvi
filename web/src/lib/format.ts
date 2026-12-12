export { tc, durationLabel as dur, pauseLabel as ms, brl, srtTime } from '@shared/time.ts';

/** Posição do gabarito 9:16 em % da própria largura, para o translateX do quadro. */
export const cropShift = (crop: number, frameRatio: number): string =>
  `translateX(${((crop / frameRatio) * 100).toFixed(2)}%)`;
