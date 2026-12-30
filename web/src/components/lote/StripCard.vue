<template>
  <li class="strip" :class="{ 'is-off': off }">
    <button
      type="button"
      class="tick"
      role="checkbox"
      :aria-checked="!off"
      :aria-label="t('strip.include', { code: cut.code })"
      @click="emit('toggle')"
    >
      <span class="tick-box" aria-hidden="true"></span>
    </button>
    <div class="strip-frame" :class="{ 'is-playing': previewing }">
      <video
        v-if="previewing && clipUrl"
        :src="clipUrl"
        class="out-canvas"
        autoplay
        controls
        playsinline
        @ended="previewing = false"
      ></video>
      <template v-else>
        <img
          class="out-img"
          :src="thumb"
          alt=""
          :style="{ transform: `translateX(${(-cut.crop * 100).toFixed(2)}%)` }"
        />
        <span
          v-if="guide"
          class="safe"
          aria-hidden="true"
          :style="{
            '--t': `${zone.top}%`,
            '--b': `${zone.bottom}%`,
            '--r': `${zone.right}%`,
            '--rt': `${zone.railTop}%`,
          }"
        >
          <i class="safe-top"></i><i class="safe-rail"><u></u><u></u><u></u><u></u></i
          ><i class="safe-bottom"><u></u><u></u></i>
        </span>
        <p class="cap" :class="`cap--${style}`">
          <template v-for="(w, i) in line" :key="i">
            <mark v-if="style === 'palavra' && i === 1">{{ w }}</mark><template v-else>{{ w }}</template
            >{{ ' ' }}
          </template>
        </p>
        <button
          v-if="clipUrl"
          type="button"
          class="clip-play"
          :aria-label="t('strip.play', { code: cut.code })"
          @click="previewing = true"
        ></button>
      </template>
      <span class="out-corner out-corner--tl"></span><span class="out-corner out-corner--tr"></span
      ><span class="out-corner out-corner--bl"></span><span class="out-corner out-corner--br"></span>
    </div>
    <div class="strip-info">
      <h3>
        <span class="strip-code">{{ cut.code }}</span> {{ cutTitle(cut.title) }}
      </h3>
      <p class="tabular">{{ tc(cut.start) }} → {{ tc(cut.end) }} · {{ dur(cut.end - cut.start) }}</p>
      <div class="strip-map" aria-hidden="true">
        <span :style="{ left: `${left}%`, width: `${width}%` }"></span>
      </div>
      <p class="strip-legend">{{ t('strip.caption', { text: line.join(' ') }) }}</p>
    </div>
    <div class="strip-status">
      <span v-if="off" class="cut-chip">{{ t('strip.off') }}</span>
      <span v-else-if="!clip" class="cut-chip cut-chip--ok">{{ t('strip.ready') }}</span>
      <template v-else-if="clip.state === 'rendering' || clip.state === 'queued'">
        <span class="cut-chip cut-chip--active tabular">{{
          clip.state === 'queued' ? t('strip.queued') : t('strip.pct', { pct: clip.pct })
        }}</span>
        <span
          class="strip-prog"
          role="progressbar"
          :aria-label="t('strip.rendering', { code: cut.code })"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="clip.pct"
          ><i :style="{ transform: `scaleX(${(clip.pct / 100).toFixed(2)})` }"></i
        ></span>
      </template>
      <span v-else-if="clip.state === 'cancelled'" class="cut-chip">{{ t('strip.cancelled') }}</span>
      <template v-else-if="clip.state === 'failed'">
        <span class="cut-chip cut-chip--err">{{
          clip.error ? serverMessage(clip.error) : t('strip.failed')
        }}</span>
        <button type="button" class="btn btn-primary btn-sm" @click="emit('retry')">
          {{ t('common.tryAgain') }}
        </button>
      </template>
      <template v-else>
        <span class="cut-chip cut-chip--ok">{{ t('strip.done', { code: cut.code }) }}</span>
        <a class="btn btn-secondary btn-sm" :href="clipUrl" :download="`${cut.code}.mp4`">{{
          t('strip.download')
        }}</a>
      </template>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CaptionStyle, Cue, Cut, RenderClip } from '@shared/types.ts';
import { mediaUrl } from '../../api/http.ts';
import { dur, tc } from '../../lib/format.ts';
import { t } from '../../lib/i18n/index.ts';
import { serverMessage } from '../../lib/i18n/server-text.ts';
import { cutTitle } from '../../lib/status.ts';
import type { ZoneDef } from '../../lib/zones.ts';

const props = defineProps<{
  cut: Cut;
  projectId: string;
  duration: number;
  cues: Cue[];
  off: boolean;
  style: CaptionStyle;
  zone: ZoneDef;
  guide: boolean;
  clip: RenderClip | null;
  renderId: string | null;
}>();
const emit = defineEmits<{ toggle: []; retry: [] }>();

const previewing = ref(false);
const thumb = computed(() =>
  mediaUrl(`/projects/${props.projectId}/thumb?t=${Math.floor((props.cut.start + props.cut.end) / 2)}`),
);
const line = computed(() =>
  props.cues
    .flatMap((c) => c.words)
    .filter((w) => w.end > props.cut.start && w.start < props.cut.end)
    .slice(0, 5)
    .map((w) => w.text),
);
const left = computed(() => ((props.cut.start / props.duration) * 100).toFixed(2));
const width = computed(() =>
  Math.max(1.4, ((props.cut.end - props.cut.start) / props.duration) * 100).toFixed(2),
);
const clipUrl = computed(() =>
  props.clip?.state === 'done' && props.renderId
    ? mediaUrl(`/projects/${props.projectId}/render/${props.renderId}/clip/${props.cut.code}`)
    : '',
);
</script>
