<template>
  <span class="play-swap" :class="{ 'is-playing': playing }" aria-hidden="true">
    <Icon name="play" class="play-swap-play" :size="18" />
    <Icon name="pause" class="play-swap-pause" :size="18" />
  </span>
</template>

<script setup lang="ts">
import Icon from './Icon.vue';

defineProps<{ playing: boolean }>();
</script>
