<template>
  <section id="planos" class="section plans-section" aria-labelledby="plans-heading">
    <div class="section-inner">
      <div class="section-head">
        <div>
          <h2 id="plans-heading" class="section-title">
            {{ t('landing.plansTitle') }}
          </h2>
        </div>
        <InfoPopover :label="t('landing.aboutPlans')" left>
          {{ t('landing.aboutPlansText') }}
        </InfoPopover>
      </div>
      <ul class="plans-list">
        <li
          v-for="p in plans"
          :key="p.id"
          class="plan-row"
          :class="{ 'plan-row--featured': p.id === 'estudio' }"
        >
          <div class="plan-name">
            <h3>{{ planName(lang, p.id) }}</h3>
            <p class="plan-meta">{{ t(NOTES[p.id]) }}</p>
          </div>
          <div class="plan-ruler">
            <span
              class="plan-ruler-fill"
              :style="{ transform: `scaleX(${(p.minutes / top).toFixed(3)})` }"
            ></span
            ><span class="plan-ruler-lbl tabular">{{ p.minutes }} min</span>
          </div>
          <div class="plan-price tabular">{{ brl(p.priceCents, { whole: true }) }}</div>
          <RouterLink class="btn" :to="`/cadastro?plano=${p.id}`">{{
            t('landing.choose', { name: planName(lang, p.id) })
          }}</RouterLink>
        </li>
      </ul>
      <div class="plan-sim" :aria-label="t('landing.simulator')">
        <div>
          <strong>{{
            t('landing.simTitle', { name: planName(lang, 'estudio'), value: brl(PLANS.estudio.priceCents) })
          }}</strong>
          <p class="plan-meta tabular" style="margin-top: 4px">{{ result }}</p>
        </div>
        <div class="plan-sim-modes" role="group" :aria-label="t('landing.modes')">
          <button
            v-for="m in MODES"
            :key="m.key"
            type="button"
            class="pos-btn"
            :class="{ 'is-active': mode === m.key }"
            :aria-pressed="mode === m.key"
            @click="mode = m.key"
          >
            {{ t(m.label, { min: MIN_INSTALLMENTS, max: MAX_INSTALLMENTS }) }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { planName } from '@shared/plans.ts';
import { lang, t } from '../../lib/i18n/index.ts';
import { BALANCE_DUE_DAYS, MAX_INSTALLMENTS, MIN_INSTALLMENTS, PLANS, quoteOrder } from '@shared/limits.ts';
import { brl } from '../../lib/format.ts';
import InfoPopover from '../ui/InfoPopover.vue';

const NOTES = {
  criador: 'landing.noteCriador',
  estudio: 'landing.noteEstudio',
  agencia: 'landing.noteAgencia',
} as const;
const MODES = [
  { key: 'avista', label: 'landing.full' },
  { key: 'parcelado', label: 'landing.installments' },
  { key: 'parcial', label: 'landing.part' },
] as const;
type Mode = (typeof MODES)[number]['key'];

const plans = Object.values(PLANS);
const top = Math.max(...plans.map((p) => p.minutes));
const mode = ref<Mode>('avista');

const result = computed(() => {
  const price = PLANS.estudio.priceCents;
  if (mode.value === 'avista') return t('landing.simFull', { value: brl(price) });
  if (mode.value === 'parcelado') {
    const q = quoteOrder(price, 'card', 6, null);
    return t('landing.simInstallments', {
      min: MIN_INSTALLMENTS,
      max: MAX_INSTALLMENTS,
      value: brl(q.perInstallmentCents),
    });
  }
  const q = quoteOrder(price, 'pix', 1, 0.5);
  return t('landing.simPart', { now: brl(q.nowCents), later: brl(q.laterCents), days: BALANCE_DUE_DAYS });
});
</script>
