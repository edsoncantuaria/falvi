<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal-backdrop is-open"
      :role="role"
      aria-modal="true"
      :aria-labelledby="titleId"
      @mousedown.self="emit('close')"
      @keydown="onKeydown"
    >
      <div ref="box" class="modal-box">
        <div class="modal-head">
          <h2 :id="titleId" class="modal-title">{{ title }}</h2>
          <button type="button" class="btn btn-ghost btn-icon" aria-label="Fechar" @click="emit('close')">
            <X :size="18" aria-hidden="true" />
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { nextTick, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{ open: boolean; title: string; titleId: string; role?: 'dialog' | 'alertdialog' }>(),
  { role: 'dialog' },
);
const emit = defineEmits<{ close: [] }>();
const box = ref<HTMLElement | null>(null);
let returnTo: HTMLElement | null = null;

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      returnTo = document.activeElement as HTMLElement | null;
      await nextTick();
      box.value?.querySelector<HTMLElement>(`input:not([disabled]), textarea, ${FOCUSABLE}`)?.focus();
    } else returnTo?.focus();
  },
);

/** Esc fecha; Tab fica dentro do modal. */
function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') return emit('close');
  if (e.key !== 'Tab' || !box.value) return;
  const items = [...box.value.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last?.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first?.focus();
  }
}
</script>
