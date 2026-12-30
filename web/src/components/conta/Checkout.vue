<template>
  <form class="checkout" novalidate @submit.prevent="submit">
    <div class="buy-row">
      <span id="lbl-plan" class="aj-label">{{ t('pay.block') }}</span>
      <ChoiceGroup v-model="plan" :options="PLAN_OPTIONS" labelledby="lbl-plan" variant="opts--plan">
        <template #default="{ option }">
          <b>{{ option.label }}</b><em class="tabular">{{ option.hint }}</em>
        </template>
      </ChoiceGroup>
    </div>
    <div class="pay-row">
      <div class="aj-group">
        <span id="lbl-method" class="aj-label">{{ t('pay.payment') }}</span>
        <ChoiceGroup v-model="method" :options="METHODS" labelledby="lbl-method" />
      </div>
      <div v-if="method === 'card'" class="aj-group">
        <span id="lbl-inst" class="aj-label">{{ t('pay.installments') }}</span>
        <SelectBox v-model="installments" :options="INSTALLMENTS" labelledby="lbl-inst" />
      </div>
      <div class="aj-group">
        <span id="lbl-split" class="aj-label">{{ t('pay.split') }}</span>
        <ToggleControl v-model="split">{{ t('pay.splitToggle') }}</ToggleControl>
      </div>
      <div v-if="split" class="aj-group">
        <span id="lbl-part" class="aj-label">{{ t('pay.today') }}</span>
        <ChoiceGroup v-model="part" :options="PARTS" labelledby="lbl-part" />
      </div>
    </div>
    <p v-if="openBalance" class="open-balance">
      <span>{{ openBalance }}</span>
      <a href="#conta-recibos" @click.prevent="emit('goto', 'conta-recibos')">{{ t('pay.seeReceipts') }}</a>
    </p>
    <p v-if="!enabled" class="field-error is-visible" role="alert">
      {{ t('pay.disabled') }}
    </p>
    <p v-if="failure" class="field-error is-visible" role="alert">
      {{ errorText(failure, 'pay.openFailed') }}
    </p>
    <div class="pay-total">
      <strong class="tabular">{{ headline }}</strong>
      <span>{{ detail }}</span>
      <button type="submit" class="btn btn-primary" :disabled="busy || !enabled">
        {{ busy ? t('pay.opening') : cta }}
      </button>
    </div>
  </form>
  <TestPaymentDialog
    :open="notice"
    :pix="method === 'pix'"
    :provider="provider"
    @close="notice = false"
    @proceed="proceed"
  />
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { planName } from '@shared/plans.ts';
import { MAX_INSTALLMENTS, MIN_INSTALLMENTS, PLANS, quoteOrder } from '@shared/limits.ts';
import type { PayMethod, PlanId } from '@shared/types.ts';
import { api, errorText } from '../../api/http.ts';
import { lang, t } from '../../lib/i18n/index.ts';
import { brl } from '../../lib/format.ts';
import TestPaymentDialog from './TestPaymentDialog.vue';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import SelectBox from '../ui/SelectBox.vue';
import ToggleControl from '../ui/ToggleControl.vue';

const props = defineProps<{
  enabled: boolean;
  openBalance: string;
  testMode: boolean;
  provider: string | null;
}>();
const emit = defineEmits<{ goto: [id: string]; minutes: [add: number] }>();

const PLAN_OPTIONS = computed<ChoiceOption[]>(() =>
  Object.values(PLANS).map((p) => ({
    value: p.id,
    label: p.id === 'agencia' ? t('pay.team') : planName(lang.value, p.id),
    hint: `+${p.minutes} min · ${brl(p.priceCents, { whole: true })}`,
  })),
);
const METHODS = computed<ChoiceOption[]>(() => [
  { value: 'pix', label: 'Pix' },
  { value: 'card', label: t('pay.card') },
]);
const PARTS = computed<ChoiceOption[]>(() => [
  { value: '0.5', label: t('pay.half') },
  { value: '0.3', label: '30%' },
  { value: '0.7', label: '70%' },
]);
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
const failure = shallowRef<unknown>(null);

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
    ? t('pay.times', { n: quote.value.installments, value: brl(quote.value.perInstallmentCents) })
    : brl(quote.value.nowCents),
);
const detail = computed(() =>
  split.value
    ? t('pay.detailSplit', { now: brl(quote.value.nowCents), later: brl(quote.value.laterCents) })
    : t('pay.detail', { minutes: def.value.minutes }),
);
const cta = computed(() => {
  const card = quote.value.installments > 1;
  const value = brl(card ? quote.value.perInstallmentCents : quote.value.nowCents);
  return `${t('account.pay', { value })}${card ? t('pay.ctaCard') : ''}`;
});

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
  failure.value = null;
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
    failure.value = error;
    busy.value = false;
  }
}
</script>
