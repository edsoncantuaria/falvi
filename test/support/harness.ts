import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Hono } from 'hono';
import { createApp } from '../../server/app.ts';
import { loadConfig } from '../../server/config.ts';
import { Db } from '../../server/db/client.ts';
import type { Deps } from '../../server/deps.ts';
import type { Curator, Mail, PaymentProvider, Transcriber } from '../../server/providers/types.ts';
import { hmacHex } from '../../server/providers/signature.ts';
import { JobQueue } from '../../server/services/jobs.ts';
import type { Env } from '../../server/http.ts';
import type { Word } from '../../shared/types.ts';

export const WEBHOOK_SECRET = 'segredo-de-teste';
export const ORIGIN = 'http://localhost:8787';

/** Fala fictícia de 8 s a cada 10 s (2–10, 12–20, 22–30, 32–40), casando com o vídeo gerado por makeSampleVideo. */
export function sampleWords(seconds: number): Word[] {
  const words: Word[] = [];
  for (let block = 0; block * 10 + 10 <= seconds; block += 1) {
    for (let i = 0; i < 16; i += 1) {
      const start = block * 10 + 2 + i * 0.5;
      words.push({ text: `palavra${block * 16 + i}`, start, end: start + 0.45 });
    }
  }
  return words;
}

export const fakeTranscriber = (seconds: number): Transcriber => ({
  transcribe: () => Promise.resolve(sampleWords(seconds)),
});

export const fakeCurator = (tokens = 321): Curator => ({
  curate: (candidates) =>
    Promise.resolve({
      picks: candidates.slice(0, 2).map((c) => ({ index: c.index, title: `Título ${c.index}` })),
      tokens,
    }),
});

/** Provedor de pagamento de teste: aviso assinado com HMAC do corpo, como os de verdade. */
export function fakePayments(): PaymentProvider & { created: string[] } {
  const created: string[] = [];
  return {
    name: 'fake',
    created,
    createCheckout(input) {
      created.push(input.paymentId);
      return Promise.resolve({
        ref: `ref-${input.paymentId}`,
        url: `https://pagamento.exemplo/${input.paymentId}`,
      });
    },
    parseWebhook(headers, rawBody) {
      if (headers.get('x-test-signature') !== hmacHex(WEBHOOK_SECRET, rawBody))
        return Promise.reject(new Error('assinatura inválida'));
      const body = JSON.parse(rawBody) as { paymentId: string; status: 'paid' | 'failed' | 'refunded' };
      return Promise.resolve({
        paymentId: body.paymentId,
        providerRef: `ref-${body.paymentId}`,
        status: body.status,
      });
    },
  };
}

export interface Harness {
  app: Hono<Env>;
  deps: Deps;
  outbox: Mail[];
  payments: ReturnType<typeof fakePayments>;
  dir: string;
  clock: { now: number };
  cleanup: () => void;
}

export function makeHarness(overrides: Partial<Deps> = {}): Harness {
  const dir = mkdtempSync(join(tmpdir(), 'falvi-test-'));
  const outbox: Mail[] = [];
  const payments = fakePayments();
  const clock = { now: Date.parse('2026-12-11T12:00:00Z') };
  const config = loadConfig({
    APP_URL: ORIGIN,
    DATA_DIR: dir,
    RATE_LIMIT_PER_MINUTE: '1000',
    FREE_TRIAL_MINUTES: '30',
  });
  const deps: Deps = {
    db: new Db(':memory:'),
    config,
    mailer: { send: (mail) => Promise.resolve(void outbox.push(mail)) },
    transcriber: fakeTranscriber(100),
    curator: null,
    payments: new Map([['fake', payments]]),
    activePayment: 'fake',
    jobs: new JobQueue(),
    now: () => clock.now,
    webDir: null,
    ...overrides,
  };
  return {
    app: createApp(deps),
    deps,
    outbox,
    payments,
    dir,
    clock,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** Cliente de teste com cookie de sessão, falando direto com o app (sem rede). */
export class TestClient {
  private cookie = '';

  constructor(private readonly h: Harness) {}

  async call(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const init: RequestInit = { method, headers: { origin: ORIGIN, ...headers } };
    if (body instanceof Uint8Array || typeof body === 'string') {
      init.body = body as RequestInit['body'];
    } else if (body !== undefined) {
      init.body = JSON.stringify(body);
      (init.headers as Record<string, string>)['content-type'] = 'application/json';
    }
    if (this.cookie) (init.headers as Record<string, string>).cookie = this.cookie;
    const res = await this.h.app.request(path, init);
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.includes('Max-Age=0') ? '' : (set.split(';')[0] ?? '');
    return res;
  }

  async json<T>(method: string, path: string, body?: unknown): Promise<{ status: number; body: T }> {
    const res = await this.call(method, path, body);
    return { status: res.status, body: (await res.json()) as T };
  }

  async register(email = 'marina@exemplo.com', name = 'Estúdio Marina'): Promise<void> {
    const res = await this.call('POST', '/api/auth/register', { name, email, password: 'senha1234' });
    if (res.status !== 201) throw new Error(`registro falhou: ${res.status}`);
  }
}
