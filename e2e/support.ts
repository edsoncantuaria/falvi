import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'senha-forte-123';

/** Cookie do idioma salvo. Os testes das telas em português partem dele; sem ele o app abre em inglês. */
export const langState = (value: 'en' | 'pt-BR' | 'es') => ({
  cookies: [
    {
      name: 'falvi_lang',
      value,
      domain: 'localhost',
      path: '/',
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: 'Lax' as const,
    },
  ],
  origins: [],
});
export const PT_BR = langState('pt-BR');
export const uniqueEmail = (tag: string): string => `${tag}-${Date.now()}@exemplo.test`;

export async function register(page: Page, email: string, name = 'Estúdio Maré'): Promise<void> {
  await page.goto('/cadastro');
  await page.getByLabel('Nome ou estúdio').fill(name);
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel(/^Senha/).fill(PASSWORD);
  await page.getByRole('button', { name: 'Abrir bancada' }).click();
  await expect(page).toHaveURL(/\/app/);
}

export async function sampleVideoPath(page: Page): Promise<string> {
  const res = await page.request.get('/__e2e/video');
  return ((await res.json()) as { path: string }).path;
}

/** Envia o vídeo de amostra pela interface e espera a análise terminar. */
export async function uploadAndWait(page: Page, title: string): Promise<void> {
  await page.goto('/app/projetos');
  await page
    .getByRole('button', { name: /Enviar vídeo|Enviar primeiro vídeo/ })
    .first()
    .click();
  await page.getByLabel('Título do projeto').fill(title);
  await page.locator('#ingest-file').setInputFiles(await sampleVideoPath(page));
  await page.getByRole('button', { name: 'Iniciar transcrição' }).click();
  await expect(page.getByRole('button', { name: 'Abrir bancada' })).toBeVisible({ timeout: 60_000 });
}
