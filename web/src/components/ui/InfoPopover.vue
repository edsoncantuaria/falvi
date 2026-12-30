<template>
  <span ref="root" class="info-wrap">
    <button
      type="button"
      class="info-btn"
      :aria-expanded="open"
      :aria-label="label"
      @click.stop="open = !open"
    >
      <Icon name="info-circled" />
    </button>
    <Transition name="pop">
      <span
        v-show="open"
        class="info-popover"
        :class="left ? 'info-popover--left' : ''"
        role="region"
        :aria-label="label"
      >
        <slot />
      </span>
    </Transition>
  </span>
</template>

<script setup lang="ts">
import Icon from './Icon.vue';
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
