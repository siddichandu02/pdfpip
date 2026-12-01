import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, type PDFObject } from 'pdf-lib';
import { makePng } from '../src/test/make-image';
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

/** Hex strings drawn with Tj on each page, decoded. */
const drawn = (text: string) =>
  [...text.matchAll(/<([0-9A-Fa-f]+)> Tj/g)].map((m) =>
    (m[1] ?? '').replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))),
  );

async function saveResult(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  return {
    name: download.suggestedFilename(),
    bytes: await readFile((await download.path()) ?? ''),
  };
}

/** Click a radio drawn as a card; the input itself is visually hidden. */
const pick = (page: Page, name: string) =>
  page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })
    .click();

test('tiles a see-through word over every page on the device', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/watermark');
  await page.getByTestId('file-input').setInputFiles([pdf('deal.pdf', 3)]);
  await expect(page.getByText('All 3 pages get the same watermark.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId('mark-layer').locator('text')).toHaveText('CONFIDENTIAL');

  await page.getByRole('textbox', { name: 'Words' }).fill('DRAFT 2');
  await pick(page, 'Blue');
  await pick(page, 'Tiled across');
  await page.getByRole('button', { name: 'Flat' }).click();
  await expect(page.getByRole('slider', { name: 'Angle' })).toHaveAttribute('aria-valuenow', '0');
  const tiles = Number(await page.getByTestId('mark-layer').getAttribute('data-count'));
  expect(tiles).toBeGreaterThan(4);

  await page.getByRole('button', { name: 'Add watermark' }).click();
  await expect(page.getByRole('heading', { name: 'Your watermark is on' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(`3 pages, ${tiles} marks on each`)).toBeVisible();
  const saved = await saveResult(page);
  expect(saved.name).toBe('deal-watermarked.pdf');
  const doc = await PDFDocument.load(saved.bytes);
  for (const i of [0, 1, 2]) {
    const words = drawn(pageText(doc, i)).filter((w) => w === 'DRAFT 2');
    // The preview showed exactly what was saved.
    expect(words).toHaveLength(tiles);
  }

  // Change the watermark keeps the settings.
  await page.getByRole('button', { name: 'Change the watermark' }).click();
  await expect(page.getByRole('textbox', { name: 'Words' })).toHaveValue('DRAFT 2');
  expect(outside).toEqual([]);
});

test('stamps a picture with the keyboard', async ({ page }) => {
  await page.goto('./#/tools/watermark');
  await page.getByTestId('file-input').setInputFiles([pdf('notes.pdf', 2)]);
  await expect(page.getByTestId('mark-preview')).toBeVisible({ timeout: 15_000 });

  await page.getByRole('radio', { name: 'Picture' }).check();
  await expect(page.getByRole('button', { name: 'Add watermark' })).toBeDisabled();
  await page.getByTestId('mark-picture-input').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(makePng(40, 20, [124, 92, 255])),
  });
  await expect(page.getByText('logo.png')).toBeVisible();
  await expect(page.getByTestId('mark-layer').locator('image')).toHaveCount(1);

  const dial = page.getByRole('slider', { name: 'Angle' });
  await dial.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(dial).toHaveAttribute('aria-valuenow', '-75');

  await page.getByRole('button', { name: 'Add watermark' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your watermark is on' })).toBeVisible({
    timeout: 20_000,
  });
  const saved = await saveResult(page);
  const doc = await PDFDocument.load(saved.bytes);
  for (const i of [0, 1]) expect(pageText(doc, i)).toMatch(/\/Image-?\d+ Do/);
});

test('turns the button off for letters the PDF font cannot write', async ({ page }) => {
  await page.goto('./#/tools/watermark');
  await page.getByTestId('file-input').setInputFiles([pdf('a.pdf', 1)]);
  await expect(page.getByText('Your one page gets the watermark.')).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('textbox', { name: 'Words' }).fill('Черновик');
  await expect(page.getByRole('button', { name: 'Add watermark' })).toBeDisabled();
  await expect(page.getByText(/built-in font can.t write/)).toBeVisible();
});
