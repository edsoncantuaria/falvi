import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { sameOrigin } from './auth/middleware.ts';
import type { Deps } from './deps.ts';
import { serverText } from '../shared/messages.ts';
import { HttpError, errorBody, langOf, type Env } from './http.ts';
import { authRoutes } from './routes/auth.ts';
import { billingRoutes, webhookRoutes } from './routes/billing.ts';
import { cutRoutes } from './routes/cuts.ts';
import { projectRoutes } from './routes/projects.ts';
import { renderRoutes } from './routes/render.ts';
import { reviewLinkRoutes, reviewRoutes } from './routes/review.ts';
import { inviteRoutes, teamRoutes } from './routes/team.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'",
};

export function createApp(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();

  app.use(async (c, next) => {
    await next();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.header(name, value);
  });
  app.use('/api/*', sameOrigin(deps));

  app.route('/api/auth', authRoutes(deps));
  app.route('/api/team', teamRoutes(deps));
  app.route('/api/invites', inviteRoutes(deps));
  app.route('/api/projects', projectRoutes(deps));
  app.route('/api/projects', cutRoutes(deps));
  app.route('/api/projects', renderRoutes(deps));
  app.route('/api/projects', reviewLinkRoutes(deps));
  app.route('/api/review', reviewRoutes(deps));
  app.route('/api/billing', billingRoutes(deps));
  app.route('/api/webhooks', webhookRoutes(deps));
  app.get('/api/health', (c) => c.json({ ok: true }));

  app.onError((error, c) => {
    if (error instanceof HttpError)
      return c.json(errorBody(error.message, error.code, error.fields), error.status);
    console.error('erro não tratado', error);
    return c.json(errorBody('Algo deu errado no servidor. Tente de novo.', 'DEC-500'), 500);
  });
  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) return c.json(errorBody('Rota não encontrada.', 'DEC-404'), 404);
    return serveSpa(deps.webDir, c.req.path, c);
  });

  if (deps.webDir) app.use('/*', serveStatic({ root: relative(process.cwd(), deps.webDir) || '.' }));
  return app;
}

type NotFoundContext = Parameters<Parameters<Hono<Env>['notFound']>[0]>[0];

/** Rotas do Vue (/app/..., /entrar...) caem no index.html; arquivo que não existe continua sendo 404. */
function serveSpa(webDir: string | null, path: string, c: NotFoundContext): Response | Promise<Response> {
  const index = webDir ? join(webDir, 'index.html') : '';
  if (!webDir || !existsSync(index) || /\.[a-z0-9]+$/i.test(path))
    return c.text(serverText(langOf(c), 'pageNotFound'), 404);
  return c.html(readFileSync(index, 'utf8'));
}
