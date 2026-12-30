<template>
  <div ref="root" class="sel tabular" :class="{ 'is-open': open }" :data-value="modelValue">
    <button
      ref="trigger"
      type="button"
      class="sel-btn"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-labelledby="labelledby"
      @click="toggle"
      @keydown.down.prevent="show"
    >
      <span class="sel-text">{{ current?.label }}</span><Icon name="chevron-down" />
    </button>
    <Transition name="pop">
      <ul v-show="open" class="sel-list" role="listbox" :aria-labelledby="labelledby" @keydown="onKey">
        <li
          v-for="o in options"
          :key="o.value"
          ref="items"
          role="option"
          tabindex="-1"
          :data-value="o.value"
          :aria-selected="o.value === modelValue"
          @click="pick(o.value)"
        >
          {{ o.label }}
        </li>
      </ul>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from './Icon.vue';
import type { ChoiceOption } from './ChoiceGroup.vue';

const props = defineProps<{ modelValue: string; options: ChoiceOption[]; labelledby: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLElement | null>(null);
const items = ref<HTMLElement[]>([]);
const current = computed(() => props.options.find((o) => o.value === props.modelValue) ?? props.options[0]);

async function show(): Promise<void> {
  open.value = true;
  await nextTick();
  (items.value.find((el) => el.getAttribute('aria-selected') === 'true') ?? items.value[0])?.focus();
}

function toggle(): void {
  if (open.value) open.value = false;
  else void show();
}

function pick(value: string): void {
  emit('update:modelValue', value);
  open.value = false;
  trigger.value?.focus();
}

function onKey(e: KeyboardEvent): void {
  const at = items.value.indexOf(e.target as HTMLElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    items.value[
      Math.max(0, Math.min(items.value.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))
    ]?.focus();
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const value = (e.target as HTMLElement).dataset.value;
    if (value) pick(value);
  } else if (e.key === 'Escape') {
    e.stopPropagation();
    open.value = false;
    trigger.value?.focus();
  } else if (e.key === 'Tab') open.value = false;
}

const closeOutside = (e: Event): void => {
  if (!root.value?.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('click', closeOutside));
onBeforeUnmount(() => document.removeEventListener('click', closeOutside));
</script>
