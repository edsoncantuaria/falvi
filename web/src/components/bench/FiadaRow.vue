<template>
  <li class="fiada" :class="{ 'is-active': item.active, 'is-first': item.ownsIn, 'is-last': item.ownsOut }">
    <button
      type="button"
      class="fiada-side"
      :aria-label="t('row.edit', { at: tc(item.cue.start) })"
      @click="emit('edit', item.cue.id)"
    >
      <span class="fiada-tc tabular">{{ tc(item.start) }}</span>
      <span class="fiada-thumb">
        <img :src="thumbUrl" alt="" draggable="false" loading="lazy" />
        <i :style="{ left: `${(cut.crop * 100).toFixed(1)}%` }"></i>
      </span>
    </button>
    <div class="fiada-band" :style="{ '--w': `${width}%` }">
      <div class="fiada-ticks tabular" aria-hidden="true">
        <i
          v-for="tick in ticks"
          :key="tick.at"
          :class="{ 'is-major': tick.major }"
          :style="{ left: `${tick.left}%` }"
          ><span v-if="tick.major && tick.left < 88">{{ tc(tick.at) }}</span></i
        >
      </div>
      <div ref="body" class="fiada-body">
        <div class="fiada-wavebox" @click="seek">
          <svg
            class="fiada-wave"
            :viewBox="`0 0 ${wave.width} 34`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path :d="wave.path" />
          </svg>
        </div>
        <p class="fiada-words">
          <button
            v-for="w in item.words"
            :key="w.start"
            v-tip="tc(w.start)"
            type="button"
            class="word"
            :class="wordClass(w)"
            @click="emit('pick', w)"
          >
            {{ w.text }}
          </button>
        </p>
        <p v-if="originalText && originalText !== item.cue.text && item.part === 0" class="fiada-original">
          <span>{{ t('row.original') }}</span> {{ originalText }}
        </p>
        <TrimBracket v-if="item.active" :item="item" :cut="cut" :body="body" />
        <i
          v-show="playheadAt !== null"
          class="fiada-head"
          aria-hidden="true"
          :style="{ transform: `translateX(${playheadX}px)` }"
        ></i>
      </div>
      <div v-if="item.active && (item.ownsIn || item.ownsOut)" class="fiada-foot">
        <span v-if="item.ownsIn" class="flag tabular" :style="{ left: `${from}%` }">{{
          t('row.in', { at: tc(cut.start) })
        }}</span>
        <span v-if="item.ownsOut" class="flag tabular" :style="{ right: `${100 - to}%` }">{{
          t('row.out', { at: tc(cut.end) })
        }}</span>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Cut, Word } from '@shared/types.ts';
import { ticksOf, wavePath, type PieceItem } from '../../lib/partitura.ts';
import { mediaUrl } from '../../api/http.ts';
import { tc } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';
import { useElementWidth } from '../../lib/element-width.ts';
import TrimBracket from './TrimBracket.vue';

const props = defineProps<{
  item: PieceItem;
  cut: Cut;
  span: number;
  peaks: number[];
  projectId: string;
  picked: number | null;
  now: number | null;
  originalText?: string | null;
}>();
const emit = defineEmits<{ pick: [word: Word]; edit: [cueId: string]; seek: [time: number] }>();

const body = ref<HTMLElement | null>(null);
const bodyWidth = useElementWidth(body);
const length = computed(() => props.item.end - props.item.start);
const width = computed(() => ((length.value / props.span) * 100).toFixed(2));
const wave = computed(() => wavePath(props.peaks, props.item.start, props.item.end));
const ticks = computed(() => ticksOf(props.item.start, props.item.end));
const thumbUrl = computed(() =>
  mediaUrl(`/projects/${props.projectId}/thumb?t=${Math.floor(props.item.start)}`),
);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const from = computed(() => clamp01((props.cut.start - props.item.start) / length.value) * 100);
const to = computed(() => clamp01((props.cut.end - props.item.start) / length.value) * 100);
const playheadAt = computed(() =>
  props.now === null ? null : (props.now - props.item.start) / length.value,
);
const playheadX = computed(() => (playheadAt.value ?? 0) * bodyWidth.value);

function wordClass(w: Word): Record<string, boolean> {
  const { cut, item } = props;
  return {
    'is-in': w.start <= cut.start + 0.05 && w.end > cut.start + 0.05,
    'is-end': w.start < cut.end - 0.05 && w.end >= cut.end - 0.05,
    'is-out': item.active && (w.end <= cut.start || w.start >= cut.end),
    'is-picked': props.picked === w.start,
    'is-now': props.now !== null && props.now >= w.start && props.now < w.end,
  };
}

function seek(e: MouseEvent): void {
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
  emit('seek', props.item.start + ((e.clientX - box.left) / box.width) * length.value);
}
</script>
