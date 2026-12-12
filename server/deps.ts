import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import type { Curator, Mailer, PaymentProvider, Transcriber } from './providers/types.ts';
import type { JobQueue } from './services/jobs.ts';

/** Tudo o que o servidor usa do mundo de fora; os testes trocam cada peça por um dublê. */
export interface Deps {
  db: Db;
  config: Config;
  mailer: Mailer;
  transcriber: Transcriber | null;
  curator: Curator | null;
  payments: Map<string, PaymentProvider>;
  /** Nome do provedor que recebe novas cobranças; null = pagamento não configurado. */
  activePayment: string | null;
  jobs: JobQueue;
  now: () => number;
  /** Pasta do front compilado, servida pelo próprio servidor em produção. */
  webDir: string | null;
}
