<template>
  <div id="conta-recibos" class="acc-lane">
    <div class="lane-head">
      <h2>Recibos</h2>
      <p>Compras e saldo em aberto, do mais recente ao mais antigo.</p>
      <div class="search-wrap">
        <Search :size="16" aria-hidden="true" />
        <label for="invoice-search" class="sr-only">Buscar recibos</label>
        <input
          id="invoice-search"
          v-model="query"
          class="input"
          type="text"
          inputmode="search"
          placeholder="Código ou plano"
        />
      </div>
    </div>
    <div class="lane-body">
      <ul class="ledger">
        <StateCard
          v-if="!rows.length"
          title="Nenhum recibo encontrado"
          :text="
            receipts.length
              ? 'Limpe a busca para ver o histórico completo.'
              : 'Quando você comprar minutos, o recibo aparece aqui.'
          "
        />
        <li v-for="r in rows" :key="r.id" class="ledger-row">
          <span class="tabular">{{ r.date }}</span>
          <span
            ><strong>{{ r.what }}</strong
            ><small>{{ r.code }} · {{ r.how }}</small></span
          >
          <span class="tabular ledger-value">{{ brl(r.cents) }}</span>
          <span
            class="cut-chip"
            :class="r.refunded ? 'cut-chip--err' : r.pending ? 'cut-chip--warn' : 'cut-chip--ok'"
            >{{ r.refunded ? 'estornado' : r.pending ? 'a vencer' : 'pago' }}</span
          >
          <span class="ledger-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              @click="r.pending ? emit('pay', r) : emit('receipt', r)"
            >
              {{ r.pending ? (r.what.endsWith('restante') ? 'Pagar restante' : 'Pagar agora') : 'Recibo' }}
            </button>
            <button
              v-if="r.cancellable"
              type="button"
              class="btn btn-ghost btn-sm"
              @click="emit('cancel', r)"
            >
              Cancelar pedido
            </button>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import type { Receipt } from '@shared/types.ts';
import { brl } from '../../lib/format.ts';
import StateCard from '../ui/StateCard.vue';

const props = defineProps<{ receipts: Receipt[] }>();
const emit = defineEmits<{ pay: [r: Receipt]; receipt: [r: Receipt]; cancel: [r: Receipt] }>();
const query = ref('');
const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  return props.receipts.filter((r) => !q || `${r.code} ${r.what} ${r.how}`.toLowerCase().includes(q));
});
</script>
