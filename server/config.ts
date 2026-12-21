import { z } from 'zod';

const flag = z
  .string()
  .optional()
  .transform((v) => v === '1' || v === 'true');

const schema = z.object({
  PORT: z.coerce.number().default(8787),
  APP_URL: z.string().url().default('http://localhost:8787'),
  DATA_DIR: z.string().default('./data'),
  SESSION_DAYS: z.coerce.number().default(30),
  COOKIE_SECURE: flag,
  TRUST_PROXY: flag,
  FREE_TRIAL_MINUTES: z.coerce.number().default(30),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().default(10),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  TRANSCRIBE_BASE_URL: z.string().url().optional(),
  TRANSCRIBE_API_KEY: z.string().optional(),
  TRANSCRIBE_MODEL: z.string().default('whisper-1'),

  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().default('google/gemma-4-31b-it:free'),
  OPENROUTER_FALLBACK_MODEL: z.string().default('inclusionai/ling-3.0-flash'),

  PAYMENT_PROVIDER: z.enum(['mercadopago', 'stripe', 'none']).default('none'),
  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

export type Config = z.infer<typeof schema>;

/** Provedor escolhido sem as chaves dele é erro de implantação: falha na partida, não vira "pagamento desligado" em silêncio. */
const REQUIRED_BY_PROVIDER: Record<string, (keyof Config)[]> = {
  mercadopago: ['MERCADOPAGO_ACCESS_TOKEN', 'MERCADOPAGO_WEBHOOK_SECRET'],
  stripe: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
};

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Configuração inválida: ${fields}`);
  }
  const config = parsed.data;
  const missing = (REQUIRED_BY_PROVIDER[config.PAYMENT_PROVIDER] ?? []).filter((key) => !config[key]);
  if (missing.length)
    throw new Error(`PAYMENT_PROVIDER=${config.PAYMENT_PROVIDER} exige ${missing.join(', ')}`);
  // site em HTTPS sem COOKIE_SECURE explícito: o cookie de sessão sai Secure por padrão
  const secure =
    env.COOKIE_SECURE === undefined ? config.APP_URL.startsWith('https://') : config.COOKIE_SECURE;
  return { ...config, COOKIE_SECURE: secure };
}
