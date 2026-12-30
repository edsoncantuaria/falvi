import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, requireCan } from '../auth/middleware.ts';
import { hashToken, newToken } from '../auth/crypto.ts';
import { limits, rateLimit } from '../auth/rate-limit.ts';
import * as projects from '../db/projects.ts';
import type { Deps } from '../deps.ts';
import { HttpError, errorBody, appUrl, readBody, type Env } from '../http.ts';
import { thumbNameAt } from '../services/previews.ts';
import { serveFile } from '../services/serve-file.ts';
import { ProjectFiles } from '../services/storage.ts';
import { projectOf } from './access.ts';

const WEEK = 7 * 86_400_000;

/** Cria o link de revisão que o cliente abre sem conta (vale 7 dias). */
export function reviewLinkRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));
  app.post('/:id/review-link', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    const token = newToken();
    deps.db.run(
      'INSERT INTO review_links (token_hash, project_id, expires_at) VALUES (?, ?, ?)',
      hashToken(token),
      row.id,
      deps.now() + WEEK,
    );
    return c.json({ url: appUrl(deps, `/revisao/${token}`), expiresAt: deps.now() + WEEK }, 201);
  });

  /** Diz se há link vivo, sem revelar o token (que só existe no momento da criação). */
  app.get('/:id/review-link', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    const live = deps.db.get<{ expires_at: number }>(
      'SELECT MAX(expires_at) AS expires_at FROM review_links WHERE project_id = ? AND expires_at > ?',
      row.id,
      deps.now(),
    );
    return c.json({ active: live?.expires_at != null, expiresAt: live?.expires_at ?? null });
  });

  app.delete('/:id/review-link', requireCan('render'), (c) => {
    const row = projectOf(deps, c);
    deps.db.run('DELETE FROM review_links WHERE project_id = ?', row.id);
    return c.json({ ok: true });
  });
  return app;
}

/** Rotas públicas da revisão: o token do link é a única credencial e só alcança cortes aprovados. */
export function reviewRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(rateLimit('review', limits(deps, 6)));

  const projectFor = (token: string): NonNullable<ReturnType<typeof projects.getProject>> => {
    const link = deps.db.get<{ project_id: string }>(
      'SELECT project_id FROM review_links WHERE token_hash = ? AND expires_at > ?',
      hashToken(token),
      deps.now(),
    );
    const row = link ? projects.getProject(deps.db, link.project_id) : undefined;
    if (!row) throw new HttpError(404, 'DEC-404', 'Este link de revisão expirou ou não existe.');
    return row;
  };

  app.get('/:token', (c) => {
    const row = projectFor(c.req.param('token'));
    const cuts = projects
      .listCuts(deps.db, row.id)
      .filter((x) => x.status !== 'descartado' && x.status !== 'sugerido');
    const { cues } = projects.readTranscript(row);
    return c.json({
      title: row.title,
      durationS: row.duration_s,
      hasProxy: row.has_proxy === 1,
      cuts,
      cues: cues.filter((q) => cuts.some((x) => q.end > x.start && q.start < x.end)),
    });
  });

  app.post('/:token/cuts/:cutId', async (c) => {
    const row = projectFor(c.req.param('token'));
    const body = await readBody(c, z.object({ decision: z.enum(['aprovado', 'descartado']) }));
    // o link decide só o que ele mostra: um corte que ainda é sugestão não saiu da bancada
    const current = projects.getCut(deps.db, row.id, c.req.param('cutId'));
    if (!current || current.status === 'sugerido')
      throw new HttpError(404, 'DEC-404', 'Corte não encontrado.');
    const cut = projects.updateCut(deps.db, row.id, current.id, { status: body.decision });
    return c.json(cut);
  });

  app.get('/:token/proxy', (c) =>
    serveFile(
      c,
      new ProjectFiles(deps.config.DATA_DIR, projectFor(c.req.param('token')).id).proxy,
      'video/webm',
    ),
  );

  app.get('/:token/thumb', (c) => {
    const row = projectFor(c.req.param('token'));
    const name = thumbNameAt(
      new ProjectFiles(deps.config.DATA_DIR, row.id).thumbsDir,
      Number(c.req.query('t') ?? 0),
    );
    return name
      ? serveFile(c, name, 'image/jpeg')
      : c.json(errorBody('Miniatura indisponível.', 'DEC-404'), 404);
  });

  return app;
}
