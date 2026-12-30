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
      <Icon name="magnifying-glass" />
    </button>
    <div v-else class="search-wrap search-wrap--expanded">
      <Icon name="magnifying-glass" />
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
        :aria-label="t('search.close')"
        @click="closeSearch"
      >
        <Icon name="cross-2" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import Icon from './Icon.vue';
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
