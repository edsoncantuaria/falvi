<template>
  <header class="topo">
    <div class="topo-1">
      <RouterLink class="brand-link" to="/" :aria-label="t('nav.home')">
        <BrandMark :size="28" /><span>Falvi</span>
      </RouterLink>
      <div class="topo-fim">
        <RouterLink v-if="bench.project" class="topo-video" to="/app/bancada" :title="bench.project.title">
          {{ bench.project.title }}
        </RouterLink>
        <MenuButton :label="t('nav.account', { name: session.me?.name ?? '' })" trigger-class="topo-conta">
          <template #trigger>
            <span class="topo-avatar" aria-hidden="true">{{ initials(session.me?.name ?? '') }}</span>
          </template>
          <p class="menu-quem" role="presentation">
            <strong>{{ session.me?.name }}</strong><small>{{
              session.me && t(`role.${session.me.role}`)
            }}</small>
          </p>
          <div class="menu-sep"></div>
          <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/conta')">
            <Icon name="person" /> {{ t('nav.minutes') }}
          </button>
          <button type="button" class="menu-item" role="menuitem" @click="emit('leave')">
            <Icon name="exit" /> {{ t('nav.signOut') }}
          </button>
          <div class="menu-sep" role="presentation"></div>
          <LangSwitch menu />
        </MenuButton>
      </div>
    </div>
    <nav class="abas" :aria-label="t('nav.areas')">
      <RouterLink v-for="item in ITEMS" :key="item.to" :to="item.to" class="aba">
        <Icon :name="item.icon" />{{ t(item.label) }}
      </RouterLink>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { t } from '../lib/i18n/index.ts';
import LangSwitch from './ui/LangSwitch.vue';
import { RouterLink, useRouter } from 'vue-router';
import { bench } from '../state/bench.ts';
import { initials, session } from '../state/session.ts';
import BrandMark from './ui/BrandMark.vue';
import Icon from './ui/Icon.vue';
import MenuButton from './ui/MenuButton.vue';

const emit = defineEmits<{ leave: [] }>();
const router = useRouter();
const ITEMS = [
  { to: '/app/projetos', label: 'nav.videos', icon: 'video' },
  { to: '/app/bancada', label: 'nav.bench', icon: 'scissors' },
  { to: '/app/lote', label: 'nav.batch', icon: 'archive' },
] as const;
</script>
