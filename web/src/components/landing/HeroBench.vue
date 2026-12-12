<template>
  <div class="hero-bench" aria-label="Prévia interativa da bancada Decupa">
    <figure class="hero-source">
      <figcaption class="hero-cap">
        <span class="hero-bench-title">{{ DEMO_FILE }}</span><span class="cut-chip cut-chip--demo"
          >Demonstração</span
        >
      </figcaption>
      <div class="stage-monitor">
        <img class="stage-scene" :src="frame.src" :alt="frame.alt" draggable="false" />
        <div
          ref="blade"
          class="blade-line"
          :style="{ left: `${((crop + FRAME_RATIO / 2) * 100).toFixed(1)}%` }"
          aria-hidden="true"
        ></div>
        <div class="crop-frame" :style="{ transform: cropShift(crop, FRAME_RATIO) }" aria-hidden="true">
          <span class="crop-handle crop-handle--l"></span><span class="crop-handle crop-handle--r"></span>
          <span class="crop-corner crop-corner--tl"></span><span class="crop-corner crop-corner--tr"></span>
          <span class="crop-corner crop-corner--bl"></span><span class="crop-corner crop-corner--br"></span>
          <span class="crop-ratio-tag tabular">9:16</span>
        </div>
      </div>
    </figure>
    <figure class="hero-output">
      <figcaption class="hero-cap"><span>Sai em 1080×1920</span></figcaption>
      <div ref="out" class="clip-out">
        <img
          class="out-img"
          :src="frame.src"
          alt="Prévia vertical do clipe"
          draggable="false"
          :style="{ transform: `translateX(${(-crop * 100).toFixed(2)}%)` }"
        />
        <p class="clip-out-caption">
          <template v-for="(w, i) in captionWords" :key="i">
            <mark v-if="w.now">{{ w.text }}</mark><template v-else>{{ w.text }}</template
            >{{ ' ' }}
          </template>
        </p>
        <span class="out-corner out-corner--tl"></span><span class="out-corner out-corner--tr"></span>
        <span class="out-corner out-corner--bl"></span><span class="out-corner out-corner--br"></span>
      </div>
    </figure>
    <div class="hero-transport">
      <button
        type="button"
        class="play-btn"
        :class="{ 'is-playing': playing }"
        :aria-label="playing ? 'Pausar a prévia' : 'Reproduzir a prévia'"
        @click="toggle"
      ></button>
      <div class="frame-positions" role="group" aria-label="Enquadramento 9:16">
        <button
          v-for="p in positions"
          :key="p.key"
          type="button"
          class="pos-btn"
          :class="{ 'is-active': atPosition(p.key) }"
          :aria-pressed="atPosition(p.key)"
          @click="move(p.key)"
        >
          {{ p.label }}
        </button>
      </div>
      <span class="cut-chip cut-chip--active tabular">{{ tc(cut.start) }} → {{ tc(cut.end) }}</span>
      <div class="hero-track" role="group" aria-label="Cortes sugeridos">
        <button
          v-for="(c, i) in DEMO_CUTS"
          :key="c.code"
          type="button"
          class="hero-cut-btn"
          :class="{ 'is-active': i === index }"
          :aria-pressed="i === index"
          @click="select(i)"
        >
          <b>{{ c.code }}</b><span>{{ c.title }}</span>
        </button>
      </div>
      <div
        class="hero-fiada"
        role="group"
        aria-label="Partitura do corte: quadro, onda e palavras na mesma escala de tempo"
      >
        <div class="fiada is-active">
          <div class="fiada-side">
            <span class="fiada-tc tabular">{{ tc(cut.start) }}</span>
            <span class="fiada-thumb"
              ><img :src="frame.src" alt="" draggable="false" /><i
                :style="{ left: `${(crop * 100).toFixed(1)}%` }"
              ></i
            ></span>
          </div>
          <div class="fiada-band" style="--w: 100%">
            <div class="fiada-ticks tabular" aria-hidden="true">
              <i
                v-for="t in ticks"
                :key="t.at"
                :class="{ 'is-major': t.major }"
                :style="{ left: `${t.left}%` }"
                ><span v-if="t.label">{{ t.label }}</span></i
              >
            </div>
            <div class="fiada-body">
              <div class="fiada-wavebox">
                <svg
                  class="fiada-wave"
                  :viewBox="`0 0 ${bars.length * 4} 34`"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path :d="wave" />
                </svg>
              </div>
              <p class="fiada-words">
                <span
                  v-for="w in words"
                  :key="w.start"
                  class="word"
                  :class="{ 'is-now': time >= w.start && time < w.end }"
                  :style="{ flexGrow: (w.end - w.start).toFixed(3) }"
                  >{{ w.text }}</span
                >
              </p>
              <div class="fiada-cut has-in" style="left: 0; right: 0">
                <span class="trim trim--in" aria-hidden="true"><i></i></span>
              </div>
              <i
                class="fiada-head"
                :hidden="headAt < 0 || headAt > 1"
                :style="{ left: `${(headAt * 100).toFixed(2)}%` }"
                aria-hidden="true"
              ></i>
            </div>
            <div class="fiada-foot">
              <span class="flag tabular" style="left: 0">Entrada {{ tc(cut.start) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { FRAME_RATIO } from '@shared/limits.ts';
import { cropShift, tc } from '../../lib/format.ts';
import {
  DEMO_CUES,
  DEMO_CUTS,
  DEMO_FILE,
  DEMO_FRAMES,
  demoAmplitude,
  demoWords,
} from '../../lib/demo-data.ts';
import { SPAN } from '../../lib/partitura.ts';
import { prefersReducedMotion } from '../../lib/motion.ts';

const positions = [
  { key: 'left', label: 'Esquerda' },
  { key: 'right', label: 'Direita' },
] as const;
type Position = (typeof positions)[number]['key'];

const index = ref(1);
const cut = computed(() => DEMO_CUTS[index.value] ?? DEMO_CUTS[0]!);
const frame = computed(() => DEMO_FRAMES[cut.value.frame] ?? DEMO_FRAMES.q1!);
const crop = ref(frame.value.right);
const time = ref(cut.value.start + 5);
const playing = ref(false);
const blade = ref<HTMLElement | null>(null);
const out = ref<HTMLElement | null>(null);
let lastStamp = 0;
let raf = 0;

const words = computed(() =>
  DEMO_CUES.filter((c) => c.end > cut.value.start && c.start < cut.value.start + SPAN)
    .flatMap(demoWords)
    .filter((w) => w.start >= cut.value.start && w.start < cut.value.start + SPAN),
);
const bars = computed(() => Array.from({ length: SPAN * 8 }));
const wave = computed(() =>
  bars.value
    .map((_, i) => {
      const h = demoAmplitude(cut.value.start + (i / bars.value.length) * SPAN) * 30;
      return `M${i * 4 + 2} ${(17 - h / 2).toFixed(1)}v${h.toFixed(1)}`;
    })
    .join(''),
);
const ticks = computed(() => {
  const from = cut.value.start;
  const list = [];
  for (let at = Math.ceil(from / 5) * 5; at < from + SPAN; at += 5) {
    const left = ((at - from) / SPAN) * 100;
    list.push({ at, left, major: at % 10 === 0, label: at % 10 === 0 && left < 88 ? tc(at) : '' });
  }
  return list;
});
const headAt = computed(() => (time.value - cut.value.start) / SPAN);
const captionWords = computed(() => {
  const cue = DEMO_CUES.find((c) => time.value >= c.start && time.value < c.end);
  if (!cue) return [];
  const list = demoWords(cue);
  const now = Math.max(
    0,
    list.findIndex((w) => time.value < w.end),
  );
  const first = Math.floor(now / 5) * 5;
  return list.slice(first, first + 5).map((w, i) => ({ text: w.text, now: first + i === now }));
});

function slice(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('is-slicing', 'is-cutting');
  void el.offsetWidth;
  el.classList.add(el === blade.value ? 'is-slicing' : 'is-cutting');
}

const atPosition = (key: Position): boolean => Math.abs(frame.value[key] - crop.value) < 0.01;

function move(key: Position): void {
  crop.value = frame.value[key];
  slice(blade.value);
}

function select(i: number): void {
  index.value = i;
  crop.value = frame.value.right;
  time.value = cut.value.start + 5;
  slice(blade.value);
  slice(out.value);
}

function tick(stamp: number): void {
  if (!playing.value) return;
  time.value += lastStamp ? (stamp - lastStamp) / 1000 : 0;
  lastStamp = stamp;
  if (time.value >= cut.value.end) time.value = cut.value.start;
  raf = requestAnimationFrame(tick);
}

function toggle(): void {
  playing.value = !playing.value;
  lastStamp = 0;
  if (playing.value) raf = requestAnimationFrame(tick);
}

onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>
