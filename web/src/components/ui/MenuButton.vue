<template>
  <div ref="root" class="menu-wrap">
    <button
      type="button"
      :class="triggerClass"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="label"
      @click.stop="open = !open"
    >
      <slot name="trigger"><Ellipsis :size="18" aria-hidden="true" /></slot>
    </button>
    <div
      class="menu-list"
      :class="{ 'is-open': open, 'menu-list--up': up }"
      role="menu"
      @click="open = false"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref } from 'vue';

withDefaults(defineProps<{ label: string; triggerClass?: string; up?: boolean }>(), {
  triggerClass: 'btn btn-secondary btn-icon',
  up: false,
});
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
