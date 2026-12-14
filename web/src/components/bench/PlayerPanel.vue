<template>
  <aside class="panel player" aria-label="Quadros do corte">
    <figure class="screen screen--source">
      <div
        ref="stage"
        class="stage-monitor"
        tabindex="0"
        role="group"
        aria-label="Quadro original 16:9. Arraste ou use as setas para mover o recorte 9:16"
        @pointerdown="startDrag"
        @pointermove="onDrag"
        @keydown="onKey"
      >
        <video
          v-if="project.hasProxy"
          ref="video"
          class="stage-scene"
          :src="proxyUrl"
          :poster="thumb"
          preload="auto"
          playsinline
          @loadeddata="sync"
          @seeked="paint"
        ></video>
        <img
          v-else
          class="stage-scene"
          :src="thumb"
          alt="Quadro do vídeo no instante selecionado"
          draggable="false"
        />
        <div
          class="blade-line"
          :class="{ 'is-slicing': slicing }"
          :style="{ left: `${((cut.crop + FRAME_RATIO / 2) * 100).toFixed(1)}%` }"
          aria-hidden="true"
        ></div>
        <div class="crop-frame" :style="{ transform: cropShift(cut.crop, FRAME_RATIO) }" aria-hidden="true">
          <span class="crop-handle crop-handle--l"></span><span class="crop-handle crop-handle--r"></span>
          <span class="crop-corner crop-corner--tl"></span><span class="crop-corner crop-corner--tr"></span
          ><span class="crop-corner crop-corner--bl"></span><span class="crop-corner crop-corner--br"></span>
          <span class="crop-ratio-tag tabular">9:16</span>
        </div>
      </div>
      <figcaption>Original 16:9 · arraste o gabarito</figcaption>
    </figure>
    <div class="player-row">
      <figure class="screen screen--out">
        <div class="clip-out registro-out">
          <canvas
            v-if="project.hasProxy"
            ref="canvas"
            class="out-canvas"
            width="270"
            height="480"
            role="img"
            aria-label="Prévia vertical do clipe"
          ></canvas>
          <img
            v-else
            class="out-img"
            :src="thumb"
            alt="Prévia vertical do clipe"
            draggable="false"
            :style="{ transform: `translateX(${(-cut.crop * 100).toFixed(2)}%)` }"
          />
          <p class="clip-out-caption">
            <template v-for="(w, i) in caption.words" :key="i">
              <mark v-if="i === caption.active">{{ w }}</mark><template v-else>{{ w }}</template
              >{{ ' ' }}
            </template>
          </p>
          <span
            class="clip-bar"
            aria-hidden="true"
            :style="{ transform: `scaleX(${progress.toFixed(3)})` }"
          ></span>
          <span class="out-corner out-corner--tl"></span><span class="out-corner out-corner--tr"></span
          ><span class="out-corner out-corner--bl"></span><span class="out-corner out-corner--br"></span>
        </div>
        <figcaption>Saída 9:16</figcaption>
      </figure>
      <div class="player-controls">
        <div class="play-line">
          <button
            type="button"
            class="play-btn"
            :class="{ 'is-playing': bench.playing }"
            :aria-label="bench.playing ? 'Pausar' : 'Reproduzir'"
            @click="toggle"
          >
            <PlayMorph :playing="bench.playing" />
          </button>
          <span class="tabular play-time"
            >{{ tc(bench.time - cut.start) }} / {{ tc(cut.end - cut.start) }}</span
          >
        </div>
        <div class="frame-positions" role="group" aria-label="Posição do recorte 9:16">
          <button
            v-for="p in POSITIONS"
            :key="p.id"
            type="button"
            class="pos-btn"
            :class="{ 'is-active': isAt(p.crop) }"
            :aria-pressed="isAt(p.crop)"
            @click="place(p.crop)"
          >
            {{ p.label }}
          </button>
        </div>
        <button
          type="button"
          class="btn btn-secondary btn-sm monitor-switch"
          :aria-pressed="shown === 'source'"
          @click="emit('update:shown', shown === 'source' ? 'out' : 'source')"
        >
          {{ shown === 'source' ? 'Ver saída 9:16' : 'Ver original 16:9' }}
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue';
import PlayMorph from '../ui/PlayMorph.vue';
import { FRAME_RATIO, MAX_CROP } from '@shared/limits.ts';
import type { Cut } from '@shared/types.ts';
import { mediaUrl } from '../../api/http.ts';
import { captionAt } from '../../lib/partitura.ts';
import { cropShift, tc } from '../../lib/format.ts';
import { usePlayback } from '../../lib/playback.ts';
import { bench } from '../../state/bench.ts';
import { setCrop } from '../../state/cut-actions.ts';

const props = defineProps<{ cut: Cut; shown: 'source' | 'out' }>();
const emit = defineEmits<{ 'update:shown': [value: 'source' | 'out'] }>();

const POSITIONS = [
  { id: 'left', label: 'Esquerda', crop: 0 },
  { id: 'center', label: 'Centro', crop: MAX_CROP / 2 },
  { id: 'right', label: 'Direita', crop: MAX_CROP },
];

const project = computed(() => bench.project!);
const stage = ref<HTMLElement | null>(null);
const video = ref<HTMLVideoElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const slicing = ref(false);
const proxyUrl = computed(() => mediaUrl(`/projects/${project.value.id}/proxy`));
const thumb = computed(() =>
  mediaUrl(`/projects/${project.value.id}/thumb?t=${Math.floor(bench.time / 10) * 10}`),
);
const caption = computed(() => captionAt(project.value.cues, bench.time));
const progress = computed(() =>
  Math.max(0, Math.min(1, (bench.time - props.cut.start) / (props.cut.end - props.cut.start))),
);
const { toggle, paint, sync } = usePlayback({ video, canvas, cut: toRef(props, 'cut') });

const isAt = (crop: number): boolean => Math.abs(props.cut.crop - crop) < 0.01;

function place(crop: number): void {
  setCrop(props.cut, crop);
  slice();
}

/** A lâmina risca o quadro quando o corte ou o enquadramento mudam; em movimento reduzido o CSS a desliga. */
function slice(): void {
  slicing.value = false;
  requestAnimationFrame(() => (slicing.value = true));
}
watch(() => bench.slice, slice);
watch(
  () => props.cut.crop,
  () => paint(),
);

function dragTo(e: PointerEvent): void {
  const box = stage.value?.getBoundingClientRect();
  if (box) setCrop(props.cut, (e.clientX - box.left) / box.width - FRAME_RATIO / 2);
}
function startDrag(e: PointerEvent): void {
  stage.value?.setPointerCapture(e.pointerId);
  dragTo(e);
}
function onDrag(e: PointerEvent): void {
  if (stage.value?.hasPointerCapture(e.pointerId)) dragTo(e);
}
function onKey(e: KeyboardEvent): void {
  const step = e.key === 'ArrowLeft' ? -0.02 : e.key === 'ArrowRight' ? 0.02 : 0;
  if (!step) return;
  e.preventDefault();
  setCrop(props.cut, props.cut.crop + step);
}
</script>
