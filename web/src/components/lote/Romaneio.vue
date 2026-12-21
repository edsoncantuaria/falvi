<template>
  <aside class="panel romaneio" aria-labelledby="romaneio-title">
    <h2 id="romaneio-title">Romaneio do pacote</h2>
    <ul class="tabular">
      <li>
        <b>{{ n }} {{ n === 1 ? 'vídeo' : 'vídeos' }} .mp4</b><span>{{ codes || 'nenhum selecionado' }}</span>
      </li>
      <li>
        <b>{{ n }} .srt e {{ n }} .vtt</b><span>legendas sincronizadas</span>
      </li>
      <li><b>cortes.edl e cortes.csv</b><span>entradas e saídas para o editor</span></li>
    </ul>
    <button type="button" class="btn btn-primary" :disabled="!n || running" @click="emit('render')">
      {{ running ? 'Renderizando…' : 'Renderizar e baixar ZIP' }}
    </button>
    <div
      v-if="running"
      class="render-progress"
      role="progressbar"
      aria-label="Renderizando o lote"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(percent)"
    >
      <span :style="{ transform: `scaleX(${(percent / 100).toFixed(2)})` }"></span>
    </div>
    <button v-if="running" type="button" class="btn btn-secondary btn-sm" @click="emit('cancel')">
      Cancelar render
    </button>
    <button v-else-if="canResume" type="button" class="btn btn-secondary btn-sm" @click="emit('resume')">
      Retomar lote
    </button>
    <p class="render-status" role="status">{{ status }}</p>
    <div class="romaneio-secondary">
      <button type="button" class="btn btn-secondary" :disabled="!n" @click="emit('review')">
        Criar link de revisão
      </button>
      <MenuButton label="Mais opções de exportação" trigger-class="btn btn-ghost btn-icon">
        <button type="button" class="menu-item" role="menuitem" :disabled="!n" @click="emit('text')">
          Só legendas e tempos
        </button>
        <button type="button" class="menu-item" role="menuitem" @click="emit('cli')">Linha de comando</button>
      </MenuButton>
    </div>
    <div v-if="reviewActive && !reviewUrl" class="field">
      <p class="field-label">Há um link de revisão ativo para este vídeo.</p>
      <button type="button" class="btn btn-secondary btn-sm" @click="emit('revoke')">Revogar link</button>
    </div>
    <div v-if="reviewUrl" class="field">
      <label class="field-label" for="review-url">Link para o cliente aprovar (vale 7 dias)</label>
      <div class="inline">
        <input id="review-url" class="input" readonly :value="reviewUrl" />
        <button type="button" class="btn btn-secondary btn-sm" @click="emit('copy')">Copiar</button>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" @click="emit('revoke')">Revogar link</button>
    </div>
  </aside>
</template>

<script setup lang="ts">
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
