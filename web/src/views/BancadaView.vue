<template>
  <StateCard v-if="!cut" :title="t('bench.noneTitle')" :text="t('bench.noneText')">
    <button type="button" class="btn btn-primary" @click="router.push('/app/projetos')">
      {{ t('common.goIngest') }}
    </button>
  </StateCard>
  <section
    v-else
    id="view-bancada"
    class="app-view is-active"
    :data-shown="shown"
    aria-labelledby="bench-title"
  >
    <h1 id="bench-title" class="sr-only">{{ t('bench.title') }}</h1>
    <div class="bench">
      <Partitura :cut="cut" />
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
import { t } from '../lib/i18n/index.ts';
import { cutTitle } from '../lib/status.ts';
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
    showToast(t('bench.sent', { code: c.code }));
    return;
  }
  showToast(
    t('bench.sent', { code: c.code }),
    'ok',
    next
      ? { label: t('bench.reviewNext', { code: next.code }), onClick: () => selectCut(next.id) }
      : { label: t('bench.openBatch'), onClick: () => void router.push('/app/lote') },
  );
}

function rejectCut(): void {
  const c = cut.value;
  if (!c) return;
  confirmDialog({
    title: t('bench.rejectTitle', { code: c.code }),
    message: t('bench.rejectText', { title: cutTitle(c.title), start: tc(c.start), end: tc(c.end) }),
    confirmLabel: t('bench.reject'),
    onConfirm: () => {
      reject(c);
      showToast(t('bench.rejected', { code: c.code }), 'warn');
    },
  });
}

function skip(): void {
  const next = nextToReview();
  if (next) selectCut(next.id);
  else showToast(t('bench.noOther'), 'warn');
}
</script>
