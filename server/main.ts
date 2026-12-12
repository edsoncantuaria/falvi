import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { Db } from './db/client.ts';
import { failInterruptedRenders } from './db/renders.ts';
import type { Deps } from './deps.ts';
import { createCurator } from './providers/curator.ts';
import { createMailer } from './providers/mailer.ts';
import { createPaymentProviders } from './providers/payments.ts';
import { createTranscriber } from './providers/transcribe.ts';
import { JobQueue } from './services/jobs.ts';
import { failInterrupted } from './services/pipeline.ts';

/** Monta as dependências reais a partir das variáveis de ambiente. */
export function buildDeps(env: Record<string, string | undefined> = process.env): Deps {
  const config = loadConfig(env);
  const db = new Db(join(config.DATA_DIR, 'decupa.db'));
  failInterrupted(db);
  failInterruptedRenders(db);
  const payments = createPaymentProviders(config);
  return {
    db,
    config,
    mailer: createMailer(config),
    transcriber: config.TRANSCRIBE_BASE_URL
      ? createTranscriber({
          baseUrl: config.TRANSCRIBE_BASE_URL,
          apiKey: config.TRANSCRIBE_API_KEY,
          model: config.TRANSCRIBE_MODEL,
        })
      : null,
    curator: config.OPENROUTER_API_KEY
      ? createCurator({
          apiKey: config.OPENROUTER_API_KEY,
          models: [config.OPENROUTER_MODEL, config.OPENROUTER_FALLBACK_MODEL],
        })
      : null,
    payments,
    activePayment: payments.has(config.PAYMENT_PROVIDER) ? config.PAYMENT_PROVIDER : null,
    jobs: new JobQueue(),
    now: Date.now,
    webDir: join(process.cwd(), 'dist/web'),
  };
}
