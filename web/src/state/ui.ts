import { reactive, watch } from 'vue';

const KEY = 'falvi.sidebar';

/** Preferências de interface que sobrevivem ao recarregamento. */
export const ui = reactive({ sidebarCollapsed: localStorage.getItem(KEY) === '1' });

watch(
  () => ui.sidebarCollapsed,
  (value) => localStorage.setItem(KEY, value ? '1' : '0'),
);
