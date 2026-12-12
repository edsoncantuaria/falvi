<template>
  <main class="review-page" aria-labelledby="review-heading">
    <header class="landing-header-inner" style="padding: 0">
      <RouterLink class="brand-link" to="/"><BrandMark /><span>Decupa</span></RouterLink>
    </header>
    <StateCard v-if="failure" tone="err" title="Link de revisão indisponível" :text="failure" />
    <StateCard
      v-else-if="!data"
      title="Carregando cortes…"
      text="Buscando os cortes enviados para a sua aprovação."
    />
    <template v-else>
      <div>
        <h1 id="review-heading" class="view-title">{{ data.title }}</h1>
        <p class="view-sub">Aprove ou recuse cada corte. Não precisa de conta.</p>
      </div>
      <StateCard
        v-if="!data.cuts.length"
        title="Nada para revisar ainda"
        text="Quando houver cortes prontos, eles aparecem aqui."
      />
      <article v-for="cut in data.cuts" :key="cut.id" class="panel review-cut">
        <div class="clip-out">
          <img
            class="out-img"
            :src="thumb(cut)"
            alt=""
            draggable="false"
            :style="{ transform: `translateX(${(-cut.crop * 100).toFixed(2)}%)` }"
          />
        </div>
        <div>
          <div class="view-sub tabular">{{ cut.code }} · {{ tc(cut.start) }} → {{ tc(cut.end) }}</div>
          <h2 class="panel-title">{{ cut.title }}</h2>
          <p class="view-sub">{{ lineOf(cut) }}</p>
          <span class="cut-chip" :class="cutChip[cut.status]">{{ cut.status }}</span>
          <div class="review-actions">
            <button
              type="button"
              class="btn btn-primary"
              :disabled="busy === cut.id || cut.status === 'aprovado'"
              @click="decide(cut, 'aprovado')"
            >
              Aprovar
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="busy === cut.id || cut.status === 'descartado'"
              @click="decide(cut, 'descartado')"
            >
              Recusar
            </button>
          </div>
        </div>
      </article>
    </template>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { Cue, Cut } from '@shared/types.ts';
import { api, ApiError, mediaUrl } from '../api/http.ts';
import BrandMark from '../components/ui/BrandMark.vue';
import StateCard from '../components/ui/StateCard.vue';
import { tc } from '../lib/format.ts';
import { cutChip } from '../lib/status.ts';
import { showToast } from '../state/toast.ts';

interface ReviewData {
  title: string;
  hasProxy: boolean;
  cuts: Cut[];
  cues: Cue[];
}

const props = defineProps<{ token: string }>();
const data = ref<ReviewData | null>(null);
const failure = ref('');
const busy = ref('');

const thumb = (cut: Cut): string => mediaUrl(`/review/${props.token}/thumb?t=${Math.round(cut.start)}`);
const lineOf = (cut: Cut): string =>
  data.value?.cues.find((q) => q.end > cut.start && q.start < cut.end)?.text ??
  'Sem fala transcrita neste trecho.';

onMounted(async () => {
  try {
    data.value = await api<ReviewData>('GET', `/review/${props.token}`);
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Não foi possível abrir o link.';
  }
});

async function decide(cut: Cut, decision: 'aprovado' | 'descartado'): Promise<void> {
  busy.value = cut.id;
  try {
    const next = await api<Cut>('POST', `/review/${props.token}/cuts/${cut.id}`, { decision });
    cut.status = next.status;
    showToast(decision === 'aprovado' ? 'Corte aprovado.' : 'Corte recusado.');
  } catch (e) {
    showToast(e instanceof ApiError ? e.message : 'Não foi possível registrar a decisão.', 'err');
  } finally {
    busy.value = '';
  }
}
</script>
