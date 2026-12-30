<template>
  <aside class="panel romaneio" aria-labelledby="romaneio-title">
    <h2 id="romaneio-title">{{ t('manifest.title') }}</h2>
    <ul class="tabular">
      <li>
        <b>{{ tn('manifest.videos', n) }}</b><span>{{ codes || t('manifest.none') }}</span>
      </li>
      <li>
        <b>{{ t('manifest.captions', { n }) }}</b><span>{{ t('manifest.synced') }}</span>
      </li>
      <li>
        <b>{{ t('manifest.lists') }}</b><span>{{ t('manifest.timings') }}</span>
      </li>
    </ul>
    <button type="button" class="btn btn-primary" :disabled="!n || running" @click="emit('render')">
      {{ t(running ? 'manifest.rendering' : 'manifest.render') }}
    </button>
    <div
      v-if="running"
      class="render-progress"
      role="progressbar"
      :aria-label="t('manifest.progress')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(percent)"
    >
      <span :style="{ transform: `scaleX(${(percent / 100).toFixed(2)})` }"></span>
    </div>
    <button v-if="running" type="button" class="btn btn-secondary btn-sm" @click="emit('cancel')">
      {{ t('manifest.cancel') }}
    </button>
    <button v-else-if="canResume" type="button" class="btn btn-secondary btn-sm" @click="emit('resume')">
      {{ t('batch.resume') }}
    </button>
    <p class="render-status" role="status">{{ status }}</p>
    <div class="romaneio-secondary">
      <button type="button" class="btn btn-secondary" :disabled="!n" @click="emit('review')">
        {{ t('manifest.createLink') }}
      </button>
      <MenuButton :label="t('manifest.more')" trigger-class="btn btn-ghost btn-icon">
        <button type="button" class="menu-item" role="menuitem" :disabled="!n" @click="emit('text')">
          {{ t('manifest.textOnly') }}
        </button>
        <button type="button" class="menu-item" role="menuitem" @click="emit('cli')">
          {{ t('manifest.cli') }}
        </button>
      </MenuButton>
    </div>
    <div v-if="reviewActive && !reviewUrl" class="field">
      <p class="field-label">{{ t('manifest.activeLink') }}</p>
      <button type="button" class="btn btn-secondary btn-sm" @click="emit('revoke')">
        {{ t('batch.revoke') }}
      </button>
    </div>
    <div v-if="reviewUrl" class="field">
      <label class="field-label" for="review-url">{{ t('manifest.linkLabel') }}</label>
      <div class="inline">
        <input id="review-url" class="input" readonly :value="reviewUrl" />
        <button type="button" class="btn btn-secondary btn-sm" @click="emit('copy')">
          {{ t('common.copy') }}
        </button>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" @click="emit('revoke')">
        {{ t('batch.revoke') }}
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { t, tn } from '../../lib/i18n/index.ts';
import MenuButton from '../ui/MenuButton.vue';

defineProps<{
  n: number;
  codes: string;
  running: boolean;
  percent: number;
  status: string;
  reviewUrl: string;
  reviewActive: boolean;
  canResume: boolean;
}>();
const emit = defineEmits<{
  render: [];
  review: [];
  copy: [];
  text: [];
  cli: [];
  cancel: [];
  resume: [];
  revoke: [];
}>();
</script>
