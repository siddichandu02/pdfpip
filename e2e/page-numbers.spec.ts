import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, type PDFObject } from 'pdf-lib';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages: number) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

/** Every content stream of a page as text, inflated when needed. */
function pageText(doc: PDFDocument, index: number) {
  const contents = doc.getPage(index).node.Contents();
  const parts: PDFObject[] =
    contents instanceof PDFArray ? contents.asArray() : contents ? [contents] : [];
  return parts
    .map((ref) => {
      const stream = doc.context.lookup(ref);
      if (!(stream instanceof PDFRawStream)) return '';
      const raw = Buffer.from(stream.contents);
      const flate = String(stream.dict.get(PDFName.of('Filter')) ?? '').includes('Flate');
      return (flate ? inflateSync(raw) : raw).toString('latin1');
    })
    .join('\n');
}

/** The page numbers written on each page (hex strings from the added font). */
async function numbersIn(file: Buffer) {
  const doc = await PDFDocument.load(file);
  return doc
    .getPages()
    .map((_, i) =>
      [...pageText(doc, i).matchAll(/<([0-9A-Fa-f]+)> Tj/g)]
        .map((m) => (m[1] ?? '').replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))))
        .join(' '),
    );
}

/** Click a radio drawn as a card; the input itself is visually hidden. */
const pick = (page: Page, name: string) =>
  page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })
    .click();

test('numbers pages on the device with the chosen style, start and cover', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/page-numbers');
  await page.getByTestId('file-input').setInputFiles([pdf('thesis.pdf', 4)]);
  await expect(page.getByText('4 pages, numbered 1 to 4.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('preview-label')).toHaveText('1');

  await pick(page, 'Page 1 of 4');
  await page.getByRole('switch', { name: 'Leave the first page clean' }).click();
  await page.getByRole('spinbutton', { name: 'Start at' }).fill('5');
  await pick(page, 'Top right');
  await expect(page.getByText('No number on this page')).toBeVisible();
  await page.getByRole('button', { name: 'Page 2, shows Page 5 of 7' }).click();
  await expect(page.getByTestId('preview-label')).toHaveText('Page 5 of 7');
  await expect(page.getByTestId('preview-label')).toHaveAttribute('data-position', 'top-right');

  await page.getByRole('button', { name: 'Add page numbers' }).click();
  await expect(page.getByRole('heading', { name: 'Your pages are numbered' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText('4 pages, numbered Page 5 of 7 to Page 7 of 7')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('thesis-numbered.pdf');
  const saved = await readFile((await download.path()) ?? '');
  expect(await numbersIn(saved)).toEqual(['', 'Page 5 of 7', 'Page 6 of 7', 'Page 7 of 7']);

  // Change the numbers keeps the settings.
  await page.getByRole('button', { name: 'Change the numbers' }).click();
  await expect(page.getByRole('switch', { name: 'Leave the first page clean' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  expect(outside).toEqual([]);
});

test('roman numbers with the keyboard only', async ({ page }) => {
  await page.goto('./#/tools/page-numbers');
  await page.getByTestId('file-input').setInputFiles([pdf('notes.pdf', 3)]);
  await expect(page.getByTestId('preview-label')).toHaveText('1', { timeout: 15_000 });
  await page.getByRole('radio', { name: '1', exact: true }).focus();
  // Arrow keys move through the style cards: 1, Page 1, 1 of 3, Page 1 of 3, i.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'i', exact: true })).toBeChecked();
  await expect(page.getByTestId('preview-label')).toHaveText('i');
  await page.getByRole('button', { name: 'Add page numbers' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your pages are numbered' })).toBeVisible({
    timeout: 20_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  const saved = await readFile((await download.path()) ?? '');
  expect(await numbersIn(saved)).toEqual(['i', 'ii', 'iii']);
});

test.describe('with a Spanish browser', () => {
  test.use({ locale: 'es-ES' });

  test('stamps the numbers in Spanish words', async ({ page }) => {
    await page.goto('./#/tools/page-numbers');
    await page.getByTestId('file-input').setInputFiles([pdf('tesis.pdf', 3)]);
    await expect(page.getByText('3 páginas, numeradas del 1 al 3.')).toBeVisible({
      timeout: 15_000,
    });
    await pick(page, 'Página 1 de 3');
    await expect(page.getByTestId('preview-label')).toHaveText('Página 1 de 3');
    await page.getByRole('button', { name: 'Añadir números de página' }).click();
    await expect(page.getByRole('heading', { name: 'Tus páginas están numeradas' })).toBeVisible({
      timeout: 20_000,
    });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Descargar PDF' }).click(),
    ]);
    const saved = await readFile((await download.path()) ?? '');
    expect(await numbersIn(saved)).toEqual(['Página 1 de 3', 'Página 2 de 3', 'Página 3 de 3']);
  });
});
