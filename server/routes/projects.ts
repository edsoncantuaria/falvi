import { createWriteStream, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebStream } from 'node:stream/web';
import { pipeline } from 'node:stream/promises';
import { Hono } from 'hono';
import { z } from 'zod';
import { MAX_VIDEO_BYTES } from '../../shared/limits.ts';
import type { ProjectDetail } from '../../shared/types.ts';
import { limits, rateLimit } from '../auth/rate-limit.ts';
import { seesClient } from '../auth/policy.ts';
import { requireAuth, requireCan } from '../auth/middleware.ts';
import * as projects from '../db/projects.ts';
import type { Deps } from '../deps.ts';
import { HttpError, errorBody, notFound, readBody, type Env } from '../http.ts';
import { CANCELLED_CODE, runPipeline, type PipelineDeps } from '../services/pipeline.ts';
import { thumbNameAt } from '../services/previews.ts';
import { serveFile } from '../services/serve-file.ts';
import { ProjectFiles, isVideoName } from '../services/storage.ts';
import { parseSubtitles } from '../services/subtitle-import.ts';
import { projectOf } from './access.ts';

const MAX_SUBTITLE_BYTES = 5 * 1024 * 1024;

const createSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Informe um título com pelo menos 4 caracteres.')
    .max(160, 'Use até 160 caracteres no título.'),
  client: z.string().trim().max(80, 'Use até 80 caracteres.').default(''),
  file: z
    .string()
    .trim()
    .min(1, 'Escolha o arquivo de vídeo que será enviado.')
    .max(255)
    .refine(isVideoName, 'Use um arquivo .mp4, .mov ou .mkv.'),
  size: z.number().int().positive('O arquivo está vazio.').max(MAX_VIDEO_BYTES, 'O arquivo passa de 4 GB.'),
});

export function pipelineDeps(deps: Deps): PipelineDeps {
  return {
    db: deps.db,
    dataDir: deps.config.DATA_DIR,
    transcriber: deps.transcriber,
    curator: deps.curator,
    log: (message, error) => console.warn(message, error ?? ''),
  };
}

export function projectRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));
  const files = (id: string): ProjectFiles => new ProjectFiles(deps.config.DATA_DIR, id);

  app.get('/', (c) => {
    const p = c.get('principal');
    const rows = projects.listProjectRows(deps.db, p.workspaceId).filter((r) => seesClient(p, r.client));
    return c.json(rows.map((r) => projects.summarize(deps.db, r)));
  });

  app.post('/', requireCan('upload'), rateLimit('upload', limits(deps, 2)), async (c) => {
    const p = c.get('principal');
    const body = await readBody(c, createSchema);
    const client = p.role === 'Dona' || p.space === 'Todos os clientes' ? body.client : p.space;
    const id = projects.createProject(deps.db, {
      workspaceId: p.workspaceId,
      title: body.title,
      client,
      file: body.file,
      now: deps.now(),
    });
    files(id).ensure();
    return c.json({ id }, 201);
  });

  app.put('/:id/subtitles', requireCan('upload'), async (c) => {
    const row = projectOf(deps, c);
    if (row.status !== 'enviando')
      throw new HttpError(409, 'DEC-409', 'A legenda precisa ser enviada antes do vídeo.');
    const text = await c.req.text();
    if (text.length > MAX_SUBTITLE_BYTES) throw new HttpError(413, 'DEC-413', 'A legenda passa de 5 MB.');
    if (!parseSubtitles(text).length)
      throw new HttpError(
        422,
        'DEC-422',
        'Não foi possível ler tempos e falas nesta legenda. Use um .srt ou .vtt válido.',
      );
    writeFileSync(files(row.id).ensure().subtitleImport, text);
    return c.json({ ok: true });
  });

  app.put('/:id/video', requireCan('upload'), async (c) => {
    const row = projectOf(deps, c);
    if (row.status !== 'enviando') throw new HttpError(409, 'DEC-409', 'Este projeto já recebeu o vídeo.');
    if (!c.req.raw.body) throw new HttpError(422, 'DEC-422', 'O arquivo está vazio.');
    const target = files(row.id).ensure().source(row.file_name);
    const declared = Number(c.req.header('content-length') ?? 0);
    let received = 0;
    let shown = 0;
    const counted = Readable.fromWeb(c.req.raw.body as NodeWebStream<Uint8Array>);
    counted.on('data', (chunk: Buffer) => {
      received += chunk.length;
      const pct = declared > 0 ? Math.min(24, Math.floor((received / declared) * 25)) : 0;
      if (pct > shown) {
        shown = pct;
        if (projects.getProject(deps.db, row.id)?.error_code !== CANCELLED_CODE)
          projects.setProgress(deps.db, row.id, 'enviando', pct);
      }
      if (received > MAX_VIDEO_BYTES) counted.destroy(new Error('limite'));
    });
    try {
      await pipeline(counted, createWriteStream(target));
    } catch {
      rmSync(target, { force: true });
      throw new HttpError(413, 'DEC-413', 'O envio foi interrompido ou o arquivo passa de 4 GB.');
    }
    if (projects.getProject(deps.db, row.id)?.error_code === CANCELLED_CODE)
      return c.json({ ok: true, cancelled: true }, 202);
    projects.setProgress(deps.db, row.id, 'processando', 25);
    deps.jobs.enqueue(() => runPipeline(pipelineDeps(deps), row.id));
    return c.json({ ok: true }, 202);
  });

  app.post('/:id/cancel', requireCan('upload'), (c) => {
    const row = projectOf(deps, c);
    if (row.status !== 'processando' && row.status !== 'enviando')
      throw new HttpError(409, 'DEC-409', 'Só dá para cancelar um vídeo que ainda está sendo processado.');
    projects.setFailure(
      deps.db,
      row.id,
      CANCELLED_CODE,
      'Processamento cancelado. Tente de novo quando quiser.',
    );
    return c.json({ ok: true });
  });

  app.post('/:id/retry', requireCan('upload'), (c) => {
    const row = projectOf(deps, c);
    if (row.status !== 'falhou')
      throw new HttpError(409, 'DEC-409', 'Só dá para tentar de novo um projeto que falhou.');
    if (!existsSync(files(row.id).source(row.file_name)))
      throw new HttpError(409, 'DEC-409', 'O vídeo não chegou completo. Envie o arquivo de novo.');
    projects.setProgress(deps.db, row.id, 'processando', 25);
    deps.jobs.enqueue(() => runPipeline(pipelineDeps(deps), row.id));
    return c.json({ ok: true }, 202);
  });

  app.get('/:id', (c) => {
    const row = projectOf(deps, c);
    const transcript = projects.readTranscript(row);
    const detail: ProjectDetail = {
      ...projects.summarize(deps.db, row),
      cuts: projects.listCuts(deps.db, row.id),
      ...transcript,
    };
    return c.json(detail);
  });

  app.delete('/:id', requireCan('delete-project'), (c) => {
    const row = projectOf(deps, c);
    projects.deleteProject(deps.db, row.id);
    files(row.id).remove();
    return c.json({ ok: true });
  });

  app.get('/:id/peaks', (c) => {
    const row = projectOf(deps, c);
    const path = files(row.id).peaks;
    if (!existsSync(path)) throw notFound('Forma de onda');
    return c.json(JSON.parse(readFileSync(path, 'utf8')) as number[]);
  });

  app.get('/:id/proxy', (c) => serveFile(c, files(projectOf(deps, c).id).proxy, 'video/webm'));

  app.get('/:id/thumb', (c) => {
    const row = projectOf(deps, c);
    const name = thumbNameAt(files(row.id).thumbsDir, Number(c.req.query('t') ?? 0));
    return name
      ? serveFile(c, name, 'image/jpeg')
      : c.json(errorBody('Miniatura indisponível.', 'DEC-404'), 404);
  });

  return app;
}
