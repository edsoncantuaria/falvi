<template>
  <main class="auth-page">
    <header class="auth-head">
      <RouterLink class="brand-link" to="/"><BrandMark /><span>Decupa</span></RouterLink>
      <h1>{{ title }}</h1>
    </header>
    <section class="auth-form-side" aria-label="Formulários de acesso">
      <div class="auth-card">
        <span class="gauge-corner gauge-corner--tl" aria-hidden="true"></span
        ><span class="gauge-corner gauge-corner--tr" aria-hidden="true"></span>
        <span class="gauge-corner gauge-corner--bl" aria-hidden="true"></span
        ><span class="gauge-corner gauge-corner--br" aria-hidden="true"></span>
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
