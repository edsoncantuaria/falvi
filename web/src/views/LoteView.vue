<template>
  <StateCard
    v-if="!project"
    title="Nenhum vídeo aberto"
    text="Abra um vídeo na ingestão para montar o lote 9:16."
  >
    <button type="button" class="btn btn-primary" @click="router.push('/app/projetos')">
      Ir para a ingestão
    </button>
  </StateCard>
  <section v-else class="app-view is-active" aria-labelledby="export-heading">
    <div class="view-header">
      <div>
        <h1 id="export-heading">Lote 9:16</h1>
        <p class="view-sub">Só o que foi aprovado na bancada entra na folha.</p>
      </div>
    </div>

    <StateCard
      v-if="outcome"
      class="done"
      :tone="outcome.cancelled ? undefined : outcome.failed ? 'err' : 'ok'"
      :title="outcome.cancelled ? 'Lote cancelado' : outcome.failed ? 'Lote com falha' : 'Lote renderizado'"
      :text="outcome.text"
    >
      <button v-if="canResume" type="button" class="btn btn-primary btn-sm" @click="resume">
        Retomar lote
      </button>
    </StateCard>

    <div class="batch">
      <section class="panel folha" aria-labelledby="folha-title">
        <header class="folha-head">
          <h2 id="folha-title">Folha de cortes</h2>
          <InfoPopover label="Como ler a folha" left>
            Uma tira por clipe, na ordem do vídeo. A barra mostra onde o corte está na gravação. A parte
            hachurada da prévia é o que o app da plataforma cobre com abas, botões e descrição: mantenha rosto
            e legenda fora dela.
          </InfoPopover>
          <ToggleControl
            kind="checkbox"
            :model-value="chosen.length === approved.length && approved.length > 0"
            :mixed="chosen.length > 0 && chosen.length < approved.length"
            @update:model-value="selectAll"
          >
            Selecionar todos
          </ToggleControl>
          <strong class="tabular"
            >{{ chosen.length }} {{ chosen.length === 1 ? 'clipe' : 'clipes' }} · {{ tc(total) }}</strong
          >
        </header>
        <ul class="strips">
          <StateCard
            v-if="!approved.length"
            title="Nenhum corte aprovado ainda"
            text="Aprove um corte na bancada para montar o lote."
          >
            <button type="button" class="btn btn-primary btn-sm" @click="router.push('/app/bancada')">
              Voltar à bancada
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
          {{
            settings.guide
              ? `Hachurado: onde o ${ZONES[settings.zone].name} cobre o vídeo com abas, botões laterais e descrição (medidas aproximadas). A legenda fica fora.`
              : ''
          }}
        </p>
      </section>

      <div class="side">
        <button type="button" class="btn btn-secondary" @click="ajustesOpen = true">
          Ajustes de exportação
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

    <Teleport to="body">
      <div
        v-if="ajustesOpen"
        class="modal-backdrop is-open drawer-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ajustes-title"
        @mousedown.self="ajustesOpen = false"
        @keydown="onDrawerKey"
      >
        <div class="drawer-box">
          <div class="modal-head">
            <h2 id="ajustes-title" class="modal-title">Ajustes de exportação</h2>
            <button
              type="button"
              class="btn btn-ghost btn-icon"
              aria-label="Fechar"
              @click="ajustesOpen = false"
            >
              <X :size="18" aria-hidden="true" />
            </button>
          </div>
          <Ajustes
            v-model:style="settings.style"
            v-model:zone="settings.zone"
            v-model:guide="settings.guide"
            v-model:fps="settings.fps"
          />
          <div class="modal-actions">
            <button type="button" class="btn btn-primary" @click="ajustesOpen = false">
              Aplicar ajustes
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <ModalDialog
      :open="cliOpen"
      title="Render por linha de comando"
      title-id="cli-title"
      @close="cliOpen = false"
    >
      <p class="modal-body">
        Para quem automatiza o lote fora do navegador: baixe o ZIP “Só legendas e tempos”, extraia o
        cortes.csv e rode no servidor do Falvi.
      </p>
      <pre class="cli-code" tabindex="0" aria-label="Comando">{{ cliCommand }}</pre>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="cliOpen = false">Fechar</button>
        <button type="button" class="btn btn-secondary" @click="copyCli">Copiar comando</button>
      </div>
    </ModalDialog>
  </section>
</template>

<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { CaptionStyle, SafeZone } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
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

function onDrawerKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') ajustesOpen.value = false;
}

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
  return running.value && clip ? `Renderizando ${clip.code} · 1080×1920 · ${settings.fps} fps` : '';
});

const outcome = computed(() => {
  const j = job.value;
  if (!j || j.state === 'running') return null;
  if (j.state === 'cancelled') {
    const done = j.clips.filter((c) => c.state === 'done').length;
    return {
      failed: false,
      cancelled: true,
      text: `${done} de ${j.clips.length} clipes já saíram. Retome para renderizar só os que faltam; o ZIP é gerado quando todos terminam.`,
    };
  }
  const failed = j.clips.filter((c) => c.state === 'failed');
  if (!failed.length)
    return {
      failed: false,
      cancelled: false,
      text: `${j.clips.length} clipes em 1080×1920 · ${j.settings.fps} fps com legendas. O ZIP foi baixado com os mp4, srt, vtt, edl e csv.`,
    };
  return {
    failed: true,
    cancelled: false,
    text: `${j.clips.length - failed.length} de ${j.clips.length} clipes prontos. ${failed.map((c) => c.code).join(', ')} falhou: use “Tentar de novo” na tira. O ZIP só é gerado com todos os clipes.`,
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
    const one = pending.value.length === 1;
    showToast(
      `${codes} ${one ? 'ainda espera' : 'ainda esperam'} revisão e não ${one ? 'entra' : 'entram'} no lote.`,
      'warn',
      { label: 'Revisar', onClick: review },
    );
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
    showToast(error instanceof ApiError ? error.message : 'Não foi possível criar o link.', 'err');
  }
}

function revokeLink(): void {
  confirmDialog({
    title: 'Revogar o link de revisão?',
    message: 'Quem tem o link perde o acesso na hora. É possível criar um link novo depois.',
    confirmLabel: 'Revogar link',
    danger: true,
    onConfirm: async () => {
      try {
        await api('DELETE', `/projects/${project.value?.id}/review-link`);
        reviewUrl.value = '';
        reviewActive.value = false;
        showToast('Link revogado.', 'warn');
      } catch (error) {
        showToast(error instanceof ApiError ? error.message : 'Não foi possível revogar o link.', 'err');
      }
    },
  });
}

async function copy(text: string, message: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showToast('O navegador não deixou copiar. Selecione o texto e copie com Ctrl+C.', 'warn');
  }
}
const copyReview = (): Promise<void> => copy(reviewUrl.value, 'Link de revisão copiado.');
const copyCli = (): Promise<void> => copy(cliCommand.value.replace(/\\\n\s*/g, ''), 'Comando copiado.');

function downloadText(): void {
  const link = document.createElement('a');
  link.href = `/api/projects/${project.value?.id}/export/text?cuts=${chosen.value.map((c) => c.id).join(',')}`;
  link.download = 'falvi-legendas-e-tempos.zip';
  link.click();
  showToast('Legendas e tempos baixados.');
}
</script>
