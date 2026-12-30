import { expect, test, type Page } from '@playwright/test';
import { langState } from './support.ts';
import { SCREENS, openScreen, seedAccount } from './tour.ts';

const PHONE = { width: 390, height: 844 };
const PUBLIC = ['/', '/entrar', '/cadastro', '/recuperar', '/pagina-que-nao-existe'];

const overflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const option = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('sem cookie abre em inglês, mesmo com o navegador em português', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Sign in to the bench' })).toBeVisible();
});

test('a troca para pt-BR e es muda a tela e persiste ao recarregar', async ({ page }) => {
  await page.goto('/entrar');

  await option(page, 'PT — Português').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('button', { name: 'Entrar na bancada' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Entrar na bancada' })).toBeVisible();

  await option(page, 'ES — Español').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(option(page, 'ES — Español')).toHaveAttribute('aria-pressed', 'true');
});

test('o seletor cabe em 390 px nas páginas públicas', async ({ page }) => {
  await page.setViewportSize(PHONE);
  for (const name of ['EN — English', 'ES — Español', 'PT — Português']) {
    for (const path of PUBLIC) {
      await page.goto(path);
      await option(page, name).click();
      await expect(option(page, name)).toBeInViewport();
      expect(await overflow(page), `${name} ${path}`).toBeLessThanOrEqual(0);
    }
  }
});

test('as telas do app cabem em 390 px em inglês e em espanhol', async ({ browser, baseURL }) => {
  const seeded = await seedAccount(browser, baseURL ?? '');
  const page = await seeded.context.newPage();
  await page.setViewportSize(PHONE);
  for (const lang of ['en', 'es'] as const) {
    await seeded.context.addCookies(langState(lang).cookies);
    for (const screen of SCREENS.filter((s) => s.account)) {
      await openScreen(page, screen);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      expect(await overflow(page), `${lang} ${screen.name}`).toBeLessThanOrEqual(0);
    }
  }
  await seeded.context.close();
});
