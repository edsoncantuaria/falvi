import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { SCREENS, WIDTHS, openScreen, seedAccount } from '../e2e/tour.ts';
import { withShowcaseServer } from './showcase-server.ts';

/** Percorre as telas nas 4 larguras e grava capturas/<tela>-<largura>.png, subindo o próprio servidor. */
const out = join(process.cwd(), 'capturas');
mkdirSync(out, { recursive: true });

await withShowcaseServer(8872, async (base) => {
  const browser = await chromium.launch();
  const seeded = await seedAccount(browser, base);
  const guest = await browser.newContext({ baseURL: base, locale: 'pt-BR' });
  const screens = [
    ...SCREENS,
    { name: 'revisao', path: seeded.reviewPath, account: false, ready: '.review-cut' },
  ];
  for (const width of WIDTHS) {
    for (const screen of screens) {
      const page = await (screen.account ? seeded.context : guest).newPage();
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
      await openScreen(page, screen);
      if (screen.name === 'landing') await page.getByRole('button', { name: 'Lote', exact: true }).click();
      await page.screenshot({ path: join(out, `${screen.name}-${width}.png`), fullPage: !screen.account });
      await page.close();
    }
  }
  await browser.close();
  console.info(`${screens.length * WIDTHS.length} capturas em ${out}`);
});
