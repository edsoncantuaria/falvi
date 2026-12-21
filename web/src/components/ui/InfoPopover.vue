<template>
  <span ref="root" class="info-wrap">
    <button
      type="button"
      class="info-btn"
      :aria-expanded="open"
      :aria-label="label"
      @click.stop="open = !open"
    >
      <Info :size="16" aria-hidden="true" />
    </button>
    <span
      class="info-popover"
      :class="[{ 'is-open': open }, left ? 'info-popover--left' : '']"
      role="region"
      :aria-label="label"
    >
      <slot />
    </span>
  </span>
</template>

<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref } from 'vue';

defineProps<{ label: string; left?: boolean }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);

const closeOutside = (e: Event): void => {
  if (!root.value?.contains(e.target as Node)) open.value = false;
};
const closeOnEscape = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') open.value = false;
};

onMounted(() => {
  document.addEventListener('click', closeOutside);
  document.addEventListener('keydown', closeOnEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', closeOutside);
  document.removeEventListener('keydown', closeOnEscape);
});
</script>
