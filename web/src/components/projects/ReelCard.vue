<template>
  <article class="reel" :class="{ 'reel--busy': busy, 'reel--failed': failed }">
    <div class="reel-poster">
      <img v-if="poster" :src="poster" alt="" loading="lazy" />
      <span v-else>{{ t('reel.noFrame') }}</span>
    </div>
    <div class="reel-main">
      <div class="reel-head">
        <h2 class="reel-title">{{ project.title }}</h2>
        <span class="cut-chip" :class="cancelled ? '' : projectChip[project.status]">{{ label }}</span>
      </div>
      <p class="reel-meta tabular">{{ meta }}</p>
      <ProcessingSteps v-if="busy" :progress="progress" :title="project.title" />
      <p v-else-if="cancelled" class="reel-meta">{{ t('reel.cancelledNote') }}</p>
      <p v-else-if="failed" class="reel-error" role="alert">
        {{ serverMessage(project.errorMessage ?? '') }} <span class="tabular">({{ project.errorCode }})</span>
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
        {{ t('common.cancel') }}
      </button>
      <button v-else-if="failed" type="button" class="btn btn-secondary btn-sm" @click="emit('retry')">
        {{ t('common.tryAgain') }}
      </button>
      <button v-else type="button" class="btn btn-secondary btn-sm" @click="emit('open')">
        {{ t('common.openBench') }}
      </button>
      <MenuButton :label="t('reel.more', { title: project.title })" trigger-class="btn btn-ghost btn-icon">
        <template v-if="!busy && !failed">
          <button type="button" class="menu-item" role="menuitem" @click="emit('batch')">
            {{ t('reel.toBatch') }}
          </button>
          <div class="menu-sep"></div>
        </template>
        <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="emit('delete')">
          {{ t('reel.delete') }}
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
import { lang, t } from '../../lib/i18n/index.ts';
import { serverMessage } from '../../lib/i18n/server-text.ts';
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
const label = computed(() => {
  if (busy.value) {
    const stage = STAGES[Math.min(3, Math.floor(progress.value / 25))] ?? STAGES[0];
    return `${t(stage).toLowerCase()} ${Math.round(progress.value)}%`;
  }
  return cancelled.value ? t('reel.cancelled') : t(`projectStatus.${props.project.status}`);
});
const meta = computed(() => {
  const p = props.project;
  const duration = p.durationS ? tc(p.durationS) : t('reel.reading');
  if (busy.value) return t('reel.busyMeta', { file: p.file, duration });
  if (failed.value) return p.file;
  const ai = p.aiTokens ? t('reel.ai', { tokens: p.aiTokens.toLocaleString(lang.value) }) : '';
  const numbers = { file: p.file, duration, minutes: p.minutes, ok: p.cutsOk, total: p.cutsTotal };
  return `${t('reel.meta', numbers)}${ai}`;
});
</script>
