<template>
  <div class="range" :class="{ 'is-disabled': disabled }">
    <div v-if="label" class="range-head">
      <span :id="id" class="range-label">{{ label }}</span>
      <output class="range-value tabular" :for="id">{{ format(modelValue) }}</output>
    </div>
    <div
      ref="track"
      class="range-track"
      role="slider"
      :tabindex="disabled ? -1 : 0"
      :aria-labelledby="label ? id : undefined"
      :aria-label="label ? undefined : ariaLabel"
      :aria-valuemin="min"
      :aria-valuemax="max"
      :aria-valuenow="modelValue"
      :aria-valuetext="format(modelValue)"
      :aria-disabled="disabled"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="stop"
      @pointercancel="stop"
      @keydown="key"
    >
      <span class="range-rail" aria-hidden="true"></span>
      <span class="range-fill" aria-hidden="true" :style="{ transform: `scaleX(${fraction})` }"></span>
      <span class="range-thumb" aria-hidden="true" :style="{ left: `${fraction * 100}%` }"></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: number;
    min: number;
    max: number;
    step?: number;
    label?: string;
    ariaLabel?: string;
    disabled?: boolean;
    format?: (value: number) => string;
  }>(),
  { step: 1, label: '', ariaLabel: '', disabled: false, format: (v: number) => String(v) },
);
const emit = defineEmits<{ 'update:modelValue': [value: number] }>();
const id = useId();
const track = ref<HTMLElement | null>(null);
let dragging = false;

const fraction = computed(() => (props.modelValue - props.min) / (props.max - props.min));

function commit(value: number): void {
  const snapped = Math.round((value - props.min) / props.step) * props.step + props.min;
  const next = Math.min(props.max, Math.max(props.min, Number(snapped.toFixed(6))));
  if (next !== props.modelValue) emit('update:modelValue', next);
}

function fromPointer(event: PointerEvent): void {
  const box = track.value?.getBoundingClientRect();
  if (!box) return;
  commit(props.min + ((event.clientX - box.left) / box.width) * (props.max - props.min));
}

function start(event: PointerEvent): void {
  if (props.disabled) return;
  dragging = true;
  track.value?.setPointerCapture(event.pointerId);
  fromPointer(event);
}
const move = (event: PointerEvent): void => {
  if (dragging) fromPointer(event);
};
const stop = (): void => {
  dragging = false;
};

function key(event: KeyboardEvent): void {
  if (props.disabled) return;
  const big = (props.max - props.min) / 10;
  const moves: Record<string, number> = {
    ArrowRight: props.step,
    ArrowUp: props.step,
    ArrowLeft: -props.step,
    ArrowDown: -props.step,
    PageUp: big,
    PageDown: -big,
  };
  if (event.key === 'Home') commit(props.min);
  else if (event.key === 'End') commit(props.max);
  else if (moves[event.key] !== undefined) commit(props.modelValue + (moves[event.key] ?? 0));
  else return;
  event.preventDefault();
}
</script>
