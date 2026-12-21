<template>
  <article class="reel" :class="{ 'reel--busy': busy, 'reel--failed': failed }">
    <div class="reel-poster">
      <img v-if="poster" :src="poster" alt="" loading="lazy" />
      <span v-else>sem quadro</span>
    </div>
    <div class="reel-main">
      <div class="reel-head">
        <h2 class="reel-title">{{ project.title }}</h2>
        <span class="cut-chip" :class="cancelled ? '' : projectChip[project.status]">{{ label }}</span>
      </div>
      <p class="reel-meta tabular">{{ meta }}</p>
      <ProcessingSteps v-if="busy" :progress="progress" :title="project.title" />
      <p v-else-if="cancelled" class="reel-meta">Processamento cancelado. Nenhum minuto foi cobrado.</p>
      <p v-else-if="failed" class="reel-error" role="alert">
        {{ project.errorMessage }} <span class="tabular">({{ project.errorCode }})</span>
      </p>
      <div v-else class="cut-map" aria-hidden="true">
        <span
          v-for="(m, i) in project.marks"
          :key="i"
          :class="{ 'is-ok': m.ok }"
          :style="{ left: `${m.at}%` }"
        ></span>
      </div>
    </div>
    <div class="reel-actions">
      <button v-if="busy" type="button" class="btn btn-secondary btn-sm" @click="emit('cancel')">
        Cancelar
      </button>
      <button v-else-if="failed" type="button" class="btn btn-secondary btn-sm" @click="emit('retry')">
        Tentar de novo
      </button>
      <button v-else type="button" class="btn btn-secondary btn-sm" @click="emit('open')">
        Abrir bancada
      </button>
      <MenuButton :label="`Mais ações para ${project.title}`" trigger-class="btn btn-ghost btn-icon">
        <template v-if="!busy && !failed">
          <button type="button" class="menu-item" role="menuitem" @click="emit('batch')">
            Ir para o lote
          </button>
          <div class="menu-sep"></div>
        </template>
        <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="emit('delete')">
          Excluir projeto
        </button>
      </MenuButton>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ProjectSummary } from '@shared/types.ts';
import { mediaUrl } from '../../api/http.ts';
import { tc } from '../../lib/format.ts';
import { STAGES, projectChip } from '../../lib/status.ts';
import { uploads } from '../../state/uploads.ts';
import MenuButton from '../ui/MenuButton.vue';
import ProcessingSteps from './ProcessingSteps.vue';

const props = defineProps<{ project: ProjectSummary }>();
const emit = defineEmits<{ open: []; batch: []; retry: []; delete: []; cancel: [] }>();

const busy = computed(() => props.project.status === 'processando' || props.project.status === 'enviando');
const failed = computed(() => props.project.status === 'falhou');
const cancelled = computed(() => failed.value && props.project.errorCode === 'DEC-498');
const progress = computed(() => {
  const sending = uploads[props.project.id];
  return props.project.status === 'enviando' && sending !== undefined ? sending * 24 : props.project.progress;
});
const poster = computed(() =>
  props.project.durationS && !busy.value && !failed.value
    ? mediaUrl(`/projects/${props.project.id}/thumb?t=${Math.floor(props.project.durationS * 0.3)}`)
    : '',
);
const label = computed(() =>
  busy.value
    ? `${STAGES[Math.min(3, Math.floor(progress.value / 25))]?.toLowerCase()} ${Math.round(progress.value)}%`
    : cancelled.value
      ? 'cancelado'
      : props.project.status,
);
const meta = computed(() => {
  const p = props.project;
  const duration = p.durationS ? tc(p.durationS) : 'lendo…';
  if (busy.value) return `${p.file} · ${duration} · os cortes aparecem aqui quando a transcrição terminar`;
  if (failed.value) return p.file;
  const ai = p.aiTokens ? ` · IA: ${p.aiTokens.toLocaleString('pt-BR')} tokens` : '';
  return `${p.file} · ${duration} · ${p.minutes} min · ${p.cutsOk} de ${p.cutsTotal} cortes aprovados${ai}`;
});
</script>
