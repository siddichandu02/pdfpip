import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { makePdf } from './make-pdf';

test('picks a language from the header and keeps it after a reload', async ({ page }) => {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') elsewhere.push(r.url());
  });

  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('menuitemradio', { name: /Español/ }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: /herramientas de PDF e imagen/ }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'Unir PDF' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Idioma: Español' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('en tu navegador');

  // Searching by the English name still finds the tool.
  await page.getByRole('searchbox', { name: 'Buscar herramientas' }).fill('merge');
  await expect(page.getByRole('heading', { name: 'Unir PDF' })).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test.describe('with a Hindi browser', () => {
  test.use({ locale: 'hi-IN' });

  test('starts in Hindi and names the tool page', async ({ page }) => {
    await page.goto('./#/tools/merge');
    await expect(page.getByRole('heading', { level: 1, name: 'PDF जोड़ें' })).toBeVisible();
    await expect(page).toHaveTitle('PDF जोड़ें | PDFPip');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  });
});

test.describe('with a Spanish browser', () => {
  test.use({ locale: 'es-ES' });

  test('the search sheet and the drop card speak Spanish', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Buscar herramientas' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Buscar herramientas y acciones' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('combobox').fill('passport');
    await expect(sheet.getByRole('option').first()).toContainText('Redimensionar y recortar');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await page.getByTestId('hero-file-input').setInputFiles({
      name: 'notas.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    });
    await expect(page.getByRole('heading', { name: '¿Qué hacemos con esto?' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Elegir otro' })).toBeVisible();
  });

  test('merges two PDFs with every step in Spanish', async ({ page }) => {
    const pdf = (name: string, pages: number) => ({
      name,
      mimeType: 'application/pdf',
      buffer: makePdf(pages, name),
    });
    await page.goto('./#/tools/merge');
    const input = page.getByTestId('file-input');
    await input.setInputFiles([pdf('uno.pdf', 2)]);
    await expect(page.getByRole('button', { name: 'Unir PDF', exact: true })).toBeDisabled();
    await input.setInputFiles([pdf('dos.pdf', 1)]);
    await expect(page.getByRole('button', { name: 'Añadir más PDF' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Archivos elegidos' })).toBeVisible();

    // Take one out and bring it back with the Spanish undo slip.
    await page.getByRole('button', { name: 'Quitar dos.pdf' }).click();
    await expect(page.getByTestId('undo-bar')).toContainText('Quitado: dos.pdf');
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByTestId('file-row')).toHaveCount(2);

    await page.getByRole('button', { name: 'Unir 2 PDF' }).click();
    await expect(page.getByRole('heading', { name: 'Tu PDF está listo' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/2 archivos unidos, 3 páginas y/)).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Descargar PDF' }).click(),
    ]);
    const merged = await PDFDocument.load(await readFile(await download.path()));
    expect(merged.getPageCount()).toBe(3);
  });
});
