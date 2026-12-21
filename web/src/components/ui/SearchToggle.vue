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
      <Search :size="16" aria-hidden="true" />
    </button>
    <div v-else class="search-wrap search-wrap--expanded">
      <Search :size="16" aria-hidden="true" />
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
        <X :size="16" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search, X } from 'lucide-vue-next';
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
