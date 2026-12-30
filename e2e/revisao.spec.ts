import { expect, test } from '@playwright/test';
import { PT_BR, register, uniqueEmail, uploadAndWait } from './support.ts';

test.use({ storageState: PT_BR });

test('link de revisão público aprova um corte sem conta', async ({ page, browser }) => {
  await register(page, uniqueEmail('rev'));
  await uploadAndWait(page, 'Episódio para o cliente');
  await page.getByRole('button', { name: 'Abrir bancada' }).click();
  await page
    .getByRole('button', { name: /^Aprovar/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Aprovado/ }).first()).toBeVisible();

  await page.goto('/app/lote');
  await page.getByRole('button', { name: 'Criar link de revisão' }).click();
  const url = await page.locator('#review-url').inputValue();
  expect(url).toContain('/revisao/');

  const guest = await browser.newPage({ storageState: PT_BR });
  await guest.goto(url);
  await expect(guest.getByRole('heading', { name: 'Episódio para o cliente' })).toBeVisible();
  await guest.getByRole('button', { name: 'Recusar' }).first().click();
  await expect(guest.getByText('descartado').first()).toBeVisible();
  await guest.close();
});

test('link de revisão inexistente mostra o erro claro', async ({ page }) => {
  await page.goto('/revisao/token-que-nao-existe');
  await expect(page.getByText('Link de revisão indisponível')).toBeVisible();
});
