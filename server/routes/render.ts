import { join } from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Cut } from '../../shared/types.ts';
import { requireAuth, requireCan } from '../auth/middleware.ts';
import * as projects from '../db/projects.ts';
import * as renders from '../db/renders.ts';
import type { Deps } from '../deps.ts';
import { HttpError, notFound, readBody, type Env } from '../http.ts';
import { captionLines, toCsv, toEdl, toSrt, toVtt } from '../services/captions.ts';
import { ffmpegAvailable } from '../services/ffmpeg.ts';
import { runRender, type RenderContext } from '../services/render.ts';
import { serveFile } from '../services/serve-file.ts';
import { ProjectFiles } from '../services/storage.ts';
import { projectOf } from './access.ts';

const startSchema = z.object({
  cutIds: z.array(z.string()).min(1, 'Selecione pelo menos um clipe.'),
  style: z.enum(['caixa', 'palavra', 'contorno']).default('caixa'),
  fps: z.union([z.literal(30), z.literal(60)]).default(30),
});

export function renderRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));

  const context = (projectId: string, renderId: string): RenderContext => {
    const row = projects.getProject(deps.db, projectId);
    if (!row) throw notFound('Projeto');
    const job = renders.readRender(deps.db, renderId);
    return {
      db: deps.db,
      dataDir: deps.config.DATA_DIR,
      renderId,
      settings: job?.settings ?? { style: 'caixa', fps: 30 },
      project: { id: row.id, title: row.title, file: row.file_name, cues: projects.readTranscript(row).cues },
    };
  };

  app.post('/:id/render', requireCan('render'), async (c) => {
    const row = projectOf(deps, c);
    const body = await readBody(c, startSchema);
    const approved = projects
      .listCuts(deps.db, row.id)
      .filter((x) => x.status === 'aprovado' && body.cutIds.includes(x.id));
    if (!approved.length) throw new HttpError(422, 'DEC-422', 'Só cortes aprovados entram no lote.');
    if (!(await ffmpegAvailable()))
      throw new HttpError(503, 'DEC-500', 'O ffmpeg não está instalado neste servidor.');
    const settings = { style: body.style, fps: body.fps };
    const renderId = renders.createRender(deps.db, row.id, settings, approved, deps.now());
    deps.jobs.enqueue(async () => {
      await runRender(context(row.id, renderId), approved);
      projects.markExported(deps.db, row.id);
    });
    return c.json(renders.readRender(deps.db, renderId), 202);
  });

  app.get('/:id/render', (c) => c.json(renders.latestRender(deps.db, projectOf(deps, c).id)));

  app.post('/:id/render/:renderId/retry/:cutId', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    const job = renders.readProjectRender(deps.db, row.id, c.req.param('renderId'));
    const clip = job?.clips.find((x) => x.cutId === c.req.param('cutId'));
    if (!job || !clip || (clip.state !== 'failed' && clip.state !== 'cancelled'))
      throw new HttpError(409, 'DEC-409', 'Só dá para tentar de novo um clipe que falhou ou foi cancelado.');
    const all = projects.listCuts(deps.db, row.id).filter((x) => job.clips.some((k) => k.cutId === x.id));
    const target = all.filter((x) => x.id === clip.cutId);
    renders.setClip(deps.db, job.id, clip.cutId, { state: 'queued', pct: 0 });
    renders.setRenderState(deps.db, job.id, 'running');
    deps.jobs.enqueue(() => runRender(context(row.id, job.id), target, all));
    return c.json({ ok: true }, 202);
  });

  app.post('/:id/render/:renderId/cancel', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    const job = renders.readProjectRender(deps.db, row.id, c.req.param('renderId'));
    if (!job || job.state !== 'running')
      throw new HttpError(409, 'DEC-409', 'Só dá para cancelar um lote que ainda está rodando.');
    renders.cancelRender(deps.db, job.id);
    return c.json({ ok: true });
  });

  /** Retoma um lote cancelado ou com falhas: só os clipes que não terminaram voltam para a fila. */
  app.post('/:id/render/:renderId/resume', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    const job = renders.readProjectRender(deps.db, row.id, c.req.param('renderId'));
    const open = job?.clips.filter((x) => x.state === 'failed' || x.state === 'cancelled') ?? [];
    if (!job || job.state === 'running' || !open.length)
      throw new HttpError(409, 'DEC-409', 'Não há clipes pendentes neste lote.');
    const all = projects.listCuts(deps.db, row.id).filter((x) => job.clips.some((k) => k.cutId === x.id));
    const target = all.filter((x) => open.some((k) => k.cutId === x.id));
    for (const clip of open) renders.setClip(deps.db, job.id, clip.cutId, { state: 'queued', pct: 0 });
    renders.setRenderState(deps.db, job.id, 'running');
    deps.jobs.enqueue(() => runRender(context(row.id, job.id), target, all));
    return c.json({ ok: true }, 202);
  });

  app.get('/:id/render/:renderId/clip/:code', (c) => {
    const row = projectOf(deps, c);
    const file = join(
      new ProjectFiles(deps.config.DATA_DIR, row.id).renderDir(c.req.param('renderId')),
      `${c.req.param('code').replace(/[^A-Za-z0-9]/g, '')}.mp4`,
    );
    return serveFile(c, file, 'video/mp4', `${c.req.param('code')}.mp4`);
  });

  app.get('/:id/render/:renderId/zip', (c) => {
    const row = projectOf(deps, c);
    const job = renders.readProjectRender(deps.db, row.id, c.req.param('renderId'));
    if (!job?.zipReady)
      throw new HttpError(409, 'DEC-409', 'O ZIP só fica pronto quando todos os clipes terminam.');
    return serveFile(
      c,
      join(new ProjectFiles(deps.config.DATA_DIR, row.id).renderDir(job.id), 'falvi-lote.zip'),
      'application/zip',
      'falvi-lote.zip',
    );
  });

  /** Só legendas e tempos, sem renderizar vídeo: serve para quem edita em outro programa. */
  app.get('/:id/export/text', (c) => {
    const row = projectOf(deps, c);
    const ids = (c.req.query('cuts') ?? '').split(',').filter(Boolean);
    const cuts: Cut[] = projects
      .listCuts(deps.db, row.id)
      .filter((x) => x.status === 'aprovado' && (!ids.length || ids.includes(x.id)));
    if (!cuts.length) throw new HttpError(422, 'DEC-422', 'Nenhum corte aprovado para exportar.');
    const { cues } = projects.readTranscript(row);
    const entries: Record<string, Uint8Array> = {
      'cortes.csv': strToU8(toCsv(cuts)),
      'cortes.edl': strToU8(toEdl(cuts, 30, row.title)),
    };
    for (const cut of cuts) {
      const lines = captionLines(cues, cut);
      entries[`${cut.code}.srt`] = strToU8(toSrt(lines));
      entries[`${cut.code}.vtt`] = strToU8(toVtt(lines));
    }
    return new Response(Buffer.from(zipSync(entries)), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="falvi-legendas-e-tempos.zip"',
      },
    });
  });

  return app;
}
