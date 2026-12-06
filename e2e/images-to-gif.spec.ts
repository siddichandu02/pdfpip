import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { readGif } from '../src/lib/image/gif-read';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

type Rgb = [number, number, number];
const png = (name: string, w: number, h: number, color: Rgb) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});

async function saveGif(page: Page) {
  await page.getByRole('button', { name: 'Make the GIF' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your GIF is ready' })).toBeVisible({
    timeout: 30_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download GIF' }).click(),
  ]);
  const bytes = new Uint8Array(await readFile((await download.path()) ?? ''));
  return { name: download.suggestedFilename(), bytes };
}

/** Colour of the GIF's first frame at shares of its size. */
async function firstFrame(page: Page, bytes: Uint8Array, at: [number, number][]) {
  const b64 = Buffer.from(bytes).toString('base64');
  return page.evaluate(
    async ([b64, points]) => {
      const blob = await fetch(`data:image/gif;base64,${b64}`).then((r) => r.blob());
      const bmp = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.drawImage(bmp, 0, 0);
      return points.map(([x, y]) => [
        ...ctx.getImageData(Math.floor(x * bmp.width), Math.floor(y * bmp.height), 1, 1).data,
      ]);
    },
    [b64, at] as const,
  );
}

const near = (got: number[] | undefined, want: Rgb, slack = 24) =>
  want.every((v, i) => Math.abs((got?.[i] ?? -999) - v) <= slack);

test('makes a GIF from photos in order, with speed, bounce and loop', async ({ page }) => {
  await page.goto('./#/tools/images-to-gif');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      png('Sunset 1.png', 400, 300, [230, 40, 40]),
      png('Sunset 2.png', 400, 300, [40, 200, 80]),
      png('Sunset 3.png', 300, 400, [40, 80, 230]),
    ]);
  await expect(page.getByRole('heading', { name: 'Your GIF' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Frames' }).getByRole('button')).toHaveCount(3);

  const speed = page.getByLabel('Speed');
  await speed.focus();
  await speed.press('Home');
  await expect(page.getByText('0.05 s a frame')).toBeVisible();
  for (let i = 0; i < 6; i++) await speed.press('ArrowRight');
  await expect(page.getByText('0.15 s a frame')).toBeVisible();
  await page.getByRole('switch', { name: 'Play forward, then back' }).click();
  await page.getByRole('switch', { name: 'Pause on the last photo' }).click();
  await page.getByText('3 times', { exact: true }).click();
  await page.getByText('Small', { exact: true }).click();
  await expect(page.getByText('4 frames, 0.9 s a pass. Made on this device.')).toBeVisible();

  const { name, bytes } = await saveGif(page);
  expect(name).toBe('sunset.gif');
  expect(readGif(bytes)).toEqual({
    width: 320,
    height: 240,
    delays: [150, 150, 450, 150],
    loops: 2,
  });
  // First frame is the first photo, filling the frame edge to edge.
  const [mid, corner] = await firstFrame(page, bytes, [
    [0.5, 0.5],
    [0.02, 0.02],
  ]);
  expect(near(mid, [230, 40, 40])).toBe(true);
  expect(near(corner, [230, 40, 40])).toBe(true);
});

test('takes the first photo’s shape, and plays once', async ({ page }) => {
  await page.goto('./#/tools/images-to-gif');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      png('wide.png', 400, 200, [250, 200, 60]),
      png('tall.png', 100, 400, [60, 60, 220]),
    ]);
  await expect(page.getByRole('heading', { name: 'Your GIF' })).toBeVisible();
  await page.getByText('Once', { exact: true }).click();
  // Clicking a frame on the strip stops the preview there.
  await page.getByRole('button', { name: 'Show frame 2, tall.png' }).click();
  await expect(page.getByTestId('gif-preview')).toHaveAttribute('data-frame', '1');
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'Ink', exact: true }) })
    .click();

  const { bytes } = await saveGif(page);
  const info = readGif(bytes);
  expect(info).toMatchObject({ width: 480, height: 240, loops: null });
  expect(info.delays).toHaveLength(2);
});

test('sends nothing to other sites', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://localhost')) {
      outside.push(r.url());
    }
  });
  await page.goto('./#/tools/images-to-gif');
  await page
    .getByTestId('file-input')
    .setInputFiles([png('a.png', 80, 80, [10, 10, 10]), png('b.png', 80, 80, [200, 200, 200])]);
  await saveGif(page);
  expect(outside).toEqual([]);
});
