import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { makePng } from '../src/test/make-image';
import { makePdf } from './make-pdf';

/** A real 200 x 120 JPEG, drawn on a canvas in the browser. */
async function canvasJpeg(page: Page): Promise<Uint8Array> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 200;
    c.height = 120;
    const g = c.getContext('2d');
    if (!g) return '';
    g.fillStyle = '#4cc9f0';
    g.fillRect(0, 0, 200, 120);
    g.fillStyle = '#ff6b8b';
    g.fillRect(40, 30, 80, 60);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1] ?? '';
  });
  return Uint8Array.from(Buffer.from(b64, 'base64'));
}

/** Page 1: photo + tiny icon. Page 2: a png. Page 3: the same photo again. */
async function tripPdf(jpeg: Uint8Array) {
  const doc = await PDFDocument.create();
  const photo = await doc.embedJpg(jpeg);
  const chart = await doc.embedPng(makePng(90, 60, [124, 92, 255]));
  const icon = await doc.embedPng(makePng(10, 10, [255, 200, 87]));
  const [p1, p2, p3] = [doc.addPage(), doc.addPage(), doc.addPage()];
  p1?.drawImage(photo, { x: 50, y: 400, width: 200, height: 120 });
  p1?.drawImage(icon, { x: 20, y: 20, width: 10, height: 10 });
  p2?.drawImage(chart, { x: 50, y: 400, width: 180, height: 120 });
  p3?.drawImage(photo, { x: 50, y: 100, width: 100, height: 60 });
  return {
    name: 'trip.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  };
}

const pngSize = (b: Uint8Array) => {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
};

const tiles = (page: Page) => page.getByRole('list', { name: 'Pictures' }).getByRole('listitem');

test('pulls the photo out as it was stored and the chart as a png', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/extract-images');
  const jpeg = await canvasJpeg(page);
  await page.getByTestId('file-input').setInputFiles([await tripPdf(jpeg)]);
  await expect(page.getByText(/Found 3 pictures on 3 pages/)).toBeVisible({ timeout: 15_000 });
  // The tiny icon is hidden by default.
  await expect(tiles(page)).toHaveCount(2);
  await expect(
    page.getByRole('button', { name: /JPG picture, 200 by 120 pixels, on pages 1, 3/ }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Save 2 pictures' }).click();
  await expect(page.getByRole('heading', { name: 'Your pictures are out' })).toBeVisible({
    timeout: 30_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download zip' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('trip-pictures.zip');
  const zip = await JSZip.loadAsync(await readFile((await download.path()) ?? ''));
  expect(Object.keys(zip.files)).toEqual(['trip-page-1-1.jpg', 'trip-page-2-1.png']);
  const photo = (await zip.file('trip-page-1-1.jpg')?.async('uint8array')) ?? new Uint8Array();
  expect(Buffer.from(photo).equals(Buffer.from(jpeg))).toBe(true);
  const chart = (await zip.file('trip-page-2-1.png')?.async('uint8array')) ?? new Uint8Array();
  expect(pngSize(chart)).toEqual({ width: 90, height: 60 });
  expect(outside).toEqual([]);
});

test('tap to leave pictures out, show tiny ones, save just one', async ({ page }) => {
  await page.goto('./#/tools/extract-images');
  const jpeg = await canvasJpeg(page);
  await page.getByTestId('file-input').setInputFiles([await tripPdf(jpeg)]);
  await expect(tiles(page)).toHaveCount(2, { timeout: 15_000 });

  await page.getByRole('switch', { name: 'Skip tiny pictures' }).click();
  await expect(tiles(page)).toHaveCount(3);
  await page.getByRole('button', { name: /^PNG picture, 10 by 10/ }).click();
  await page.getByRole('button', { name: /^JPG picture/ }).click();
  await expect(page.getByRole('button', { name: /left out$/ })).toHaveCount(2);

  await page.getByRole('button', { name: 'Save the picture' }).click();
  await expect(page.getByRole('heading', { name: 'Your picture is out' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('90 × 60 pixels', { exact: false })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download picture' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('trip-page-2-1.png');

  // Picking again keeps what was left out.
  await page.getByRole('button', { name: 'Pick other pictures' }).click();
  await expect(page.getByRole('button', { name: /left out$/ })).toHaveCount(2);
});

test('a pdf with no pictures says so and points to pdf to images', async ({ page }) => {
  await page.goto('./#/tools/extract-images');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      { name: 'text.pdf', mimeType: 'application/pdf', buffer: makePdf(2, 'text.pdf') },
    ]);
  await expect(page.getByRole('heading', { name: 'No pictures in this PDF' })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('link', { name: 'PDF to images' }).click();
  await expect(page).toHaveURL(/#\/tools\/pdf-to-images/);
});
