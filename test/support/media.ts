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

/** Vídeo de demonstração das capturas: as fotos licenciadas do repositório, uma a cada 10 s, com o mesmo som. */
export function makeShowcaseVideo(dir: string, seconds: number): string {
  const out = join(dir, 'demonstracao.mp4');
  const photos = ['q1', 'q2', 'q3', 'q4'];
  const blocks = Array.from({ length: Math.ceil(seconds / 10) }, (_, i) => photos[i % photos.length]);
  const inputs = blocks.flatMap((name) => [
    '-loop',
    '1',
    '-framerate',
    '15',
    '-t',
    '10',
    '-i',
    join('web/public/demo', `${name}.jpg`),
  ]);
  const concat = `${blocks.map((_, i) => `[${i}:v]`).join('')}concat=n=${blocks.length}:v=1:a=0,scale=1280:720,format=yuv420p[v]`;
  const result = spawnSync('ffmpeg', [
    '-hide_banner',
    '-y',
    ...inputs,
    '-f',
    'lavfi',
    '-i',
    `aevalsrc=(0.15+0.3*abs(sin(7*t)*sin(2.3*t)))*sin(2*PI*220*t)*gt(mod(t\\,10)\\,2):s=16000:d=${seconds}`,
    '-filter_complex',
    concat,
    '-map',
    '[v]',
    '-map',
    `${blocks.length}:a`,
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-c:a',
    'aac',
    '-t',
    String(seconds),
    out,
  ]);
  if (result.status !== 0)
    throw new Error(`ffmpeg não gerou a demonstração: ${result.stderr.toString().slice(-300)}`);
  return out;
}
