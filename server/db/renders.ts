import { randomUUID } from 'node:crypto';
import type { Db } from './client.ts';
import type { ClipState, RenderClip, RenderJob, RenderSettings } from '../../shared/types.ts';

interface RenderRow extends Record<string, unknown> {
  id: string;
  state: RenderJob['state'];
  settings_json: string;
  zip_ready: number;
}

export function createRender(
  db: Db,
  projectId: string,
  settings: RenderSettings,
  clips: { id: string; code: string }[],
  now: number,
): string {
  return db.transaction(() => {
    const id = randomUUID();
    db.run(
      "INSERT INTO renders (id, project_id, state, settings_json, created_at) VALUES (?, ?, 'running', ?, ?)",
      id,
      projectId,
      JSON.stringify(settings),
      now,
    );
    for (const c of clips)
      db.run(
        "INSERT INTO render_clips (render_id, cut_id, code, state) VALUES (?, ?, ?, 'queued')",
        id,
        c.id,
        c.code,
      );
    return id;
  });
}

export function setClip(
  db: Db,
  renderId: string,
  cutId: string,
  patch: { state: ClipState; pct?: number; error?: string | null },
): void {
  db.run(
    'UPDATE render_clips SET state = ?, pct = COALESCE(?, pct), error = ? WHERE render_id = ? AND cut_id = ?',
    patch.state,
    patch.pct ?? null,
    patch.error ?? null,
    renderId,
    cutId,
  );
}

export function setRenderState(db: Db, renderId: string, state: RenderJob['state'], zipReady = false): void {
  db.run('UPDATE renders SET state = ?, zip_ready = ? WHERE id = ?', state, zipReady ? 1 : 0, renderId);
}

export function readRender(db: Db, id: string): RenderJob | null {
  const row = db.get<RenderRow>('SELECT * FROM renders WHERE id = ?', id);
  if (!row) return null;
  const clips = db.all<{ cut_id: string; code: string; state: ClipState; pct: number; error: string | null }>(
    'SELECT * FROM render_clips WHERE render_id = ? ORDER BY code',
    id,
  );
  const mapped: RenderClip[] = clips.map((c) => ({
    cutId: c.cut_id,
    code: c.code,
    state: c.state,
    pct: c.pct,
    error: c.error,
  }));
  return {
    id: row.id,
    state: row.state,
    settings: JSON.parse(row.settings_json) as RenderSettings,
    clips: mapped,
    zipReady: row.zip_ready === 1,
  };
}

/** Lê o lote só se ele pertence ao projeto: o id sozinho nunca basta para alcançar outro projeto. */
export function readProjectRender(db: Db, projectId: string, renderId: string): RenderJob | null {
  const owned = db.get<{ id: string }>(
    'SELECT id FROM renders WHERE id = ? AND project_id = ?',
    renderId,
    projectId,
  );
  return owned ? readRender(db, owned.id) : null;
}

export function latestRender(db: Db, projectId: string): RenderJob | null {
  const row = db.get<{ id: string }>(
    'SELECT id FROM renders WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1',
    projectId,
  );
  return row ? readRender(db, row.id) : null;
}

/** Cancela o lote: o clipe em curso termina, os que esperavam na fila viram cancelados. */
export function cancelRender(db: Db, renderId: string): void {
  db.run("UPDATE render_clips SET state = 'cancelled' WHERE render_id = ? AND state = 'queued'", renderId);
  db.run(
    "UPDATE renders SET state = 'cancelled', zip_ready = 0 WHERE id = ? AND state = 'running'",
    renderId,
  );
}

/** Renders que estavam rodando quando o servidor caiu viram falha, para a tela oferecer nova tentativa. */
export function failInterruptedRenders(db: Db): void {
  db.run(
    "UPDATE render_clips SET state = 'failed', error = 'Interrompido; tente de novo.' WHERE state IN ('queued','rendering')",
  );
  db.run("UPDATE renders SET state = 'failed' WHERE state = 'running'");
}
