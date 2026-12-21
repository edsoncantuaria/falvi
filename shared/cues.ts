import type { Cue, Word } from './types.ts';

const MAX_CUE_SECONDS = 14;
export const PAUSE_BREAK_SECONDS = 0.8;
const SENTENCE_END = /[.!?…]$/;

/** Distribui as palavras de um texto no intervalo, proporcionalmente ao tamanho de cada uma. */
export function spreadWords(text: string, start: number, end: number): Word[] {
  const list = text.split(/\s+/).filter(Boolean);
  const total = list.reduce((n, w) => n + w.length + 1, 0);
  let at = start;
  return list.map((word) => {
    const from = at;
    at += ((word.length + 1) / total) * (end - start);
    return { text: word, start: from, end: at };
  });
}

/** Novo texto de uma fala: os tempos das palavras são recalculados dentro do mesmo intervalo. */
export function retimeCue(cue: Cue, text: string): Cue {
  return { ...cue, text, words: spreadWords(text, cue.start, cue.end) };
}

/** Junta palavras com tempo em falas: quebra em pausa longa, fim de frase ou limite de duração. */
export function groupWords(words: Word[], pauseBreak: number = PAUSE_BREAK_SECONDS): Cue[] {
  const cues: Cue[] = [];
  let current: Word[] = [];
  const flush = (): void => {
    const first = current[0];
    const last = current[current.length - 1];
    if (!first || !last) return;
    cues.push({
      id: `t${cues.length + 1}`,
      start: first.start,
      end: last.end,
      text: current.map((w) => w.text).join(' '),
      words: current,
    });
    current = [];
  };
  for (const word of words) {
    const last = current[current.length - 1];
    const first = current[0];
    const longPause = last !== undefined && word.start - last.end >= pauseBreak;
    const tooLong = first !== undefined && word.end - first.start > MAX_CUE_SECONDS;
    const sentenceDone =
      last !== undefined &&
      first !== undefined &&
      SENTENCE_END.test(last.text) &&
      word.start - first.start > 6;
    if (longPause || tooLong || sentenceDone) flush();
    current.push(word);
  }
  flush();
  return cues;
}

export function cuesInRange(cues: Cue[], start: number, end: number): Cue[] {
  return cues.filter((c) => c.end > start && c.start < end);
}
