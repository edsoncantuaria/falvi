import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';
import type { Cut } from '@shared/types.ts';
import { bench } from '../state/bench.ts';

interface Targets {
  video: Ref<HTMLVideoElement | null>;
  canvas: Ref<HTMLCanvasElement | null>;
  cut: Ref<Cut>;
}

const SEEK_TOLERANCE = 0.25;

/**
 * Reprodução do corte: o vídeo (proxy) quando existe, ou um relógio quando só há miniaturas.
 * `bench.time` é a única fonte de verdade; o vídeo segue o relógio quando está parado e o relógio segue o vídeo quando toca.
 */
export function usePlayback({ video, canvas, cut }: Targets): {
  toggle: () => void;
  paint: () => void;
  sync: () => void;
} {
  let frame = 0;
  let last = 0;

  /** Recorte 9:16 desenhado a partir do quadro atual do vídeo. */
  function paint(): void {
    const v = video.value;
    const c = canvas.value;
    const ctx = c?.getContext('2d');
    if (!v || !c || !ctx || !v.videoWidth) return;
    const w = Math.min(v.videoWidth, (v.videoHeight * 9) / 16);
    ctx.drawImage(
      v,
      Math.min(v.videoWidth - w, cut.value.crop * v.videoWidth),
      0,
      w,
      v.videoHeight,
      0,
      0,
      c.width,
      c.height,
    );
  }

  /** Vídeo recém-carregado começa no zero; leva-o ao instante da bancada antes de desenhar. */
  function sync(): void {
    const v = video.value;
    if (v && Math.abs(v.currentTime - bench.time) > SEEK_TOLERANCE / 10) v.currentTime = bench.time;
    else paint();
  }

  function step(now: number): void {
    if (!bench.playing) return;
    const v = video.value;
    if (v) bench.time = v.currentTime;
    else bench.time += last ? (now - last) / 1000 : 0;
    last = now;
    if (bench.time >= cut.value.end) {
      bench.time = cut.value.start;
      if (v) v.currentTime = bench.time;
    }
    paint();
    frame = requestAnimationFrame(step);
  }

  function toggle(): void {
    bench.playing = !bench.playing;
  }

  watch(
    () => bench.playing,
    (playing) => {
      cancelAnimationFrame(frame);
      const v = video.value;
      if (!playing) return void v?.pause();
      if (bench.time < cut.value.start || bench.time >= cut.value.end) bench.time = cut.value.start;
      last = 0;
      if (v) {
        v.currentTime = bench.time;
        void v.play().catch(() => (bench.playing = false));
      }
      frame = requestAnimationFrame(step);
    },
  );

  // parado, o vídeo vai para onde a pessoa clicou
  watch(
    () => bench.time,
    (time) => {
      const v = video.value;
      if (v && !bench.playing && Math.abs(v.currentTime - time) > SEEK_TOLERANCE / 10) v.currentTime = time;
    },
  );

  const onSpace = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      toggle();
    }
  };
  onMounted(() => document.addEventListener('keydown', onSpace));
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onSpace);
    cancelAnimationFrame(frame);
    bench.playing = false;
  });

  return { toggle, paint, sync };
}
