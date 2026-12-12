import { reactive } from 'vue';
import { api, ApiError, uploadFile } from '../api/http.ts';
import { refreshProjects } from './bench.ts';
import { showToast } from './toast.ts';

/** Fração enviada de cada vídeo em andamento (0 a 1), por id de projeto. O envio continua com o modal fechado. */
export const uploads = reactive<Record<string, number>>({});

export interface NewVideo {
  title: string;
  client: string;
  file: File;
  subtitles: File | null;
}

/** Cria o projeto, manda a legenda (se houver) e deixa o vídeo subindo em segundo plano. */
export async function startUpload(input: NewVideo): Promise<void> {
  const { id } = await api<{ id: string }>('POST', '/projects', {
    title: input.title,
    client: input.client,
    file: input.file.name,
    size: input.file.size,
  });
  try {
    if (input.subtitles) await api('PUT', `/projects/${id}/subtitles`, await input.subtitles.text());
  } catch (error) {
    await api('DELETE', `/projects/${id}`);
    throw error;
  }
  uploads[id] = 0;
  await refreshProjects();
  void uploadFile(`/projects/${id}/video`, input.file, (f) => (uploads[id] = f))
    .then(() => showToast('Vídeo recebido. A transcrição entrou na fila.'))
    .catch((error: unknown) =>
      showToast(error instanceof ApiError ? error.message : 'O envio falhou.', 'err'),
    )
    .finally(async () => {
      delete uploads[id];
      await refreshProjects();
    });
}
