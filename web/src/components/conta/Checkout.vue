<template>
  <form class="checkout" novalidate @submit.prevent="submit">
    <div class="buy-row">
      <span id="lbl-plan" class="aj-label">Bloco a anexar à régua</span>
      <ChoiceGroup v-model="plan" :options="PLAN_OPTIONS" labelledby="lbl-plan" variant="opts--plan">
        <template #default="{ option }">
          <b>{{ option.label }}</b><em class="tabular">{{ option.hint }}</em>
        </template>
      </ChoiceGroup>
    </div>
    <div class="pay-row">
      <div class="aj-group">
        <span id="lbl-method" class="aj-label">Pagamento</span>
        <ChoiceGroup v-model="method" :options="METHODS" labelledby="lbl-method" />
      </div>
      <div v-if="method === 'card'" class="aj-group">
        <span id="lbl-inst" class="aj-label">Parcelas</span>
        <SelectBox v-model="installments" :options="INSTALLMENTS" labelledby="lbl-inst" />
      </div>
      <div class="aj-group">
        <span id="lbl-split" class="aj-label">Pagar em partes</span>
        <ToggleControl v-model="split">Uma parte agora, o resto em 30 dias</ToggleControl>
      </div>
      <div v-if="split" class="aj-group">
        <span id="lbl-part" class="aj-label">Parte de hoje</span>
        <ChoiceGroup v-model="part" :options="PARTS" labelledby="lbl-part" />
      </div>
    </div>
    <p v-if="openBalance" class="open-balance">
      <span>{{ openBalance }}</span>
      <a href="#conta-recibos" @click.prevent="emit('goto', 'conta-recibos')">Ver nos recibos</a>
    </p>
    <p v-if="!enabled" class="field-error is-visible" role="alert">
      O pagamento não está configurado neste servidor. Fale com quem administra o Falvi.
    </p>
    <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
    <div class="pay-total">
      <strong class="tabular">{{ headline }}</strong>
      <span>{{ detail }}</span>
      <button type="submit" class="btn btn-primary" :disabled="busy || !enabled">
        {{ busy ? 'Abrindo o pagamento…' : cta }}
      </button>
    </div>
  </form>
  <TestPaymentDialog :open="notice" :pix="method === 'pix'" @close="notice = false" @proceed="proceed" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { MAX_INSTALLMENTS, MIN_INSTALLMENTS, PLANS, quoteOrder } from '@shared/limits.ts';
import type { PayMethod, PlanId } from '@shared/types.ts';
import { api, ApiError } from '../../api/http.ts';
import { brl } from '../../lib/format.ts';
import TestPaymentDialog from './TestPaymentDialog.vue';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import SelectBox from '../ui/SelectBox.vue';
import ToggleControl from '../ui/ToggleControl.vue';

const props = defineProps<{ enabled: boolean; openBalance: string; testMode: boolean }>();
const emit = defineEmits<{ goto: [id: string]; minutes: [add: number] }>();

const PLAN_OPTIONS: ChoiceOption[] = Object.values(PLANS).map((p) => ({
  value: p.id,
  label: p.id === 'agencia' ? 'Agência · equipe' : p.name,
  hint: `+${p.minutes} min · ${brl(p.priceCents).replace(',00', '')}`,
}));
const METHODS: ChoiceOption[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'card', label: 'Cartão' },
];
const PARTS: ChoiceOption[] = [
  { value: '0.5', label: 'Metade' },
  { value: '0.3', label: '30%' },
  { value: '0.7', label: '70%' },
];
const INSTALLMENTS: ChoiceOption[] = Array.from(
  { length: MAX_INSTALLMENTS - MIN_INSTALLMENTS + 1 },
  (_, i) => ({ value: String(i + MIN_INSTALLMENTS), label: `${i + MIN_INSTALLMENTS}×` }),
);

const plan = ref<PlanId>('estudio');
const method = ref<PayMethod>('pix');
const installments = ref(String(MIN_INSTALLMENTS));
const split = ref(false);
const part = ref('0.5');
const busy = ref(false);
const failure = ref('');

const def = computed(() => PLANS[plan.value]);
const quote = computed(() =>
  quoteOrder(
    def.value.priceCents,
    method.value,
    Number(installments.value),
    split.value ? Number(part.value) : null,
  ),
);
const headline = computed(() =>
  quote.value.installments > 1
    ? `${quote.value.installments}× de ${brl(quote.value.perInstallmentCents)}`
    : brl(quote.value.nowCents),
);
const detail = computed(() =>
  split.value
    ? `Hoje ${brl(quote.value.nowCents)}; os outros ${brl(quote.value.laterCents)} vencem em 30 dias.`
    : `+${def.value.minutes} minutos liberados quando o pagamento for confirmado.`,
);
const cta = computed(
  () =>
    `Pagar ${brl(quote.value.installments > 1 ? quote.value.perInstallmentCents : quote.value.nowCents)}${quote.value.installments > 1 ? ' (cartão)' : ''}`,
);

watch(def, (d) => emit('minutes', d.minutes), { immediate: true });

const notice = ref(false);

/** Na demonstração, o aviso vem antes: cancelar não cria cobrança nem sai da página. */
function submit(): void {
  if (props.testMode) notice.value = true;
  else void openCheckout();
}

function proceed(): void {
  notice.value = false;
  void openCheckout();
}

async function openCheckout(): Promise<void> {
  failure.value = '';
  busy.value = true;
  try {
    const { url } = await api<{ url: string }>('POST', '/billing/checkout', {
      plan: plan.value,
      method: method.value,
      installments: Number(installments.value),
      splitPart: split.value ? Number(part.value) : null,
    });
    window.location.assign(url);
  } catch (error) {
    failure.value = error instanceof ApiError ? error.message : 'Não foi possível abrir o pagamento agora.';
    busy.value = false;
  }
}
</script>
