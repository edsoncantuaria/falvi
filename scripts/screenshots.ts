import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { SCREENS, WIDTHS, openScreen, seedAccount } from '../e2e/tour.ts';

/** Sobe o servidor de e2e (dublês, sem rede externa), percorre as telas nas 4 larguras e grava capturas/<tela>-<largura>.png. */
const PORT = 8792;
const base = `http://localhost:${PORT}`;
const out = join(process.cwd(), 'capturas');
mkdirSync(out, { recursive: true });

const server = spawn('npx', ['tsx', 'e2e/server.ts'], {
  env: { ...process.env, E2E_PORT: String(PORT) },
  stdio: 'ignore',
  detached: true,
});

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('O servidor de capturas não subiu.');
}

try {
  await waitForServer();
  const browser = await chromium.launch();
  const seeded = await seedAccount(browser, base);
  const guest = await browser.newContext({ baseURL: base, locale: 'pt-BR' });
  const screens = [...SCREENS, { name: 'revisao', path: seeded.reviewPath, account: false, ready: '.review-cut' }];
  for (const width of WIDTHS) {
    for (const screen of screens) {
      const page = await (screen.account ? seeded.context : guest).newPage();
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
      await openScreen(page, screen);
      await page.screenshot({ path: join(out, `${screen.name}-${width}.png`), fullPage: !screen.account });
      await page.close();
    }
  }
  await browser.close();
  console.info(`${screens.length * WIDTHS.length} capturas em ${out}`);
} finally {
  if (server.pid) process.kill(-server.pid);
}
