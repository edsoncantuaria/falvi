import { groupWords, spreadWords } from '../../shared/cues.ts';
import type { Cue, Word } from '../../shared/types.ts';

const TIMING = /(\d{1,2}:)?(\d{1,2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}:)?(\d{1,2}):(\d{2})[,.](\d{1,3})/;

function seconds(hours: string | undefined, minutes: string, secs: string, millis: string): number {
  const h = hours ? Number(hours.slice(0, -1)) : 0;
  return h * 3600 + Number(minutes) * 60 + Number(secs) + Number(millis.padEnd(3, '0')) / 1000;
}

/** Lê .srt ou .vtt e devolve falas com palavras distribuídas dentro de cada trecho. */
export function parseSubtitles(text: string): Cue[] {
  const words: Word[] = [];
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n');
    const at = lines.findIndex((l) => TIMING.test(l));
    const match = at >= 0 ? TIMING.exec(lines[at] ?? '') : null;
    if (!match) continue;
    const start = seconds(match[1], match[2] ?? '0', match[3] ?? '0', match[4] ?? '0');
    const end = seconds(match[5], match[6] ?? '0', match[7] ?? '0', match[8] ?? '0');
    const body = lines
      .slice(at + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (body && end > start) words.push(...spreadWords(body, start, end));
  }
  return groupWords(words);
}
