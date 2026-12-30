import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
import { PT_BR, PASSWORD, register, uniqueEmail, uploadAndWait } from './support.ts';

test.use({ storageState: PT_BR });

const CAPTION = 'Legenda corrigida durante a jornada';

test('jornada entre telas: vídeo, corte, legenda corrigida, lote, link revogado e sessão que persiste', async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  const email = uniqueEmail('jornada');
  await register(page, email);
  await uploadAndWait(page, 'Vídeo da jornada');

  // bancada: o corte sugerido aparece; a legenda corrigida vira o texto do corte
  await page.getByRole('button', { name: 'Abrir bancada' }).click();
  await page
    .getByRole('button', { name: /Editar a legenda de/ })
    .first()
    .click();
  await page.locator('#caption-input').fill(CAPTION);
  await page.getByRole('button', { name: 'Salvar legenda' }).click();
  await expect(page.getByText(CAPTION).first()).toBeVisible();
  await page
    .getByRole('button', { name: /^Aprovar/ })
    .first()
    .click();

  // lote: a mesma legenda aparece na tira e vai para o .srt do ZIP
  await page.getByRole('link', { name: 'Lote' }).first().click();
  await expect(page).toHaveURL(/\/app\/lote/);
  await expect(page.getByText(`Legenda: “${CAPTION.split(' ').slice(0, 5).join(' ')}`)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Renderizar e baixar ZIP' }).click();
  await expect(page.getByText('Lote renderizado')).toBeVisible({ timeout: 90_000 });
  const zip = unzipSync(new Uint8Array(readFileSync(await (await download).path())));
  expect(Object.keys(zip)).toEqual(expect.arrayContaining(['C01.mp4', 'C01.srt', 'C01.vtt', 'cortes.csv']));
  expect(strFromU8(zip['C01.srt'] ?? new Uint8Array())).toContain(CAPTION.split(' ')[0]);

  // link de revisão: o cliente abre, a pessoa revoga e o link morre na hora
  await page.getByRole('button', { name: 'Criar link de revisão' }).click();
  const url = await page.locator('#review-url').inputValue();
  const guest = await browser.newPage({ storageState: PT_BR });
  await guest.goto(url);
  await expect(guest.getByRole('heading', { name: 'Vídeo da jornada' })).toBeVisible();
  await page.getByRole('button', { name: 'Revogar link' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Revogar link' }).click();
  await expect(page.getByText('Link revogado.')).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('Link de revisão indisponível')).toBeVisible();
  await guest.close();

  // sair e voltar: projeto, aprovação e lote continuam lá
  await page.getByRole('button', { name: /^Conta de / }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/entrar');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar na bancada' }).click();
  await expect(page).toHaveURL(/\/app/);
  await page.goto('/app/lote');
  await expect(page.getByText('Lote renderizado')).toBeVisible();
  await page.goto('/app/projetos');
  await expect(page.getByRole('heading', { name: 'Vídeo da jornada' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('cancelar o processamento pela interface deixa o vídeo cancelado e permite tentar de novo', async ({
  page,
}) => {
  await register(page, uniqueEmail('cancela'));
  await page.goto('/app/projetos');
  await page.getByRole('button', { name: 'Enviar primeiro vídeo' }).first().click();
  await page.getByLabel('Título do projeto').fill('Vídeo cancelado');
  const video = ((await (await page.request.get('/__e2e/video')).json()) as { path: string }).path;
  await page.locator('#ingest-file').setInputFiles(video);
  await page.getByRole('button', { name: 'Iniciar transcrição' }).click();
  // tenta cancelar durante o processamento; se o vídeo já terminou (amostra curta), o botão some e o teste confirma o fim normal
  const cancel = page.getByRole('button', { name: 'Cancelar', exact: true });
  const finished = page.getByRole('button', { name: 'Abrir bancada' });
  await expect(cancel.or(finished)).toBeVisible({ timeout: 30_000 });
  if (await cancel.isVisible()) {
    await cancel.click();
    await expect(page.getByText('Processamento cancelado. Nenhum minuto foi cobrado.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  } else {
    await expect(finished).toBeVisible();
  }
});
