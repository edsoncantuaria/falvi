<template>
  <li class="quebra" :class="{ 'is-active': item.active }">
    <span class="fiada-tc tabular">{{ tc(item.silence.start) }}</span>
    <button
      type="button"
      class="quebra-btn"
      :aria-label="t('pause.fit', { length: ms(item.silence.ms), at: tc(item.silence.start) })"
      @click="emit('fit', item.silence.start)"
    >
      <i class="quebra-bar" :style="{ width: `${width}%` }" aria-hidden="true"></i>
      <span>{{ t('pause.label', { length: ms(item.silence.ms) }) }}</span>
    </button>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { PauseItem } from '../../lib/partitura.ts';
import { ms, tc } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';

const props = defineProps<{ item: PauseItem; span: number }>();
const emit = defineEmits<{ fit: [at: number] }>();
const width = computed(() => Math.min(100, (props.item.silence.ms / 1000 / props.span) * 100).toFixed(2));
</script>
