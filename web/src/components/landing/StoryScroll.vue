<template>
  <section id="como-funciona" ref="section" class="section scroll-story" aria-labelledby="story-heading">
    <div class="section-inner">
      <div class="section-head">
        <div>
          <h2 id="story-heading" class="section-title">
            Do vídeo bruto ao lote 9:16 em três passos auditáveis.
          </h2>
        </div>
        <div style="display: flex; align-items: center; gap: 6px">
          <p class="section-lead">Role para avançar ou voltar o gabarito — ou clique em um estágio.</p>
          <InfoPopover label="Como funcionam os critérios de corte" left>
            O Decupa detecta pausas no áudio do vídeo, combina com os tempos da transcrição e sugere pontos de
            entrada e saída revisáveis — sem nota opaca de viralização.
          </InfoPopover>
        </div>
      </div>
      <div class="story-grid">
        <div class="story-steps">
          <article
            v-for="(s, i) in STEPS"
            :key="s.num"
            class="story-step"
            :class="{ 'is-active': i === step }"
            tabindex="0"
            @click="jump(i)"
            @keydown.enter="jump(i)"
          >
            <div class="story-step-num tabular">{{ s.num }}</div>
            <h3>{{ s.title }}</h3>
            <p>{{ s.text }}</p>
          </article>
        </div>
        <div class="story-sticky">
          <div class="stage-monitor">
            <img class="stage-scene" :src="frame.src" :alt="frame.alt" draggable="false" />
            <div ref="blade" class="blade-line" :style="{ left: `${bladeAt}%` }" aria-hidden="true"></div>
            <div class="crop-frame" :style="{ transform: `translateX(${cropAt}%)` }" aria-hidden="true">
              <span class="crop-corner crop-corner--tl"></span
              ><span class="crop-corner crop-corner--tr"></span>
              <span class="crop-corner crop-corner--bl"></span
              ><span class="crop-corner crop-corner--br"></span>
              <span class="crop-ratio-tag tabular">9:16</span>
              <div class="crop-caption">{{ STEPS[step]?.caption }}</div>
            </div>
          </div>
          <div class="story-ruler">
            <strong class="tabular">{{ STEPS[step]?.label }}</strong>
            <div class="story-progress-track" aria-hidden="true">
              <div
                class="story-progress-fill"
                :style="{ transform: `scaleX(${Math.max(0.08, progress).toFixed(3)})` }"
              ></div>
            </div>
            <span class="tabular" style="color: var(--ink-2); font-size: 12px">Reversível</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { DEMO_FRAMES } from '../../lib/demo-data.ts';
import { prefersReducedMotion } from '../../lib/motion.ts';
import InfoPopover from '../ui/InfoPopover.vue';

const STEPS = [
  {
    num: '01 · INGESTÃO E SILÊNCIO',
    label: '01 · Silêncio e transcrição',
    title: 'Mapeia pausas e gera transcrição com tempos',
    text: 'Aceita o seu arquivo de vídeo ou uma legenda .vtt/.srt que você já tenha.',
    caption: '“Pausas acima de 600 ms viram pontos de corte.”',
    x: 25,
    blade: 22,
  },
  {
    num: '02 · GABARITO 9:16 E ROTEIRO',
    label: '02 · Gabarito 9:16 e legenda',
    title: 'Enquadra o falante e ajusta a legenda na hora',
    text: 'Deslize a janela 9:16 pelo quadro 16:9, corrija palavras no roteiro clicável e aprove só o que vale sair.',
    caption: '“Moldura 9:16 centralizada no falante, área segura ativa.”',
    x: 108,
    blade: 50,
  },
  {
    num: '03 · LOTE 9:16',
    label: '03 · Lote 9:16 com legendas',
    title: 'Entrega o lote pronto para publicar',
    text: 'Gera .mp4 em 1080×1920, .srt, .vtt, .edl e .csv num único ZIP.',
    caption: '“Os clipes aprovados seguem para o ZIP.”',
    x: 194,
    blade: 78,
  },
] as const;

const frame = DEMO_FRAMES.q1!;
const section = ref<HTMLElement | null>(null);
const blade = ref<HTMLElement | null>(null);
const progress = ref(0);
let waiting = false;

const step = computed(() => (progress.value < 0.34 ? 0 : progress.value < 0.68 ? 1 : 2));
const cropAt = computed(() => (prefersReducedMotion() ? STEPS[step.value].x : 24 + progress.value * 170));
const bladeAt = computed(() => (prefersReducedMotion() ? STEPS[step.value].blade : 22 + progress.value * 56));

function set(value: number): void {
  progress.value = Math.max(0, Math.min(1, value));
}

function onScroll(): void {
  if (!section.value || waiting) return;
  waiting = true;
  requestAnimationFrame(() => {
    const rect = section.value?.getBoundingClientRect();
    if (rect) {
      const startY = window.innerHeight * 0.7;
      set((startY - rect.top) / Math.max(1, startY + rect.height * 0.3));
    }
    waiting = false;
  });
}

function jump(i: number): void {
  set(i === 0 ? 0.05 : i === 1 ? 0.5 : 0.98);
  if (!prefersReducedMotion() && blade.value) {
    blade.value.classList.remove('is-slicing');
    void blade.value.offsetWidth;
    blade.value.classList.add('is-slicing');
  }
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll));
</script>
