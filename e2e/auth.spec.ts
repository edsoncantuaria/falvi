import { expect, test } from '@playwright/test';
import { PT_BR, PASSWORD, register, uniqueEmail } from './support.ts';

test.use({ storageState: PT_BR });

interface Mail {
  to: string;
  subject: string;
  text: string;
}

test('recuperação de senha por e-mail de uso único', async ({ page, browser }) => {
  const email = uniqueEmail('rec');
  await register(page, email);
  await page.context().clearCookies({ name: 'falvi_session' });

  await page.goto('/recuperar');
  await page.getByLabel('E-mail cadastrado').fill(email);
  await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
  await expect(page.getByText(/o link acabou de ser enviado/)).toBeVisible();

  const outbox = (await (await page.request.get('/__e2e/outbox')).json()) as Mail[];
  const mail = outbox.filter((m) => m.to === email).at(-1);
  const link = /https?:\/\/\S+redefinir\S+/.exec(mail?.text ?? '')?.[0];
  expect(link).toBeTruthy();

  await page.goto(link ?? '');
  await page.getByLabel(/^Nova senha/).fill('outra-senha-456');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Senha alterada')).toBeVisible();

  // o link não vale uma segunda vez
  const second = await browser.newPage({ storageState: PT_BR });
  await second.goto(link ?? '');
  await second.getByLabel(/^Nova senha/).fill('terceira-senha-789');
  await second.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(second.getByRole('alert').first()).toBeVisible();
  await second.close();

  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('outra-senha-456');
  await page.getByRole('button', { name: 'Entrar na bancada' }).click();
  await expect(page).toHaveURL(/\/app/);
});

test('login recusa senha errada e o formulário valida no cliente', async ({ page }) => {
  const email = uniqueEmail('login');
  await register(page, email);
  await page.context().clearCookies({ name: 'falvi_session' });

  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Entrar na bancada' }).click();
  await expect(page.locator('.field-error.is-visible').first()).toBeVisible();

  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(`${PASSWORD}-errada`);
  await page.getByRole('button', { name: 'Entrar na bancada' }).click();
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
  await expect(page).toHaveURL(/\/entrar/);
});

test('rota protegida manda para o login e a página 404 existe', async ({ page }) => {
  await page.goto('/app/conta');
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await page.goto('/nao-existe');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
