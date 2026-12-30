import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MAIL_TEXTS } from '../server/i18n/mail.ts';
import { DEFAULT_LANG, LANGS, toLang } from '../shared/i18n.ts';
import { MESSAGES, identify } from '../shared/messages.ts';
import { DICTIONARIES } from '../web/src/lib/i18n/index.ts';
import { makeHarness, TestClient, type Harness } from './support/harness.ts';

const catalogs = { telas: DICTIONARIES, api: MESSAGES, 'e-mails': MAIL_TEXTS };

describe('dicionários', () => {
  it.each(Object.entries(catalogs))('%s: mesmas chaves nos três idiomas e nenhum valor vazio', (_, dict) => {
    const keys = Object.keys(dict.en).sort();
    for (const lang of LANGS) {
      const texts: Record<string, string> = dict[lang];
      expect(Object.keys(texts).sort(), lang).toEqual(keys);
      expect(
        keys.filter((k) => !texts[k]?.trim()),
        lang,
      ).toEqual([]);
    }
  });

  it('sem preferência salva, ou com valor desconhecido, vale o inglês', () => {
    expect(DEFAULT_LANG).toBe('en');
    expect(toLang(undefined)).toBe('en');
    expect(toLang('fr')).toBe('en');
    expect(toLang('es')).toBe('es');
  });
});

const serverFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return serverFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });

describe('mensagens da API', () => {
  it('toda mensagem passada a HttpError tem chave no catálogo', () => {
    const literals = serverFiles('server').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/new HttpError\(\s*\d+,\s*'[^']+',\s*'([^']+)'/g)].map(
        (m) => m[1] ?? '',
      ),
    );
    expect(literals.length).toBeGreaterThan(5);
    expect(literals.filter((text) => !identify(text))).toEqual([]);
  });

  let h: Harness | undefined;
  afterEach(() => h?.cleanup());

  it('o erro mantém o texto e acrescenta a chave', async () => {
    const harness = (h = makeHarness());
    const res = await new TestClient(harness).call('POST', '/api/auth/login', {
      email: 'ninguem@exemplo.com',
      password: 'x',
    });
    expect(await res.json()).toMatchObject({ error: 'E-mail ou senha incorretos.', key: 'wrongLogin' });
  });
});

const MAILS = {
  en: { reset: 'Reset your Falvi password', invite: 'invited you to Falvi', body: 'create a new password' },
  'pt-BR': { reset: 'Redefinir sua senha do Falvi', invite: 'convidou você', body: 'criar uma nova senha' },
  es: { reset: 'Restablezca su contraseña de Falvi', invite: 'le invitó', body: 'crear una contraseña' },
};

describe('e-mails seguem o idioma do cookie', () => {
  let h: Harness | undefined;
  afterEach(() => h?.cleanup());

  it.each(LANGS)('recuperação de senha em %s', async (lang) => {
    const harness = (h = makeHarness());
    await new TestClient(harness).register();
    await new TestClient(harness).call(
      'POST',
      '/api/auth/forgot',
      { email: 'marina@exemplo.com' },
      { cookie: `falvi_lang=${lang}` },
    );
    expect(harness.outbox[0]?.subject).toBe(MAILS[lang].reset);
    expect(harness.outbox[0]?.text).toContain(MAILS[lang].body);
    expect(harness.outbox[0]?.text).toContain('/redefinir?token=');
  });

  it.each(LANGS)('convite em %s', async (lang) => {
    const harness = (h = makeHarness());
    const owner = new TestClient(harness);
    await owner.register();
    const session = await owner.call('POST', '/api/auth/login', {
      email: 'marina@exemplo.com',
      password: 'senha1234',
    });
    const cookie = `${session.headers.get('set-cookie')?.split(';')[0]}; falvi_lang=${lang}`;
    const res = await harness.app.request('/api/team', {
      method: 'POST',
      headers: { origin: harness.deps.config.APP_URL, 'content-type': 'application/json', cookie },
      body: JSON.stringify({ email: 'ana@exemplo.com', role: 'Revisor', space: 'Todos os clientes' }),
    });
    expect(res.status).toBe(201);
    expect(harness.outbox[0]?.subject).toContain(MAILS[lang].invite);
    expect(harness.outbox[0]?.text).toContain('/convite/');
  });
});
