<template>
  <div class="proof">
    <div class="proof-head">
      <h2 class="proof-title">{{ t('landing.proofTitle') }}</h2>
      <p class="proof-tag">{{ t('landing.proofTag', { time: tc(run.durationS) }) }}</p>
    </div>

    <div class="proof-body">
      <ol class="folha-cortes" :aria-label="t('landing.proofList')">
        <li v-for="(c, i) in rows" :key="c.start">
          <button
            type="button"
            class="folha-linha"
            :aria-pressed="current === i"
            @click="select(i)"
            @focus="select(i)"
          >
            <b class="tabular">{{ String(i + 1).padStart(2, '0') }}</b>
            <span class="folha-tempo tabular">{{ tc(c.start) }}–{{ tc(c.end) }}</span>
            <span class="cut-chip" :class="c.ready ? 'cut-chip--ok' : 'cut-chip--warn'">{{
              t(c.ready ? 'landing.proofReady' : 'landing.proofReview')
            }}</span>
            <span class="folha-frase">{{ c.phrase }}</span>
          </button>
        </li>
      </ol>

      <figure class="quadro">
        <div class="quadro-palco">
          <Transition name="quadro">
            <img
              :key="current"
              :src="frame.src"
              :alt="t(frame.altKey)"
              width="1280"
              height="720"
              :style="{ transform: `translateX(${-frame.speaker * 100}%)`, width: `${100 / FRAME_RATIO}%` }"
            />
          </Transition>
          <span :key="current" class="quadro-gab" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <p class="quadro-legenda">
            <span
              v-for="(w, i) in caption"
              :key="`${current}-${i}`"
              class="cap-w"
              :style="{ animationDelay: `${i * 90}ms` }"
              >{{ w }}
            </span>
          </p>
        </div>
        <figcaption>{{ t('landing.proofOutput', { n: current + 1 }) }}</figcaption>
      </figure>
    </div>

    <div class="proof-controls">
      <button
        type="button"
        class="btn btn-icon"
        :aria-label="t(playing ? 'landing.proofPause' : 'landing.proofPlay')"
        @click="playing ? halt() : play()"
      >
        <PlayMorph :playing="playing" />
      </button>
      <RangeField
        v-model="pause"
        class="proof-pause"
        :label="t('landing.proofRange')"
        :min="0.4"
        :max="2"
        :step="0.2"
        :format="(v: number) => `${decimal(v, 1)} s`"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { FRAME_RATIO } from '@shared/limits.ts';
import { decimal, tc } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';
import { PROOF_FRAMES, runProof } from '../../lib/proof.ts';
import PlayMorph from '../ui/PlayMorph.vue';
import RangeField from '../ui/RangeField.vue';

const STEP_MS = 2400;
const CAPTION_WORDS = 9;
/** No exemplo, os dois primeiros cortes aparecem já revisados. */
const READY_CUTS = 2;

const pause = ref(0.6);
const active = ref(0);
const playing = ref(false);

const run = computed(() => runProof(pause.value));
const rows = computed(() =>
  run.value.cuts.map((c, i) => ({
    start: c.start,
    end: c.end,
    ready: i < READY_CUTS,
    phrase: run.value.cues.find((q) => q.start >= c.start - 0.001)?.text ?? c.title,
  })),
);
const current = computed(() => Math.min(active.value, rows.value.length - 1));
const frame = computed(() => PROOF_FRAMES[current.value % PROOF_FRAMES.length]!);
const caption = computed(() => (rows.value[current.value]?.phrase ?? '').split(' ').slice(0, CAPTION_WORDS));

let timer: ReturnType<typeof setInterval> | undefined;
function halt(): void {
  clearInterval(timer);
  playing.value = false;
}
function play(): void {
  halt();
  if (current.value >= rows.value.length - 1) active.value = 0;
  playing.value = true;
  timer = setInterval(() => {
    if (current.value >= rows.value.length - 1) return halt();
    active.value = current.value + 1;
  }, STEP_MS);
}
function select(i: number): void {
  halt();
  active.value = i;
}

defineExpose({ play });
onBeforeUnmount(halt);
</script>
