import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runFfmpeg } from './ffmpeg.ts';

export const THUMB_EVERY_SECONDS = 10;

/** Um quadro a cada 10 s: serve de pôster do rolo e de miniatura de cada fiada. */
export async function buildThumbs(
  source: string,
  dir: string,
  onSeconds?: (s: number) => void,
): Promise<void> {
  mkdirSync(dir, { recursive: true });
  await runFfmpeg(
    [
      '-i',
      source,
      '-an',
      '-vf',
      `fps=1/${THUMB_EVERY_SECONDS},scale=480:-2`,
      '-q:v',
      '6',
      join(dir, '%05d.jpg'),
    ],
    onSeconds,
  );
}

/** Miniatura mais próxima do instante pedido (os arquivos são numerados a partir de 1). */
export function thumbNameAt(dir: string, seconds: number): string | null {
  let names: string[];
  try {
    names = readdirSync(dir).filter((f) => f.endsWith('.jpg'));
  } catch {
    return null;
  }
  const count = names.length;
  if (!count) return null;
  const index = Math.min(count, Math.max(1, Math.round(seconds / THUMB_EVERY_SECONDS) + 1));
  return join(dir, `${String(index).padStart(5, '0')}.jpg`);
}

/** Proxy leve em WebM (VP8 + Opus): toca em qualquer navegador, inclusive onde não há H.264. */
export async function buildProxy(source: string, output: string): Promise<void> {
  await runFfmpeg([
    '-i',
    source,
    '-vf',
    'scale=-2:360',
    '-c:v',
    'libvpx',
    '-b:v',
    '700k',
    '-deadline',
    'realtime',
    '-cpu-used',
    '8',
    '-g',
    '30',
    '-c:a',
    'libopus',
    '-b:a',
    '48k',
    output,
  ]);
}
