<template>
  <ModalDialog :open="open" :title="text.title" title-id="test-payment-title" @close="emit('close')">
    <p class="modal-body">{{ text.intro }}</p>
    <dl class="test-cards">
      <dt>{{ text.approve }}</dt>
      <dd class="tabular">{{ TEST_CARDS.approve }}</dd>
      <dt>{{ text.decline }}</dt>
      <dd class="tabular">{{ TEST_CARDS.decline }}</dd>
    </dl>
    <p class="modal-body">{{ text.any }}</p>
    <p v-if="pix" class="modal-body">{{ text.pix }}</p>
    <div class="modal-actions">
      <button type="button" class="btn" @click="emit('close')">{{ text.cancel }}</button>
      <button type="button" class="btn btn-primary" @click="emit('proceed')">{{ text.proceed }}</button>
    </div>
  </ModalDialog>
</template>

<script setup lang="ts">
import { TEST_CARDS, testPaymentText } from '../../lib/test-payment-text.ts';
import ModalDialog from '../ui/ModalDialog.vue';

defineProps<{ open: boolean; pix: boolean }>();
const emit = defineEmits<{ close: []; proceed: [] }>();
const text = testPaymentText(navigator.language);
</script>
