<template>
  <ModalDialog :open="open" :title="text.title" title-id="test-payment-title" @close="emit('close')">
    <p class="modal-body">{{ text.intro }}</p>
    <template v-if="provider === 'mercadopago'">
      <dl class="test-cards">
        <dt>{{ text.mpCard }}</dt>
        <dd class="tabular">{{ MP_TEST_CARD.number }}</dd>
        <dt>{{ text.mpHolderApprove }}</dt>
        <dd>{{ MP_TEST_CARD.approve }}</dd>
        <dt>{{ text.mpHolderDecline }}</dt>
        <dd>{{ MP_TEST_CARD.decline }}</dd>
      </dl>
      <p class="modal-body">{{ text.mpAny }}</p>
    </template>
    <template v-else>
      <dl class="test-cards">
        <dt>{{ text.approve }}</dt>
        <dd class="tabular">{{ TEST_CARDS.approve }}</dd>
        <dt>{{ text.decline }}</dt>
        <dd class="tabular">{{ TEST_CARDS.decline }}</dd>
      </dl>
      <p class="modal-body">{{ text.any }}</p>
      <p v-if="pix" class="modal-body">{{ text.pix }}</p>
    </template>
    <div class="modal-actions">
      <button type="button" class="btn" @click="emit('close')">{{ text.cancel }}</button>
      <button type="button" class="btn btn-primary" @click="emit('proceed')">{{ text.proceed }}</button>
    </div>
  </ModalDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { lang } from '../../lib/i18n/index.ts';
import { MP_TEST_CARD, TEST_CARDS, testPaymentText } from '../../lib/test-payment-text.ts';
import ModalDialog from '../ui/ModalDialog.vue';

defineProps<{ open: boolean; pix: boolean; provider: string | null }>();
const emit = defineEmits<{ close: []; proceed: [] }>();
const text = computed(() => testPaymentText(lang.value));
</script>
