<template>
  <div
    class="fiada-cut"
    :class="{ 'has-in': item.ownsIn, 'has-out': item.ownsOut }"
    :style="{ left: `${from}%`, right: `${100 - to}%` }"
  >
    <button
      v-if="item.ownsIn"
      type="button"
      class="trim trim--in"
      v-bind="slider('start')"
      @pointerdown="drag('start', $event)"
      @keydown="key('start', $event)"
    >
      <i></i>
    </button>
    <button
      v-if="item.ownsOut"
      type="button"
      class="trim trim--out"
      v-bind="slider('end')"
      @pointerdown="drag('end', $event)"
      @keydown="key('end', $event)"
    >
      <i></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Cut } from '@shared/types.ts';
import { bench } from '../../state/bench.ts';
import { trim } from '../../state/cut-actions.ts';
import { showToast } from '../../state/toast.ts';
import { tc } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';
import { serverMessage } from '../../lib/i18n/server-text.ts';
import type { PieceItem } from '../../lib/partitura.ts';

const props = defineProps<{ item: PieceItem; cut: Cut; body: HTMLElement | null }>();
const STEP_SECONDS = 0.5;
const BIG_STEP_SECONDS = 5;

const length = computed(() => props.item.end - props.item.start);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const from = computed(() => clamp01((props.cut.start - props.item.start) / length.value) * 100);
const to = computed(() => clamp01((props.cut.end - props.item.start) / length.value) * 100);

function slider(edge: 'start' | 'end'): Record<string, string | number> {
  const label = t(edge === 'start' ? 'trim.in' : 'trim.out');
  return {
    role: 'slider',
    'data-trim': edge,
    'aria-label': t('trim.label', { edge: label, code: props.cut.code }),
    'aria-valuemin': 0,
    'aria-valuemax': Math.round(bench.project?.durationS ?? 0),
    'aria-valuenow': Math.round(props.cut[edge]),
    'aria-valuetext': tc(props.cut[edge]),
  };
}

/** Arraste de uma alça: a escala da fiada (largura ÷ segundos) converte pixels em tempo, também para fora dela. */
function drag(edge: 'start' | 'end', e: PointerEvent): void {
  e.preventDefault();
  if (!props.body) return;
  const perSecond = props.body.clientWidth / length.value;
  const startX = e.clientX;
  const startValue = props.cut[edge];
  let refused: string | null = null;
  const move = (ev: PointerEvent): void => {
    refused = trim(props.cut, edge, Math.round((startValue + (ev.clientX - startX) / perSecond) * 2) / 2);
  };
  const stop = (): void => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    if (refused) showToast(serverMessage(refused), 'err');
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
}

function key(edge: 'start' | 'end', e: KeyboardEvent): void {
  const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  if (!dir) return;
  e.preventDefault();
  const problem = trim(
    props.cut,
    edge,
    props.cut[edge] + dir * (e.shiftKey ? BIG_STEP_SECONDS : STEP_SECONDS),
  );
  if (problem) showToast(serverMessage(problem), 'err');
}
</script>
