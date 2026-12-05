import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { expect, test, type Page } from '@playwright/test';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

type Rgb = [number, number, number];
const png = (name: string, w: number, h: number, color: Rgb) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});

/** Click a radio drawn as a swatch; the input itself is visually hidden. */
async function pick(page: Page, name: string) {
  const card = page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) });
  await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await card.click();
}

async function saveZip(page: Page) {
  await page.getByRole('button', { name: 'Save icons' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your icons are ready' })).toBeVisible({
    timeout: 20_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download zip' }).click(),
  ]);
  const zip = await JSZip.loadAsync(await readFile((await download.path()) ?? ''));
  return { name: download.suggestedFilename(), zip };
}

/** Size of a PNG in the zip, and the colour at shares of its size. */
async function pixels(page: Page, zip: JSZip, file: string, at: [number, number][]) {
  const b64 = (await zip.file(file)?.async('base64')) ?? '';
  return page.evaluate(
    async ([b64, points]) => {
      const blob = await fetch(`data:image/png;base64,${b64}`).then((r) => r.blob());
      const bmp = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.drawImage(bmp, 0, 0);
      return {
        width: bmp.width,
        height: bmp.height,
        colors: points.map(([x, y]) => [
          ...ctx.getImageData(Math.floor(x * bmp.width), Math.floor(y * bmp.height), 1, 1).data,
        ]),
      };
    },
    [b64, at] as const,
  );
}

test('makes every icon size, the ico, manifest and tags', async ({ page }) => {
  await page.goto('./#/tools/favicon');
  await page
    .getByTestId('file-input')
    .setInputFiles([png('Moon Logo.png', 600, 300, [220, 30, 40])]);
  await expect(page.getByRole('heading', { name: 'Your icons' })).toBeVisible();
  await expect(page.getByTestId('tab-preview')).toContainText('Moon');
  await page.getByLabel('Site name').fill('Moon Bakery');

  const { name, zip } = await saveZip(page);
  expect(name).toBe('moon-logo-icons.zip');
  expect(Object.keys(zip.files).sort()).toEqual([
    'android-chrome-192x192.png',
    'android-chrome-512x512.png',
    'apple-touch-icon.png',
    'favicon-16x16.png',
    'favicon-32x32.png',
    'favicon-tags.html',
    'favicon.ico',
    'maskable-icon-512x512.png',
    'site.webmanifest',
  ]);
  await expect(page.getByTestId('icon-tags')).toContainText('rel="manifest"');

  // The ico holds 16, 32 and 48 as PNG pictures.
  const ico = new Uint8Array((await zip.file('favicon.ico')?.async('uint8array')) ?? []);
  expect([ico[2], ico[4]]).toEqual([1, 3]);
  expect([ico[6], ico[22], ico[38]]).toEqual([16, 32, 48]);
  const firstAt = new DataView(ico.buffer).getUint32(18, true);
  expect([...ico.slice(firstAt + 1, firstAt + 4)]).toEqual([0x50, 0x4e, 0x47]);

  // A wide picture sits in the middle with see-through above it...
  const big = await pixels(page, zip, 'android-chrome-512x512.png', [
    [0.5, 0.5],
    [0.5, 0.05],
  ]);
  expect([big.width, big.height]).toEqual([512, 512]);
  expect(big.colors[0]?.slice(0, 3)).toEqual([220, 30, 40]);
  expect(big.colors[1]?.[3]).toBe(0);
  // ...but the Apple icon is filled white, and the maskable one keeps to its safe zone.
  const apple = await pixels(page, zip, 'apple-touch-icon.png', [[0.02, 0.02]]);
  expect(apple.width).toBe(180);
  expect(apple.colors[0]).toEqual([255, 255, 255, 255]);
  const mask = await pixels(page, zip, 'maskable-icon-512x512.png', [
    [0.05, 0.5],
    [0.5, 0.5],
  ]);
  expect(mask.colors[0]).toEqual([255, 255, 255, 255]);
  expect(mask.colors[1]?.slice(0, 3)).toEqual([220, 30, 40]);
  expect((await pixels(page, zip, 'favicon-16x16.png', [])).width).toBe(16);

  const manifest = JSON.parse((await zip.file('site.webmanifest')?.async('string')) ?? '{}');
  expect(manifest).toMatchObject({ name: 'Moon Bakery', short_name: 'Moon Bakery' });
  expect(manifest.icons).toHaveLength(3);
});

test('a filled round icon with a coloured background', async ({ page }) => {
  await page.goto('./#/tools/favicon');
  await page.getByTestId('file-input').setInputFiles([png('logo.png', 300, 600, [20, 131, 123])]);
  await expect(page.getByRole('heading', { name: 'Your icons' })).toBeVisible();
  await pick(page, 'Fill the square');
  await pick(page, 'Violet');
  const corners = page.getByRole('slider', { name: 'Corners' });
  await corners.focus();
  await corners.press('End');
  const { zip } = await saveZip(page);
  const big = await pixels(page, zip, 'android-chrome-512x512.png', [
    [0.01, 0.01],
    [0.5, 0.03],
    [0.5, 0.5],
  ]);
  // A circle: the corner is cut away, the padding is violet, the middle is the picture.
  expect(big.colors[0]?.[3]).toBe(0);
  expect(big.colors[1]?.slice(0, 3)).toEqual([124, 92, 255]);
  expect(big.colors[2]?.slice(0, 3)).toEqual([20, 131, 123]);
  // Apple icons stay square and filled with the picked background.
  const apple = await pixels(page, zip, 'apple-touch-icon.png', [[0.01, 0.01]]);
  expect(apple.colors[0]?.[3]).toBe(255);
  const manifest = JSON.parse((await zip.file('site.webmanifest')?.async('string')) ?? '{}');
  expect(manifest.background_color).toBe('#7c5cff');
});
