import { MAX_CROP, MAX_CUT_SECONDS, MIN_CUT_SECONDS } from '../../shared/limits.ts';
import type { Cue, Silence } from '../../shared/types.ts';

/** Duração ideal de um Short; a pontuação cai quanto mais o trecho se afasta dela. */
const TARGET_SECONDS = 35;
const MIN_SECONDS = Math.max(MIN_CUT_SECONDS, 18);
const MAX_SECONDS = Math.min(MAX_CUT_SECONDS, 60);
const WORDS_PER_SECOND_REFERENCE = 2.6;
const EDGE_SILENCE_SECONDS = 1.5;
const PICK_GAP_SECONDS = 3;

export interface Candidate {
  start: number;
  end: number;
  text: string;
  score: number;
}

export interface Pick {
  title: string;
  start: number;
  end: number;
  crop: number;
}

/** Enquadramento inicial: janela 9:16 centralizada; quem revisa ajusta para o falante. */
export const CENTERED_CROP = MAX_CROP / 2;

/** Segundos de silêncio que terminam logo antes de `at` (ou começam logo depois, para o fim do trecho). */
function silenceBefore(silences: Silence[], at: number): number {
  const found = silences.find((s) => Math.abs(s.start + s.ms / 1000 - at) < 0.6);
  return found ? found.ms / 1000 : 0;
}

function silenceAfter(silences: Silence[], at: number): number {
  const found = silences.find((s) => Math.abs(s.start - at) < 0.6);
  return found ? found.ms / 1000 : 0;
}

function score(cues: Cue[], first: Cue, last: Cue, silences: Silence[]): number {
  const length = last.end - first.start;
  const wordCount = cues.reduce((n, c) => n + c.words.length, 0);
  const density = Math.min(1, wordCount / length / WORDS_PER_SECOND_REFERENCE);
  const fit = 1 - Math.min(1, Math.abs(length - TARGET_SECONDS) / TARGET_SECONDS);
  const opening = Math.min(1, silenceBefore(silences, first.start) / EDGE_SILENCE_SECONDS);
  const closing = Math.min(1, silenceAfter(silences, last.end) / EDGE_SILENCE_SECONDS);
  return 0.4 * density + 0.3 * fit + 0.15 * opening + 0.15 * closing;
}

/** Janelas de fala que começam e terminam em fronteira de fala, com nota auditável (densidade, duração, pausas). */
export function buildCandidates(cues: Cue[], silences: Silence[]): Candidate[] {
  const out: Candidate[] = [];
  for (let i = 0; i < cues.length; i += 1) {
    const first = cues[i];
    if (!first) continue;
    for (let j = i; j < cues.length; j += 1) {
      const last = cues[j];
      if (!last) continue;
      const length = last.end - first.start;
      if (length > MAX_SECONDS) break;
      if (length < MIN_SECONDS) continue;
      const slice = cues.slice(i, j + 1);
      out.push({
        start: first.start,
        end: last.end,
        text: slice.map((c) => c.text).join(' '),
        score: score(slice, first, last, silences),
      });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Pega os melhores candidatos que não se sobrepõem, em ordem de aparição no vídeo. */
export function pickNonOverlapping(candidates: Candidate[], count: number): Candidate[] {
  const chosen: Candidate[] = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    const clash = chosen.some(
      (p) => c.start < p.end + PICK_GAP_SECONDS && c.end > p.start - PICK_GAP_SECONDS,
    );
    if (!clash) chosen.push(c);
  }
  return chosen.sort((a, b) => a.start - b.start);
}

/** Quantidade de cortes sugeridos: cerca de um a cada seis minutos, entre 2 e 12. */
export function suggestionCount(durationS: number): number {
  return Math.max(2, Math.min(12, Math.round(durationS / 360)));
}

export function titleFromText(text: string): string {
  const words = text.replace(/[“”"]/g, '').split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
  const clean = words.replace(/[.,;:!?…]+$/, '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function suggestCuts(cues: Cue[], silences: Silence[], durationS: number): Pick[] {
  const pool = pickNonOverlapping(buildCandidates(cues, silences), suggestionCount(durationS));
  return pool.map((c) => ({ title: titleFromText(c.text), start: c.start, end: c.end, crop: CENTERED_CROP }));
}
