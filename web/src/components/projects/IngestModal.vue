<template>
  <ModalDialog :open="open" :title="t('ingest.title')" title-id="ingest-title-h" @close="emit('close')">
    <form class="form-stack" novalidate @submit.prevent="submit">
      <TextField
        id="ingest-title"
        v-model="title"
        :label="t('ingest.projectTitle')"
        :placeholder="t('ingest.titleHint')"
        :error="errors.title && t(errors.title)"
      />
      <TextField
        id="ingest-client"
        v-model="client"
        :label="t('ingest.client')"
        :placeholder="t('ingest.clientHint')"
        :hint="t('ingest.clientHelp')"
      />
      <FileField
        id="ingest-file"
        v-model="file"
        :label="t('ingest.file')"
        accept=".mp4,.mov,.mkv,video/*"
        :invalid="Boolean(errors.file)"
        described-by="ingest-file-err"
      >
        <span
          id="ingest-file-err"
          class="field-error"
          :class="{ 'is-visible': Boolean(errors.file) }"
          role="alert"
          >{{ errors.file && t(errors.file) }}</span
        >
      </FileField>
      <FileField
        id="ingest-subs"
        v-model="subs"
        :label="t('ingest.subs')"
        accept=".srt,.vtt"
        described-by="ingest-subs-hint"
      >
        <span id="ingest-subs-hint" class="field-hint">{{ t('ingest.subsHint') }}</span>
      </FileField>
      <p v-if="failure" class="field-error is-visible" role="alert">
        {{ errorText(failure, 'ingest.sendFailed') }}
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="emit('close')">
          {{ t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="busy">{{ t('ingest.start') }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<script setup lang="ts">
import { reactive, ref, shallowRef } from 'vue';
import { MAX_VIDEO_BYTES } from '@shared/limits.ts';
import { ApiError, errorText } from '../../api/http.ts';
import { t } from '../../lib/i18n/index.ts';
import { checkTitle, hasErrors, type FieldError } from '../../lib/validate.ts';
import { startUpload } from '../../state/uploads.ts';
import ModalDialog from '../ui/ModalDialog.vue';
import TextField from '../ui/TextField.vue';
import FileField from '../ui/FileField.vue';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; sent: [] }>();

const VIDEO = /\.(mp4|mov|mkv)$/i;
const title = ref('');
const client = ref('');
const file = ref<File | null>(null);
const subs = ref<File | null>(null);
const busy = ref(false);
const failure = shallowRef<unknown>(null);
const errors = reactive<{ title: FieldError; file: FieldError }>({ title: '', file: '' });

function checkFile(f: File | null): FieldError {
  if (!f) return 'ingest.pickFile';
  if (!VIDEO.test(f.name)) return 'ingest.badType';
  if (f.size === 0) return 'ingest.empty';
  return f.size > MAX_VIDEO_BYTES ? 'ingest.tooBig' : '';
}

async function submit(): Promise<void> {
  errors.title = checkTitle(title.value);
  errors.file = checkFile(file.value);
  failure.value = null;
  if (hasErrors(errors) || !file.value) return;
  busy.value = true;
  try {
    await startUpload({
      title: title.value.trim(),
      client: client.value.trim(),
      file: file.value,
      subtitles: subs.value,
    });
    title.value = client.value = '';
    file.value = subs.value = null;
    emit('sent');
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length)
      Object.assign(errors, {
        title: error.fields.title ?? '',
        file: error.fields.file ?? error.fields.size ?? '',
      });
    else failure.value = error;
  } finally {
    busy.value = false;
  }
}
</script>
