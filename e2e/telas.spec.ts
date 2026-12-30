import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { SCREENS, WIDTHS, openScreen, seedAccount, type Seeded } from './tour.ts';
import { PT_BR } from './support.ts';

let seeded: Seeded;

test.beforeAll(async ({ browser, baseURL }) => {
  seeded = await seedAccount(browser, baseURL ?? 'http://localhost:8791');
});
test.afterAll(async () => seeded.context.close());

for (const width of WIDTHS) {
  test.describe(`largura ${width}px`, () => {
    for (const screen of SCREENS) {
      test(`${screen.name}: sem rolagem lateral, alvos de toque e acessibilidade`, async ({
        browser,
        baseURL,
      }) => {
        const context = screen.account
          ? seeded.context
          : await browser.newContext({ baseURL, locale: 'pt-BR', storageState: PT_BR });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
        page.on('pageerror', (e) => errors.push(e.message));
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
        await openScreen(page, screen);

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, 'rolagem horizontal').toBeLessThanOrEqual(0);

        const small = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('button, a[href], input, [role=radio], [role=slider]')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              const hidden = r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden';
              const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
              const inert = getComputedStyle(el).pointerEvents === 'none';
              // a palavra ocupa a largura do seu tempo na fala: só a altura é de toque
              const narrow = el.classList.contains('word') ? false : r.width < 43.5;
              return !hidden && !inline && !inert && (r.height < 43.5 || narrow);
            })
            .map((el) => {
              const r = el.getBoundingClientRect();
              return `${el.tagName.toLowerCase()}.${el.className.toString().split(' ')[0]} ${Math.round(r.width)}x${Math.round(r.height)}`;
            }),
        );
        expect([...new Set(small)], 'alvos menores que 44px').toEqual([]);

        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
        expect(errors).toEqual([]);
        await page.close();
        if (!screen.account) await context.close();
      });
    }
  });
}

test('no celular o miolo começa abaixo da barra superior e a fiada ativa fica acima da barra de decisão', async () => {
  const page = await seeded.context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of ['projetos', 'bancada', 'lote', 'conta']) {
    const screen = SCREENS.find((s) => s.name === name);
    if (!screen) throw new Error(`tela desconhecida: ${name}`);
    await openScreen(page, screen);
    await expect(page.locator('.tabbar'), 'barra inferior removida').toHaveCount(0);
    const top = await page.locator('.topo').boundingBox();
    const start = await page.locator('#app-main .app-view').first().boundingBox();
    expect(top && start && start.y >= top.y + top.height - 0.5, `${name}: conteúdo sob a barra`).toBe(true);
    for (const tab of await page.locator('.aba').all())
      expect((await tab.boundingBox())?.height, `${name}: aba baixa`).toBeGreaterThanOrEqual(43.5);
    await expect(page.locator('.abas').getByRole('link', { name: 'Conta' })).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const main = await page.locator('#app-main .app-view').first().boundingBox();
    expect(main && main.y + main.height <= 844.5, `${name}: fim do conteúdo cortado`).toBe(true);
    if (name !== 'bancada') continue;
    const words = await page.locator('.fiada.is-first .fiada-words').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    expect(words && dock && words.y + words.height <= dock.y, 'fiada ativa sob a barra').toBe(true);
  }
  await page.close();
});

test('landing segue a ordem das seções e o modal trava o scroll do fundo', async ({ browser, baseURL }) => {
  const visitor = await browser.newContext({ baseURL, locale: 'pt-BR', storageState: PT_BR });
  const landing = await visitor.newPage();
  await landing.goto('/');
  await expect(landing.locator('main h2')).toHaveText([
    'Folha de decupagem',
    'Como a regra decide.',
    'O que sai de um lote.',
    'Faz e não faz.',
    /Pacotes por minutos/,
    'Perguntas diretas.',
  ]);
  await landing.locator('.folha-linha').nth(2).click();
  await expect(landing.getByText('Saída 9:16 · C03')).toBeVisible();
  await visitor.close();

  const page = await seeded.context.newPage();
  await page.goto('/app/projetos');
  await page.getByRole('button', { name: 'Enviar vídeo' }).click();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await expect(page.getByRole('button', { name: 'Enviar vídeo' })).toBeFocused();
  await page.close();
});

test('revisão pública abre em celular e respeita movimento reduzido', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    storageState: PT_BR,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(seeded.reviewPath);
  await expect(page.getByRole('button', { name: 'Aprovar' }).first()).toBeVisible();
  const animated = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length,
  );
  expect(animated, 'animações infinitas com movimento reduzido').toBe(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
});
