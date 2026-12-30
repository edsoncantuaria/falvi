<template>
  <div class="dock" role="group" :aria-label="t('dock.label')">
    <CutMenu up @reject="emit('reject')" />
    <button type="button" class="btn btn-secondary" @click="emit('skip')">{{ t('dock.skip') }}</button>
    <button type="button" class="btn btn-primary" :disabled="approved" @click="emit('approve')">
      <Icon v-if="approved" name="check" />{{ t(approved ? 'dock.approved' : 'dock.approve') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { t } from '../../lib/i18n/index.ts';
import Icon from '../ui/Icon.vue';
import CutMenu from './CutMenu.vue';

defineProps<{ approved: boolean }>();
const emit = defineEmits<{ approve: []; reject: []; skip: [] }>();
</script>
