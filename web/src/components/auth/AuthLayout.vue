<template>
  <main class="auth-page">
    <header class="auth-head">
      <RouterLink class="brand-link" to="/"><BrandMark /><span>Falvi</span></RouterLink>
      <h1>{{ t(title) }}</h1>
      <LangSwitch />
    </header>
    <section class="auth-form-side" :aria-label="t('auth.forms')">
      <div class="auth-card">
        <slot />
        <div class="auth-foot">
          <RouterLink to="/">{{ t('auth.back') }}</RouterLink>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { t, type Key } from '../../lib/i18n/index.ts';
import LangSwitch from '../ui/LangSwitch.vue';
import { RouterLink } from 'vue-router';
import BrandMark from '../ui/BrandMark.vue';

withDefaults(defineProps<{ title?: Key }>(), { title: 'auth.title' });
</script>
