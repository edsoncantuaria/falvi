import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import type { Word } from '../../shared/types.ts';
import { MediaError } from '../services/ffmpeg.ts';
import type { Transcriber } from './types.ts';

interface VerboseJson {
  words?: { word: string; start: number; end: number }[];
}

export interface TranscribeOptions {
  baseUrl: string;
  apiKey?: string;
  model: string;
}

/** Qualquer serviço compatível com POST /audio/transcriptions (OpenAI, Groq, faster-whisper-server...). */
export function createTranscriber(options: TranscribeOptions, fetchImpl: typeof fetch = fetch): Transcriber {
  return {
    async transcribe(audioPath, signal) {
      const form = new FormData();
      form.set('model', options.model);
      form.set('response_format', 'verbose_json');
      form.append('timestamp_granularities[]', 'word');
      form.set('file', new Blob([new Uint8Array(await readFile(audioPath))]), basename(audioPath));
      const response = await fetchImpl(`${options.baseUrl.replace(/\/$/, '')}/audio/transcriptions`, {
        method: 'POST',
        headers: options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {},
        body: form,
        signal,
      });
      if (!response.ok)
        throw new MediaError('DEC-502', `O serviço de transcrição respondeu ${response.status}.`);
      const body = (await response.json()) as VerboseJson;
      const words: Word[] = (body.words ?? []).map((w) => ({
        text: w.word.trim(),
        start: w.start,
        end: w.end,
      }));
      if (!words.length) throw new MediaError('DEC-422', 'Não há fala na trilha de áudio deste arquivo.');
      return words;
    },
  };
}
