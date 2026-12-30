import { expect, test } from '@playwright/test';
import { PT_BR, register, uniqueEmail, uploadAndWait } from './support.ts';

test.use({ storageState: PT_BR });

test('cadastro, envio, revisão, lote, pagamento e recibo', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await register(page, uniqueEmail('fluxo'));
  await expect(page.getByText('Nenhum vídeo enviado ainda')).toBeVisible();

  await uploadAndWait(page, 'Entrevista de teste');
  await page.getByRole('button', { name: 'Abrir bancada' }).click();
  await expect(page).toHaveURL(/\/app\/bancada/);

  // menu "…" guarda a preferencia Texto original; a decisao fica so no Dock
  await page.getByRole('button', { name: 'Mais ações da partitura' }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: 'Texto original' })).toBeVisible();
  await page.keyboard.press('Escape');

  // aprova o corte que a bancada abriu e confere o contador de aprovados
  await page
    .getByRole('button', { name: /^Aprovar/ })
    .first()
    .click();
  await expect(page.getByText(/1 de \d+ aprovados/)).toBeVisible();

  // a barra unica leva ao lote com CTA visivel; o aviso de pendente vira toast
  await page
    .getByRole('link', { name: /Ver lote/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/lote/);
  await expect(page.getByRole('heading', { name: 'Folha de cortes' })).toBeVisible();
  await expect(page.getByText(/ainda espera revisão/)).toBeVisible();

  // Ajustes de exportacao vivem no drawer, nao na lateral
  await page.getByRole('button', { name: 'Ajustes de exportação' }).click();
  await expect(page.getByRole('dialog', { name: 'Ajustes de exportação' })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar ajustes' }).click();
  await expect(page.getByRole('dialog', { name: 'Ajustes de exportação' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Renderizar e baixar ZIP' }).click();
  await expect(page.getByText('Lote renderizado')).toBeVisible({ timeout: 90_000 });

  // compra de minutos: o pagamento só vale quando o aviso assinado do provedor chega
  await page.goto('/app/conta');
  const notice = page.getByRole('dialog', { name: 'Pagamento de demonstração' });
  await page.locator('.pay-total button[type=submit]').click();
  await expect(notice).toContainText('4242 4242 4242 4242');
  await expect(notice).toContainText('4000 0000 0000 0002');
  await notice.getByRole('button', { name: 'Cancelar' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/conta$/);
  await expect(page.getByText(/REC-/)).toHaveCount(0);

  await page.locator('.pay-total button[type=submit]').click();
  await notice.getByRole('button', { name: 'Continuar para o pagamento' }).click();
  await expect(page).toHaveURL(/pagamento=/);
  const id = new URL(page.url()).searchParams.get('pagamento') ?? '';
  const paid = await page.request.post(`/__e2e/pay/${id}`);
  expect(((await paid.json()) as { status: number }).status).toBe(200);
  await expect(page.getByRole('dialog', { name: 'Recibo de pagamento' })).toBeVisible({ timeout: 15_000 });
  await page.locator('.modal-actions').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText(/REC-/).first()).toBeVisible();

  expect(errors).toEqual([]);
});
