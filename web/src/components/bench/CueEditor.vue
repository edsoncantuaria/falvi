<template>
  <li class="fiada is-active is-editing">
    <div class="fiada-side">
      <span class="fiada-tc tabular">{{ tc(item.cue.start) }}</span>
    </div>
    <div class="cue-editor">
      <label for="caption-input" class="sr-only">{{
        t('cue.editing', { from: tc(item.cue.start), to: tc(item.cue.end) })
      }}</label>
      <textarea
        id="caption-input"
        ref="field"
        v-model="text"
        class="textarea cue-inline-input"
        rows="2"
        :aria-invalid="Boolean(error)"
        aria-describedby="caption-err"
        @keydown.enter.exact.prevent="save"
        @keydown.escape.prevent="emit('cancel')"
      ></textarea>
      <span id="caption-err" class="field-error" :class="{ 'is-visible': Boolean(error) }" role="alert">{{
        error && t(error)
      }}</span>
      <div class="cue-editor-actions">
        <button type="button" class="btn btn-ghost btn-sm" @click="emit('cancel')">
          {{ t('common.cancel') }}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" :disabled="saving" @click="save">
          {{ t('cue.save') }}
        </button>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { EditorItem } from '../../lib/partitura.ts';
import { tc } from '../../lib/format.ts';
import { t, type Key } from '../../lib/i18n/index.ts';
import { saveCue } from '../../state/cut-actions.ts';
import { showToast } from '../../state/toast.ts';

const props = defineProps<{ item: EditorItem }>();
const emit = defineEmits<{ cancel: []; saved: [] }>();
const text = ref(props.item.cue.text);
const error = ref<Key | ''>('');
const saving = ref(false);
const field = ref<HTMLTextAreaElement | null>(null);

onMounted(() => field.value?.focus());

async function save(): Promise<void> {
  const value = text.value.trim();
  if (!value) {
    error.value = 'cue.empty';
    return;
  }
  error.value = '';
  saving.value = true;
  const ok = await saveCue(props.item.cue, value);
  saving.value = false;
  if (!ok) return;
  showToast(t('cue.saved'));
  emit('saved');
}
</script>
