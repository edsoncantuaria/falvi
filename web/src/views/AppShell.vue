<template>
  <a class="skip-link" href="#app-main">Pular para o conteúdo</a>
  <header class="esteira">
    <RouterLink class="esteira-brand" to="/" aria-label="Decupa — página inicial"
      ><BrandMark :size="20"
    /></RouterLink>
    <div class="esteira-project">
      <strong>{{ bench.project?.title ?? session.me?.workspace }}</strong>
      <span v-if="bench.project?.durationS" class="tabular"
        >{{ tc(bench.project.durationS) }} · {{ bench.project.width }}×{{ bench.project.height }}</span
      >
      <span v-else>Nenhum vídeo aberto</span>
    </div>
    <MenuButton
      :label="`Conta de ${session.me?.name ?? ''}`"
      trigger-class="account-btn"
      class="esteira-account"
    >
      <template #trigger>
        <span aria-hidden="true">{{ initials(session.me?.name ?? '') }}</span>
      </template>
      <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/conta')">
        Minutos, equipe e recibos
      </button>
      <div class="menu-sep"></div>
      <button type="button" class="menu-item" role="menuitem" @click="leave">Sair</button>
    </MenuButton>
    <Mestre />
  </header>
  <main id="app-main">
    <RouterView />
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import BrandMark from '../components/ui/BrandMark.vue';
import MenuButton from '../components/ui/MenuButton.vue';
import Mestre from '../components/Mestre.vue';
import { tc } from '../lib/format.ts';
import { bench, refreshProjects, restoreProject, startPolling, stopPolling } from '../state/bench.ts';
import { initials, logout, session } from '../state/session.ts';

const route = useRoute();
const router = useRouter();

async function leave(): Promise<void> {
  await logout();
  bench.project = null;
  bench.projects = [];
  await router.push('/');
}

watch(
  () => route.path,
  (path) => {
    document.body.dataset.view = path.split('/').pop() ?? '';
    window.scrollTo({ top: 0 });
    document.getElementById('app-main')?.scrollTo({ top: 0 });
  },
  { immediate: true },
);

onMounted(async () => {
  await refreshProjects();
  await restoreProject();
  startPolling();
  if (route.path === '/app/bancada' && !bench.project) await router.replace('/app/projetos');
});
onBeforeUnmount(() => {
  stopPolling();
  delete document.body.dataset.view;
});
</script>
