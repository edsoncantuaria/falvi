import { clampCrop, validateCutRange } from '@shared/limits.ts';
import { retimeCue } from '@shared/cues.ts';
import type { Cue, Cut } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import { bench, currentCut, liveCuts, openProject, refreshProjects, selectCut } from './bench.ts';
import { showToast } from './toast.ts';

const SAVE_DELAY_MS = 250;
const NEW_CUT_SECONDS = 30;
const NEW_CUT_GAP_SECONDS = 3;

type Patch = Partial<Pick<Cut, 'start' | 'end' | 'crop' | 'title' | 'status'>>;

const pending = new Map<string, Patch>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function describe(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível salvar. Tente de novo.';
}

async function flush(): Promise<void> {
  const project = bench.project;
  if (!project) return;
  const batch = [...pending.entries()];
  pending.clear();
  saveTimer = null;
  for (const [id, patch] of batch) {
    try {
      const saved = await api<Cut>('PATCH', `/projects/${project.id}/cuts/${id}`, patch);
      const local = project.cuts.find((c) => c.id === id);
      if (local) Object.assign(local, { status: saved.status });
    } catch (error) {
      showToast(describe(error), 'err');
      await openProject(project.id, true);
    }
  }
  await refreshProjects();
}

/** Aplica na hora na tela e agrupa as gravações: arrastar uma alça não pode mandar 60 requisições por segundo. */
function change(cut: Cut, patch: Patch, immediate = false): void {
  Object.assign(cut, patch);
  if (patch.start !== undefined || patch.end !== undefined || patch.crop !== undefined) {
    if (cut.status === 'aprovado') cut.status = 'revisando';
  }
  pending.set(cut.id, { ...pending.get(cut.id), ...patch });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flush(), immediate ? 0 : SAVE_DELAY_MS);
}

export function setCrop(cut: Cut, value: number): void {
  change(cut, { crop: clampCrop(value) });
}

/** Move a entrada ou a saída. Devolve o motivo quando o corte não pode ficar assim. */
export function trim(cut: Cut, edge: 'start' | 'end', value: number): string | null {
  const duration = bench.project?.durationS ?? 0;
  const next = { start: cut.start, end: cut.end, [edge]: Math.max(0, Math.min(duration, value)) };
  const others = liveCuts.value.filter((c) => c.id !== cut.id);
  const problem = validateCutRange(next, others, duration);
  if (problem) return problem;
  change(cut, { [edge]: next[edge] });
  bench.time = edge === 'start' ? cut.start : Math.max(cut.start, cut.end - 2);
  return null;
}

export function approve(cut: Cut): void {
  change(cut, { status: 'aprovado' }, true);
}

export function reject(cut: Cut): void {
  change(cut, { status: 'descartado' }, true);
}

/** Próximo corte esperando decisão, depois do atual (e, se não houver, qualquer outro). */
export function nextToReview(): Cut | undefined {
  const open = liveCuts.value.filter((c) => c.status === 'revisando' || c.status === 'sugerido');
  const here = currentCut.value;
  return open.find((c) => here && c.start > here.start) ?? open.find((c) => c.id !== here?.id);
}

export async function addCut(): Promise<void> {
  const project = bench.project;
  const cut = currentCut.value;
  if (!project || !cut) return;
  let start = cut.end + NEW_CUT_GAP_SECONDS;
  for (const c of [...liveCuts.value].sort((a, b) => a.start - b.start)) {
    if (start < c.end && start + NEW_CUT_SECONDS > c.start) start = c.end + NEW_CUT_GAP_SECONDS;
  }
  start = Math.round(start);
  try {
    const created = await api<Cut>('POST', `/projects/${project.id}/cuts`, {
      start,
      end: start + NEW_CUT_SECONDS,
    });
    project.cuts.push(created);
    selectCut(created.id);
    showToast(`Corte ${created.code} criado. Ajuste as alças na partitura.`);
  } catch (error) {
    showToast(describe(error), 'err');
  }
}

export async function saveCue(cue: Cue, text: string): Promise<boolean> {
  const project = bench.project;
  if (!project) return false;
  try {
    await api('PUT', `/projects/${project.id}/cues/${cue.id}`, { text });
    Object.assign(cue, retimeCue(cue, text));
    return true;
  } catch (error) {
    showToast(describe(error), 'err');
    return false;
  }
}
