<template>
  <div class="toast-region" role="status" aria-live="polite">
    <div
      v-for="item in toasts"
      :key="item.id"
      class="toast"
      :class="[{ 'is-open': item.open }, item.variant !== 'ok' ? `toast--${item.variant}` : '']"
    >
      <span>{{ item.message }}</span>
      <button v-if="item.action" type="button" class="toast-action" @click="run(item.id, item.action)">
        {{ item.action.label }}
      </button>
      <button
        v-if="item.variant === 'err'"
        type="button"
        class="toast-close"
        :aria-label="t('toast.close')"
        @click="dismissToast(item.id)"
      >
        <Icon name="cross-2" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import Icon from './Icon.vue';
import { dismissToast, toasts, type ToastAction } from '../../state/toast.ts';

function run(id: number, action: ToastAction): void {
  action.onClick();
  dismissToast(id);
}
</script>
