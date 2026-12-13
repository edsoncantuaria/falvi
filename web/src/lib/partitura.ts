import { PEAKS_PER_SECOND } from '@shared/limits.ts';
import type { Cue, Cut, Silence, Word } from '@shared/types.ts';

/** Segundos que cabem na largura inteira de uma fiada quando a fala é espaçada. */
export const SPAN = 14;
const MIN_SPAN = 4;
/** Largura média de um caractere e folga por palavra, em pixels, no corpo da partitura. */
const CHAR_PX = 8;
const WORD_GAP_PX = 8;
/** Acima disso a partitura mostra um salto em vez de linhas vazias. */
export const GAP_SECONDS = 30;
/** Quanto da fala antes e depois do corte aparece na partitura. */
export const CONTEXT_SECONDS = 45;
const SEARCH_LIMIT = 60;

export interface PieceItem {
  kind: 'piece';
  key: string;
  cue: Cue;
  index: number;
  part: number;
  start: number;
  end: number;
  words: Word[];
  active: boolean;
  ownsIn: boolean;
  ownsOut: boolean;
}
export interface PauseItem {
  kind: 'pause';
  key: string;
  silence: Silence;
  start: number;
  end: number;
  active: boolean;
}
export interface EditorItem {
  kind: 'editor';
  key: string;
  cue: Cue;
  start: number;
  end: number;
}
export interface GapItem {
  kind: 'gap';
  key: string;
  start: number;
  end: number;
}
export type Item = PieceItem | PauseItem | EditorItem | GapItem;

const overlaps = (start: number, end: number, cut: Pick<Cut, 'start' | 'end'>): boolean =>
  end > cut.start && start < cut.end;

/**
 * Escala da partitura: quantos segundos cabem na largura sem esmagar as palavras. Segue a fala mais densa
 * (percentil 90), para todas as fiadas do projeto usarem a mesma régua.
 */
export function spanFor(cues: Cue[], rowWidth: number): number {
  const needed = cues
    .filter((c) => c.end > c.start)
    .map((c) => c.words.reduce((px, w) => px + w.text.length * CHAR_PX + WORD_GAP_PX, 0) / (c.end - c.start))
    .sort((a, b) => a - b);
  const density = needed[Math.floor(needed.length * 0.9)] ?? needed.at(-1) ?? 0;
  if (!density || rowWidth <= 0) return SPAN;
  return Math.max(MIN_SPAN, Math.min(SPAN, Math.floor(rowWidth / density)));
}

/** Régua das fiadas: a fala mais longa do projeto ocupa a largura toda, sem passar da escala que cabe. */
export function rulerSpan(cues: Cue[], rowWidth: number): number {
  const longest = cues.reduce((max, c) => Math.max(max, c.end - c.start), 0);
  const fits = spanFor(cues, rowWidth);
  return longest ? Math.max(MIN_SPAN, Math.min(fits, longest)) : fits;
}

/** Uma fala longa vira várias fiadas de até `span` segundos, cada uma com as palavras que começam nela. */
export function piecesOf(cue: Cue, index: number, cut: Cut, span = SPAN): PieceItem[] {
  const count = Math.max(1, Math.ceil((cue.end - cue.start) / span));
  const length = (cue.end - cue.start) / count;
  return Array.from({ length: count }, (_, part) => {
    const start = cue.start + part * length;
    const end = start + length;
    return {
      kind: 'piece',
      key: `${cue.id}:${part}`,
      cue,
      index,
      part,
      start,
      end,
      words: cue.words.filter((w) => w.start >= start - 1e-6 && w.start < end - 1e-6),
      active: overlaps(start, end, cut),
      ownsIn: false,
      ownsOut: false,
    };
  });
}

function inScope(item: { start: number; end: number }, cut: Cut): boolean {
  return item.end > cut.start - CONTEXT_SECONDS && item.start < cut.end + CONTEXT_SECONDS;
}

export interface BuildOptions {
  cues: Cue[];
  silences: Silence[];
  cut: Cut;
  query: string;
  editing: string | null;
  span?: number;
  showContext?: boolean;
}

/** Itens da partitura: falas em fiadas, silêncios como quebras e saltos onde não há fala. */
export function buildItems({
  cues,
  silences,
  cut,
  query,
  editing,
  span,
  showContext = true,
}: BuildOptions): Item[] {
  const q = query.trim().toLowerCase();
  const matching = q
    ? cues.filter((c) => c.text.toLowerCase().includes(q)).slice(0, SEARCH_LIMIT)
    : showContext
      ? cues.filter((c) => inScope(c, cut))
      : cues.filter((c) => overlaps(c.start, c.end, cut));
  const items: Item[] = matching.flatMap((cue): Item[] =>
    editing === cue.id
      ? [{ kind: 'editor', key: `${cue.id}:edit`, cue, start: cue.start, end: cue.end }]
      : piecesOf(cue, cues.indexOf(cue), cut, span),
  );
  if (!q) {
    for (const s of silences) {
      const item = { start: s.start, end: s.start + s.ms / 1000 };
      const visible = showContext ? inScope(item, cut) : s.start > cut.start && s.start < cut.end;
      if (visible)
        items.push({
          kind: 'pause',
          key: `p:${s.start}`,
          silence: s,
          ...item,
          active: s.start > cut.start && s.start < cut.end,
        });
    }
  }
  items.sort((a, b) => a.start - b.start);
  markEdges(items, cut);
  return withGaps(items);
}

function markEdges(items: Item[], cut: Cut): void {
  const pieces = items.filter((i): i is PieceItem => i.kind === 'piece');
  const first = pieces.find((p) => p.end > cut.start - 1);
  const last = [...pieces].reverse().find((p) => p.start < cut.end + 1);
  if (first) first.ownsIn = true;
  if (last) last.ownsOut = true;
}

function withGaps(items: Item[]): Item[] {
  const out: Item[] = [];
  items.forEach((item, i) => {
    const prev = items[i - 1];
    if (prev && item.start - prev.end > GAP_SECONDS)
      out.push({ kind: 'gap', key: `g:${prev.end}`, start: prev.end, end: item.start });
    out.push(item);
  });
  return out;
}

export interface WaveBars {
  path: string;
  width: number;
}

/** Barras da forma de onda real do trecho [from, to), na mesma escala da fiada. */
export function wavePath(peaks: number[], from: number, to: number): WaveBars {
  const bars = Math.max(1, Math.ceil((to - from) * PEAKS_PER_SECOND));
  let path = '';
  for (let i = 0; i < bars; i += 1) {
    const peak = peaks[Math.floor((from + i / PEAKS_PER_SECOND) * PEAKS_PER_SECOND)] ?? 0;
    const h = Math.max(1.5, (peak / 100) * 30);
    path += `M${i * 4 + 2} ${(17 - h / 2).toFixed(1)}v${h.toFixed(1)}`;
  }
  return { path, width: bars * 4 };
}

export interface Tick {
  left: number;
  major: boolean;
  at: number;
}

export function ticksOf(from: number, to: number): Tick[] {
  const ticks: Tick[] = [];
  for (let t = Math.ceil(from / 5) * 5; t < to; t += 5)
    ticks.push({ left: ((t - from) / (to - from)) * 100, major: t % 10 === 0, at: t });
  return ticks;
}

const CAPTION_WORDS = 5;

export interface CaptionState {
  words: string[];
  active: number;
}

/** As 5 palavras que a legenda mostra no instante `time`, com a falada em destaque. */
export function captionAt(cues: Cue[], time: number): CaptionState {
  const cue = cues.find((c) => time >= c.start && time < c.end);
  if (!cue) return { words: [], active: -1 };
  const now = Math.max(
    0,
    cue.words.findIndex((w) => time < w.end),
  );
  const from = Math.floor(now / CAPTION_WORDS) * CAPTION_WORDS;
  return { words: cue.words.slice(from, from + CAPTION_WORDS).map((w) => w.text), active: now - from };
}
