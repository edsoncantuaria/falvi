<template>
  <div class="lang-switch" role="group" :aria-label="t('lang.label')">
    <button
      v-for="o in OPTIONS"
      :key="o.value"
      type="button"
      class="lang-opt"
      :role="menu ? 'menuitemradio' : undefined"
      :aria-checked="menu ? lang === o.value : undefined"
      :aria-pressed="menu ? undefined : lang === o.value"
      :aria-label="`${o.label} — ${o.name}`"
      :lang="o.value"
      @click="setLang(o.value)"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { lang, setLang, t, type Lang } from '../../lib/i18n/index.ts';

/** `menu`: dentro do menu do avatar, onde cada idioma é um item do menu. */
defineProps<{ menu?: boolean }>();

const OPTIONS: { value: Lang; label: string; name: string }[] = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'pt-BR', label: 'PT', name: 'Português' },
  { value: 'es', label: 'ES', name: 'Español' },
];
</script>
