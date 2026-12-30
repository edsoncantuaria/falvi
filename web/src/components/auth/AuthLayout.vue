<template>
  <main class="auth-page">
    <header class="auth-head">
      <RouterLink class="brand-link" to="/"><BrandMark /><span>Falvi</span></RouterLink>
      <h1>{{ title }}</h1>
    </header>
    <section class="auth-form-side" aria-label="Formulários de acesso">
      <div class="auth-card">
        <slot />
        <div class="auth-foot">
          <RouterLink to="/">← Voltar ao início</RouterLink>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BrandMark from '../ui/BrandMark.vue';

withDefaults(defineProps<{ title?: string }>(), {
  title: 'Sua bancada de cortes, do jeito que você deixou.',
});
</script>
