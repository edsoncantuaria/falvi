import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { Deps } from '../deps.ts';
import { principalForSession } from '../db/accounts.ts';
import { HttpError, type Env } from '../http.ts';
import { can, type Action, type Principal } from './policy.ts';

export const SESSION_COOKIE = 'decupa_session';

/** Quem está logado neste pedido, ou null para visitante. */
export function currentPrincipal(deps: Deps, c: Context): Principal | null {
  const token = getCookie(c, SESSION_COOKIE);
  return token ? principalForSession(deps.db, token, deps.now()) : null;
}

export function requireAuth(deps: Deps) {
  return createMiddleware<Env>(async (c, next) => {
    const principal = currentPrincipal(deps, c);
    if (!principal) throw new HttpError(401, 'DEC-401', 'Entre na sua conta para continuar.');
    c.set('principal', principal);
    await next();
  });
}

export function requireCan(action: Action) {
  return createMiddleware<Env>(async (c, next) => {
    if (!can(c.get('principal'), action))
      throw new HttpError(403, 'DEC-403', 'Seu papel na equipe não permite esta ação.');
    await next();
  });
}

/** Defesa de CSRF além do SameSite: em escrita, a origem da requisição tem que ser a do próprio app. */
export function sameOrigin(deps: Deps) {
  const allowed = new URL(deps.config.APP_URL).origin;
  return createMiddleware(async (c, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.req.method)) {
      const origin = c.req.header('origin');
      const host = c.req.header('host');
      const ok = !origin || origin === allowed || (host !== undefined && new URL(origin).host === host);
      if (!ok) throw new HttpError(403, 'DEC-403', 'Origem da requisição não permitida.');
    }
    await next();
  });
}
