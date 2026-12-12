<template>
  <div class="dock" role="group" aria-label="Decisão sobre o corte">
    <CutMenu up @reject="emit('reject')" />
    <button type="button" class="btn btn-secondary" @click="emit('skip')">Pular</button>
    <button type="button" class="btn btn-primary" :disabled="approved" @click="emit('approve')">
      {{ approved ? 'Aprovado ✓' : 'Aprovar corte' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import CutMenu from './CutMenu.vue';

defineProps<{ approved: boolean }>();
const emit = defineEmits<{ approve: []; reject: []; skip: [] }>();
</script>
