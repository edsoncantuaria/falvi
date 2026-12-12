<template>
  <nav class="mestre" aria-label="Régua-mestre do projeto: origem, cortes e lote">
    <button
      type="button"
      class="mestre-end mestre-origem"
      :aria-current="at('projetos')"
      @click="go('projetos')"
    >
      <b>Origem</b
      ><span>{{ bench.projects.length }} {{ bench.projects.length === 1 ? 'vídeo' : 'vídeos' }}</span>
    </button>
    <div class="mestre-rule">
      <button type="button" class="mestre-label" :aria-current="at('bancada')" @click="go('bancada')">
        <b>Bancada</b
        ><span>{{
          project ? `${approved.length} de ${live.length} aprovados` : 'abra um vídeo na Origem'
        }}</span>
      </button>
      <template v-if="project?.durationS">
        <div class="mestre-scale tabular" aria-hidden="true">
          <span
            v-for="t in ticks"
            :key="t"
            :class="{ 'is-minor': ticks.length > 3 && t % (step * 2), 'is-end': pct(t) > 88 }"
            :style="{ left: `${pct(t)}%` }"
            >{{ t ? `${t / 60} min` : '0' }}</span
          >
        </div>
        <div class="mestre-cuts">
          <button
            v-for="c in project.cuts"
            :key="c.id"
            type="button"
            class="mestre-cut"
            :class="[`mestre-cut--${c.status}`, { 'is-selected': c.id === bench.cutId }]"
            :style="{ left: `${pct(c.start)}%`, width: `${Math.max(0.9, pct(c.end - c.start))}%` }"
            :aria-label="`${c.code} · ${c.title}, ${tc(c.start)}, ${c.status}`"
            @click="open(c.id)"
          ></button>
        </div>
        <i class="mestre-head" :style="{ left: `${pct(bench.time)}%` }" aria-hidden="true"></i>
      </template>
    </div>
    <button type="button" class="mestre-end mestre-lote" :aria-current="at('lote')" @click="go('lote')">
      <span class="mestre-clips" aria-hidden="true"><i v-for="c in approved" :key="c.id"></i></span>
      <b>Lote 9:16</b
      ><span>{{ approved.length }} {{ approved.length === 1 ? 'clipe pronto' : 'clipes prontos' }}</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { tc } from '../lib/format.ts';
import { approvedCuts, bench, liveCuts, selectCut } from '../state/bench.ts';

const route = useRoute();
const router = useRouter();
const project = computed(() => bench.project);
const approved = approvedCuts;
const live = liveCuts;

/** Marcas da régua a cada 5, 10 ou 20 min conforme o tamanho do vídeo, sempre cabendo em 4 a 5 marcas. */
const step = computed(
  () => [60, 120, 300, 600, 1200, 1800].find((s) => (project.value?.durationS ?? 0) / s <= 5) ?? 3600,
);
const ticks = computed(() => {
  const total = project.value?.durationS ?? 0;
  const out: number[] = [];
  for (let t = 0; t < total - step.value / 2; t += step.value) out.push(t);
  return out;
});
const pct = (t: number): number => (t / (project.value?.durationS || 1)) * 100;
const at = (name: string): 'page' | undefined => (route.path.endsWith(`/${name}`) ? 'page' : undefined);

function go(name: string): void {
  void router.push(`/app/${name}`);
}

function open(id: string): void {
  selectCut(id);
  go('bancada');
}
</script>
