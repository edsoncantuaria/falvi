import { computed, onBeforeUnmount, ref, type Ref } from 'vue';
import type { RenderJob, RenderSettings } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import { showToast } from '../state/toast.ts';

const POLL_MS = 700;

/** Acompanha o último render do projeto: inicia, consulta até terminar e entrega o ZIP quando todos os clipes ficam prontos. */
export function useRenderJob(projectId: Ref<string | undefined>): {
  job: Ref<RenderJob | null>;
  running: Ref<boolean>;
  percent: Ref<number>;
  load: () => Promise<void>;
  start: (cutIds: string[], settings: RenderSettings) => Promise<void>;
  retry: (cutId: string) => Promise<void>;
  cancel: () => Promise<void>;
  resume: () => Promise<void>;
} {
  const job = ref<RenderJob | null>(null);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const running = computed(() => job.value?.state === 'running');
  const percent = computed(() => {
    const clips = job.value?.clips ?? [];
    return clips.length
      ? clips.reduce((n, c) => n + (c.state === 'done' ? 100 : c.state === 'rendering' ? c.pct : 0), 0) /
          clips.length
      : 0;
  });

  async function load(): Promise<void> {
    if (!projectId.value) return;
    const before = job.value?.state;
    job.value = await api<RenderJob | null>('GET', `/projects/${projectId.value}/render`);
    if (job.value?.state === 'running') timer = setTimeout(() => void load(), POLL_MS);
    else if (before === 'running') finish();
  }

  function finish(): void {
    const j = job.value;
    if (!j || !projectId.value || j.state === 'cancelled') return;
    if (j.zipReady) downloadZip(projectId.value, j.id);
    else showToast('Alguns clipes falharam. Use “Tentar de novo” na tira.', 'err');
  }

  async function start(cutIds: string[], settings: RenderSettings): Promise<void> {
    try {
      job.value = await api<RenderJob>('POST', `/projects/${projectId.value}/render`, {
        cutIds,
        ...settings,
      });
      timer = setTimeout(() => void load(), POLL_MS);
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Não foi possível iniciar o render.', 'err');
    }
  }

  async function retry(cutId: string): Promise<void> {
    if (!job.value) return;
    try {
      await api('POST', `/projects/${projectId.value}/render/${job.value.id}/retry/${cutId}`);
      await load();
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Não foi possível tentar de novo.', 'err');
    }
  }

  async function cancel(): Promise<void> {
    if (!job.value) return;
    try {
      await api('POST', `/projects/${projectId.value}/render/${job.value.id}/cancel`);
      if (timer) clearTimeout(timer);
      await load();
      showToast('Lote cancelado. Os clipes que já terminaram ficam guardados.', 'warn', {
        label: 'Retomar',
        onClick: () => void resume(),
      });
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Não foi possível cancelar o lote.', 'err');
    }
  }

  async function resume(): Promise<void> {
    if (!job.value) return;
    try {
      await api('POST', `/projects/${projectId.value}/render/${job.value.id}/resume`);
      await load();
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Não foi possível retomar o lote.', 'err');
    }
  }

  onBeforeUnmount(() => timer && clearTimeout(timer));
  return { job, running, percent, load, start, retry, cancel, resume };
}

export function downloadZip(projectId: string, renderId: string): void {
  const link = document.createElement('a');
  link.href = `/api/projects/${projectId}/render/${renderId}/zip`;
  link.download = 'falvi-lote.zip';
  link.click();
}
