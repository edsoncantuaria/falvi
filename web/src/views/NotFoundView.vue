<template>
  <main class="notfound-wrap">
    <section class="notfound-card" aria-labelledby="nf-title">
      <span class="cut-chip cut-chip--active tabular">TIMECODE 00:00:00 · FORA DO GABARITO</span>
      <div class="notfound-code tabular">404</div>
      <h1 id="nf-title" class="notfound-title">Este corte não existe na timeline.</h1>
      <p class="notfound-text">
        O endereço que você abriu pode ter sido movido ou descartado. Volte para a página inicial ou abra a
        bancada.
      </p>
      <div class="notfound-actions">
        <RouterLink class="btn btn-primary" to="/">Voltar para a landing</RouterLink>
        <RouterLink class="btn btn-secondary" to="/app">Abrir bancada</RouterLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>
