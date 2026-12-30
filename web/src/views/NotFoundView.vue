<template>
  <main class="notfound-wrap">
    <section class="notfound-card" aria-labelledby="nf-title">
      <LangSwitch />
      <span class="cut-chip cut-chip--active tabular">{{ t('nf.chip') }}</span>
      <div class="notfound-code tabular">404</div>
      <h1 id="nf-title" class="notfound-title">{{ t('nf.title') }}</h1>
      <p class="notfound-text">
        {{ t('nf.text') }}
      </p>
      <div class="notfound-actions">
        <RouterLink class="btn btn-primary" to="/">{{ t('nf.home') }}</RouterLink>
        <RouterLink class="btn btn-secondary" to="/app">{{ t('nf.bench') }}</RouterLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import LangSwitch from '../components/ui/LangSwitch.vue';
import { t } from '../lib/i18n/index.ts';
import { RouterLink } from 'vue-router';
</script>
