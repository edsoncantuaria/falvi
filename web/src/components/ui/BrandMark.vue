<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="4" fill="var(--acento)" />
    <rect x="10.375" y="6" width="11.25" height="20" rx="1" fill="var(--sobre-acento)" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 28 });
</script>
