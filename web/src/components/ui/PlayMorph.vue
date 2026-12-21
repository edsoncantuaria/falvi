<template>
  <span class="play-swap" :class="{ 'is-playing': playing }" aria-hidden="true">
    <Play class="play-swap-play" :size="24" fill="currentColor" />
    <Pause class="play-swap-pause" :size="24" fill="currentColor" />
  </span>
</template>

<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next';

defineProps<{ playing: boolean }>();
</script>
