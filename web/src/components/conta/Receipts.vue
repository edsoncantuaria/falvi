<template>
  <div id="conta-recibos" class="acc-lane">
    <div class="lane-head">
      <h2>{{ t('account.receipts') }}</h2>
      <p>{{ t('receipt.sub') }}</p>
      <div class="search-wrap">
        <Icon name="magnifying-glass" />
        <label for="invoice-search" class="sr-only">{{ t('receipt.search') }}</label>
        <input
          id="invoice-search"
          v-model="query"
          class="input"
          type="text"
          inputmode="search"
          :placeholder="t('receipt.searchHint')"
        />
      </div>
    </div>
    <div class="lane-body">
      <ul class="ledger">
        <StateCard
          v-if="!rows.length"
          :title="t('receipt.noneTitle')"
          :text="t(receipts.length ? 'receipt.noneFiltered' : 'receipt.noneYet')"
        />
        <li v-for="r in rows" :key="r.id" class="ledger-row">
          <span class="tabular">{{ date(r.at) }}</span>
          <span
            ><strong>{{ receiptWhat(r) }}</strong
            ><small>{{ r.code }} · {{ receiptHow(r) }}</small></span
          >
          <span class="tabular ledger-value">{{ brl(r.cents) }}</span>
          <span
            class="cut-chip"
            :class="r.refunded ? 'cut-chip--err' : r.pending ? 'cut-chip--warn' : 'cut-chip--ok'"
            >{{ t(r.refunded ? 'receipt.refunded' : r.pending ? 'receipt.due' : 'receipt.paid') }}</span
          >
          <span class="ledger-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              @click="r.pending ? emit('pay', r) : emit('receipt', r)"
            >
              {{
                t(
                  r.pending
                    ? r.kind === 'restante'
                      ? 'receipt.payRest'
                      : 'receipt.payNow'
                    : 'receipt.receipt',
                )
              }}
            </button>
            <button
              v-if="r.cancellable"
              type="button"
              class="btn btn-ghost btn-sm"
              @click="emit('cancel', r)"
            >
              {{ t('account.cancelOrder') }}
            </button>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import Icon from '../ui/Icon.vue';
import { computed, ref } from 'vue';
import type { Receipt } from '@shared/types.ts';
import { brl, date } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';
import { receiptHow, receiptWhat } from '../../lib/receipt.ts';
import StateCard from '../ui/StateCard.vue';

const props = defineProps<{ receipts: Receipt[] }>();
const emit = defineEmits<{ pay: [r: Receipt]; receipt: [r: Receipt]; cancel: [r: Receipt] }>();
const query = ref('');
const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  return props.receipts.filter(
    (r) => !q || `${r.code} ${receiptWhat(r)} ${receiptHow(r)}`.toLowerCase().includes(q),
  );
});
</script>
