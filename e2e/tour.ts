import type { Browser, BrowserContext, Page } from '@playwright/test';
import { PT_BR, register, uniqueEmail, uploadAndWait } from './support.ts';

export const WIDTHS = [390, 768, 1366, 1440] as const;

export interface Screen {
  name: string;
  path: string;
  /** Precisa de conta com projeto, cortes aprovados e lote renderizado. */
  account: boolean;
  /** Elemento que só existe quando a tela terminou de carregar. */
  ready: string;
}

export const SCREENS: Screen[] = [
  { name: 'landing', path: '/', account: false, ready: '.proof' },
  { name: 'entrar', path: '/entrar', account: false, ready: 'form' },
  { name: 'cadastro', path: '/cadastro', account: false, ready: 'form' },
  { name: 'recuperar', path: '/recuperar', account: false, ready: 'form' },
  { name: '404', path: '/pagina-que-nao-existe', account: false, ready: 'h1' },
  { name: 'projetos', path: '/app/projetos', account: true, ready: '.reel-title' },
  { name: 'bancada', path: '/app/bancada', account: true, ready: '.fiada' },
  { name: 'lote', path: '/app/lote', account: true, ready: '.strips' },
  { name: 'conta', path: '/app/conta', account: true, ready: '.ledger' },
];

export interface Seeded {
  context: BrowserContext;
  reviewPath: string;
}

async function approveFirstCuts(page: Page): Promise<void> {
  await page.goto('/app/projetos');
  await page.getByRole('button', { name: 'Abrir bancada' }).click();
  for (let i = 0; i < 2; i += 1) {
    await page.locator('.cut-tab').nth(i).click();
    await page
      .getByRole('button', { name: /^Aprovar/ })
      .first()
      .click();
  }
}

/** Conta nova com um vídeo analisado, dois cortes aprovados, lote renderizado, uma compra paga e um link de revisão. */
export async function seedAccount(browser: Browser, baseURL: string): Promise<Seeded> {
  const context = await browser.newContext({
    baseURL,
    locale: 'pt-BR',
    storageState: PT_BR,
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await register(page, uniqueEmail('tour'));
  await uploadAndWait(page, 'Entrevista Estúdio 04 · demonstração');
  await approveFirstCuts(page);

  await page.goto('/app/lote');
  await page.getByRole('button', { name: 'Renderizar e baixar ZIP' }).click();
  await page.getByText('Lote renderizado').waitFor({ timeout: 90_000 });
  await page.getByRole('button', { name: 'Criar link de revisão' }).click();
  const url = await page.locator('#review-url').inputValue();

  await page.goto('/app/conta');
  await page.locator('.pay-total button[type=submit]').click();
  await page.getByRole('button', { name: 'Continuar para o pagamento' }).click();
  await page.waitForURL(/pagamento=/);
  const id = new URL(page.url()).searchParams.get('pagamento') ?? '';
  await page.request.post(`/__e2e/pay/${id}`);
  await page.getByRole('dialog', { name: 'Recibo de pagamento' }).waitFor();
  await page.close();
  return { context, reviewPath: new URL(url).pathname };
}

export async function openScreen(page: Page, screen: Screen): Promise<void> {
  await page.goto(screen.path);
  await page.locator(screen.ready).first().waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    // o vídeo terminou de ir ao instante certo e nenhuma transição está pela metade
    for (const video of document.querySelectorAll('video'))
      while (video.readyState < 2 || video.seeking) await new Promise((r) => setTimeout(r, 100));
    await Promise.allSettled(document.getAnimations().map((a) => a.finished));
  });
}
