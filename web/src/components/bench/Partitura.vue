<template>
  <section ref="root" class="panel partitura" aria-labelledby="script-title">
    <header class="script-head">
      <div class="cut-tabs" role="group" aria-label="Cortes">
        <button
          v-for="c in bench.project?.cuts"
          :key="c.id"
          type="button"
          class="cut-tab"
          :class="`cut-tab--${c.status}`"
          :aria-pressed="c.id === cut.id"
          :aria-label="`${c.code} · ${c.title} (${c.status})`"
          @click="selectCut(c.id)"
        >
          {{ c.code }}
        </button>
      </div>
      <div class="script-actions">
        <SearchToggle
          id="transcript-search"
          v-model="query"
          label="Buscar na partitura"
          placeholder="Buscar palavra"
        />
        <button
          type="button"
          class="btn btn-ghost btn-sm original-toggle"
          :class="{ 'is-active': showOriginal }"
          :aria-pressed="showOriginal"
          @click="showOriginal = !showOriginal"
        >
          Texto original
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="cut.status === 'aprovado'"
          @click="emit('approve')"
        >
          {{ cut.status === 'aprovado' ? 'Aprovado ✓' : 'Aprovar corte' }}
        </button>
        <CutMenu @reject="emit('reject')" />
      </div>
      <div class="script-title">
        <h2 id="script-title">{{ cut.code }} · {{ cut.title }}</h2>
        <span class="cut-chip" :class="cutChip[cut.status]">{{ cut.status }}</span>
        <span class="tabular cut-tc"
          >{{ tc(cut.start) }} → {{ tc(cut.end) }} · {{ dur(cut.end - cut.start) }}</span
        >
        <InfoPopover label="Como ler a partitura" left>
          Cada fiada é um trecho de fala com o quadro, a onda e as palavras na mesma escala de tempo ({{
            span
          }}
          s cabem na largura). Os colchetes laranja marcam a entrada e a saída do corte: arraste as alças, use
          as setas do teclado ou toque numa palavra e escolha Entrar aqui ou Sair aqui. As quebras tracejadas
          são silêncios: toque numa para encaixar o corte nela.
        </InfoPopover>
      </div>
    </header>

    <StateCard
      v-if="!items.length"
      :title="`Nenhum trecho com “${query}”`"
      text="Revise o termo ou volte à partitura completa."
    >
      <button type="button" class="btn btn-secondary btn-sm" @click="query = ''">Limpar filtro</button>
    </StateCard>
    <ol v-else ref="list" class="fiadas" aria-label="Partitura do corte">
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
          <span>salto de {{ dur(item.end - item.start) }} sem fala</span>
        </li>
      </template>
    </ol>

    <div v-if="picked" class="word-bar is-ready">
      <span class="tabular">“{{ picked.text }}” em {{ tc(picked.start) }}</span>
      <button type="button" class="btn btn-secondary btn-sm" @click="trimAtWord('start')">Entrar aqui</button>
      <button type="button" class="btn btn-secondary btn-sm" @click="trimAtWord('end')">Sair aqui</button>
      <button type="button" class="btn btn-ghost btn-icon" aria-label="Limpar seleção" @click="picked = null">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import type { Cut, Word } from '@shared/types.ts';
import { buildItems, rulerSpan, type PieceItem } from '../../lib/partitura.ts';
import { cutChip } from '../../lib/status.ts';
import { dur, ms as pauseMs, tc } from '../../lib/format.ts';
import { bench, selectCut } from '../../state/bench.ts';
import { trim } from '../../state/cut-actions.ts';
import { showToast } from '../../state/toast.ts';
import { useElementWidth } from '../../lib/element-width.ts';
import InfoPopover from '../ui/InfoPopover.vue';
import SearchToggle from '../ui/SearchToggle.vue';
import StateCard from '../ui/StateCard.vue';
import CueEditor from './CueEditor.vue';
import CutMenu from './CutMenu.vue';
import FiadaRow from './FiadaRow.vue';
import PauseRow from './PauseRow.vue';

const props = defineProps<{ cut: Cut }>();
const emit = defineEmits<{ approve: []; reject: [] }>();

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

function trimAtWord(edge: 'start' | 'end'): void {
  if (!picked.value) return;
  const value = edge === 'start' ? picked.value.start : picked.value.end;
  const problem = trim(props.cut, edge, value);
  showToast(
    problem ?? `${edge === 'start' ? 'Entrada' : 'Saída'} de ${props.cut.code} em ${tc(value)}.`,
    problem ? 'err' : 'ok',
  );
}

function fitPause(at: number): void {
  const edge = Math.abs(at - props.cut.start) <= Math.abs(at - props.cut.end) ? 'start' : 'end';
  const problem = trim(props.cut, edge, at);
  const silence = project.value.silences.find((s) => s.start === at);
  showToast(
    problem ??
      `${edge === 'start' ? 'Entrada' : 'Saída'} de ${props.cut.code} encaixada no silêncio de ${silence ? pauseMs(silence.ms) : tc(at)}.`,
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
