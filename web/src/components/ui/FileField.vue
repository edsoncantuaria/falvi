<template>
  <div class="field">
    <span :id="`${id}-label`" class="field-label">{{ label }}</span>
    <div
      class="file-field"
      :class="{ 'is-dragging': dragging }"
      @dragenter.prevent="dragging = true"
      @dragover.prevent="dragging = true"
      @dragleave.self="dragging = false"
      @drop.prevent="onDrop"
    >
      <button
        type="button"
        class="btn btn-secondary"
        :aria-labelledby="`${id}-label ${id}-name`"
        :aria-invalid="invalid || undefined"
        @click="input?.click()"
      >
        {{ modelValue ? 'Trocar arquivo' : 'Escolher arquivo' }}
      </button>
      <span :id="`${id}-name`" class="file-name" :class="{ 'is-empty': !modelValue }">
        {{ modelValue ? modelValue.name : dragging ? 'Solte o arquivo aqui' : 'Arraste o arquivo para cá' }}
      </span>
      <button
        v-if="modelValue"
        type="button"
        class="btn btn-ghost btn-sm"
        :aria-label="`Remover ${modelValue.name}`"
        @click="clear"
      >
        Remover
      </button>
      <input
        :id="id"
        ref="input"
        type="file"
        class="sr-only"
        :accept="accept"
        :aria-describedby="describedBy"
        tabindex="-1"
        @change="onChange"
      />
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

/** Botão de arquivo próprio: o input nativo fica oculto, sem a cara do navegador. */
const props = defineProps<{
  id: string;
  label: string;
  accept?: string;
  invalid?: boolean;
  describedBy?: string;
  modelValue: File | null;
}>();
const emit = defineEmits<{ 'update:modelValue': [File | null] }>();
const input = ref<HTMLInputElement | null>(null);
const dragging = ref(false);

function onChange(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).files?.[0] ?? null);
}
function onDrop(event: DragEvent): void {
  dragging.value = false;
  const dropped = event.dataTransfer?.files[0];
  if (!dropped) return;
  const allowed = (props.accept ?? '')
    .split(',')
    .filter((a) => a.startsWith('.'))
    .map((a) => a.toLowerCase());
  if (allowed.length && !allowed.some((ext) => dropped.name.toLowerCase().endsWith(ext))) return;
  emit('update:modelValue', dropped);
}
function clear(): void {
  if (input.value) input.value.value = '';
  emit('update:modelValue', null);
}
</script>

<style scoped>
.file-field {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 40px;
  padding: 6px 8px 6px 6px;
  border: 1px dashed var(--grid);
  border-radius: var(--radius-btn);
  background: var(--mat-deep);
  transition:
    background-color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out);
}
.file-field.is-dragging {
  border-color: var(--cut);
  background: var(--cut-tint);
}
.file-name {
  flex: 1;
  min-width: 160px;
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
}
.file-name.is-empty {
  color: var(--ink-2);
}
</style>
