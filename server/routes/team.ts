import { Hono } from 'hono';
import { z } from 'zod';
import { ALL_SPACES } from '../auth/policy.ts';
import { rateLimit } from '../auth/rate-limit.ts';
import { hashPassword } from '../auth/crypto.ts';
import { SESSION_COOKIE, requireAuth, requireCan } from '../auth/middleware.ts';
import { setCookie } from 'hono/cookie';
import * as accounts from '../db/accounts.ts';
import type { Deps } from '../deps.ts';
import { HttpError, appUrl, notFound, readBody, type Env } from '../http.ts';
import { email, newPassword, personName } from './schemas.ts';

export function teamRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  app.use(requireAuth(deps));

  app.get('/', (c) => c.json(accounts.listMembers(deps.db, c.get('principal').workspaceId)));

  app.get('/spaces', (c) => {
    const rows = deps.db.all<{ client: string }>(
      "SELECT DISTINCT client FROM projects WHERE workspace_id = ? AND client != '' ORDER BY client",
      c.get('principal').workspaceId,
    );
    return c.json([ALL_SPACES, ...rows.map((r) => r.client)]);
  });

  app.post(
    '/',
    requireCan('team'),
    rateLimit('invite', deps.config.RATE_LIMIT_PER_MINUTE, deps.now),
    async (c) => {
      const p = c.get('principal');
      const body = await readBody(
        c,
        z.object({
          email,
          role: z.enum(['Editor', 'Revisor'], 'Escolha o papel.'),
          space: z.string().trim().min(1).max(80),
        }),
      );
      const result = accounts.inviteMember(deps.db, {
        workspaceId: p.workspaceId,
        email: body.email,
        role: body.role,
        space: body.space,
        now: deps.now(),
      });
      if (result === 'exists')
        throw new HttpError(409, 'DEC-409', 'Esta pessoa já está na equipe ou já tem conta.', {
          email: 'Esta pessoa já está na equipe ou já tem conta.',
        });
      try {
        await deps.mailer.send({
          to: body.email,
          subject: `${p.name} convidou você para o Decupa`,
          text: `Você foi convidado(a) para ${p.workspaceName} como ${body.role}. Crie sua senha em até 7 dias:\n\n${appUrl(deps, `/convite/${result.token}`)}`,
        });
      } catch (error) {
        console.error('falha ao enviar convite', error);
        accounts.removeMember(deps.db, p.workspaceId, result.member.id);
        throw new HttpError(
          503,
          'DEC-503',
          'Não foi possível enviar o convite por e-mail agora. Tente de novo em alguns minutos.',
        );
      }
      return c.json(result.member, 201);
    },
  );

  app.patch('/:id', requireCan('team'), async (c) => {
    const body = await readBody(c, z.object({ role: z.enum(['Editor', 'Revisor']) }));
    if (!accounts.setMemberRole(deps.db, c.get('principal').workspaceId, c.req.param('id'), body.role))
      throw notFound('Membro');
    return c.json({ ok: true });
  });

  app.delete('/:id', requireCan('team'), (c) => {
    if (!accounts.removeMember(deps.db, c.get('principal').workspaceId, c.req.param('id')))
      throw notFound('Membro');
    return c.json({ ok: true });
  });

  return app;
}

/** Rotas públicas do convite: quem recebe o link ainda não tem conta. */
export function inviteRoutes(deps: Deps): Hono<Env> {
  const app = new Hono<Env>();
  const limit = rateLimit('invite-accept', deps.config.RATE_LIMIT_PER_MINUTE, deps.now);

  app.get('/:token', limit, (c) => {
    const info = accounts.inviteInfo(deps.db, c.req.param('token'), deps.now());
    if (!info) throw new HttpError(404, 'DEC-404', 'Este convite expirou ou já foi usado.');
    return c.json(info);
  });

  app.post('/:token', limit, async (c) => {
    const body = await readBody(c, z.object({ name: personName, password: newPassword }));
    const userId = accounts.acceptInvite(deps.db, c.req.param('token'), {
      name: body.name,
      passwordHash: await hashPassword(body.password),
      now: deps.now(),
    });
    if (!userId) throw new HttpError(404, 'DEC-404', 'Este convite expirou ou já foi usado.');
    const ttl = deps.config.SESSION_DAYS * 86_400_000;
    const token = accounts.startSession(deps.db, userId, ttl, deps.now());
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: ttl / 1000,
      secure: deps.config.COOKIE_SECURE,
    });
    return c.json({ ok: true }, 201);
  });

  return app;
}
