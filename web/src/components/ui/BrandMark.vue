<template>
  <span class="brand-mark" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <Crop :size="Math.round(size * 0.62)" :stroke-width="2.2" />
  </span>
</template>

<script setup lang="ts">
import { Crop } from 'lucide-vue-next';

withDefaults(defineProps<{ size?: number }>(), { size: 28 });
</script>
