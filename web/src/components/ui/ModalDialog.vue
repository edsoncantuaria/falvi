<template>
  <Teleport to="body">
    <Transition name="modal" @before-leave="retire">
      <div
        v-if="open"
        class="modal-backdrop"
        :class="{ 'modal-backdrop--top': top }"
        :role="role"
        aria-modal="true"
        :aria-labelledby="titleId"
        @mousedown.self="emit('close')"
        @keydown="onKeydown"
      >
        <div ref="box" class="modal-box">
          <div class="modal-head">
            <h2 :id="titleId" class="modal-title">{{ title }}</h2>
            <button
              type="button"
              class="btn btn-ghost btn-icon"
              :aria-label="t('common.close')"
              @click="emit('close')"
            >
              <Icon name="cross-2" :size="18" />
            </button>
          </div>
          <div class="modal-content"><slot /></div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { lockScroll } from '../../lib/scroll-lock.ts';
import Icon from './Icon.vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    titleId: string;
    role?: 'dialog' | 'alertdialog';
    /** Encosta o modal no topo da tela. */
    top?: boolean;
  }>(),
  { role: 'dialog', top: false },
);
const emit = defineEmits<{ close: [] }>();
const box = ref<HTMLElement | null>(null);
let returnTo: HTMLElement | null = null;
let unlock: (() => void) | null = null;

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function release(): void {
  unlock?.();
  unlock = null;
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      returnTo = document.activeElement as HTMLElement | null;
      unlock = lockScroll();
      await nextTick();
      // o primeiro campo do conteúdo; sem campo, o primeiro controle do modal
      (
        box.value?.querySelector<HTMLElement>('.modal-content input:not([disabled]), textarea') ??
        box.value?.querySelector<HTMLElement>(FOCUSABLE)
      )?.focus();
    } else {
      release();
      returnTo?.focus();
    }
  },
);
onBeforeUnmount(release);

/** Durante a animação de saída o modal já não existe para clique, foco ou leitor de tela. */
function retire(el: Element): void {
  el.setAttribute('inert', '');
  el.setAttribute('aria-hidden', 'true');
}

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
