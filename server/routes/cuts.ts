import { Hono } from 'hono';
import { z } from 'zod';
import { FRAME_RATIO, MAX_CROP, clampCrop, validateCutRange } from '../../shared/limits.ts';
import { retimeCue } from '../../shared/cues.ts';
import { can } from '../auth/policy.ts';
import { requireAuth, requireCan } from '../auth/middleware.ts';
import * as projects from '../db/projects.ts';
import type { Deps } from '../deps.ts';
import { HttpError, notFound, readBody, type Env } from '../http.ts';
import { projectOf } from './access.ts';

const patchSchema = z
  .object({
    start: z.number().finite().optional(),
    end: z.number().finite().optional(),
    crop: z
      .number()
      .min(0)
      .max(MAX_CROP + 0.001)
      .optional(),
    title: z.string().trim().min(1, 'O corte precisa de um título.').max(80).optional(),
    status: z.enum(['revisando', 'aprovado', 'descartado']).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nada para alterar.');

export function cutRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));

  app.post('/:id/cuts', requireCan('edit'), async (c) => {
    const row = projectOf(deps, c);
    const body = await readBody(c, z.object({ start: z.number().finite(), end: z.number().finite() }));
    const others = projects.listCuts(deps.db, row.id).filter((x) => x.status !== 'descartado');
    const problem = validateCutRange(body, others, row.duration_s ?? 0);
    if (problem) throw new HttpError(422, 'DEC-422', problem);
    return c.json(
      projects.addCut(deps.db, row.id, {
        title: 'Corte manual',
        start: body.start,
        end: body.end,
        crop: clampCrop(0.5 - FRAME_RATIO / 2),
      }),
      201,
    );
  });

  app.patch('/:id/cuts/:cutId', async (c) => {
    const p = c.get('principal');
    const row = projectOf(deps, c);
    const body = await readBody(c, patchSchema);
    const current = projects.getCut(deps.db, row.id, c.req.param('cutId'));
    if (!current) throw notFound('Corte');
    const decisionOnly = Object.keys(body).every((k) => k === 'status');
    if (!decisionOnly && !can(p, 'edit'))
      throw new HttpError(403, 'DEC-403', 'Seu papel na equipe só permite aprovar ou rejeitar cortes.');
    const next = { start: body.start ?? current.start, end: body.end ?? current.end };
    if (body.start !== undefined || body.end !== undefined) {
      const others = projects
        .listCuts(deps.db, row.id)
        .filter((x) => x.id !== current.id && x.status !== 'descartado');
      const problem = validateCutRange(next, others, row.duration_s ?? 0);
      if (problem) throw new HttpError(422, 'DEC-422', problem);
    }
    return c.json(projects.updateCut(deps.db, row.id, current.id, body));
  });

  app.put('/:id/cues/:cueId', requireCan('edit'), async (c) => {
    const row = projectOf(deps, c);
    const body = await readBody(
      c,
      z.object({
        text: z.string().trim().min(1, 'A legenda não pode ficar vazia.').max(600, 'Use até 600 caracteres.'),
      }),
    );
    const { cues } = projects.readTranscript(row);
    const index = cues.findIndex((q) => q.id === c.req.param('cueId'));
    const cue = cues[index];
    if (!cue) throw notFound('Fala');
    const updated = retimeCue(cue, body.text);
    cues[index] = updated;
    projects.saveCues(deps.db, row.id, cues);
    return c.json(updated);
  });

  return app;
}
