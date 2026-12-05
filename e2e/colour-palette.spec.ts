import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

type Rgb = [number, number, number];
const png = (name: string, color: Rgb, w = 120, h = 80) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});
const RED = png('red.png', [214, 40, 40]);
const TEAL = png('teal.png', [20, 131, 123], 60, 80);

const strip = (page: Page) => page.getByTestId('chip-strip').getByRole('listitem');

async function open(page: Page, files = [RED, TEAL]) {
  await page.goto('./#/tools/palette');
  await page.getByTestId('file-input').setInputFiles(files);
  await expect(page.getByRole('heading', { name: /^The colours of/ })).toBeVisible();
}

test('finds the colours of two photos and saves them as a zip', async ({ page }) => {
  await open(page);
  await expect(strip(page)).toHaveCount(2);
  const hexes = await strip(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-hex')));
  expect(hexes.sort()).toEqual(['#14837b', '#d62828']);
  await expect(page.getByTestId('palette-code')).toContainText('--color-red: #d62828;');

  await page.getByRole('button', { name: 'Save palette' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your palette is saved' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('img', { name: /palette card/ })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download palette' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('red-palette.zip');
  const zip = await JSZip.loadAsync(await readFile((await download.path()) ?? ''));
  expect(Object.keys(zip.files).sort()).toEqual([
    '_palette.scss',
    'palette-card.png',
    'palette.css',
    'palette.json',
    'tailwind.palette.js',
  ]);
  expect(await zip.file('palette.css')?.async('string')).toContain('--color-teal: #14837b;');
  const json = JSON.parse((await zip.file('palette.json')?.async('string')) ?? '[]') as {
    hex: string;
  }[];
  expect(json.map((c) => c.hex).sort()).toEqual(['#14837b', '#d62828']);

  // The card: the photo on top, then a chip per colour.
  const card = await zip.file('palette-card.png')?.async('base64');
  const size = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(
      await fetch(`data:image/png;base64,${b64}`).then((r) => r.blob()),
    );
    return [bmp.width, bmp.height];
  }, card ?? '');
  expect(size[0]).toBe(1600);
  expect(size[1]).toBeGreaterThan(800);
});

test('a click on the photo adds that colour and copies it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await open(page, [RED]);
  await expect(strip(page)).toHaveCount(1);
  await page.getByTestId('palette-stage').click();
  await expect(strip(page)).toHaveCount(2);
  await expect(strip(page).last()).toHaveAttribute('data-hex', '#d62828');
  await expect(page.getByRole('button', { name: 'Remove #D62828' })).toBeVisible();

  await page.getByLabel('Add a colour by its code').fill('#7c5cff');
  await page.getByLabel('Add a colour by its code').press('Enter');
  await expect(strip(page)).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Violet' })).toBeVisible();
});

test('leaves out white when asked', async ({ page }) => {
  await open(page, [png('white.png', [255, 255, 255]), RED]);
  await expect(strip(page)).toHaveCount(2);
  await page.getByText('Leave out white and black').click();
  await expect(strip(page)).toHaveCount(1);
  await expect(strip(page).first()).toHaveAttribute('data-hex', '#d62828');
});
