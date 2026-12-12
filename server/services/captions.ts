import { assTime, srtTime, tc, vttTime } from '../../shared/time.ts';
import type { CaptionStyle, Cue, Cut, Word } from '../../shared/types.ts';

const WORDS_PER_LINE = 5;
const ACTIVE_COLOR = '&H0842B0&'; // #B04208 em BGR, a cor de ação do produto

export interface CaptionLine {
  start: number;
  end: number;
  words: Word[];
}

/** Palavras do corte, com tempo relativo ao início dele, em linhas de até 5 palavras. */
export function captionLines(cues: Cue[], cut: Pick<Cut, 'start' | 'end'>): CaptionLine[] {
  const words = cues
    .flatMap((c) => c.words)
    .filter((w) => w.end > cut.start && w.start < cut.end)
    .map((w) => ({
      text: w.text,
      start: Math.max(0, w.start - cut.start),
      end: Math.min(cut.end, w.end) - cut.start,
    }));
  const lines: CaptionLine[] = [];
  for (let i = 0; i < words.length; i += WORDS_PER_LINE) {
    const chunk = words.slice(i, i + WORDS_PER_LINE);
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    if (first && last) lines.push({ start: first.start, end: last.end, words: chunk });
  }
  return lines;
}

const plain = (line: CaptionLine): string => line.words.map((w) => w.text).join(' ');

export function toSrt(lines: CaptionLine[]): string {
  return lines.map((l, i) => `${i + 1}\n${srtTime(l.start)} --> ${srtTime(l.end)}\n${plain(l)}\n`).join('\n');
}

export function toVtt(lines: CaptionLine[]): string {
  return `WEBVTT\n\n${lines.map((l) => `${vttTime(l.start)} --> ${vttTime(l.end)}\n${plain(l)}\n`).join('\n')}`;
}

const STYLES: Record<CaptionStyle, string> = {
  caixa:
    'BorderStyle=3,Outline=14,Shadow=0,PrimaryColour=&H00FFFFFF&,OutlineColour=&H99000000&,BackColour=&H99000000&',
  palavra:
    'BorderStyle=1,Outline=5,Shadow=0,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,BackColour=&H00000000&',
  contorno:
    'BorderStyle=1,Outline=7,Shadow=0,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,BackColour=&H00000000&',
};

function styleLine(style: CaptionStyle): string {
  const values = Object.fromEntries(STYLES[style].split(',').map((p) => p.split('=') as [string, string]));
  return [
    'Style: Decupa',
    'Arial',
    64,
    values.PrimaryColour,
    '&H000000FF&',
    values.OutlineColour,
    values.BackColour,
    -1,
    0,
    0,
    0,
    100,
    100,
    0,
    0,
    values.BorderStyle,
    values.Outline,
    values.Shadow,
    2,
    90,
    90,
    380,
    1,
  ].join(',');
}

/** ASS para queimar a legenda no vídeo 1080x1920; no estilo "palavra" a palavra falada ganha a cor de ação. */
export function toAss(lines: CaptionLine[], style: CaptionStyle): string {
  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1080',
    'PlayResY: 1920',
    'WrapStyle: 0',
    '',
    '[V4+ Styles]',
    'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding',
    styleLine(style),
    '',
    '[Events]',
    'Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text',
  ];
  const events = lines.flatMap((line) => {
    if (style !== 'palavra') return [event(line.start, line.end, plain(line))];
    return line.words.map((active, at) => {
      const text = line.words
        .map((w, i) => (i === at ? `{\\c${ACTIVE_COLOR}}${w.text}{\\c&HFFFFFF&}` : w.text))
        .join(' ');
      const next = line.words[at + 1];
      return event(active.start, next ? next.start : line.end, text);
    });
  });
  return [...header, ...events].join('\n');
}

function event(start: number, end: number, text: string): string {
  return `Dialogue: 0,${assTime(start)},${assTime(end)},Decupa,,0,0,0,,${text.replace(/\n/g, ' ')}`;
}

export function toCsv(cuts: Cut[]): string {
  const rows = cuts.map(
    (c) =>
      `${c.code},${tc(c.start)},${tc(c.end)},${(c.end - c.start).toFixed(1)},${c.crop.toFixed(4)},"${c.title.replace(/"/g, '""')}"`,
  );
  return ['codigo,entrada,saida,duracao_s,recorte,titulo', ...rows].join('\n');
}

const frames = (seconds: number, fps: number): string => {
  const total = Math.round(seconds * fps);
  const f = total % fps;
  return `${tc(total / fps)}:${String(f).padStart(2, '0')}`;
};

/** Lista de decisão CMX3600: abre no Premiere, Resolve ou Final Cut com as entradas e saídas dos cortes. */
export function toEdl(cuts: Cut[], fps: number, title: string): string {
  let record = 0;
  const events = cuts.map((c, i) => {
    const length = c.end - c.start;
    const line = `${String(i + 1).padStart(3, '0')}  AX       V     C        ${frames(c.start, fps)} ${frames(c.end, fps)} ${frames(record, fps)} ${frames(record + length, fps)}`;
    record += length;
    return `${line}\n* FROM CLIP NAME: ${c.code} ${c.title}`;
  });
  return [`TITLE: ${title}`, 'FCM: NON-DROP FRAME', '', ...events, ''].join('\n');
}
