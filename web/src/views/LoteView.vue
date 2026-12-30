<template>
  <StateCard v-if="!project" :title="t('batch.noVideoTitle')" :text="t('batch.noVideoText')">
    <button type="button" class="btn btn-primary" @click="router.push('/app/projetos')">
      {{ t('common.goIngest') }}
    </button>
  </StateCard>
  <section v-else class="app-view is-active" aria-labelledby="export-heading">
    <div class="view-header">
      <div>
        <h1 id="export-heading">{{ t('batch.title') }}</h1>
        <p class="view-sub">{{ t('batch.sub') }}</p>
      </div>
    </div>

    <StateCard
      v-if="outcome"
      class="done"
      :tone="outcome.cancelled ? undefined : outcome.failed ? 'err' : 'ok'"
      :title="t(outcome.cancelled ? 'batch.cancelled' : outcome.failed ? 'batch.failed' : 'batch.done')"
      :text="outcome.text"
    >
      <button v-if="canResume" type="button" class="btn btn-primary btn-sm" @click="resume">
        {{ t('batch.resume') }}
      </button>
    </StateCard>

    <div class="batch">
      <section class="panel folha" aria-labelledby="folha-title">
        <header class="folha-head">
          <h2 id="folha-title">{{ t('batch.sheet') }}</h2>
          <InfoPopover :label="t('batch.sheetHelpLabel')" left>
            {{ t('batch.sheetHelp') }}
          </InfoPopover>
          <ToggleControl
            kind="checkbox"
            :model-value="chosen.length === approved.length && approved.length > 0"
            :mixed="chosen.length > 0 && chosen.length < approved.length"
            @update:model-value="selectAll"
          >
            {{ t('batch.all') }}
          </ToggleControl>
          <strong class="tabular">{{ tn('batch.count', chosen.length, { time: tc(total) }) }}</strong>
        </header>
        <ul class="strips">
          <StateCard v-if="!approved.length" :title="t('batch.emptyTitle')" :text="t('batch.emptyText')">
            <button type="button" class="btn btn-primary btn-sm" @click="router.push('/app/bancada')">
              {{ t('batch.back') }}
            </button>
          </StateCard>
          <StripCard
            v-for="c in approved"
            :key="c.id"
            :cut="c"
            :project-id="project.id"
            :duration="project.durationS ?? 1"
            :cues="project.cues"
            :off="excluded.has(c.id)"
            :style="settings.style"
            :zone="ZONES[settings.zone]"
            :guide="settings.guide"
            :clip="job?.clips.find((k) => k.cutId === c.id) ?? null"
            :render-id="job?.id ?? null"
            @toggle="toggle(c.id)"
            @retry="retry(c.id)"
          />
        </ul>
        <p class="safe-note">
          {{ settings.guide ? t('batch.safe', { app: ZONES[settings.zone].name }) : '' }}
        </p>
      </section>

      <div class="side">
        <button type="button" class="btn btn-secondary" @click="ajustesOpen = true">
          {{ t('batch.settings') }}
        </button>
        <Romaneio
          :n="chosen.length"
          :codes="chosen.map((c) => c.code).join(', ')"
          :running="running"
          :percent="percent"
          :status="status"
          :review-url="reviewUrl"
          :review-active="reviewActive"
          :can-resume="canResume"
          @render="render"
          @review="createReviewLink"
          @copy="copyReview"
          @text="downloadText"
          @cli="cliOpen = true"
          @cancel="cancel"
          @resume="resume"
          @revoke="revokeLink"
        />
      </div>
    </div>

    <ModalDialog
      :open="ajustesOpen"
      :title="t('batch.settings')"
      title-id="ajustes-title"
      top
      @close="ajustesOpen = false"
    >
      <Ajustes
        v-model:style="settings.style"
        v-model:zone="settings.zone"
        v-model:guide="settings.guide"
        v-model:fps="settings.fps"
      />
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" @click="ajustesOpen = false">
          {{ t('batch.apply') }}
        </button>
      </div>
    </ModalDialog>

    <ModalDialog :open="cliOpen" :title="t('batch.cliTitle')" title-id="cli-title" @close="cliOpen = false">
      <p class="modal-body">
        {{ t('batch.cliText') }}
      </p>
      <pre class="cli-code" tabindex="0" :aria-label="t('batch.command')">{{ cliCommand }}</pre>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="cliOpen = false">
          {{ t('common.close') }}
        </button>
        <button type="button" class="btn btn-secondary" @click="copyCli">{{ t('batch.copyCommand') }}</button>
      </div>
    </ModalDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { CaptionStyle, SafeZone } from '@shared/types.ts';
import { api, errorText } from '../api/http.ts';
import { t, tn } from '../lib/i18n/index.ts';
import Ajustes from '../components/lote/Ajustes.vue';
import Romaneio from '../components/lote/Romaneio.vue';
import StripCard from '../components/lote/StripCard.vue';
import InfoPopover from '../components/ui/InfoPopover.vue';
import ModalDialog from '../components/ui/ModalDialog.vue';
import StateCard from '../components/ui/StateCard.vue';
import ToggleControl from '../components/ui/ToggleControl.vue';
import { tc } from '../lib/format.ts';
import { useRenderJob } from '../lib/render-job.ts';
import { ZONES } from '../lib/zones.ts';
import { approvedCuts, bench, openProject, pendingCuts, selectCut } from '../state/bench.ts';
import { confirmDialog } from '../state/confirm.ts';
import { showToast } from '../state/toast.ts';

const router = useRouter();
const project = computed(() => bench.project);
const approved = approvedCuts;
const pending = pendingCuts;
const excluded = reactive(new Set<string>());
const settings = reactive({
  style: 'caixa' as CaptionStyle,
  zone: 'reels' as SafeZone,
  guide: true,
  fps: '30',
});
const reviewUrl = ref('');
const reviewActive = ref(false);
const cliOpen = ref(false);
const ajustesOpen = ref(false);

const projectId = computed(() => project.value?.id);
const { job, running, percent, load, start, retry, cancel, resume } = useRenderJob(projectId);
const canResume = computed(
  () => !running.value && !!job.value?.clips.some((c) => c.state === 'cancelled' || c.state === 'failed'),
);
const chosen = computed(() => approved.value.filter((c) => !excluded.has(c.id)));
const total = computed(() => chosen.value.reduce((n, c) => n + (c.end - c.start), 0));
const cliCommand = computed(
  () =>
    `npm run cli -- cut --input ${project.value?.file ?? 'video.mp4'} \\\n  --cuts cortes.csv --captions legenda.srt --out lote --fps ${settings.fps}`,
);

const status = computed(() => {
  const clip = job.value?.clips.find((c) => c.state === 'rendering');
  return running.value && clip ? t('batch.rendering', { code: clip.code, fps: settings.fps }) : '';
});

const outcome = computed(() => {
  const j = job.value;
  if (!j || j.state === 'running') return null;
  if (j.state === 'cancelled') {
    const done = j.clips.filter((c) => c.state === 'done').length;
    return {
      failed: false,
      cancelled: true,
      text: t('batch.cancelledText', { done, total: j.clips.length }),
    };
  }
  const failed = j.clips.filter((c) => c.state === 'failed');
  if (!failed.length)
    return {
      failed: false,
      cancelled: false,
      text: t('batch.doneText', { total: j.clips.length, fps: j.settings.fps }),
    };
  return {
    failed: true,
    cancelled: false,
    text: t('batch.failedText', {
      done: j.clips.length - failed.length,
      total: j.clips.length,
      codes: failed.map((c) => c.code).join(', '),
    }),
  };
});

/** O projeto pode chegar depois da tela (recarregar em /app/lote): o lote e o link carregam quando ele aparece. */
watch(
  projectId,
  async (id) => {
    if (!id) return;
    await load();
    reviewActive.value = (
      await api<{ active: boolean }>('GET', `/projects/${id}/review-link`).catch(() => ({ active: false }))
    ).active;
  },
  { immediate: true },
);

onMounted(() => {
  if (pending.value.length) {
    const codes = pending.value.map((c) => c.code).join(', ');
    showToast(tn('batch.waiting', pending.value.length, { codes }), 'warn', {
      label: t('batch.review'),
      onClick: review,
    });
  }
});

const toggle = (id: string): void => void (excluded.has(id) ? excluded.delete(id) : excluded.add(id));

function selectAll(on: boolean): void {
  for (const c of approved.value) {
    if (on) excluded.delete(c.id);
    else excluded.add(c.id);
  }
}

async function render(): Promise<void> {
  await start(
    chosen.value.map((c) => c.id),
    { style: settings.style, fps: Number(settings.fps) as 30 | 60 },
  );
  if (project.value) await openProject(project.value.id, true);
}

function review(): void {
  const first = pending.value[0];
  if (first) selectCut(first.id);
  void router.push('/app/bancada');
}

async function createReviewLink(): Promise<void> {
  try {
    reviewUrl.value = (await api<{ url: string }>('POST', `/projects/${project.value?.id}/review-link`)).url;
    reviewActive.value = true;
  } catch (error) {
    showToast(errorText(error, 'batch.linkFailed'), 'err');
  }
}

function revokeLink(): void {
  confirmDialog({
    title: t('batch.revokeTitle'),
    message: t('batch.revokeText'),
    confirmLabel: t('batch.revoke'),
    danger: true,
    onConfirm: async () => {
      try {
        await api('DELETE', `/projects/${project.value?.id}/review-link`);
        reviewUrl.value = '';
        reviewActive.value = false;
        showToast(t('batch.revoked'), 'warn');
      } catch (error) {
        showToast(errorText(error, 'batch.revokeFailed'), 'err');
      }
    },
  });
}

async function copy(text: string, message: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showToast(t('batch.copyDenied'), 'warn');
  }
}
const copyReview = (): Promise<void> => copy(reviewUrl.value, t('batch.linkCopied'));
const copyCli = (): Promise<void> => copy(cliCommand.value.replace(/\\\n\s*/g, ''), t('batch.commandCopied'));

function downloadText(): void {
  const link = document.createElement('a');
  link.href = `/api/projects/${project.value?.id}/export/text?cuts=${chosen.value.map((c) => c.id).join(',')}`;
  link.download = 'falvi-legendas-e-tempos.zip';
  link.click();
  showToast(t('batch.textDownloaded'));
}
</script>
