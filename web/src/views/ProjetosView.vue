<template>
  <section class="app-view is-active" aria-labelledby="projects-heading">
    <div class="view-header">
      <div>
        <h1 id="projects-heading">Ingestão</h1>
        <p class="view-sub">Cada gravação é um rolo: as marcas mostram onde estão os cortes.</p>
      </div>
      <div class="view-tools">
        <div class="search-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.5" y2="16.5" />
          </svg>
          <label for="project-search" class="sr-only">Buscar projetos</label>
          <input
            id="project-search"
            v-model="query"
            class="input"
            type="text"
            inputmode="search"
            placeholder="Título ou arquivo"
          />
        </div>
        <button v-if="canUpload" type="button" class="btn btn-primary" @click="ingest = true">
          + Novo vídeo
        </button>
      </div>
    </div>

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
        :title="`Nenhum projeto com “${query}”`"
        text="Limpe a busca para ver todas as gravações."
      >
        <button type="button" class="btn btn-secondary" @click="query = ''">Limpar busca</button>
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
        />
      </template>
    </div>

    <IngestModal :open="ingest" @close="ingest = false" @sent="ingest = false" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ProjectSummary } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';
import ReelCard from '../components/projects/ReelCard.vue';
import IngestModal from '../components/projects/IngestModal.vue';
import StateCard from '../components/ui/StateCard.vue';
import { bench, closeProject, openProject, refreshProjects } from '../state/bench.ts';
import { confirmDialog } from '../state/confirm.ts';
import { session } from '../state/session.ts';
import { showToast } from '../state/toast.ts';

const router = useRouter();
const query = ref('');
const ingest = ref(false);
const canUpload = computed(() => session.me?.role !== 'Revisor');
const offline = computed(() => bench.projectsError.startsWith('Sem conexão'));
const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  return bench.projects.filter(
    (p) => !q || p.title.toLowerCase().includes(q) || p.file.toLowerCase().includes(q),
  );
});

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
