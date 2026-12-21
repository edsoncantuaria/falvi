<template>
  <aside class="side" :class="{ 'is-collapsed': ui.sidebarCollapsed }">
    <div class="side-head">
      <RouterLink class="side-brand" to="/" aria-label="Falvi — página inicial">
        <BrandMark :size="30" /><span class="side-label">Falvi</span>
      </RouterLink>
      <button
        type="button"
        class="side-toggle"
        :aria-label="ui.sidebarCollapsed ? 'Expandir a navegação' : 'Recolher a navegação'"
        :aria-expanded="!ui.sidebarCollapsed"
        @click="ui.sidebarCollapsed = !ui.sidebarCollapsed"
      >
        <PanelLeftOpen v-if="ui.sidebarCollapsed" :size="18" />
        <PanelLeftClose v-else :size="18" />
      </button>
    </div>

    <nav class="side-nav" aria-label="Áreas do Falvi">
      <RouterLink v-for="item in items" :key="item.to" :to="item.to" class="side-link" :title="item.label">
        <component :is="item.icon" :size="19" :stroke-width="1.9" />
        <span class="side-label">{{ item.label }}</span>
      </RouterLink>
    </nav>

    <RouterLink class="side-open" to="/app/bancada" :title="openTitle">
      <span class="side-open-kicker">Vídeo aberto</span>
      <strong>{{ bench.project?.title ?? 'Nenhum' }}</strong>
      <span v-if="bench.project?.durationS" class="tabular"
        >{{ tc(bench.project.durationS) }} · {{ bench.project.width }}×{{ bench.project.height }}</span
      >
    </RouterLink>

    <MenuButton
      :label="`Conta de ${session.me?.name ?? ''}`"
      trigger-class="side-account"
      class="side-account-wrap"
      up
    >
      <template #trigger>
        <span class="side-avatar" aria-hidden="true">{{ initials(session.me?.name ?? '') }}</span>
        <span class="side-label side-who"
          ><strong>{{ session.me?.name }}</strong
          ><small>{{ session.me?.role }}</small></span
        >
      </template>
      <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/conta')">
        Minutos, equipe e recibos
      </button>
      <div class="menu-sep"></div>
      <button type="button" class="menu-item" role="menuitem" @click="emit('leave')">
        <LogOut :size="15" /> Sair
      </button>
    </MenuButton>
  </aside>

  <nav class="tabbar" aria-label="Áreas do Falvi">
    <RouterLink v-for="item in items" :key="item.to" :to="item.to" class="tabbar-link">
      <component :is="item.icon" :size="21" :stroke-width="1.9" />
      <span>{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  Clapperboard,
  FolderOpen,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  WalletCards,
} from 'lucide-vue-next';
import { RouterLink, useRouter } from 'vue-router';
import { tc } from '../lib/format.ts';
import { bench } from '../state/bench.ts';
import { initials, session } from '../state/session.ts';
import { ui } from '../state/ui.ts';
import BrandMark from './ui/BrandMark.vue';
import MenuButton from './ui/MenuButton.vue';

const emit = defineEmits<{ leave: [] }>();
const router = useRouter();
const items = [
  { to: '/app/projetos', label: 'Vídeos', icon: FolderOpen },
  { to: '/app/bancada', label: 'Bancada', icon: Clapperboard },
  { to: '/app/lote', label: 'Lote', icon: Package },
  { to: '/app/conta', label: 'Conta', icon: WalletCards },
];
const openTitle = computed(() => bench.project?.title ?? 'Nenhum vídeo aberto');
</script>
