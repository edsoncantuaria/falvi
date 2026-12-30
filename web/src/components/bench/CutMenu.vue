<template>
  <MenuButton :label="t('cutMenu.label')" :up="up">
    <button type="button" class="menu-item" role="menuitem" @click="addCut">{{ t('cutMenu.new') }}</button>
    <button type="button" class="menu-item" role="menuitem" @click="router.push('/app/lote')">
      {{ t('cutMenu.batch') }}
    </button>
    <div class="menu-sep"></div>
    <button type="button" class="menu-item menu-item--danger" role="menuitem" @click="emit('reject')">
      {{ t('bench.reject') }}
    </button>
  </MenuButton>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import { useRouter } from 'vue-router';
import { addCut } from '../../state/cut-actions.ts';
import MenuButton from '../ui/MenuButton.vue';

defineProps<{ up?: boolean }>();
const emit = defineEmits<{ reject: [] }>();
const router = useRouter();
</script>
