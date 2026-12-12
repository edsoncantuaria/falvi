import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { CaptionStyle, Cue, RenderSettings } from '../shared/types.ts';
import { ffmpegAvailable } from '../server/services/ffmpeg.ts';
import { encodeClip } from '../server/services/render.ts';
import { parseSubtitles } from '../server/services/subtitle-import.ts';
import { parseCutsCsv } from './cuts-csv.ts';

const USAGE = `Uso: npm run cli -- cut --input video.mp4 --cuts cortes.csv [--captions legenda.srt] [--out lote] [--fps 30|60] [--style caixa|palavra|contorno]

Gera um mp4 1080×1920 por linha do cortes.csv (o mesmo que o servidor renderiza), com .srt e .vtt de cada corte.
A legenda (--captions) é a da gravação inteira, nos tempos do vídeo de origem.`;

const STYLES: CaptionStyle[] = ['caixa', 'palavra', 'contorno'];

function fail(message: string): never {
  console.error(`Erro: ${message}\n\n${USAGE}`);
  process.exit(1);
}

async function cut(argv: string[]): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: {
      input: { type: 'string' },
      cuts: { type: 'string' },
      captions: { type: 'string' },
      out: { type: 'string', default: 'lote' },
      fps: { type: 'string', default: '30' },
      style: { type: 'string', default: 'caixa' },
    },
  });
  if (!values.input || !existsSync(values.input)) fail('informe --input com um vídeo que exista.');
  if (!values.cuts || !existsSync(values.cuts)) fail('informe --cuts com o cortes.csv exportado.');
  if (values.fps !== '30' && values.fps !== '60') fail('--fps aceita 30 ou 60.');
  const style = STYLES.find((s) => s === values.style);
  if (!style) fail(`--style aceita ${STYLES.join(', ')}.`);
  if (!(await ffmpegAvailable())) fail('o ffmpeg não está instalado.');

  const cues: Cue[] = values.captions ? parseSubtitles(readFileSync(values.captions, 'utf8')) : [];
  const settings: RenderSettings = { style, fps: values.fps === '60' ? 60 : 30 };
  const cuts = (() => {
    try {
      return parseCutsCsv(readFileSync(values.cuts, 'utf8'));
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  })();
  const dir = resolve(values.out);
  mkdirSync(dir, { recursive: true });

  for (const item of cuts) {
    console.info(`${item.code} · ${item.title}`);
    await encodeClip({ source: resolve(values.input), cut: item, cues, settings, dir });
  }
  console.info(`${cuts.length} clipe(s) em ${dir}`);
}

const [command, ...rest] = process.argv.slice(2);
if (command === 'cut') await cut(rest);
else fail(command ? `comando "${command}" desconhecido.` : 'informe um comando.');
