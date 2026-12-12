<template>
  <li class="quebra" :class="{ 'is-active': item.active }">
    <span class="fiada-tc tabular">{{ tc(item.silence.start) }}</span>
    <button
      type="button"
      class="quebra-btn"
      :aria-label="`Silêncio de ${ms(item.silence.ms)} em ${tc(item.silence.start)}: encaixar o corte aqui`"
      @click="emit('fit', item.silence.start)"
    >
      <i class="quebra-bar" :style="{ width: `${width}%` }" aria-hidden="true"></i>
      <span>silêncio de {{ ms(item.silence.ms) }}</span>
    </button>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { PauseItem } from '../../lib/partitura.ts';
import { ms, tc } from '../../lib/format.ts';

const props = defineProps<{ item: PauseItem; span: number }>();
const emit = defineEmits<{ fit: [at: number] }>();
const width = computed(() => Math.min(100, (props.item.silence.ms / 1000 / props.span) * 100).toFixed(2));
</script>
