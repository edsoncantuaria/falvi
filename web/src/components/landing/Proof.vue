<template>
  <section ref="root" class="proof" aria-labelledby="proof-title">
    <header class="proof-head">
      <div>
        <p class="proof-tag"><span>Exemplo</span> trecho de {{ short(run.durationS) }}, fala fictícia</p>
        <h2 id="proof-title" class="proof-title">A mesma regra do servidor, rodando aqui.</h2>
      </div>
      <div class="proof-tools">
        <button
          type="button"
          class="proof-play"
          :aria-label="playing ? 'Pausar a demonstração' : 'Reproduzir a demonstração'"
          @click="toggle"
        >
          <Pause v-if="playing" :size="18" /><Play v-else :size="18" />
        </button>
        <RangeField
          v-model="pause"
          class="proof-pause"
          label="Pausa que separa falas"
          :min="0.4"
          :max="2"
          :step="0.2"
          :format="(v: number) => `${v.toFixed(1).replace('.', ',')} s`"
        />
      </div>
    </header>

    <div class="proof-text" :class="{ 'has-cuts': t >= 0.2 }" aria-label="Transcrição com cortes sugeridos">
      <template v-for="(w, i) in run.words" :key="i">
        <span v-if="gapBefore(i) >= pause" class="proof-gap" :style="{ width: `${gapBefore(i) * 16}px` }">
          <i>{{ gapBefore(i).toFixed(1).replace('.', ',') }}</i>
        </span>
        <span
          class="proof-word"
          :class="{
            'in-cut': t >= 0.2 && cutOf(i) >= 0,
            'is-active': cutOf(i) === active && t >= 0.2,
            'cut-start': t >= 0.2 && isStart(i),
            'cut-end': t >= 0.2 && isEnd(i),
            'is-read': t < 0.2 && i / run.words.length <= t / 0.2,
          }"
          :data-cut="isStart(i) ? `C0${cutOf(i) + 1}` : undefined"
          >{{ w.text }}</span>{{ ' ' }}
      </template>
    </div>

    <div class="proof-stage">
      <figure class="proof-frame" :class="{ 'is-on': t >= 0.4 }">
        <img :src="frame.src" :alt="frame.alt" width="1280" height="720" />
        <span class="proof-gab" :style="{ transform: cropShift(crop, FRAME_RATIO) }" aria-hidden="true"
          ><b>9:16</b></span
        >
        <figcaption>
          {{
            activeCut ? `C0${active + 1} · ${short(activeCut.start)}–${short(activeCut.end)}` : 'Sem corte'
          }}
          · janela {{ t >= 0.4 ? 'sobre quem fala' : 'centralizada' }}
        </figcaption>
      </figure>

      <figure class="proof-phone" :class="{ 'is-on': t >= 0.4 }">
        <div class="proof-phone-view">
          <img
            :src="frame.src"
            alt=""
            aria-hidden="true"
            :style="{ transform: `translateX(${-crop * 100}%)`, width: `${100 / FRAME_RATIO}%` }"
          />
          <p class="proof-caption" aria-live="off">
            <span v-for="(w, i) in captionWords" :key="`${active}-${i}`" class="cap-w">{{ w }} </span>
          </p>
        </div>
        <figcaption>Saída 1080×1920 · legenda por palavra</figcaption>
      </figure>

      <div class="proof-batch" :class="{ 'is-on': t >= 0.8 }">
        <h3>Lote</h3>
        <ul>
          <li v-for="(c, i) in run.cuts" :key="i">
            <button type="button" class="proof-cutbtn" :aria-pressed="active === i" @click="active = i">
              <b>C0{{ i + 1 }}</b>
              <span class="tabular">{{ short(c.end - c.start) }}</span>
              <em v-for="ext in ['.mp4', '.srt', '.vtt']" :key="ext">{{ ext }}</em>
            </button>
          </li>
          <li class="proof-batch-sum"><b>ZIP</b><em>.edl</em><em>.csv</em></li>
        </ul>
        <div class="proof-bar" aria-hidden="true">
          <span :style="{ transform: `scaleX(${batchProgress})` }"></span>
        </div>
      </div>
    </div>

    <footer class="proof-scrub">
      <ol class="proof-phases">
        <li v-for="(name, i) in PHASES" :key="name">
          <button type="button" :aria-current="phase === i ? 'step' : undefined" @click="jump(i)">
            {{ name }}
          </button>
        </li>
      </ol>
      <RangeField
        :model-value="scrub"
        aria-label="Percorrer a demonstração"
        :min="0"
        :max="1000"
        :step="5"
        :format="() => PHASES[phase] ?? ''"
        @update:model-value="onScrub"
      />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Pause, Play } from 'lucide-vue-next';
import { FRAME_RATIO } from '@shared/limits.ts';
import { cropShift } from '../../lib/format.ts';
import { prefersReducedMotion } from '../../lib/motion.ts';
import { PROOF_FRAMES, PROOF_START_CROP, runProof } from '../../lib/proof.ts';
import RangeField from '../ui/RangeField.vue';

const PHASES = ['Frase', 'Cortes', 'Gabarito', 'Legenda', 'Lote'];
const LOOP_MS = 15000;
const CAPTION_WORDS = 10;

const root = ref<HTMLElement | null>(null);
const pause = ref(0.6);
const reduced = prefersReducedMotion();
const scrub = ref(reduced ? 1000 : 0);
const playing = ref(false);
const active = ref(0);

const t = computed(() => scrub.value / 1000);
const phase = computed(() => Math.min(4, Math.floor(t.value * 5)));
const run = computed(() => runProof(pause.value));
const activeCut = computed(() => run.value.cuts[Math.min(active.value, run.value.cuts.length - 1)]);
const frame = computed(() => PROOF_FRAMES[active.value % PROOF_FRAMES.length] ?? PROOF_FRAMES[0]!);
const crop = computed(() => {
  const k = Math.min(1, Math.max(0, (t.value - 0.4) / 0.2));
  const eased = 1 - (1 - k) ** 3;
  return PROOF_START_CROP + (frame.value.speaker - PROOF_START_CROP) * eased;
});
const captionWords = computed(() => {
  const cut = activeCut.value;
  if (!cut) return [];
  const words = run.value.words
    .filter((w) => w.start >= cut.start && w.end <= cut.end)
    .slice(0, CAPTION_WORDS);
  const shown = Math.floor(Math.min(1, Math.max(0, (t.value - 0.6) / 0.2)) * words.length);
  return words.slice(0, shown).map((w) => w.text);
});
const batchProgress = computed(() => Math.min(1, Math.max(0, (t.value - 0.8) / 0.2)));

const gapBefore = (i: number): number => {
  const prev = run.value.words[i - 1];
  const cur = run.value.words[i];
  return prev && cur ? cur.start - prev.end : 0;
};
const cutOf = (i: number): number => {
  const w = run.value.words[i];
  return w ? run.value.cuts.findIndex((c) => w.start >= c.start - 0.001 && w.end <= c.end + 0.001) : -1;
};
const isStart = (i: number): boolean => cutOf(i) >= 0 && cutOf(i - 1) !== cutOf(i);
const isEnd = (i: number): boolean => cutOf(i) >= 0 && cutOf(i + 1) !== cutOf(i);
const short = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

let raf = 0;
let from = 0;
let origin = 0;
function frameTick(now: number): void {
  const progress = from + (now - origin) / LOOP_MS;
  if (progress >= 1) {
    scrub.value = 1000;
    playing.value = false;
    return;
  }
  scrub.value = Math.round(progress * 1000);
  raf = requestAnimationFrame(frameTick);
}
function play(): void {
  if (reduced) return;
  if (scrub.value >= 995) scrub.value = 0;
  from = scrub.value / 1000;
  origin = performance.now();
  playing.value = true;
  raf = requestAnimationFrame(frameTick);
}
function halt(): void {
  cancelAnimationFrame(raf);
  playing.value = false;
}
function onScrub(value: number): void {
  halt();
  scrub.value = value;
}
const toggle = (): void => (playing.value ? halt() : play());
function jump(i: number): void {
  halt();
  scrub.value = Math.round(i * 200 + 100);
}

let observer: IntersectionObserver | null = null;
onMounted(() => {
  if (reduced || !root.value) return;
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer?.disconnect();
        play();
      }
    },
    { threshold: 0.45 },
  );
  observer.observe(root.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  halt();
});
</script>
