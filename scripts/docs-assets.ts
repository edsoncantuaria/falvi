import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { SCREENS, openScreen, seedAccount, type Screen } from '../e2e/tour.ts';
import { PT_BR } from '../e2e/support.ts';
import { withShowcaseServer } from './showcase-server.ts';

/** Gera as imagens do README (docs/), o GIF da bancada e a imagem de compartilhamento (web/public/og.png). */
const SHOTS = 'docs/screenshots';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const screen = (name: string): Screen => {
  const found = SCREENS.find((s) => s.name === name);
  if (!found) throw new Error(`tela desconhecida: ${name}`);
  return found;
};

async function shoot(page: Page, name: string, file: string, size = DESKTOP): Promise<void> {
  await page.setViewportSize(size);
  await openScreen(page, screen(name));
  await page.screenshot({ path: join(SHOTS, file) });
}

/** A interação-assinatura: a janela 9:16 desliza pelo quadro e a alça leva a entrada para outra palavra. */
async function recordGif(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openScreen(page, screen('bancada'));
  const frames = mkdtempSync(join(tmpdir(), 'falvi-gif-'));
  let count = 0;
  const hold = async (times: number): Promise<void> => {
    for (let i = 0; i < times; i += 1) {
      await page.screenshot({ path: join(frames, `${String((count += 1)).padStart(3, '0')}.png`) });
      await page.waitForTimeout(60);
    }
  };
  try {
    await hold(6);
    for (const position of ['Esquerda', 'Direita', 'Centro']) {
      await page.getByRole('button', { name: position, exact: true }).click();
      await hold(8);
    }
    await page.locator('.fiada.is-active .word').nth(2).click();
    await hold(6);
    await page.getByRole('button', { name: 'Entrar aqui' }).click();
    await hold(12);
    const run = spawnSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      '8',
      '-i',
      join(frames, '%03d.png'),
      '-vf',
      'scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer',
      'docs/assets/preview.gif',
    ]);
    if (run.status !== 0) throw new Error(`ffmpeg não gerou o GIF: ${run.stderr.toString().slice(-300)}`);
  } finally {
    rmSync(frames, { recursive: true, force: true });
  }
}

/** 1280×640 com o nome e um quadro real da bancada. */
async function socialImage(browser: Browser): Promise<void> {
  const shot = readFileSync(join(SHOTS, 'bancada.png')).toString('base64');
  const font = readFileSync(
    'node_modules/@fontsource-variable/red-hat-display/files/red-hat-display-latin-wght-normal.woff2',
  ).toString('base64');
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  await page.setContent(`<style>
    @font-face{font-family:H;src:url(data:font/woff2;base64,${font})}
    body{margin:0;width:1280px;height:640px;overflow:hidden;background:#f3f5f7;color:#14202b;font-family:H;font-weight:700}
    h1{margin:44px 64px 0;font-size:64px;letter-spacing:-.03em}p{margin:4px 64px 28px;font-size:28px;font-weight:400;color:#0b4f6c}
    img{display:block;margin:0 64px;width:1152px;border:1px solid #c9ced3;border-radius:6px}
  </style><h1><svg width="52" height="52" viewBox="0 0 32 32" style="vertical-align:-6px;margin-right:16px"><rect width="32" height="32" rx="4" fill="#0b4f6c"/><rect x="10.375" y="6" width="11.25" height="20" rx="1" fill="#fff"/></svg>Falvi</h1><p>Vídeo longo em Shorts 9:16 que você revisa antes de publicar.</p>
  <img src="data:image/png;base64,${shot}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'web/public/og.png' });
  await page.screenshot({ path: join(SHOTS, 'og.png') });
  await page.close();
}

mkdirSync(SHOTS, { recursive: true });
mkdirSync('docs/assets', { recursive: true });

await withShowcaseServer(8873, async (base) => {
  const browser = await chromium.launch();
  const { context } = await seedAccount(browser, base);
  const page = await context.newPage();
  await shoot(page, 'bancada', 'bancada.png');
  await shoot(page, 'lote', 'lote.png');
  await shoot(page, 'conta', 'conta.png');
  await shoot(page, 'bancada', 'bancada-mobile.png', PHONE);
  const guest = await browser.newPage({ baseURL: base, locale: 'pt-BR', storageState: PT_BR });
  await shoot(guest, 'landing', 'landing.png');
  await recordGif(page);
  await socialImage(browser);
  await browser.close();
});
console.info('Imagens do README geradas em docs/.');
