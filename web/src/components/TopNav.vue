<template>
  <header class="topo">
    <div class="topo-1">
      <RouterLink class="brand-link" to="/" aria-label="Falvi — página inicial">
        <BrandMark :size="28" /><span>Falvi</span>
      </RouterLink>
      <div class="topo-fim">
        <RouterLink v-if="bench.project" class="topo-video" to="/app/bancada" :title="bench.project.title">
          {{ bench.project.title }}
        </RouterLink>
        <MenuButton :label="`Conta de ${session.me?.name ?? ''}`" trigger-class="topo-conta">
          <template #trigger>
            <span class="topo-avatar" aria-hidden="true">{{ initials(session.me?.name ?? '') }}</span>
          </template>
          <p class="menu-quem" role="presentation">
            <strong>{{ session.me?.name }}</strong><small>{{ session.me?.role }}</small>
          </p>
          <div class="menu-sep"></div>
          <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/conta')">
            <Icon name="person" /> Minutos e equipe
          </button>
          <button type="button" class="menu-item" role="menuitem" @click="emit('leave')">
            <Icon name="exit" /> Sair
          </button>
        </MenuButton>
      </div>
    </div>
    <nav class="abas" aria-label="Áreas do Falvi">
      <RouterLink v-for="item in ITEMS" :key="item.to" :to="item.to" class="aba">
        <Icon :name="item.icon" />{{ item.label }}
      </RouterLink>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router';
import { bench } from '../state/bench.ts';
import { initials, session } from '../state/session.ts';
import BrandMark from './ui/BrandMark.vue';
import Icon from './ui/Icon.vue';
import MenuButton from './ui/MenuButton.vue';

const emit = defineEmits<{ leave: [] }>();
const router = useRouter();
const ITEMS = [
  { to: '/app/projetos', label: 'Vídeos', icon: 'video' },
  { to: '/app/bancada', label: 'Bancada', icon: 'scissors' },
  { to: '/app/lote', label: 'Lote', icon: 'archive' },
] as const;
</script>
