<template>
  <div
    class="proc"
    role="progressbar"
    :aria-label="t('stage.progress', { title })"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(progress)"
  >
    <div
      v-for="(name, i) in STAGES"
      :key="name"
      class="proc-step"
      :class="{ 'is-now': i === now, 'is-done': progress >= (i + 1) * 25 }"
    >
      <span class="proc-fill" :style="{ transform: `scaleX(${fill(i).toFixed(2)})` }"></span>
      <b>{{ t(name) }}</b>
      <em class="tabular">{{
        progress >= (i + 1) * 25
          ? t('stage.done')
          : i === now
            ? `${Math.round(fill(i) * 100)}%`
            : t('stage.queued')
      }}</em>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import { computed } from 'vue';
import { STAGES } from '../../lib/status.ts';

const props = defineProps<{ progress: number; title: string }>();
const now = computed(() => Math.min(3, Math.floor(props.progress / 25)));
const fill = (i: number): number => Math.max(0, Math.min(1, (props.progress - i * 25) / 25));
</script>
