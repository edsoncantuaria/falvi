<template>
  <div class="opts" :class="variant" role="radiogroup" :aria-labelledby="labelledby" :data-value="modelValue">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="opt"
      role="radio"
      :aria-checked="o.value === modelValue"
      :tabindex="o.value === modelValue ? 0 : -1"
      :data-value="o.value"
      @click="emit('update:modelValue', o.value)"
      @keydown="(e) => move(e, o.value)"
    >
      <slot :option="o">{{ o.label }}</slot>
    </button>
  </div>
</template>

<script setup lang="ts">
export interface ChoiceOption {
  value: string;
  label: string;
  hint?: string;
}

const props = defineProps<{
  modelValue: string;
  options: ChoiceOption[];
  labelledby: string;
  variant?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function move(e: KeyboardEvent, current: string): void {
  const step = STEPS[e.key];
  if (!step) return;
  e.preventDefault();
  const at = props.options.findIndex((o) => o.value === current);
  const next = props.options[(at + step + props.options.length) % props.options.length];
  if (!next) return;
  emit('update:modelValue', next.value);
  requestAnimationFrame(() =>
    (e.currentTarget as HTMLElement).parentElement
      ?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)
      ?.focus(),
  );
}
</script>
