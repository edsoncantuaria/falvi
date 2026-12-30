<template>
  <div v-if="network.down" class="rede" role="alert">
    <span>Sem conexão com o servidor. A sessão continua aberta.</span>
    <button type="button" class="btn btn-sm" :disabled="busy" @click="retry">Tentar novamente</button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { network } from '../../state/network.ts';
import { loadMe } from '../../state/session.ts';

const route = useRoute();
const router = useRouter();
const busy = ref(false);

async function retry(): Promise<void> {
  busy.value = true;
  try {
    await loadMe();
    network.generation += 1;
    // passa de novo pela guarda, agora com a sessão conhecida
    await router.replace({ path: route.path, query: route.query, hash: route.hash, force: true });
  } catch {
    // continua sem rede: o aviso permanece
  } finally {
    busy.value = false;
  }
}
</script>
