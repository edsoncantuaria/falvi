import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/** Vídeo curto gerado na hora: som de 2 a 10 s em cada bloco de 10 s e silêncio no resto. Nada de arquivo binário no repositório. */
export function makeSampleVideo(dir: string, seconds = 40): string {
  const out = join(dir, 'amostra.mp4');
  const result = spawnSync('ffmpeg', [
    '-hide_banner',
    '-y',
    '-f',
    'lavfi',
    '-i',
    `testsrc2=size=640x360:rate=15:duration=${seconds}`,
    '-f',
    'lavfi',
    '-i',
    `aevalsrc=0.4*sin(2*PI*220*t)*gt(mod(t\\,10)\\,2):s=16000:d=${seconds}`,
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-shortest',
    out,
  ]);
  if (result.status !== 0)
    throw new Error(`ffmpeg não gerou a amostra: ${result.stderr.toString().slice(-300)}`);
  return out;
}
