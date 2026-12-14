<template>
  <MorphIcon :icon="playing ? PAUSE : PLAY" :size="28" reduced-motion="user" aria-hidden="true" />
</template>

<script setup lang="ts">
import { MorphIcon } from 'morphicons/vue';
import type { IconInput } from 'morphicons/vue';

defineProps<{ playing: boolean }>();

/** Triângulo e barras preenchidos nas proporções do botão original (14×18). */
const PLAY: IconInput = [['path', { d: 'M8.5 4.5 19 12 8.5 19.5z', fill: 'currentColor', stroke: 'none' }]];
const PAUSE: IconInput = [
  ['path', { d: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', fill: 'currentColor', stroke: 'none' }],
];
</script>
