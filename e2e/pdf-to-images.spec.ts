import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages: number) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

/** Width and height from a PNG's header. */
const pngSize = (b: Uint8Array) => {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
};

/** Click a radio drawn as a card; the input itself is visually hidden. */
const pick = (page: Page, name: RegExp | string) =>
  page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name }) })
    .click();

test('saves every page as a png in a zip, drawn on the device', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/pdf-to-images');
  await page.getByTestId('file-input').setInputFiles([pdf('report.pdf', 3)]);
  await expect(page.getByTestId('px-150')).toHaveText('1275 × 1650', { timeout: 15_000 });
  await expect(page.getByText('3 pictures in a ZIP')).toBeVisible();

  await page.getByRole('button', { name: 'Save 3 pictures' }).click();
  await expect(page.getByRole('heading', { name: 'Your pictures are ready' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('report-page-3.png')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download zip' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('report-images.zip');
  const zip = await JSZip.loadAsync(await readFile((await download.path()) ?? ''));
  const names = Object.keys(zip.files);
  expect(names).toEqual(['report-page-1.png', 'report-page-2.png', 'report-page-3.png']);
  for (const name of names) {
    const bytes = (await zip.file(name)?.async('uint8array')) ?? new Uint8Array();
    expect(pngSize(bytes)).toEqual({ width: 1275, height: 1650 });
  }

  // Change the settings brings the options back as they were.
  await page.getByRole('button', { name: 'Change the settings' }).click();
  await expect(page.getByRole('radio', { name: /Standard/ })).toBeChecked();
  expect(outside).toEqual([]);
});

test('one chosen page comes out as a single jpg', async ({ page }) => {
  await page.goto('./#/tools/pdf-to-images');
  await page.getByTestId('file-input').setInputFiles([pdf('notes.pdf', 4)]);
  await expect(page.getByTestId('px-72')).toHaveText('612 × 792', { timeout: 15_000 });
  await pick(page, /JPG/);
  await pick(page, /Screen/);
  await page.getByRole('button', { name: /^Page 2, saved as/ }).click();
  await expect(page.getByRole('textbox', { name: 'Pages to save' })).toHaveValue('2');
  await expect(page.getByText('notes-page-2.jpg')).toBeVisible();

  await page.getByRole('button', { name: 'Save as a picture' }).click();
  await expect(page.getByRole('heading', { name: 'Your picture is ready' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('612 × 792 pixels', { exact: false })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download JPG' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('notes-page-2.jpg');
  const bytes = await readFile((await download.path()) ?? '');
  expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
});

test('a page number past the end is caught before saving', async ({ page }) => {
  await page.goto('./#/tools/pdf-to-images');
  await page.getByTestId('file-input').setInputFiles([pdf('short.pdf', 2)]);
  await expect(page.getByRole('list', { name: 'Pages' })).toBeVisible({ timeout: 15_000 });
  await pick(page, 'Choose pages');
  await page.getByRole('textbox', { name: 'Pages to save' }).fill('1, 5');
  await expect(page.getByText('Page 5 is past the end. This PDF has 2 pages.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Save/ })).toBeDisabled();
});
