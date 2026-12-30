<template>
  <section ref="root" class="panel partitura" aria-labelledby="script-title">
    <header class="script-head">
      <div class="cut-tabs" role="group" :aria-label="t('score.cuts')">
        <button
          v-for="c in bench.project?.cuts"
          :key="c.id"
          type="button"
          class="cut-tab"
          :class="`cut-tab--${c.status}`"
          :aria-pressed="c.id === cut.id"
          :aria-label="`${c.code} · ${cutTitle(c.title)} (${t(`cutStatus.${c.status}`)})`"
          @click="selectCut(c.id)"
        >
          {{ c.code }}
        </button>
      </div>
      <div class="script-actions">
        <SearchToggle
          id="transcript-search"
          v-model="query"
          :label="t('score.search')"
          :placeholder="t('score.searchHint')"
        />
        <MenuButton :label="t('score.more')">
          <button
            type="button"
            class="menu-item"
            role="menuitemcheckbox"
            :aria-checked="showOriginal"
            @click="showOriginal = !showOriginal"
          >
            <Icon v-if="showOriginal" name="check" /> {{ t('score.original') }}
          </button>
        </MenuButton>
      </div>
      <div class="script-title">
        <h2 id="script-title">{{ cut.code }} · {{ cutTitle(cut.title) }}</h2>
        <span class="cut-chip" :class="cutChip[cut.status]">{{ t(`cutStatus.${cut.status}`) }}</span>
        <span class="tabular cut-tc">{{
          t('score.approved', { ok: approvedCuts.length, total: liveCuts.length })
        }}</span>
        <RouterLink v-if="approvedCuts.length" class="btn btn-secondary btn-sm" to="/app/lote">{{
          t('score.seeBatch')
        }}</RouterLink>
        <span class="tabular cut-tc"
          >{{ tc(cut.start) }} → {{ tc(cut.end) }} · {{ dur(cut.end - cut.start) }}</span
        >
        <InfoPopover :label="t('score.howto')" left>
          {{ t('score.howtoText', { span }) }}
        </InfoPopover>
      </div>
    </header>

    <StateCard v-if="!items.length" :title="t('score.noMatch', { query })" :text="t('score.noMatchText')">
      <button type="button" class="btn btn-secondary btn-sm" @click="query = ''">
        {{ t('score.clear') }}
      </button>
    </StateCard>
    <ol v-else ref="list" class="fiadas" :aria-label="t('score.list')">
      <template v-for="item in items" :key="item.key">
        <FiadaRow
          v-if="item.kind === 'piece'"
          :item="item"
          :cut="cut"
          :span="span"
          :peaks="bench.peaks"
          :project-id="project.id"
          :picked="picked?.start ?? null"
          :now="nowFor(item)"
          :original-text="showOriginal ? (originals[item.cue.id] ?? null) : null"
          @pick="pick"
          @edit="startEdit"
          @seek="bench.time = $event"
        />
        <PauseRow v-else-if="item.kind === 'pause'" :item="item" :span="span" @fit="fitPause" />
        <CueEditor
          v-else-if="item.kind === 'editor'"
          :item="item"
          @cancel="editing = null"
          @saved="editing = null"
        />
        <li v-else class="gap-row">
          <span class="tabular">{{ tc(item.start) }} → {{ tc(item.end) }}</span>
          <span>{{ t('score.gap', { length: dur(item.end - item.start) }) }}</span>
        </li>
      </template>
    </ol>

    <div v-if="picked" class="word-bar is-ready">
      <span class="tabular">{{ t('score.picked', { word: picked.text, at: tc(picked.start) }) }}</span>
      <button type="button" class="btn btn-secondary btn-sm" @click="trimAtWord('start')">
        {{ t('score.startHere') }}
      </button>
      <button type="button" class="btn btn-secondary btn-sm" @click="trimAtWord('end')">
        {{ t('score.endHere') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-icon"
        :aria-label="t('score.clearPick')"
        @click="picked = null"
      >
        <Icon name="cross-2" />
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import Icon from '../ui/Icon.vue';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import type { Cut, Word } from '@shared/types.ts';
import { buildItems, rulerSpan, type PieceItem } from '../../lib/partitura.ts';
import { cutChip, cutTitle } from '../../lib/status.ts';
import { t } from '../../lib/i18n/index.ts';
import { serverMessage } from '../../lib/i18n/server-text.ts';
import { dur, ms as pauseMs, tc } from '../../lib/format.ts';
import { approvedCuts, bench, liveCuts, selectCut } from '../../state/bench.ts';
import { trim } from '../../state/cut-actions.ts';
import { showToast } from '../../state/toast.ts';
import { useElementWidth } from '../../lib/element-width.ts';
import InfoPopover from '../ui/InfoPopover.vue';
import MenuButton from '../ui/MenuButton.vue';
import SearchToggle from '../ui/SearchToggle.vue';
import StateCard from '../ui/StateCard.vue';
import CueEditor from './CueEditor.vue';
import FiadaRow from './FiadaRow.vue';
import PauseRow from './PauseRow.vue';

const props = defineProps<{ cut: Cut }>();

const project = computed(() => bench.project!);
const query = ref('');
const showOriginal = ref(false);
const originals = reactive<Record<string, string>>({});
const editing = ref<string | null>(null);
const picked = ref<Word | null>(null);
const list = ref<HTMLElement | null>(null);

const root = ref<HTMLElement | null>(null);
const rootWidth = useElementWidth(root);
/** Coluna do timecode, vão e margens que não entram na faixa das palavras. */
const SIDE_PX = 160;
/** No celular as palavras quebram linha: a fiada comporta até duas linhas antes de se dividir. */
const WRAPS_BELOW_PX = 600;
const WRAP_SIDE_PX = 50;
const WRAP_LINES = 2;
const span = computed(() => {
  const width = rootWidth.value;
  const wraps = width > 0 && width < WRAPS_BELOW_PX;
  const room = wraps ? (width - WRAP_SIDE_PX) * WRAP_LINES : width - SIDE_PX;
  return rulerSpan(project.value.cues, room);
});

const items = computed(() =>
  buildItems({
    cues: project.value.cues,
    silences: project.value.silences,
    cut: props.cut,
    query: query.value,
    editing: editing.value,
    span: span.value,
    showContext: showOriginal.value,
  }),
);

const nowFor = (item: PieceItem): number | null =>
  bench.time >= item.start && bench.time < item.end ? bench.time : null;

function startEdit(cueId: string): void {
  const cue = project.value.cues.find((c) => c.id === cueId);
  if (cue && !(cueId in originals)) originals[cueId] = cue.text;
  editing.value = cueId;
}

function pick(word: Word): void {
  picked.value = word;
  bench.time = word.start;
}

const edgeName = (edge: 'start' | 'end'): string => t(edge === 'start' ? 'trim.in' : 'trim.out');

function trimAtWord(edge: 'start' | 'end'): void {
  if (!picked.value) return;
  const value = edge === 'start' ? picked.value.start : picked.value.end;
  const problem = trim(props.cut, edge, value);
  const done = { edge: edgeName(edge), code: props.cut.code, at: tc(value) };
  showToast(problem ? serverMessage(problem) : t('score.edged', done), problem ? 'err' : 'ok');
}

function fitPause(at: number): void {
  const edge = Math.abs(at - props.cut.start) <= Math.abs(at - props.cut.end) ? 'start' : 'end';
  const problem = trim(props.cut, edge, at);
  const silence = project.value.silences.find((s) => s.start === at);
  const length = silence ? pauseMs(silence.ms) : tc(at);
  showToast(
    problem
      ? serverMessage(problem)
      : t('score.snapped', { edge: edgeName(edge), code: props.cut.code, length }),
    problem ? 'warn' : 'ok',
  );
}

/** Abre no começo do corte, com a pausa anterior ainda visível acima dele. */
watch(
  () => props.cut.id,
  async () => {
    picked.value = null;
    editing.value = null;
    await nextTick();
    const first = list.value?.querySelector<HTMLElement>('.is-first');
    if (first && list.value) list.value.scrollTop = Math.max(0, first.offsetTop - 48);
  },
  { immediate: true, flush: 'post' },
);
</script>
