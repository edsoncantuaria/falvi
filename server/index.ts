import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { buildDeps } from './main.ts';

const deps = buildDeps();
const app = createApp(deps);

if (!deps.activePayment)
  console.warn(
    'Pagamento não configurado: defina PAYMENT_PROVIDER e as chaves do provedor (veja .env.example).',
  );
if (!deps.transcriber)
  console.warn('Transcrição automática não configurada: só vídeos com legenda .srt/.vtt serão processados.');

serve({ fetch: app.fetch, port: deps.config.PORT }, (info) => {
  console.info(`Decupa em ${deps.config.APP_URL} (porta ${info.port})`);
});
