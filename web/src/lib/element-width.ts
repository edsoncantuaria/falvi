import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/** Largura em pixels de um elemento, acompanhando redimensionamento. */
export function useElementWidth(el: Ref<HTMLElement | null>): Ref<number> {
  const width = ref(0);
  let observer: ResizeObserver | null = null;
  onMounted(() => {
    if (!el.value) return;
    width.value = el.value.clientWidth;
    observer = new ResizeObserver(() => (width.value = el.value?.clientWidth ?? 0));
    observer.observe(el.value);
  });
  onBeforeUnmount(() => observer?.disconnect());
  return width;
}
