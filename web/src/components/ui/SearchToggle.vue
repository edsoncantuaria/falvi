<template>
  <div class="search-toggle" :class="{ 'is-open': expanded }">
    <button
      v-if="!expanded"
      ref="trigger"
      type="button"
      class="btn btn-ghost btn-icon search-toggle-btn"
      :aria-label="label"
      aria-expanded="false"
      @click="openSearch"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="20" y1="20" x2="16.5" y2="16.5" />
      </svg>
    </button>
    <div v-else class="search-wrap search-wrap--expanded">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="20" y1="20" x2="16.5" y2="16.5" />
      </svg>
      <label :for="id" class="sr-only">{{ label }}</label>
      <input
        :id="id"
        ref="field"
        :value="modelValue"
        class="input"
        type="text"
        inputmode="search"
        :placeholder="placeholder"
        @input="onInput"
        @keydown.escape="closeSearch"
      />
      <button
        type="button"
        class="btn btn-ghost btn-icon search-close-btn"
        aria-label="Fechar busca"
        @click="closeSearch"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';

const props = defineProps<{
  id: string;
  modelValue: string;
  label: string;
  placeholder: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const open = ref(false);
const field = ref<HTMLInputElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const expanded = computed(() => open.value || props.modelValue.length > 0);

async function openSearch(): Promise<void> {
  open.value = true;
  await nextTick();
  field.value?.focus();
}

async function closeSearch(): Promise<void> {
  emit('update:modelValue', '');
  open.value = false;
  await nextTick();
  trigger.value?.focus();
}

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
}
</script>
