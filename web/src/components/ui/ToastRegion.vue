<template>
  <div class="toast-region" role="status" aria-live="polite">
    <div
      v-for="t in toasts"
      :key="t.id"
      class="toast"
      :class="[{ 'is-open': t.open }, t.variant !== 'ok' ? `toast--${t.variant}` : '']"
    >
      <span>{{ t.message }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { toasts } from '../../state/toast.ts';
</script>
