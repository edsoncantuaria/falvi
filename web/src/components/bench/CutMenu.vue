<template>
  <MenuButton label="Mais ações do corte" :up="up">
    <button type="button" class="menu-item" role="menuitem" @click="addCut">Novo corte</button>
    <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/lote')">
      Ver o lote
    </button>
    <div class="menu-sep"></div>
    <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="emit('reject')">
      Rejeitar corte
    </button>
  </MenuButton>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { addCut } from '../../state/cut-actions.ts';
import MenuButton from '../ui/MenuButton.vue';

defineProps<{ up?: boolean }>();
const emit = defineEmits<{ reject: [] }>();
const router = useRouter();
</script>
