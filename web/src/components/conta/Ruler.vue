<template>
  <div class="ruler">
    <div class="ruler-ticks tabular" aria-hidden="true">
      <span
        v-for="tick in layout.ticks"
        :key="`${tick.kind}${tick.at}`"
        :class="{ 'tick-now': tick.kind === 'now', 'tick-end': tick.kind === 'end' }"
        :style="{ left: `${tick.left.toFixed(3)}%` }"
        >{{ tick.label }}</span
      >
    </div>
    <div class="ruler-bar" role="img" :aria-label="aria">
      <span
        v-for="s in layout.segments"
        :key="s.key"
        class="seg"
        :class="`seg--${s.key}`"
        :style="{ width: `${s.width.toFixed(3)}%` }"
      >
        <b v-if="s.key === 'new'">+{{ s.minutes }} min</b>
      </span>
    </div>
    <ul class="meter-key tabular">
      <li v-for="s in layout.segments" :key="s.key" :class="s.key">
        <b>{{ s.minutes }} min</b> {{ s.label }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../../lib/i18n/index.ts';
import { rulerLayout } from '../../lib/ruler.ts';

const props = defineProps<{ used: { title: string; minutes: number }[]; free: number; add: number }>();
const layout = computed(() => rulerLayout(props.used, props.free, props.add));
const aria = computed(() =>
  t('ruler.aria', {
    total: layout.value.total,
    parts: layout.value.segments.map((s) => `${s.label} ${s.minutes}`).join(', '),
  }),
);
</script>
