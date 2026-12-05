import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { makePng } from '../src/test/make-image';
import { needsWorkerCanvas } from './canvas';

needsWorkerCanvas();

type Rgb = [number, number, number];
const RED: Rgb = [220, 30, 40];
const png = (name: string, w: number, h: number, color: Rgb = RED) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(makePng(w, h, color)),
});

/** Click a radio drawn as a card; the input itself is visually hidden. */
async function pick(page: Page, name: string) {
  const card = page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) });
  // Clear of the preview that stays in view on phones.
  await card.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await card.click();
}

/** Drag a slider to its start with the keyboard. */
async function toStart(page: Page, label: string) {
  const slider = page.getByRole('slider', { name: label });
  await slider.focus();
  await slider.press('Home');
}

async function open(page: Page, file = png('shot.png', 400, 250)) {
  await page.goto('./#/tools/screenshot');
  await page.getByTestId('file-input').setInputFiles([file]);
  await expect(page.getByRole('heading', { name: 'Your framed screenshot' })).toBeVisible();
}

/** Save the picture and read pixels at shares of its size. */
async function saved(page: Page, at: [number, number][]) {
  await page.getByRole('button', { name: 'Save framed screenshot' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Your screenshot is framed' })).toBeVisible({
    timeout: 20_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download picture' }).click(),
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

const near = (got: number[] | undefined, want: number[], slack = 14) => {
  expect(got).toBeDefined();
  want.forEach((v, i) => expect(Math.abs((got?.[i] ?? -999) - v)).toBeLessThanOrEqual(slack));
};

test('frames the screenshot on the chosen background, on the device', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(new URL(baseURL ?? '').origin) && !r.url().startsWith('blob:'))
      if (!r.url().startsWith('data:')) outside.push(r.url());
  });
  await open(page);
  await expect(page.getByRole('radio', { name: 'Light browser window' })).toBeChecked();
  await pick(page, 'No frame');
  await pick(page, 'White');
  await toStart(page, 'Shadow');
  const out = await saved(page, [
    [0.5, 0.5],
    [0.02, 0.02],
  ]);
  expect(out.name).toBe('shot-framed.png');
  // 10% padding of the long side on every edge.
  expect([out.width, out.height]).toEqual([480, 330]);
  near(out.colors[0], [...RED, 255]);
  near(out.colors[1], [255, 255, 255, 255]);
  expect(outside).toEqual([]);
});

test('a browser frame puts its bar above the screenshot', async ({ page }) => {
  await open(page);
  await toStart(page, 'Padding');
  await page.getByLabel(/address bar/i).fill('example.com');
  const out = await saved(page, [
    [0.18, 9 / 268],
    [0.5, 0.6],
  ]);
  // The bar is 18 px tall on a 400 px wide screenshot.
  expect([out.width, out.height]).toEqual([400, 268]);
  near(out.colors[0], [236, 234, 245, 255]);
  near(out.colors[1], [...RED, 255]);
});

test('a see-through background stays see-through, at double size', async ({ page }) => {
  await open(page);
  await pick(page, 'See-through');
  await toStart(page, 'Shadow');
  await pick(page, 'Double');
  await expect(page.getByText('A see-through background needs PNG.')).toBeVisible();
  const out = await saved(page, [
    [0.01, 0.01],
    [0.5, 0.5],
  ]);
  expect(out.name.endsWith('.png')).toBe(true);
  expect(out.width).toBe(960);
  expect(out.colors[0]?.[3]).toBe(0);
  near(out.colors[1], [...RED, 255]);
});

test('a tall screenshot goes in a phone and fits a square picture', async ({ page }) => {
  await open(page, png('phone.png', 200, 433, [40, 200, 120]));
  await expect(page.getByRole('radio', { name: 'Phone' })).toBeChecked();
  await expect(page.getByLabel(/address bar/i)).toHaveCount(0);
  await pick(page, 'Square 1:1');
  await expect(page.getByTestId('shot-stage')).toHaveAttribute('data-frame', 'phone');
  const out = await saved(page, [[0.5, 0.5]]);
  expect(out.width).toBe(out.height);
  near(out.colors[0], [40, 200, 120, 255]);
});
