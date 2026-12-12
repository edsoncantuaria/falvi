<template>
  <section id="planos" class="section plans-section" aria-labelledby="plans-heading">
    <div class="section-inner">
      <div class="section-head">
        <div>
          <h2 id="plans-heading" class="section-title">
            Pacotes por minutos de vídeo, com pagamento flexível.
          </h2>
        </div>
        <InfoPopover label="Sobre os pacotes" left>
          Os minutos valem por vídeo enviado. O pagamento é confirmado pelo provedor (Pix ou cartão) antes de
          os minutos entrarem na conta, e cada baixa gera um recibo.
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
            <h3>{{ p.name }}</h3>
            <p class="plan-meta">{{ NOTES[p.id] }}</p>
          </div>
          <div class="plan-ruler">
            <span
              class="plan-ruler-fill"
              :style="{ transform: `scaleX(${(p.minutes / top).toFixed(3)})` }"
            ></span
            ><span class="plan-ruler-lbl tabular">{{ p.minutes }} min</span>
          </div>
          <div class="plan-price tabular">{{ brl(p.priceCents).replace(',00', '') }}</div>
          <RouterLink
            class="btn"
            :class="p.id === 'estudio' ? 'btn-primary' : 'btn-secondary'"
            :to="`/cadastro?plano=${p.id}`"
            >Escolher {{ p.name }}</RouterLink
          >
        </li>
      </ul>
      <div class="plan-sim" aria-label="Simulador de formas de pagamento">
        <div>
          <strong>Como você pode pagar o pacote Estúdio ({{ brl(PLANS.estudio.priceCents) }})</strong>
          <p class="plan-meta tabular" style="margin-top: 4px">{{ result }}</p>
        </div>
        <div class="plan-sim-modes" role="group" aria-label="Modalidade de pagamento">
          <button
            v-for="m in MODES"
            :key="m.key"
            type="button"
            class="btn btn-sm"
            :class="mode === m.key ? 'btn-primary' : 'btn-secondary'"
            :aria-pressed="mode === m.key"
            @click="mode = m.key"
          >
            {{ m.label }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { BALANCE_DUE_DAYS, MAX_INSTALLMENTS, MIN_INSTALLMENTS, PLANS, quoteOrder } from '@shared/limits.ts';
import { brl } from '../../lib/format.ts';
import InfoPopover from '../ui/InfoPopover.vue';

const NOTES = {
  criador: 'Legendas .srt e .vtt',
  estudio: 'Lote .zip com .edl e .csv',
  agencia: 'Vários clientes e recibos por parcela',
} as const;
const MODES = [
  { key: 'avista', label: 'À vista' },
  { key: 'parcelado', label: `Parcelado ${MIN_INSTALLMENTS}–${MAX_INSTALLMENTS}×` },
  { key: 'parcial', label: 'Uma parte agora' },
] as const;
type Mode = (typeof MODES)[number]['key'];

const plans = Object.values(PLANS);
const top = Math.max(...plans.map((p) => p.minutes));
const mode = ref<Mode>('avista');

const result = computed(() => {
  const price = PLANS.estudio.priceCents;
  if (mode.value === 'avista')
    return `À vista (Pix ou cartão): ${brl(price)} · os minutos entram quando o pagamento é confirmado.`;
  if (mode.value === 'parcelado') {
    const q = quoteOrder(price, 'card', 6, null);
    return `Parcelado de ${MIN_INSTALLMENTS}× a ${MAX_INSTALLMENTS}× no cartão: por exemplo 6× de ${brl(q.perInstallmentCents)}.`;
  }
  const q = quoteOrder(price, 'pix', 1, 0.5);
  return `Uma parte agora: ${brl(q.nowCents)} hoje + ${brl(q.laterCents)} em até ${BALANCE_DUE_DAYS} dias.`;
});
</script>
