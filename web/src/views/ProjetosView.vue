<template>
  <section class="app-view is-active" aria-labelledby="projects-heading">
    <div class="view-header">
      <div>
        <h1 id="projects-heading">{{ t('projects.title') }}</h1>
        <p class="view-sub">{{ t('projects.sub') }}</p>
      </div>
      <div class="view-tools">
        <SearchToggle
          v-if="bench.projects.length"
          id="project-search"
          v-model="query"
          :label="t('projects.search')"
          :placeholder="t('projects.searchHint')"
        />
        <div v-if="bench.projects.length" class="filter">
          <span id="status-filter-label" class="sr-only">{{ t('projects.filter') }}</span>
          <SelectBox v-model="status" :options="STATUS_OPTIONS" labelledby="status-filter-label" />
        </div>
        <button
          v-if="canUpload && (!bench.projectsLoaded || bench.projects.length > 0 || bench.projectsError)"
          type="button"
          class="btn btn-primary"
          @click="ingest = true"
        >
          {{ t('projects.upload') }}
        </button>
      </div>
    </div>

    <ul v-if="chips.length" class="chips" :aria-label="t('projects.chips')">
      <li v-for="chip in chips" :key="chip.key">
        <button
          type="button"
          class="chip"
          :aria-label="t('projects.removeChip', { label: chip.label })"
          @click="chip.clear()"
        >
          {{ chip.label }}<Icon name="cross-2" />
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
        :title="t(offline ? 'projects.offline' : 'projects.loadFailed')"
        :text="errorText(bench.projectsError, 'projects.loadError')"
        :tone="offline ? undefined : 'err'"
      >
        <button type="button" class="btn btn-primary" @click="refreshProjects">
          {{ t('common.retry') }}
        </button>
      </StateCard>
      <StateCard
        v-else-if="!bench.projects.length"
        :title="t('projects.emptyTitle')"
        :text="t('projects.emptyText')"
      >
        <button v-if="canUpload" type="button" class="btn btn-primary" @click="ingest = true">
          {{ t('projects.uploadFirst') }}
        </button>
      </StateCard>
      <StateCard v-else-if="!rows.length" :title="t('projects.noneTitle')" :text="t('projects.noneText')">
        <button type="button" class="btn btn-secondary" @click="clearFilters">
          {{ t('projects.clear') }}
        </button>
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
import Icon from '../components/ui/Icon.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ProjectSummary } from '@shared/types.ts';
import { api, ApiError, errorText } from '../api/http.ts';
import { t, tn } from '../lib/i18n/index.ts';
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
const offline = computed(
  () => bench.projectsError instanceof ApiError && bench.projectsError.code === 'DEC-0',
);
const STATUS_OPTIONS = computed<ChoiceOption[]>(() =>
  (['todos', 'andamento', 'revisar', 'exportado', 'falhou'] as const).map((value) => ({
    value,
    label: t(`filter.${value}`),
  })),
);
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
          label: STATUS_OPTIONS.value.find((o) => o.value === status.value)?.label ?? status.value,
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
    showToast(t('projects.retried'));
  } catch (error) {
    showToast(errorText(error, 'projects.retryFailed'), 'err');
  }
  await refreshProjects();
}

function remove(p: ProjectSummary): void {
  confirmDialog({
    title: t('projects.deleteTitle'),
    message: tn('projects.deleteText', p.cutsTotal, { title: p.title }),
    confirmLabel: t('projects.deleteConfirm'),
    onConfirm: async () => {
      try {
        await api('DELETE', `/projects/${p.id}`);
        if (bench.project?.id === p.id) closeProject();
        showToast(t('projects.deleted'), 'warn');
      } catch (error) {
        showToast(errorText(error, 'projects.deleteFailed'), 'err');
      }
      await refreshProjects();
    },
  });
}
</script>
