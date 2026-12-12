import { MediaError } from '../services/ffmpeg.ts';
import type { CurationInput, CurationResult, Curator } from './types.ts';

export interface CuratorOptions {
  apiKey: string;
  models: string[];
}

interface ChatResponse {
  choices?: { message?: { content?: string } }[];
  usage?: { total_tokens?: number };
}

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
/** Teto de saída e de espera por modelo: a sugestão é um extra, não pode travar a decupagem. */
const MAX_TOKENS = 800;
const TIMEOUT_MS = 30_000;

function buildPrompt(candidates: CurationInput[], count: number): string {
  const list = candidates
    .map((c) => `#${c.index} (${Math.round(c.end - c.start)} s): ${c.text.slice(0, 500)}`)
    .join('\n');
  return [
    `Escolha até ${count} trechos que funcionem como Shorts independentes (abrem com gancho, fecham a ideia, sem depender de contexto).`,
    'Responda SOMENTE com JSON: {"picks":[{"index":número,"title":"título de até 6 palavras no idioma do trecho"}]}.',
    list,
  ].join('\n\n');
}

export function parsePicks(content: string): { index: number; title: string }[] {
  const json = /\{[\s\S]*\}/.exec(content)?.[0];
  if (!json) throw new MediaError('DEC-503', 'A resposta do modelo não veio em JSON.');
  const parsed = JSON.parse(json) as { picks?: { index?: unknown; title?: unknown }[] };
  const picks = (parsed.picks ?? []).filter(
    (p) => Number.isInteger(p.index) && typeof p.title === 'string' && p.title.trim(),
  );
  if (!picks.length) throw new MediaError('DEC-503', 'O modelo não escolheu nenhum trecho.');
  return picks.map((p) => ({ index: p.index as number, title: (p.title as string).trim().slice(0, 80) }));
}

/** OpenRouter com modelo principal e reserva: tenta cada um, na ordem, até algum responder. */
export function createCurator(options: CuratorOptions, fetchImpl: typeof fetch = fetch): Curator {
  return {
    async curate(candidates, count): Promise<CurationResult> {
      let lastError: unknown = null;
      for (const model of options.models) {
        try {
          const response = await fetchImpl(ENDPOINT, {
            method: 'POST',
            headers: { Authorization: `Bearer ${options.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model,
              temperature: 0.2,
              max_tokens: MAX_TOKENS,
              messages: [{ role: 'user', content: buildPrompt(candidates, count) }],
            }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
          });
          if (!response.ok)
            throw new MediaError('DEC-503', `O modelo ${model} respondeu ${response.status}.`);
          const body = (await response.json()) as ChatResponse;
          return {
            picks: parsePicks(body.choices?.[0]?.message?.content ?? ''),
            tokens: body.usage?.total_tokens ?? 0,
          };
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError instanceof Error ? lastError : new MediaError('DEC-503', 'Nenhum modelo respondeu.');
    },
  };
}
