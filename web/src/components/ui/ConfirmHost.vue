<template>
  <ModalDialog
    :open="confirmState.open"
    :title="confirmState.request?.title ?? ''"
    title-id="confirm-title"
    role="alertdialog"
    @close="confirmState.open = false"
  >
    <p class="modal-body">{{ confirmState.request?.message }}</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-secondary" @click="confirmState.open = false">
        {{ t('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn"
        :class="confirmState.request?.danger === false ? 'btn-primary' : 'btn-danger'"
        :disabled="busy"
        @click="confirm"
      >
        {{ confirmState.request?.confirmLabel ?? t('common.confirm') }}
      </button>
    </div>
  </ModalDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { t } from '../../lib/i18n/index.ts';
import { confirmState } from '../../state/confirm.ts';
import ModalDialog from './ModalDialog.vue';

const busy = ref(false);

async function confirm(): Promise<void> {
  busy.value = true;
  try {
    await confirmState.request?.onConfirm();
  } finally {
    busy.value = false;
    confirmState.open = false;
  }
}
</script>
