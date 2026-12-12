<template>
  <ModalDialog
    :open="open"
    title="Enviar vídeo para decupagem"
    title-id="ingest-title-h"
    @close="emit('close')"
  >
    <form class="form-stack" novalidate @submit.prevent="submit">
      <TextField
        id="ingest-title"
        v-model="title"
        label="Título do projeto"
        placeholder="Ex.: Episódio 22 — Entrevista com Ana"
        :error="errors.title"
      />
      <TextField
        id="ingest-client"
        v-model="client"
        label="Cliente ou série (opcional)"
        placeholder="Ex.: Mesa Aberta"
        hint="Quem tem acesso só a um cliente vê apenas os vídeos dele."
      />
      <div class="field">
        <label class="field-label" for="ingest-file">Arquivo .mp4, .mov ou .mkv de até 4 GB</label>
        <input
          id="ingest-file"
          class="input"
          type="file"
          accept=".mp4,.mov,.mkv,video/*"
          :aria-invalid="Boolean(errors.file)"
          aria-describedby="ingest-file-err"
          @change="file = ($event.target as HTMLInputElement).files?.[0] ?? null"
        />
        <span
          id="ingest-file-err"
          class="field-error"
          :class="{ 'is-visible': Boolean(errors.file) }"
          role="alert"
          >{{ errors.file }}</span
        >
      </div>
      <div class="field">
        <label class="field-label" for="ingest-subs">Legenda .srt ou .vtt (opcional)</label>
        <input
          id="ingest-subs"
          class="input"
          type="file"
          accept=".srt,.vtt"
          aria-describedby="ingest-subs-hint"
          @change="subs = ($event.target as HTMLInputElement).files?.[0] ?? null"
        />
        <span id="ingest-subs-hint" class="field-hint"
          >Com a legenda, os cortes saem das pausas do áudio e nenhuma transcrição por IA é usada.</span
        >
      </div>
      <p v-if="failure" class="field-error is-visible" role="alert">{{ failure }}</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="emit('close')">Cancelar</button>
        <button type="submit" class="btn btn-primary" :disabled="busy">Iniciar transcrição</button>
      </div>
    </form>
  </ModalDialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { MAX_VIDEO_BYTES } from '@shared/limits.ts';
import { ApiError } from '../../api/http.ts';
import { checkTitle, hasErrors } from '../../lib/validate.ts';
import { startUpload } from '../../state/uploads.ts';
import ModalDialog from '../ui/ModalDialog.vue';
import TextField from '../ui/TextField.vue';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; sent: [] }>();

const VIDEO = /\.(mp4|mov|mkv)$/i;
const title = ref('');
const client = ref('');
const file = ref<File | null>(null);
const subs = ref<File | null>(null);
const busy = ref(false);
const failure = ref('');
const errors = reactive({ title: '', file: '' });

function checkFile(f: File | null): string {
  if (!f) return 'Escolha o arquivo de vídeo que será enviado.';
  if (!VIDEO.test(f.name)) return 'Use um arquivo .mp4, .mov ou .mkv.';
  if (f.size === 0) return 'O arquivo está vazio.';
  return f.size > MAX_VIDEO_BYTES ? 'O arquivo passa de 4 GB.' : '';
}

async function submit(): Promise<void> {
  errors.title = checkTitle(title.value);
  errors.file = checkFile(file.value);
  failure.value = '';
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
    else failure.value = error instanceof ApiError ? error.message : 'Não foi possível enviar agora.';
  } finally {
    busy.value = false;
  }
}
</script>
