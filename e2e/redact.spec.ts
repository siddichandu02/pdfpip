import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages: number, label: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, label),
});

async function open(page: Page, pages = 3) {
  await page.goto('./#/tools/redact');
  await page.getByTestId('file-input').setInputFiles([pdf('lease.pdf', pages, 'Secret')]);
  const sheet = page.getByTestId('redact-page');
  await expect(sheet.getByRole('img', { name: 'Page 1' })).toBeVisible({ timeout: 15_000 });
  return sheet;
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Redact for good' }).click();
  await expect(page.getByRole('heading', { name: 'Your redacted PDF is ready' })).toBeVisible({
    timeout: 30_000,
  });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  const bytes = await readFile((await file.path()) ?? '');
  return { name: file.suggestedFilename(), bytes, doc: await PDFDocument.load(bytes) };
}

/** Every stream in the file that is not a picture, decoded. */
const texts = (doc: PDFDocument) =>
  doc.context
    .enumerateIndirectObjects()
    .flatMap(([, o]) =>
      o instanceof PDFRawStream && o.dict.lookup(PDFName.of('Subtype')) !== PDFName.of('Image')
        ? [Buffer.from(decodePDFRawStream(o).decode()).toString('latin1')]
        : [],
    )
    .join('\n');

/** How bright the first page is at a spot (0 black, 255 white), drawn by the app itself. */
async function brightness(page: Page, bytes: Buffer, x: number, y: number) {
  await page.goto('./#/tools/pdf-to-images');
  await page
    .getByTestId('file-input')
    .setInputFiles([{ name: 'out.pdf', mimeType: 'application/pdf', buffer: bytes }]);
  await page.getByRole('button', { name: /Save/ }).last().click();
  const link = page.getByRole('link', { name: /Download/ });
  await expect(link).toBeVisible({ timeout: 30_000 });
  return link.evaluate(
    async (a, spot) => {
      const blob = await (await fetch((a as HTMLAnchorElement).href)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(spot.x * bitmap.width, spot.y * bitmap.height, 1, 1).data[0];
    },
    { x, y },
  );
}

test('a drawn box deletes what is under it and leaves other pages alone', async ({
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

  const sheet = await open(page);
  // The page is taller than the window: bring its top just under the header.
  await sheet.evaluate((el) =>
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 140,
      behavior: 'instant',
    }),
  );
  const at = await sheet.boundingBox();
  if (!at) throw new Error('no page');
  // The words sit at 72,700 of 612 x 792, so about 0.08 to 0.14 from the top.
  await page.mouse.move(at.x + at.width * 0.1, at.y + at.height * 0.06);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width * 0.5, at.y + at.height * 0.1, { steps: 4 });
  await page.mouse.move(at.x + at.width * 0.6, at.y + at.height * 0.15, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Black box 1 on page 1' })).toBeVisible();
  await expect(page.getByTestId('redact-summary')).toContainText('1 box on 1 page');

  const out = await save(page);
  expect(out.name).toBe('lease-redacted.pdf');
  expect(out.doc.getPageCount()).toBe(3);
  const left = texts(out.doc);
  expect(left).not.toContain('Secret 1');
  expect(left).toContain('Secret 2');
  expect(left).toContain('Secret 3');
  expect(outside).toEqual([]);

  const one = await PDFDocument.create();
  const [first] = await one.copyPages(out.doc, [0]);
  if (first) one.addPage(first);
  const bytes = Buffer.from(await one.save());
  expect(await brightness(page, bytes, 0.3, 0.1)).toBeLessThan(12);
});

test('finds a word on every page and covers all of it', async ({ page }) => {
  await open(page);
  await page.getByLabel('Cover a word everywhere').fill('secret');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('find-result')).toContainText('3 places on 3 pages');
  // The box reaches past both ends of the word (72 to about 176 of 612 points).
  const sheet = await page.getByTestId('redact-page').boundingBox();
  const box = await page.getByRole('button', { name: 'Black box 1 on page 1' }).boundingBox();
  const start = ((box?.x ?? 0) - (sheet?.x ?? 0)) / (sheet?.width ?? 1);
  expect(start).toBeLessThan(72 / 612);
  expect(start + (box?.width ?? 0) / (sheet?.width ?? 1)).toBeGreaterThan(177 / 612);
  const out = await save(page);
  expect(texts(out.doc)).not.toContain('Secret');
});

test('the keyboard can do all of it', async ({ page }) => {
  await open(page, 2);
  await page.getByRole('button', { name: 'Add a box' }).focus();
  await page.keyboard.press('Enter');
  const box = page.getByRole('button', { name: 'Black box 1 on page 1' });
  await expect(box).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Delete');
  await expect(box).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(box).toBeVisible();
  await expect(page.getByRole('button', { name: 'On every page' })).toBeDisabled();
  await box.focus();
  await page.getByRole('button', { name: 'On every page' }).click();
  await expect(page.getByTestId('redact-summary')).toContainText('2 boxes on 2 pages');
});

test('a locked PDF says so', async ({ page }) => {
  await page.goto('./#/tools/redact');
  await page.getByTestId('file-input').setInputFiles([
    {
      name: 'locked.pdf',
      mimeType: 'application/pdf',
      buffer: makePdf(1, 'x', { locked: true }),
    },
  ]);
  await expect(page.getByRole('heading', { name: 'This PDF has a password' })).toBeVisible({
    timeout: 15_000,
  });
});
