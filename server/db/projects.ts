import { randomUUID } from 'node:crypto';
import type { Db } from './client.ts';
import type { Cue, Cut, CutStatus, ProjectStatus, ProjectSummary, Silence } from '../../shared/types.ts';

interface ProjectRow extends Record<string, unknown> {
  id: string;
  workspace_id: string;
  title: string;
  client: string;
  file_name: string;
  status: ProjectStatus;
  progress: number;
  duration_s: number | null;
  width: number | null;
  height: number | null;
  minutes_charged: number;
  error_code: string | null;
  error_message: string | null;
  has_proxy: number;
  ai_tokens: number;
  cues_json: string;
  silences_json: string;
}

interface CutRow extends Record<string, unknown> {
  id: string;
  project_id: string;
  position: number;
  title: string;
  start_s: number;
  end_s: number;
  status: CutStatus;
  crop: number;
}

export const cutCode = (position: number): string => `C${String(position).padStart(2, '0')}`;

const toCut = (r: CutRow): Cut => ({
  id: r.id,
  code: cutCode(r.position),
  title: r.title,
  start: r.start_s,
  end: r.end_s,
  status: r.status,
  crop: r.crop,
});

export function createProject(
  db: Db,
  input: { workspaceId: string; title: string; client: string; file: string; now: number },
): string {
  const id = randomUUID();
  db.run(
    "INSERT INTO projects (id, workspace_id, title, client, file_name, status, created_at) VALUES (?, ?, ?, ?, ?, 'enviando', ?)",
    id,
    input.workspaceId,
    input.title,
    input.client,
    input.file,
    input.now,
  );
  return id;
}

export function getProject(db: Db, id: string): ProjectRow | undefined {
  return db.get<ProjectRow>('SELECT * FROM projects WHERE id = ?', id);
}

export function listProjectRows(db: Db, workspaceId: string): ProjectRow[] {
  return db.all<ProjectRow>(
    'SELECT * FROM projects WHERE workspace_id = ? ORDER BY created_at DESC, rowid DESC',
    workspaceId,
  );
}

export function listCuts(db: Db, projectId: string): Cut[] {
  return db.all<CutRow>('SELECT * FROM cuts WHERE project_id = ? ORDER BY start_s', projectId).map(toCut);
}

export function summarize(db: Db, row: ProjectRow): ProjectSummary {
  const cuts = listCuts(db, row.id).filter((c) => c.status !== 'descartado');
  const duration = row.duration_s;
  return {
    id: row.id,
    title: row.title,
    client: row.client,
    file: row.file_name,
    durationS: duration,
    width: row.width,
    height: row.height,
    status: row.status,
    progress: row.progress,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    cutsOk: cuts.filter((c) => c.status === 'aprovado').length,
    cutsTotal: cuts.length,
    marks: duration ? cuts.map((c) => ({ at: (c.start / duration) * 100, ok: c.status === 'aprovado' })) : [],
    hasProxy: row.has_proxy === 1,
    aiTokens: row.ai_tokens,
    minutes: row.minutes_charged,
  };
}

export function readTranscript(row: ProjectRow): { cues: Cue[]; silences: Silence[] } {
  return { cues: JSON.parse(row.cues_json) as Cue[], silences: JSON.parse(row.silences_json) as Silence[] };
}

export function setProgress(db: Db, id: string, status: ProjectStatus, progress: number): void {
  db.run(
    'UPDATE projects SET status = ?, progress = ?, error_code = NULL, error_message = NULL WHERE id = ?',
    status,
    progress,
    id,
  );
}

export function setFailure(db: Db, id: string, code: string, message: string): void {
  db.run(
    "UPDATE projects SET status = 'falhou', error_code = ?, error_message = ? WHERE id = ?",
    code,
    message,
    id,
  );
}

export function setMedia(
  db: Db,
  id: string,
  media: { durationS: number; width: number; height: number },
): void {
  db.run(
    'UPDATE projects SET duration_s = ?, width = ?, height = ? WHERE id = ?',
    media.durationS,
    media.width,
    media.height,
    id,
  );
}

export function saveTranscript(db: Db, id: string, cues: Cue[], silences: Silence[]): void {
  db.run(
    'UPDATE projects SET cues_json = ?, silences_json = ? WHERE id = ?',
    JSON.stringify(cues),
    JSON.stringify(silences),
    id,
  );
}

export function saveCues(db: Db, id: string, cues: Cue[]): void {
  db.run('UPDATE projects SET cues_json = ? WHERE id = ?', JSON.stringify(cues), id);
}

export function finishProject(
  db: Db,
  id: string,
  input: { proxy: boolean; minutes: number; aiTokens: number },
): void {
  db.run(
    "UPDATE projects SET status = 'sugerido', progress = 100, has_proxy = ?, minutes_charged = ?, ai_tokens = ? WHERE id = ?",
    input.proxy ? 1 : 0,
    input.minutes,
    input.aiTokens,
    id,
  );
}

export function replaceCuts(
  db: Db,
  projectId: string,
  cuts: { title: string; start: number; end: number; crop: number }[],
): void {
  db.transaction(() => {
    db.run('DELETE FROM cuts WHERE project_id = ?', projectId);
    cuts.forEach((c, i) =>
      db.run(
        "INSERT INTO cuts (id, project_id, position, title, start_s, end_s, status, crop) VALUES (?, ?, ?, ?, ?, ?, 'sugerido', ?)",
        randomUUID(),
        projectId,
        i + 1,
        c.title,
        c.start,
        c.end,
        c.crop,
      ),
    );
  });
}

export function addCut(
  db: Db,
  projectId: string,
  input: { title: string; start: number; end: number; crop: number },
): Cut {
  const next = db.get<{ n: number }>(
    'SELECT COALESCE(MAX(position), 0) + 1 AS n FROM cuts WHERE project_id = ?',
    projectId,
  );
  const id = randomUUID();
  db.run(
    "INSERT INTO cuts (id, project_id, position, title, start_s, end_s, status, crop) VALUES (?, ?, ?, ?, ?, ?, 'revisando', ?)",
    id,
    projectId,
    next?.n ?? 1,
    input.title,
    input.start,
    input.end,
    input.crop,
  );
  syncStatus(db, projectId);
  return toCut(db.get<CutRow>('SELECT * FROM cuts WHERE id = ?', id) as CutRow);
}

export function getCut(db: Db, projectId: string, cutId: string): Cut | undefined {
  const row = db.get<CutRow>('SELECT * FROM cuts WHERE id = ? AND project_id = ?', cutId, projectId);
  return row ? toCut(row) : undefined;
}

export interface CutPatch {
  start?: number;
  end?: number;
  crop?: number;
  title?: string;
  status?: CutStatus;
}

export function updateCut(db: Db, projectId: string, cutId: string, patch: CutPatch): Cut | undefined {
  const current = getCut(db, projectId, cutId);
  if (!current) return undefined;
  const next = { ...current, ...patch };
  // mexer no enquadramento ou nos tempos de um corte aprovado devolve o corte para revisão
  const moved = patch.start !== undefined || patch.end !== undefined || patch.crop !== undefined;
  const status = patch.status ?? (moved && current.status === 'aprovado' ? 'revisando' : current.status);
  db.run(
    'UPDATE cuts SET start_s = ?, end_s = ?, crop = ?, title = ?, status = ? WHERE id = ?',
    next.start,
    next.end,
    next.crop,
    next.title,
    status,
    cutId,
  );
  syncStatus(db, projectId);
  return getCut(db, projectId, cutId);
}

export function markExported(db: Db, projectId: string): void {
  db.run(
    "UPDATE projects SET status = 'exportado' WHERE id = ? AND status IN ('sugerido','revisando','exportado')",
    projectId,
  );
}

/** Estado do projeto depois de uma decisão sobre os cortes. */
function syncStatus(db: Db, projectId: string): void {
  const open = db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM cuts WHERE project_id = ? AND status != 'sugerido'",
    projectId,
  );
  db.run(
    "UPDATE projects SET status = ? WHERE id = ? AND status IN ('sugerido','revisando','exportado')",
    (open?.n ?? 0) > 0 ? 'revisando' : 'sugerido',
    projectId,
  );
}

export function deleteProject(db: Db, id: string): void {
  db.run('DELETE FROM projects WHERE id = ?', id);
}

export function minutesUsed(db: Db, workspaceId: string): { id: string; title: string; minutes: number }[] {
  return db.all<{ id: string; title: string; minutes: number }>(
    'SELECT id, title, minutes_charged AS minutes FROM projects WHERE workspace_id = ? AND minutes_charged > 0 ORDER BY created_at',
    workspaceId,
  );
}
