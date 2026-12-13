<template>
  <div class="toast-region" role="status" aria-live="polite">
    <div
      v-for="t in toasts"
      :key="t.id"
      class="toast"
      :class="[{ 'is-open': t.open }, t.variant !== 'ok' ? `toast--${t.variant}` : '']"
    >
      <span>{{ t.message }}</span>
      <button v-if="t.action" type="button" class="toast-action" @click="run(t.id, t.action)">
        {{ t.action.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { dismissToast, toasts, type ToastAction } from '../../state/toast.ts';

function run(id: number, action: ToastAction): void {
  action.onClick();
  dismissToast(id);
}
</script>
