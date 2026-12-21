import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Zip, ZipPassThrough } from 'fflate';
import { FRAME_RATIO } from '../../shared/limits.ts';
import type { Cue, Cut, RenderSettings } from '../../shared/types.ts';
import type { Db } from '../db/client.ts';
import * as renders from '../db/renders.ts';
import { captionLines, toAss, toCsv, toEdl, toSrt, toVtt } from './captions.ts';
import { MediaError, runFfmpeg } from './ffmpeg.ts';
import { ProjectFiles } from './storage.ts';

export const OUTPUT = { width: 1080, height: 1920, loudness: -14 } as const;

export interface RenderContext {
  db: Db;
  dataDir: string;
  project: { id: string; title: string; file: string; cues: Cue[] };
  renderId: string;
  settings: RenderSettings;
}

/** Recorte 9:16 sobre a origem: a janela tem largura de ih·9/16 e a esquerda vem da posição guardada no corte. */
export function videoFilter(crop: number): string {
  const x = Math.max(0, Math.min(1 - FRAME_RATIO, crop)).toFixed(4);
  return `crop=w=floor(ih*9/16/2)*2:h=ih:x='min(iw-ow,round(iw*${x}))':y=0,scale=${OUTPUT.width}:${OUTPUT.height},ass=captions.ass`;
}

export interface ClipJob {
  /** Arquivo de vídeo de origem. */
  source: string;
  cut: Pick<Cut, 'code' | 'start' | 'end' | 'crop'>;
  cues: Cue[];
  settings: RenderSettings;
  /** Pasta que recebe <código>.mp4, .srt e .vtt. */
  dir: string;
}

/** Gera o mp4 9:16 legendado, o .srt e o .vtt de um corte. Não depende do banco: o servidor e a linha de comando usam o mesmo caminho. */
export async function encodeClip(job: ClipJob, onSeconds?: (seconds: number) => void): Promise<void> {
  const { cut, dir } = job;
  const workDir = join(dir, cut.code);
  mkdirSync(workDir, { recursive: true });
  const lines = captionLines(job.cues, cut);
  writeFileSync(join(workDir, 'captions.ass'), toAss(lines, job.settings.style));
  writeFileSync(join(dir, `${cut.code}.srt`), toSrt(lines));
  writeFileSync(join(dir, `${cut.code}.vtt`), toVtt(lines));
  await runFfmpeg(
    [
      '-ss',
      String(cut.start),
      '-t',
      String(cut.end - cut.start),
      '-i',
      job.source,
      '-vf',
      videoFilter(cut.crop),
      '-r',
      String(job.settings.fps),
      '-af',
      `loudnorm=I=${OUTPUT.loudness}:TP=-1.5:LRA=11`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      join(dir, `${cut.code}.mp4`),
    ],
    onSeconds,
    workDir,
  );
}

function renderClip(ctx: RenderContext, cut: Cut, dir: string): Promise<void> {
  const length = cut.end - cut.start;
  return encodeClip(
    {
      source: new ProjectFiles(ctx.dataDir, ctx.project.id).source(ctx.project.file),
      cut,
      cues: ctx.project.cues,
      settings: ctx.settings,
      dir,
    },
    (s) =>
      renders.setClip(ctx.db, ctx.renderId, cut.id, {
        state: 'rendering',
        pct: Math.min(99, Math.round((s / length) * 100)),
      }),
  );
}

/** Empacota sem carregar tudo na memória: cada arquivo entra no ZIP em pedaços. */
export async function buildZip(dir: string, names: string[], output: string): Promise<void> {
  const out = createWriteStream(output);
  const done = new Promise<void>((resolve, reject) => {
    out.on('finish', resolve);
    out.on('error', reject);
  });
  const zip = new Zip((error, chunk, final) => {
    if (error) return out.destroy(error);
    out.write(chunk);
    if (final) out.end();
  });
  for (const name of names) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(new Uint8Array(await readFile(join(dir, name))), true);
  }
  zip.end();
  await done;
}

export function writeManifests(dir: string, cuts: Cut[], fps: number, title: string): string[] {
  writeFileSync(join(dir, 'cortes.csv'), toCsv(cuts));
  writeFileSync(join(dir, 'cortes.edl'), toEdl(cuts, fps, title));
  return ['cortes.csv', 'cortes.edl'];
}

/** Renderiza os clipes pedidos, um a um; só gera o ZIP quando todos os clipes do `batch` estão prontos. */
export async function runRender(ctx: RenderContext, cuts: Cut[], batch: Cut[] = cuts): Promise<void> {
  const dir = new ProjectFiles(ctx.dataDir, ctx.project.id).renderDir(ctx.renderId);
  mkdirSync(dir, { recursive: true });
  for (const cut of cuts) {
    if (renders.readRender(ctx.db, ctx.renderId)?.state === 'cancelled') return;
    renders.setClip(ctx.db, ctx.renderId, cut.id, { state: 'rendering', pct: 0 });
    try {
      await renderClip(ctx, cut, dir);
      renders.setClip(ctx.db, ctx.renderId, cut.id, { state: 'done', pct: 100 });
    } catch (error) {
      const message = error instanceof MediaError ? error.message : 'Falha ao gerar o clipe.';
      renders.setClip(ctx.db, ctx.renderId, cut.id, { state: 'failed', error: message });
    }
  }
  await finishRender(ctx, batch, dir);
}

export async function finishRender(ctx: RenderContext, cuts: Cut[], dir: string): Promise<void> {
  const job = renders.readRender(ctx.db, ctx.renderId);
  if (job?.state === 'cancelled') return;
  const allDone = job?.clips.every((c) => c.state === 'done') ?? false;
  if (!allDone) return renders.setRenderState(ctx.db, ctx.renderId, 'failed');
  const manifests = writeManifests(dir, cuts, ctx.settings.fps, ctx.project.title);
  const names = cuts.flatMap((c) => [`${c.code}.mp4`, `${c.code}.srt`, `${c.code}.vtt`]).concat(manifests);
  await buildZip(dir, names, join(dir, 'falvi-lote.zip'));
  renders.setRenderState(ctx.db, ctx.renderId, 'done', true);
}
