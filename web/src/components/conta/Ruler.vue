<template>
  <div class="ruler">
    <div class="ruler-ticks tabular" aria-hidden="true">
      <span
        v-for="t in layout.ticks"
        :key="`${t.kind}${t.at}`"
        :class="{ 'tick-now': t.kind === 'now', 'tick-end': t.kind === 'end' }"
        :style="{ left: `${t.left.toFixed(3)}%` }"
        >{{ t.label }}</span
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
import { rulerLayout } from '../../lib/ruler.ts';

const props = defineProps<{ used: { title: string; minutes: number }[]; free: number; add: number }>();
const layout = computed(() => rulerLayout(props.used, props.free, props.add));
const aria = computed(
  () =>
    `Régua de ${layout.value.total} minutos: ${layout.value.segments.map((s) => `${s.label} ${s.minutes}`).join(', ')}`,
);
</script>
