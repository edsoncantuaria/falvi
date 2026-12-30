<template>
  <svg
    class="icon"
    :width="size"
    :height="size"
    viewBox="0 0 15 15"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="ICONS[name]" fill-rule="evenodd" clip-rule="evenodd" />
  </svg>
</template>

<script setup lang="ts">
import { ICONS, type IconName } from '../../lib/icons.ts';

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 16 });
</script>
