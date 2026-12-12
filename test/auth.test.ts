import { afterEach, describe, expect, it } from 'vitest';
import { makeHarness, TestClient, type Harness } from './support/harness.ts';

let h: Harness;
afterEach(() => h.cleanup());

const tokenFrom = (text: string): string => /token=([\w-]+)/.exec(text)?.[1] ?? '';

describe('cadastro e login', () => {
  it('cria a conta, abre a sessão e devolve quem sou', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    await client.register();
    const me = await client.json<{ email: string; role: string; workspace: string }>('GET', '/api/auth/me');
    expect(me.body).toMatchObject({ email: 'marina@exemplo.com', role: 'Dona', workspace: 'Estúdio Marina' });
  });

  it.each([
    [{ name: 'M', email: 'a@b.com', password: 'senha1234' }, 'name'],
    [{ name: 'Marina', email: 'sem-arroba', password: 'senha1234' }, 'email'],
    [{ name: 'Marina', email: 'a@b.com', password: 'curta1' }, 'password'],
    [{ name: 'Marina', email: 'a@b.com', password: 'semnumerosaqui' }, 'password'],
  ])('recusa cadastro inválido %j no campo %s', async (body, field) => {
    h = makeHarness();
    const res = await new TestClient(h).json<{ fields: Record<string, string> }>(
      'POST',
      '/api/auth/register',
      body,
    );
    expect(res.status).toBe(422);
    expect(res.body.fields[field]).toBeTruthy();
  });

  it('não deixa repetir o e-mail', async () => {
    h = makeHarness();
    await new TestClient(h).register();
    const again = await new TestClient(h).json('POST', '/api/auth/register', {
      name: 'Outra',
      email: 'MARINA@exemplo.com',
      password: 'senha1234',
    });
    expect(again.status).toBe(409);
  });

  it('login errado e login certo dão a mesma mensagem genérica para e-mail ou senha incorretos', async () => {
    h = makeHarness();
    await new TestClient(h).register();
    const wrongPass = await new TestClient(h).json<{ error: string }>('POST', '/api/auth/login', {
      email: 'marina@exemplo.com',
      password: 'errada123',
    });
    const noUser = await new TestClient(h).json<{ error: string }>('POST', '/api/auth/login', {
      email: 'ninguem@exemplo.com',
      password: 'errada123',
    });
    expect(wrongPass.status).toBe(401);
    expect(noUser.body.error).toBe(wrongPass.body.error);
    const ok = await new TestClient(h).json('POST', '/api/auth/login', {
      email: 'marina@exemplo.com',
      password: 'senha1234',
    });
    expect(ok.status).toBe(200);
  });

  it('sem sessão as rotas privadas respondem 401', async () => {
    h = makeHarness();
    expect((await new TestClient(h).json('GET', '/api/projects')).status).toBe(401);
  });

  it('recusa escrita vinda de outra origem', async () => {
    h = makeHarness();
    const res = await h.app.request('/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://malicioso.exemplo', 'content-type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(403);
  });

  it('limita tentativas de login por minuto', async () => {
    h = makeHarness();
    h.deps.config.RATE_LIMIT_PER_MINUTE = 3;
    const limited = (await import('../server/app.ts')).createApp(h.deps);
    const attempt = async (): Promise<Response> =>
      limited.request('/api/auth/login', {
        method: 'POST',
        headers: { origin: 'http://localhost:8787', 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'x' }),
      });
    const statuses = [await attempt(), await attempt(), await attempt(), await attempt()].map(
      (r) => r.status,
    );
    expect(statuses).toEqual([401, 401, 401, 429]);
  });

  it('não se deixa contornar trocando User-Agent ou X-Forwarded-For sem proxy declarado', async () => {
    h = makeHarness();
    h.deps.config.RATE_LIMIT_PER_MINUTE = 2;
    const limited = (await import('../server/app.ts')).createApp(h.deps);
    const statuses: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const res = await limited.request('/api/auth/login', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:8787',
          'content-type': 'application/json',
          'user-agent': `robo-${i}`,
          'x-forwarded-for': `10.0.0.${i}`,
        },
        body: JSON.stringify({ email: 'a@b.com', password: 'x' }),
      });
      statuses.push(res.status);
    }
    expect(statuses).toEqual([401, 401, 429]);
  });
});

describe('recuperação de senha', () => {
  it('manda o link por e-mail, vale uma vez e troca a senha', async () => {
    h = makeHarness();
    await new TestClient(h).register();
    const client = new TestClient(h);
    expect((await client.json('POST', '/api/auth/forgot', { email: 'marina@exemplo.com' })).status).toBe(200);
    const token = tokenFrom(h.outbox[0]?.text ?? '');
    expect(token).not.toBe('');
    expect((await client.json('POST', '/api/auth/reset', { token, password: 'novasenha99' })).status).toBe(
      200,
    );
    expect((await client.json('POST', '/api/auth/reset', { token, password: 'outrasenha99' })).status).toBe(
      422,
    );
    expect(
      (await client.json('POST', '/api/auth/login', { email: 'marina@exemplo.com', password: 'novasenha99' }))
        .status,
    ).toBe(200);
  });

  it('o link expira em 30 minutos', async () => {
    h = makeHarness();
    await new TestClient(h).register();
    await new TestClient(h).json('POST', '/api/auth/forgot', { email: 'marina@exemplo.com' });
    h.clock.now += 31 * 60_000;
    const res = await new TestClient(h).json('POST', '/api/auth/reset', {
      token: tokenFrom(h.outbox[0]?.text ?? ''),
      password: 'novasenha99',
    });
    expect(res.status).toBe(422);
  });

  it('e-mail sem conta responde igual e não envia nada', async () => {
    h = makeHarness();
    const res = await new TestClient(h).json('POST', '/api/auth/forgot', { email: 'ninguem@exemplo.com' });
    expect(res.status).toBe(200);
    expect(h.outbox).toHaveLength(0);
  });

  it('sem SMTP a falha é visível e o link nunca vai na resposta', async () => {
    h = makeHarness({ mailer: { send: () => Promise.reject(new Error('sem smtp')) } });
    await new TestClient(h).register();
    const res = await new TestClient(h).call('POST', '/api/auth/forgot', { email: 'marina@exemplo.com' });
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('token');
  });
});

describe('equipe e papéis', () => {
  it('convida por e-mail, a pessoa define a senha e entra como Revisor com acesso limitado', async () => {
    h = makeHarness();
    const owner = new TestClient(h);
    await owner.register();
    const invite = await owner.json<{ id: string }>('POST', '/api/team', {
      email: 'bianca@exemplo.com',
      role: 'Revisor',
      space: 'Todos os clientes',
    });
    expect(invite.status).toBe(201);
    const link = /convite\/([\w-]+)/.exec(h.outbox[0]?.text ?? '')?.[1] ?? '';
    const guest = new TestClient(h);
    expect(
      (await guest.json('POST', `/api/invites/${link}`, { name: 'Bianca Ferreira', password: 'senha1234' }))
        .status,
    ).toBe(201);
    expect(
      (await guest.json('POST', `/api/invites/${link}`, { name: 'Bianca Ferreira', password: 'senha1234' }))
        .status,
    ).toBe(404);
    expect((await guest.json<{ role: string }>('GET', '/api/auth/me')).body.role).toBe('Revisor');
    expect(
      (
        await guest.json('POST', '/api/team', {
          email: 'x@y.com',
          role: 'Editor',
          space: 'Todos os clientes',
        })
      ).status,
    ).toBe(403);
    expect(
      (await guest.json('POST', '/api/billing/checkout', { plan: 'estudio', method: 'pix' })).status,
    ).toBe(403);
  });

  it('a Dona troca o papel, remove a pessoa e não pode remover a si mesma', async () => {
    h = makeHarness();
    const owner = new TestClient(h);
    await owner.register();
    const { body } = await owner.json<{ id: string }>('POST', '/api/team', {
      email: 'rafael@exemplo.com',
      role: 'Editor',
      space: 'Todos os clientes',
    });
    expect((await owner.json('PATCH', `/api/team/${body.id}`, { role: 'Revisor' })).status).toBe(200);
    expect((await owner.json('DELETE', `/api/team/${body.id}`)).status).toBe(200);
    const list = await owner.json<{ id: string; role: string }[]>('GET', '/api/team');
    const self = list.body.find((m) => m.role === 'Dona');
    expect((await owner.json('DELETE', `/api/team/${self?.id}`)).status).toBe(404);
  });

  it('a sessão do visitante volta 200 com me nulo, e a do logado traz o perfil', async () => {
    h = makeHarness();
    const client = new TestClient(h);
    const guest = await client.json<{ me: unknown }>('GET', '/api/auth/session');
    expect(guest).toEqual({ status: 200, body: { me: null } });
    await client.register();
    const logged = await client.json<{ me: { role: string } }>('GET', '/api/auth/session');
    expect(logged.body.me.role).toBe('Dona');
  });

  it('apagar a conta remove tudo e encerra a sessão', async () => {
    h = makeHarness();
    const owner = new TestClient(h);
    await owner.register();
    expect((await owner.json('DELETE', '/api/auth/account')).status).toBe(200);
    expect((await owner.json('GET', '/api/auth/me')).status).toBe(401);
    expect(
      (
        await new TestClient(h).json('POST', '/api/auth/login', {
          email: 'marina@exemplo.com',
          password: 'senha1234',
        })
      ).status,
    ).toBe(401);
  });
});
