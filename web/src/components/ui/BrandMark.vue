<template>
  <span class="brand-mark" aria-hidden="true">
    <svg :width="size" :height="size" viewBox="0 0 64 64" fill="none">
      <path
        d="M21 16H16V21M43 16H48V21M21 48H16V43M43 48H48V43"
        stroke="#DCE8E1"
        stroke-width="4"
        stroke-linecap="square"
      />
      <line x1="32" y1="10" x2="32" y2="54" stroke="#B04208" stroke-width="4.5" stroke-linecap="round" />
    </svg>
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 22 });
</script>
