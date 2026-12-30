<template>
  <main class="review-page" aria-labelledby="review-heading">
    <header class="review-head">
      <RouterLink class="brand-link" to="/"><BrandMark /><span>Falvi</span></RouterLink>
      <LangSwitch />
    </header>
    <StateCard
      v-if="failure"
      tone="err"
      :title="t('review.unavailable')"
      :text="errorText(failure, 'review.openFailed')"
    />
    <StateCard v-else-if="!data" :title="t('review.loadingTitle')" :text="t('review.loadingText')" />
    <template v-else>
      <div>
        <h1 id="review-heading" class="view-title">{{ data.title }}</h1>
        <p class="view-sub">{{ t('review.intro') }}</p>
      </div>
      <StateCard v-if="!data.cuts.length" :title="t('review.emptyTitle')" :text="t('review.emptyText')" />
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
          <h2 class="panel-title">{{ cutTitle(cut.title) }}</h2>
          <p class="view-sub">{{ lineOf(cut) }}</p>
          <span class="cut-chip" :class="cutChip[cut.status]">{{ t(`cutStatus.${cut.status}`) }}</span>
          <div class="review-actions">
            <button
              type="button"
              class="btn btn-primary"
              :disabled="busy === cut.id || cut.status === 'aprovado'"
              @click="decide(cut, 'aprovado')"
            >
              {{ t('review.approve') }}
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="busy === cut.id || cut.status === 'descartado'"
              @click="decide(cut, 'descartado')"
            >
              {{ t('review.decline') }}
            </button>
          </div>
        </div>
      </article>
    </template>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue';
import type { Cue, Cut } from '@shared/types.ts';
import { api, errorText, mediaUrl } from '../api/http.ts';
import LangSwitch from '../components/ui/LangSwitch.vue';
import { t } from '../lib/i18n/index.ts';
import BrandMark from '../components/ui/BrandMark.vue';
import StateCard from '../components/ui/StateCard.vue';
import { tc } from '../lib/format.ts';
import { cutChip, cutTitle } from '../lib/status.ts';
import { showToast } from '../state/toast.ts';

interface ReviewData {
  title: string;
  hasProxy: boolean;
  cuts: Cut[];
  cues: Cue[];
}

const props = defineProps<{ token: string }>();
const data = ref<ReviewData | null>(null);
const failure = shallowRef<unknown>(null);
const busy = ref('');

const thumb = (cut: Cut): string => mediaUrl(`/review/${props.token}/thumb?t=${Math.round(cut.start)}`);
const lineOf = (cut: Cut): string =>
  data.value?.cues.find((q) => q.end > cut.start && q.start < cut.end)?.text ?? t('review.noSpeech');

onMounted(async () => {
  try {
    data.value = await api<ReviewData>('GET', `/review/${props.token}`);
  } catch (e) {
    failure.value = e;
  }
});

async function decide(cut: Cut, decision: 'aprovado' | 'descartado'): Promise<void> {
  busy.value = cut.id;
  try {
    const next = await api<Cut>('POST', `/review/${props.token}/cuts/${cut.id}`, { decision });
    cut.status = next.status;
    showToast(t(decision === 'aprovado' ? 'review.approved' : 'review.declined'));
  } catch (e) {
    showToast(errorText(e, 'review.decideFailed'), 'err');
  } finally {
    busy.value = '';
  }
}
</script>
