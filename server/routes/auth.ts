import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { rateLimit } from '../auth/rate-limit.ts';
import { hashPassword, verifyPassword } from '../auth/crypto.ts';
import { SESSION_COOKIE, currentPrincipal, requireAuth, requireCan } from '../auth/middleware.ts';
import type { Principal } from '../auth/policy.ts';
import * as accounts from '../db/accounts.ts';
import type { Deps } from '../deps.ts';
import { HttpError, appUrl, readBody, type Env } from '../http.ts';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { email, newPassword, personName } from './schemas.ts';

const DAY = 86_400_000;
const WRONG_LOGIN = 'E-mail ou senha incorretos.';
// hash descartável: o login com e-mail inexistente gasta o mesmo tempo que um com senha errada
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export function authRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  const limit = rateLimit('auth', deps.config.RATE_LIMIT_PER_MINUTE, deps.now);
  const ttl = deps.config.SESSION_DAYS * DAY;

  const open = (c: Parameters<typeof setCookie>[0], userId: string): void => {
    const token = accounts.startSession(deps.db, userId, ttl, deps.now());
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: ttl / 1000,
      secure: deps.config.COOKIE_SECURE,
    });
  };

  app.post('/register', limit, async (c) => {
    const body = await readBody(c, z.object({ name: personName, email, password: newPassword }));
    if (accounts.findUserByEmail(deps.db, body.email))
      throw new HttpError(409, 'DEC-409', 'Já existe uma conta com este e-mail.', {
        email: 'Já existe uma conta com este e-mail.',
      });
    const userId = accounts.createAccount(deps.db, {
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(body.password),
      freeMinutes: deps.config.FREE_TRIAL_MINUTES,
      now: deps.now(),
    });
    open(c, userId);
    return c.json({ ok: true }, 201);
  });

  app.post('/login', limit, async (c) => {
    const body = await readBody(c, z.object({ email, password: z.string().min(1, 'Informe a senha.') }));
    const user = accounts.findUserByEmail(deps.db, body.email);
    const valid = await verifyPassword(body.password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !valid) throw new HttpError(401, 'DEC-401', WRONG_LOGIN);
    open(c, user.id);
    return c.json({ ok: true });
  });

  app.post('/logout', async (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) accounts.endSession(deps.db, token);
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.post('/forgot', limit, async (c) => {
    const body = await readBody(c, z.object({ email }));
    const user = accounts.findUserByEmail(deps.db, body.email);
    if (user) {
      const token = accounts.createResetToken(deps.db, user.id, deps.now());
      try {
        await deps.mailer.send({
          to: user.email,
          subject: 'Redefinir sua senha do Decupa',
          text: `Use o link abaixo para criar uma nova senha. Ele vale uma vez e expira em 30 minutos.\n\n${appUrl(deps, `/redefinir?token=${token}`)}\n\nSe não foi você, ignore esta mensagem.`,
        });
      } catch (error) {
        console.error('falha ao enviar e-mail de recuperação', error);
        throw new HttpError(
          503,
          'DEC-503',
          'Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.',
        );
      }
    }
    return c.json({ ok: true });
  });

  app.post('/reset', limit, async (c) => {
    const body = await readBody(c, z.object({ token: z.string().min(10), password: newPassword }));
    const done = accounts.consumeResetToken(
      deps.db,
      body.token,
      await hashPassword(body.password),
      deps.now(),
    );
    if (!done) throw new HttpError(422, 'DEC-422', 'Este link expirou ou já foi usado. Peça um novo.');
    return c.json({ ok: true });
  });

  const describe = (p: Principal): Record<string, string> => ({
    id: p.userId,
    name: p.name,
    email: p.email,
    role: p.role,
    space: p.space,
    workspace: p.workspaceName,
  });

  app.get('/me', requireAuth(deps), (c) => c.json(describe(c.get('principal'))));

  /** Para o front decidir a tela inicial: visitante recebe 200 com me nulo, sem erro no console. */
  app.get('/session', (c) => {
    const principal = currentPrincipal(deps, c);
    return c.json({ me: principal ? describe(principal) : null });
  });

  app.delete('/account', requireAuth(deps), requireCan('team'), (c) => {
    const p = c.get('principal');
    const projectIds = deps.db.all<{ id: string }>(
      'SELECT id FROM projects WHERE workspace_id = ?',
      p.workspaceId,
    );
    accounts.deleteWorkspace(deps.db, p.workspaceId);
    for (const { id } of projectIds)
      rmSync(join(deps.config.DATA_DIR, 'projects', id), { recursive: true, force: true });
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  return app;
}
