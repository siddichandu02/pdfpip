import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

type Rgb = [number, number, number];
const RED: Rgb = [220, 30, 40];
const BLUE: Rgb = [30, 60, 220];
const png = (name: string, w: number, h: number, color: Rgb) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});

/** Click a radio drawn as a card; the input itself is visually hidden. */
async function pick(page: Page, name: string) {
  const card = page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) });
  // Clear of the board that stays in view on phones.
  await card.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await card.click();
}

async function middle(el: Locator) {
  const b = await el.boundingBox();
  if (!b) throw new Error('not on screen');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

/** Save the collage and read pixels at shares of its size. */
async function saved(page: Page, at: [number, number][]) {
  await page.getByRole('button', { name: 'Make the collage' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your collage is ready' })).toBeVisible({
    timeout: 20_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download collage' }).click(),
  ]);
  const bytes = await readFile((await download.path()) ?? '');
  const read = await page.evaluate(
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
    [bytes.toString('base64'), at] as const,
  );
  return { name: download.suggestedFilename(), ...read };
}

async function twoPhotos(page: Page) {
  await page.goto('./#/tools/collage');
  await page
    .getByTestId('file-input')
    .setInputFiles([png('red.png', 400, 300, RED), png('blue.png', 300, 400, BLUE)]);
  await expect(page.getByRole('button', { name: 'Make the collage' })).toBeEnabled();
}

test('makes the collage that is on the board, on the device', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!/^(blob|data):/.test(url) && new URL(url).origin !== origin) outside.push(url);
  });
  await twoPhotos(page);
  await pick(page, 'Photo 3:2');
  await pick(page, 'Side by side');
  await pick(page, 'Ink');
  await pick(page, 'PNG');
  await pick(page, 'Screen');
  const out = await saved(page, [
    [0.25, 0.5],
    [0.75, 0.5],
    [0.5, 0.5],
    [0.002, 0.5],
  ]);
  expect(out.name).toMatch(/^collage-\d{4}-\d\d-\d\d\.png$/);
  expect([out.width, out.height]).toEqual([1920, 1280]);
  const ink = [22, 20, 43, 255];
  expect(out.colors).toEqual([[...RED, 255], [...BLUE, 255], ink, ink]);
  expect(outside).toEqual([]);

  await page.getByRole('button', { name: 'Change the collage' }).click();
  await expect(page.getByRole('radio', { name: 'Ink' })).toBeChecked();
});

test('drags photos to swap them and a gap to resize', async ({ page }) => {
  await twoPhotos(page);
  await pick(page, 'Side by side');
  await pick(page, 'PNG');
  await page
    .getByTestId('collage-board')
    .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const frames = page.getByTestId('collage-frame');
  await expect(frames.first()).toHaveAccessibleName('Photo 1, red.png');
  await drag(page, await middle(frames.nth(0)), await middle(frames.nth(1)));
  await expect(frames.first()).toHaveAccessibleName('Photo 1, blue.png');

  const gap = page.getByTestId('collage-seam');
  const from = await middle(gap);
  await drag(page, from, { x: from.x + 60, y: from.y });
  expect(Number(await gap.getAttribute('aria-valuenow'))).toBeGreaterThan(60);
  // Just right of the middle is now the widened left photo.
  const out = await saved(page, [
    [0.55, 0.5],
    [0.9, 0.5],
  ]);
  expect(out.colors).toEqual([
    [...BLUE, 255],
    [...RED, 255],
  ]);
});

test('printed photos on a blurred background, and a broken file is named', async ({ page }) => {
  await page.goto('./#/tools/collage');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      png('red.png', 400, 300, RED),
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') },
      png('blue.png', 300, 400, BLUE),
    ]);
  await expect(page.getByText(/Left out broken.png/)).toBeVisible();
  await pick(page, 'Side by side');
  await pick(page, 'Printed photos');
  await pick(page, 'Blurred photo');
  await pick(page, 'PNG');
  const out = await saved(page, [
    [0.004, 0.5],
    [0.25, 0.95],
  ]);
  const [ground = [], border = []] = out.colors;
  // A darker red behind, and the white edge of a print in front of it.
  expect(ground[0]).toBeGreaterThan(120);
  expect(ground[0]).toBeLessThan(200);
  expect(Math.min(...border)).toBeGreaterThan(240);
});
