<template>
  <nav class="mestre" aria-label="Navegação do projeto: origem, bancada e lote">
    <button
      type="button"
      class="mestre-end mestre-origem"
      :aria-current="at('projetos')"
      @click="go('projetos')"
    >
      <b>Origem</b
      ><span>{{ bench.projects.length }} {{ bench.projects.length === 1 ? 'vídeo' : 'vídeos' }}</span>
    </button>
    <button
      type="button"
      class="mestre-end mestre-bancada"
      :aria-current="at('bancada')"
      @click="go('bancada')"
    >
      <b>Bancada</b
      ><span>{{
        project ? `${approved.length} de ${live.length} aprovados` : 'abra um vídeo na Origem'
      }}</span>
    </button>
    <button
      type="button"
      class="btn btn-secondary mestre-lote-cta"
      :aria-current="at('lote')"
      @click="go('lote')"
    >
      Ver lote<span class="mestre-lote-count"
        >· {{ approved.length }} {{ approved.length === 1 ? 'clipe pronto' : 'clipes prontos' }}</span
      >
    </button>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { approvedCuts, bench, liveCuts } from '../state/bench.ts';

const route = useRoute();
const router = useRouter();
const project = computed(() => bench.project);
const approved = approvedCuts;
const live = liveCuts;

const at = (name: string): 'page' | undefined => (route.path.endsWith(`/${name}`) ? 'page' : undefined);

function go(name: string): void {
  void router.push(`/app/${name}`);
}
</script>
