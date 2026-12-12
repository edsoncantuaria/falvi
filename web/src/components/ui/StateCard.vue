<template>
  <div class="state-card" :class="tone ? `state-card--${tone}` : ''">
    <h3>{{ title }}</h3>
    <p v-if="text">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; text?: string; tone?: 'ok' | 'err' }>();
</script>
