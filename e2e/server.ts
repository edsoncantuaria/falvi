import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { createApp } from '../server/app.ts';
import { loadConfig } from '../server/config.ts';
import { Db } from '../server/db/client.ts';
import type { Deps } from '../server/deps.ts';
import type { Mail } from '../server/providers/types.ts';
import { hmacHex } from '../server/providers/signature.ts';
import { JobQueue } from '../server/services/jobs.ts';
import { fakePayments, fakeTranscriber, WEBHOOK_SECRET } from '../test/support/harness.ts';
import { makeSampleVideo, makeShowcaseVideo } from '../test/support/media.ts';
import { showcaseWords } from '../test/support/showcase.ts';

/**
 * Servidor só para os testes de ponta a ponta: o app real, com o provedor de pagamento, o e-mail e a
 * transcrição trocados por dublês. A caixa de saída e o aviso de pagamento assinado ficam em /__e2e.
 * Com E2E_SHOWCASE=1 (usado pelas capturas), o vídeo e a fala são os de demonstração, com fotos reais.
 */
const PORT = Number(process.env.E2E_PORT ?? 8871);
const SHOWCASE = process.env.E2E_SHOWCASE === '1';
/** A demonstração é mais longa para a sugestão achar dois cortes que não se encostam. */
const SECONDS = SHOWCASE ? 160 : 100;
const dir = join(process.cwd(), '.e2e-data');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const outbox: Mail[] = [];
const payments = fakePayments();
const origin = `http://localhost:${PORT}`;
const checkout = payments.createCheckout.bind(payments);
payments.createCheckout = async (input) => ({
  ...(await checkout(input)),
  url: `${origin}/app/conta?pagamento=${input.paymentId}`,
});

const config = loadConfig({
  APP_URL: origin,
  DATA_DIR: dir,
  RATE_LIMIT_PER_MINUTE: '2000',
  FREE_TRIAL_MINUTES: '30',
});
const deps: Deps = {
  db: new Db(join(dir, 'decupa.db')),
  config,
  mailer: { send: (mail) => Promise.resolve(void outbox.push(mail)) },
  transcriber: SHOWCASE
    ? { transcribe: () => Promise.resolve(showcaseWords(SECONDS)) }
    : fakeTranscriber(SECONDS),
  curator: null,
  payments: new Map([['fake', payments]]),
  activePayment: 'fake',
  jobs: new JobQueue(),
  now: Date.now,
  webDir: join(process.cwd(), 'dist/web'),
};

const app = createApp(deps);
const root = new Hono();
root.get('/__e2e/outbox', (c) => c.json(outbox));
root.get('/__e2e/video', (c) => c.json({ path: sample }));
root.post('/__e2e/pay/:id', async (c) => {
  const body = JSON.stringify({ paymentId: c.req.param('id'), status: c.req.query('status') ?? 'paid' });
  const res = await app.request('/api/webhooks/fake', {
    method: 'POST',
    body,
    headers: { 'x-test-signature': hmacHex(WEBHOOK_SECRET, body), 'content-type': 'application/json' },
  });
  return c.json({ status: res.status });
});
root.all('*', (c) => app.fetch(c.req.raw));

const sample = (SHOWCASE ? makeShowcaseVideo : makeSampleVideo)(dir, SECONDS);
serve({ fetch: root.fetch, port: PORT }, () => {
  console.info(`e2e em ${origin}`);
});
