<template>
  <a class="skip-link" href="#app-main">Pular para o conteúdo</a>
  <div class="shell" :class="{ 'is-collapsed': ui.sidebarCollapsed }">
    <SideNav @leave="leave" />
    <main id="app-main">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import SideNav from '../components/SideNav.vue';
import { bench, refreshProjects, restoreProject, startPolling, stopPolling } from '../state/bench.ts';
import { logout } from '../state/session.ts';
import { ui } from '../state/ui.ts';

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
