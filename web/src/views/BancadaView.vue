<template>
  <StateCard
    v-if="!cut"
    title="Nenhum corte para revisar"
    text="Envie um vídeo na ingestão para gerar os cortes sugeridos."
  >
    <button type="button" class="btn btn-primary" @click="router.push('/app/projetos')">
      Ir para a ingestão
    </button>
  </StateCard>
  <section
    v-else
    id="view-bancada"
    class="app-view is-active"
    :data-shown="shown"
    aria-labelledby="bench-title"
  >
    <h1 id="bench-title" class="sr-only">Bancada de corte</h1>
    <div class="bench">
      <Partitura :cut="cut" @approve="approveCut" @reject="rejectCut" />
      <PlayerPanel v-model:shown="shown" :cut="cut" />
    </div>
    <Dock :approved="cut.status === 'aprovado'" @approve="approveCut" @reject="rejectCut" @skip="skip" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import Dock from '../components/bench/Dock.vue';
import Partitura from '../components/bench/Partitura.vue';
import PlayerPanel from '../components/bench/PlayerPanel.vue';
import StateCard from '../components/ui/StateCard.vue';
import { tc } from '../lib/format.ts';
import { currentCut, selectCut } from '../state/bench.ts';
import { approve, nextToReview, reject } from '../state/cut-actions.ts';
import { confirmDialog } from '../state/confirm.ts';
import { showToast } from '../state/toast.ts';

const router = useRouter();
const shown = ref<'source' | 'out'>('out');
const cut = computed(() => currentCut.value);
const isMobile = (): boolean => window.matchMedia('(max-width: 767px)').matches;

function approveCut(): void {
  const c = cut.value;
  if (!c) return;
  approve(c);
  const next = nextToReview();
  if (next && isMobile()) {
    selectCut(next.id);
    showToast(`${c.code} aprovado e enviado ao lote.`);
    return;
  }
  showToast(
    `${c.code} aprovado e enviado ao lote.`,
    'ok',
    next
      ? { label: `Revisar ${next.code}`, onClick: () => selectCut(next.id) }
      : { label: 'Abrir lote', onClick: () => void router.push('/app/lote') },
  );
}

function rejectCut(): void {
  const c = cut.value;
  if (!c) return;
  confirmDialog({
    title: `Rejeitar o corte ${c.code}?`,
    message: `“${c.title}” (${tc(c.start)} → ${tc(c.end)}) sai do lote de exportação. O vídeo original não muda.`,
    confirmLabel: 'Rejeitar corte',
    onConfirm: () => {
      reject(c);
      showToast(`${c.code} rejeitado.`, 'warn');
    },
  });
}

function skip(): void {
  const next = nextToReview();
  if (next) selectCut(next.id);
  else showToast('Não há outro corte esperando revisão.', 'warn');
}
</script>
