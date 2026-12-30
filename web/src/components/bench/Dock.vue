<template>
  <div class="dock" role="group" aria-label="Decisão sobre o corte">
    <CutMenu up @reject="emit('reject')" />
    <button type="button" class="btn btn-secondary" @click="emit('skip')">Pular</button>
    <button type="button" class="btn btn-primary" :disabled="approved" @click="emit('approve')">
      <Icon v-if="approved" name="check" />{{ approved ? 'Aprovado' : 'Aprovar corte' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import Icon from '../ui/Icon.vue';
import CutMenu from './CutMenu.vue';

defineProps<{ approved: boolean }>();
const emit = defineEmits<{ approve: []; reject: []; skip: [] }>();
</script>
