import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

const png = (name: string, w: number, h: number, color: [number, number, number]) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});

/** Where a saved photo differs from its plain colour, as shares of its size. */
async function painted(page: Page, bytes: Buffer, plain: [number, number, number]) {
  return page.evaluate(
    async ([b64, rgb]) => {
      const blob = await fetch(`data:image/png;base64,${b64}`).then((r) => r.blob());
      const bmp = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let [x0, y0, x1, y1, n, light] = [1, 1, 0, 0, 0, 0];
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          const off = [0, 1, 2].reduce((s, k) => s + Math.abs((d[i + k] ?? 0) - (rgb[k] ?? 0)), 0);
          if (off < 90) continue;
          n++;
          if ((d[i] ?? 0) > 180) light++;
          x0 = Math.min(x0, x / c.width);
          x1 = Math.max(x1, x / c.width);
          y0 = Math.min(y0, y / c.height);
          y1 = Math.max(y1, y / c.height);
        }
      return { width: c.width, height: c.height, x0, y0, x1, y1, n, light };
    },
    [bytes.toString('base64'), plain] as const,
  );
}

async function save(page: Page, name: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name }).click(),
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

const dark: [number, number, number] = [20, 24, 60];
const pale: [number, number, number] = [240, 238, 250];

test('marks a batch in the corner, white on dark and ink on light, on the device', async ({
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

  await page.goto('./#/tools/image-watermark');
  await page
    .getByTestId('file-input')
    .setInputFiles([png('night.png', 600, 400, dark), png('snow.png', 300, 500, pale)]);
  await page.getByRole('textbox', { name: 'Words' }).fill('Ana 写真');
  await pick(page, 'Plain');
  await page.getByRole('button', { name: 'Show snow.png' }).click();
  await page.getByRole('button', { name: 'Watermark 2 photos' }).click();
  await expect(page.getByRole('heading', { name: 'Your watermarks are on' })).toBeVisible({
    timeout: 20_000,
  });

  const zip = await JSZip.loadAsync((await save(page, 'Download ZIP')).bytes);
  expect(Object.keys(zip.files).sort()).toEqual(['night-watermarked.png', 'snow-watermarked.png']);
  const read = async (n: string) => (await zip.file(n)?.async('nodebuffer')) ?? Buffer.alloc(0);

  const night = await painted(page, await read('night-watermarked.png'), dark);
  expect([night.width, night.height]).toEqual([600, 400]);
  expect(night.n).toBeGreaterThan(100);
  expect(night.x0).toBeGreaterThan(0.65);
  expect(night.y0).toBeGreaterThan(0.65);
  expect(night.light).toBeGreaterThan(0);

  const snow = await painted(page, await read('snow-watermarked.png'), pale);
  expect(snow.n).toBeGreaterThan(50);
  expect(snow.x0).toBeGreaterThan(0.6);
  expect(snow.light).toBeLessThan(snow.n / 2);

  await page.getByRole('button', { name: 'Change the watermark' }).click();
  await expect(page.getByRole('textbox', { name: 'Words' })).toHaveValue('Ana 写真');
  expect(outside).toEqual([]);
});

test('drags a logo to another corner and drops its white background', async ({ page }) => {
  await page.goto('./#/tools/image-watermark');
  await page.getByTestId('file-input').setInputFiles([png('night.png', 600, 400, dark)]);
  await pick(page, 'Logo');
  await expect(page.getByRole('button', { name: 'Watermark photo' })).toBeDisabled();

  // A red square on white.
  const logo = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 100;
    c.height = 100;
    const x = c.getContext('2d');
    if (!x) throw new Error('no canvas');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 100, 100);
    x.fillStyle = '#e02030';
    x.fillRect(30, 30, 40, 40);
    return c.toDataURL('image/png').split(',')[1] ?? '';
  });
  await page.getByTestId('mark-logo-input').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(logo, 'base64'),
  });
  await expect(page.getByRole('checkbox', { name: /white background/ })).toBeChecked();

  const stage = page.getByTestId('photo-stage');
  await stage.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const handle = page.getByTestId('mark-handle');
  const from = await handle.boundingBox();
  const to = await stage.boundingBox();
  if (!from || !to) throw new Error('no boxes');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 60, to.y + 60, { steps: 6 });
  await page.mouse.move(to.x + 2, to.y + 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('radio', { name: 'Top left' })).toBeChecked();

  await page.getByRole('button', { name: 'Watermark photo' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your watermark is on' })).toBeVisible({
    timeout: 20_000,
  });
  const out = await save(page, 'Download photo');
  expect(out.name).toBe('night-watermarked.png');
  const mark = await painted(page, out.bytes, dark);
  // 25% of 600 px is 150; the red middle is 60 of those, the white rim is gone.
  expect(mark.x1).toBeLessThan(0.3);
  expect(mark.y1).toBeLessThan(0.4);
  expect(mark.n).toBeGreaterThan(3000);
  expect(mark.n).toBeLessThan(4200);
});

test('names a photo that cannot be opened and marks the rest', async ({ page }) => {
  await page.goto('./#/tools/image-watermark');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      png('ok.png', 200, 200, dark),
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') },
    ]);
  await pick(page, 'Tiled across');
  await page.getByRole('button', { name: 'Watermark 2 photos' }).click();
  await expect(page.getByText(/Left out broken.png/)).toBeVisible({ timeout: 20_000 });
});
