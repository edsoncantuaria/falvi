import type { Directive } from 'vue';

/** Dica própria (v-tip="texto"): aparece em hover e foco, no estilo do produto; nunca o `title` do navegador. */
let bubble: HTMLElement | null = null;

function show(el: HTMLElement, text: string): void {
  if (!text) return;
  bubble ??= Object.assign(document.createElement('div'), { className: 'tip', role: 'tooltip' });
  bubble.textContent = text;
  document.body.append(bubble);
  const box = el.getBoundingClientRect();
  const width = bubble.offsetWidth;
  const left = Math.min(window.innerWidth - width - 8, Math.max(8, box.left + box.width / 2 - width / 2));
  const above = box.top > 40;
  bubble.style.left = `${left}px`;
  bubble.style.top = `${above ? box.top - bubble.offsetHeight - 8 : box.bottom + 8}px`;
  bubble.classList.add('is-on');
}

function hide(): void {
  bubble?.classList.remove('is-on');
  bubble?.remove();
}

interface Tipped extends HTMLElement {
  __tip?: string;
}

export const vTip: Directive<Tipped, string> = {
  mounted(el, binding) {
    el.__tip = binding.value;
    el.addEventListener('pointerenter', () => show(el, el.__tip ?? ''));
    el.addEventListener('focus', () => show(el, el.__tip ?? ''));
    el.addEventListener('pointerleave', hide);
    el.addEventListener('blur', hide);
    el.addEventListener('click', hide);
  },
  updated(el, binding) {
    el.__tip = binding.value;
  },
  unmounted: hide,
};
