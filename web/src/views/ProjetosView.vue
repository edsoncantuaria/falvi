<template>
  <section class="app-view is-active" aria-labelledby="projects-heading">
    <div class="view-header">
      <div>
        <h1 id="projects-heading">Ingestão</h1>
        <p class="view-sub">Cada gravação é um rolo: as marcas mostram onde estão os cortes.</p>
      </div>
      <div class="view-tools">
        <SearchToggle
          v-if="bench.projects.length"
          id="project-search"
          v-model="query"
          label="Buscar projetos"
          placeholder="Título ou arquivo"
        />
        <div v-if="bench.projects.length" class="filter">
          <span id="status-filter-label" class="sr-only">Filtrar por situação</span>
          <SelectBox v-model="status" :options="STATUS_OPTIONS" labelledby="status-filter-label" />
        </div>
        <button
          v-if="canUpload && (!bench.projectsLoaded || bench.projects.length > 0 || bench.projectsError)"
          type="button"
          class="btn btn-primary"
          @click="ingest = true"
        >
          Enviar vídeo
        </button>
      </div>
    </div>

    <ul v-if="chips.length" class="chips" aria-label="Filtros ativos">
      <li v-for="chip in chips" :key="chip.key">
        <button type="button" class="chip" :aria-label="`Remover filtro ${chip.label}`" @click="chip.clear()">
          {{ chip.label }}<X :size="14" aria-hidden="true" />
        </button>
      </li>
    </ul>

    <div class="reels">
      <template v-if="!bench.projectsLoaded">
        <div v-for="n in 3" :key="n" class="reel" aria-busy="true">
          <div class="skel skel-poster"></div>
          <div class="reel-main">
            <div class="skel skel-line"></div>
            <div class="skel skel-track"></div>
          </div>
        </div>
      </template>
      <StateCard
        v-else-if="bench.projectsError"
        :title="offline ? 'Você está sem conexão' : 'Não foi possível carregar os projetos'"
        :text="bench.projectsError"
        :tone="offline ? undefined : 'err'"
      >
        <button type="button" class="btn btn-primary" @click="refreshProjects">Tentar novamente</button>
      </StateCard>
      <StateCard
        v-else-if="!bench.projects.length"
        title="Nenhum vídeo enviado ainda"
        text="Envie uma gravação longa (.mp4, .mov ou .mkv) para gerar o roteiro e os cortes revisáveis."
      >
        <button v-if="canUpload" type="button" class="btn btn-primary" @click="ingest = true">
          Enviar primeiro vídeo
        </button>
      </StateCard>
      <StateCard
        v-else-if="!rows.length"
        title="Nenhum vídeo com esse filtro"
        text="Limpe os filtros para ver todas as gravações."
      >
        <button type="button" class="btn btn-secondary" @click="clearFilters">Limpar filtros</button>
      </StateCard>
      <template v-else>
        <ReelCard
          v-for="p in rows"
          :key="p.id"
          :project="p"
          @open="open(p.id, 'bancada')"
          @batch="open(p.id, 'lote')"
          @retry="retry(p)"
          @delete="remove(p)"
          @cancel="cancelProject(p.id)"
        />
      </template>
    </div>

    <IngestModal :open="ingest" @close="ingest = false" @sent="ingest = false" />
  </section>
</template>

<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ProjectSummary } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import ReelCard from '../components/projects/ReelCard.vue';
import IngestModal from '../components/projects/IngestModal.vue';
import type { ChoiceOption } from '../components/ui/ChoiceGroup.vue';
import SearchToggle from '../components/ui/SearchToggle.vue';
import SelectBox from '../components/ui/SelectBox.vue';
import StateCard from '../components/ui/StateCard.vue';
import { bench, closeProject, openProject, refreshProjects } from '../state/bench.ts';
import { confirmDialog } from '../state/confirm.ts';
import { session } from '../state/session.ts';
import { cancelProject } from '../state/uploads.ts';
import { showToast } from '../state/toast.ts';

const router = useRouter();
const query = ref('');
const ingest = ref(false);
const canUpload = computed(() => session.me?.role !== 'Revisor');
const offline = computed(() => bench.projectsError.startsWith('Sem conexão'));
const STATUS_OPTIONS: ChoiceOption[] = [
  { value: 'todos', label: 'Todas as situações' },
  { value: 'andamento', label: 'Em processamento' },
  { value: 'revisar', label: 'Para revisar' },
  { value: 'exportado', label: 'Exportados' },
  { value: 'falhou', label: 'Falhos ou cancelados' },
];
const GROUPS: Record<string, ProjectSummary['status'][]> = {
  andamento: ['enviando', 'processando'],
  revisar: ['sugerido', 'revisando'],
  exportado: ['exportado'],
  falhou: ['falhou'],
};
const status = ref('todos');
const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  const allowed = GROUPS[status.value];
  return bench.projects.filter(
    (p) =>
      (!allowed || allowed.includes(p.status)) &&
      (!q || p.title.toLowerCase().includes(q) || p.file.toLowerCase().includes(q)),
  );
});
const chips = computed(() => [
  ...(query.value.trim()
    ? [{ key: 'q', label: `“${query.value.trim()}”`, clear: () => (query.value = '') }]
    : []),
  ...(status.value !== 'todos'
    ? [
        {
          key: 's',
          label: STATUS_OPTIONS.find((o) => o.value === status.value)?.label ?? status.value,
          clear: () => (status.value = 'todos'),
        },
      ]
    : []),
]);

function clearFilters(): void {
  query.value = '';
  status.value = 'todos';
}

async function open(id: string, to: 'bancada' | 'lote'): Promise<void> {
  await openProject(id);
  await router.push(`/app/${to}`);
}

async function retry(p: ProjectSummary): Promise<void> {
  try {
    await api('POST', `/projects/${p.id}/retry`);
    showToast('Nova tentativa iniciada.');
  } catch (error) {
    showToast(error instanceof ApiError ? error.message : 'Não foi possível tentar de novo.', 'err');
  }
  await refreshProjects();
}

function remove(p: ProjectSummary): void {
  confirmDialog({
    title: 'Excluir projeto e cortes?',
    message: `“${p.title}” e seus ${p.cutsTotal} cortes serão apagados. Não dá para desfazer.`,
    confirmLabel: 'Excluir definitivamente',
    onConfirm: async () => {
      try {
        await api('DELETE', `/projects/${p.id}`);
        if (bench.project?.id === p.id) closeProject();
        showToast('Projeto excluído.', 'warn');
      } catch (error) {
        showToast(error instanceof ApiError ? error.message : 'Não foi possível excluir.', 'err');
      }
      await refreshProjects();
    },
  });
}
</script>
