import { groupWords, spreadWords } from '@shared/cues.ts';
import {
  buildCandidates,
  CENTERED_CROP,
  pickNonOverlapping,
  titleFromText,
  type Pick,
} from '@shared/suggest.ts';
import type { Cue, Silence, Word } from '@shared/types.ts';
import { DICTIONARIES, lang, type Key, type Lang } from './i18n/index.ts';

/** Pausa antes de cada frase do trecho de exemplo (fala fictícia, rotulada como demonstração). */
const GAPS = [
  0, 1.9, 0.7, 1.3, 0.5, 2.2, 0.9, 1.7, 0.6, 1.4, 2.1, 0.8, 1.8, 0.7, 1.6, 0.9, 2.0, 0.8, 1.9, 0.7, 1.7,
];

const SECONDS_PER_CHAR = 0.085;

export interface ProofRun {
  words: Word[];
  cues: Cue[];
  silences: Silence[];
  cuts: Pick[];
  durationS: number;
}

function wordsOf(locale: Lang): Word[] {
  const out: Word[] = [];
  let at = 0;
  GAPS.forEach((gap, i) => {
    const text = DICTIONARIES[locale][`demo.s${i + 1}` as keyof (typeof DICTIONARIES)[Lang]];
    at += gap;
    const length = text.length * SECONDS_PER_CHAR;
    out.push(...spreadWords(text, at, at + length));
    at += length;
  });
  return out;
}

/** Pausas entre palavras que passam do limite escolhido, como o detector de silêncio do servidor as veria. */
export function silencesAbove(words: Word[], minSeconds: number): Silence[] {
  const out: Silence[] = [];
  for (let i = 1; i < words.length; i += 1) {
    const prev = words[i - 1];
    const next = words[i];
    if (!prev || !next) continue;
    const gap = next.start - prev.end;
    if (gap >= minSeconds) out.push({ start: prev.end, ms: Math.round(gap * 1000) });
  }
  return out;
}

/** A folha de exemplo mostra mais candidatos do que a sugestão automática daria a um trecho tão curto. */
const PROOF_CUTS = 5;

/** Roda a regra do servidor (falas por pausa, nota por densidade/duração/pausas) sobre o trecho de exemplo. */
export function runProof(pauseSeconds: number, locale: Lang = lang.value): ProofRun {
  const words = wordsOf(locale);
  const last = words[words.length - 1];
  const durationS = last ? last.end + 1 : 0;
  const silences = silencesAbove(words, pauseSeconds);
  const cues = groupWords(words, pauseSeconds);
  const cuts = pickNonOverlapping(buildCandidates(cues, silences), PROOF_CUTS).map((c) => ({
    title: titleFromText(c.text),
    start: c.start,
    end: c.end,
    crop: CENTERED_CROP,
  }));
  return { words, cues, silences, cuts, durationS };
}

export interface ProofFrame {
  src: string;
  altKey: Key;
  /** Posição esquerda do gabarito 9:16 quando centrado no falante (fração da largura). */
  speaker: number;
}

const Q1 = { src: '/demo/q1.jpg', altKey: 'landing.altQ1' } as const;
const Q2 = { src: '/demo/q2.jpg', altKey: 'landing.altQ2' } as const;
const Q3 = { src: '/demo/q3.jpg', altKey: 'landing.altQ3' } as const;

export const PROOF_FRAMES: ProofFrame[] = [
  { ...Q2, speaker: 0.02 },
  { ...Q1, speaker: 0.684 },
  { ...Q3, speaker: 0.15 },
  { ...Q1, speaker: 0.012 },
  { ...Q2, speaker: 0.54 },
];
