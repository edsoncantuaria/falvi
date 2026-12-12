import { computed, reactive } from 'vue';
import type { Cut, ProjectDetail, ProjectSummary } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import { showToast } from './toast.ts';

const STORAGE_KEY = 'decupa.project';
const POLL_MS = 1200;
const USABLE = ['sugerido', 'revisando', 'exportado'];

export const bench = reactive({
  projects: [] as ProjectSummary[],
  projectsLoaded: false,
  projectsError: '',
  project: null as ProjectDetail | null,
  peaks: [] as number[],
  cutId: '',
  time: 0,
  playing: false,
  /** Sobe a cada troca de corte: dispara a lâmina nos quadros. */
  slice: 0,
});

export const currentCut = computed<Cut | null>(
  () => bench.project?.cuts.find((c) => c.id === bench.cutId) ?? bench.project?.cuts[0] ?? null,
);
export const liveCuts = computed<Cut[]>(() =>
  (bench.project?.cuts ?? []).filter((c) => c.status !== 'descartado'),
);
export const approvedCuts = computed<Cut[]>(() =>
  liveCuts.value.filter((c) => c.status === 'aprovado').sort((a, b) => a.start - b.start),
);
export const pendingCuts = computed<Cut[]>(() =>
  liveCuts.value.filter((c) => c.status === 'revisando' || c.status === 'sugerido'),
);

export function selectCut(id: string, notify = true): void {
  const cut = bench.project?.cuts.find((c) => c.id === id);
  if (!cut) return;
  bench.cutId = id;
  bench.time = cut.start + Math.min(5, (cut.end - cut.start) / 2);
  bench.playing = false;
  if (notify) bench.slice += 1;
}

function firstToReview(cuts: Cut[]): Cut | undefined {
  return (
    cuts.find((c) => c.status === 'revisando' || c.status === 'sugerido') ??
    cuts.find((c) => c.status !== 'descartado') ??
    cuts[0]
  );
}

export async function openProject(id: string, keepCut = false): Promise<void> {
  const detail = await api<ProjectDetail>('GET', `/projects/${id}`);
  const same = bench.project?.id === id;
  bench.project = detail;
  localStorage.setItem(STORAGE_KEY, id);
  if (!same) bench.peaks = [];
  if (!same || !keepCut || !detail.cuts.some((c) => c.id === bench.cutId)) {
    const first = firstToReview(detail.cuts);
    if (first) selectCut(first.id, false);
  }
  if (
    !same &&
    detail.status !== 'enviando' &&
    detail.status !== 'processando' &&
    detail.status !== 'falhou'
  ) {
    bench.peaks = await api<number[]>('GET', `/projects/${id}/peaks`).catch(() => []);
  }
}

export function closeProject(): void {
  bench.project = null;
  bench.cutId = '';
  localStorage.removeItem(STORAGE_KEY);
}

export async function refreshProjects(): Promise<void> {
  try {
    const before = new Map(bench.projects.map((p) => [p.id, p.status]));
    bench.projects = await api<ProjectSummary[]>('GET', '/projects');
    bench.projectsError = '';
    for (const p of bench.projects) {
      const was = before.get(p.id);
      if (was === 'processando' && p.status === 'sugerido')
        showToast(`Transcrição concluída: “${p.title}” tem ${p.cutsTotal} cortes sugeridos.`);
      if (was === 'processando' && p.status === 'falhou')
        showToast(`“${p.title}” não pôde ser processado.`, 'err');
    }
  } catch (error) {
    bench.projectsError =
      error instanceof ApiError ? error.message : 'Não foi possível carregar os projetos.';
  } finally {
    bench.projectsLoaded = true;
  }
}

/** Depois de listar, escolhe o projeto aberto: o último usado, ou o mais recente que já tem cortes. */
export async function restoreProject(): Promise<void> {
  const stored = localStorage.getItem(STORAGE_KEY);
  const pick =
    bench.projects.find((p) => p.id === stored && USABLE.includes(p.status)) ??
    bench.projects.find((p) => USABLE.includes(p.status));
  if (!pick) return closeProject();
  if (bench.project?.id !== pick.id) await openProject(pick.id);
}

let timer: ReturnType<typeof setInterval> | null = null;
const isBusy = (): boolean =>
  bench.projects.some((p) => p.status === 'processando' || p.status === 'enviando');

/** Enquanto algum vídeo estiver sendo processado, a lista se atualiza sozinha. */
export function startPolling(): void {
  if (timer) return;
  timer = setInterval(async () => {
    if (isBusy()) await refreshProjects();
  }, POLL_MS);
}

export function stopPolling(): void {
  if (timer) clearInterval(timer);
  timer = null;
}

export const projectCount = computed(() => bench.projects.length);
