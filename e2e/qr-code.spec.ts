import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { scansAs } from '../src/lib/qr/check';
import { makePng } from '../src/test/make-image';

const toPng = (bytes: Buffer) => {
  const { data, width, height } = PNG.sync.read(bytes);
  return { data: new Uint8ClampedArray(data), width, height };
};

async function save(page: Page, name: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name }).click(),
  ]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

const make = async (page: Page) => {
  await expect(page.locator('[data-scan="scans"]')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Make QR code' }).click();
  await expect(page.getByRole('heading', { name: 'Your QR code is ready' })).toBeVisible({
    timeout: 15_000,
  });
};

test('a link becomes a PNG and an SVG that really scan, with nothing sent anywhere', async ({
  page,
}) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await page.goto('./#/tools/qr-code');
  const button = page.getByRole('button', { name: 'Make QR code' });
  await expect(button).toBeDisabled();
  await page.getByRole('textbox', { name: 'Link' }).fill('www.example.com/menu');
  await expect(page.getByText('Opens https://www.example.com/menu')).toBeVisible();
  await make(page);
  await expect(page.getByText(/read it back word for word/)).toBeVisible();

  const png = await save(page, 'Download PNG');
  expect(png.name).toBe('qr-example-com.png');
  const picture = toPng(png.bytes);
  expect(picture.width).toBe(1024);
  expect(scansAs(picture, 'https://www.example.com/menu')).toBe(true);

  const svg = await save(page, 'Download SVG for print');
  expect(svg.name).toBe('qr-example-com.svg');
  // Draw the SVG in the browser and scan that too.
  const drawn = await page.evaluate(async (text) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 600;
    c.getContext('2d')?.drawImage(img, 0, 0, 600, 600);
    return c.toDataURL('image/png').split(',')[1] ?? '';
  }, svg.bytes.toString());
  expect(scansAs(toPng(Buffer.from(drawn, 'base64')), 'https://www.example.com/menu')).toBe(true);

  await page.getByRole('button', { name: 'Change this one' }).click();
  await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue('www.example.com/menu');
  expect(outside).toEqual([]);
});

for (const shape of ['Blocks', 'Soft', 'Dots']) {
  test(`${shape} with colours and a logo still scans`, async ({ page }) => {
    await page.goto('./#/tools/qr-code');
    await page.getByRole('textbox', { name: 'Link' }).fill('example.com');
    await page.getByRole('radio', { name: shape }).press('Space');
    await page.getByRole('radio', { name: 'Berry' }).press('Space');
    await page.getByRole('radio', { name: 'Lilac' }).press('Space');
    await page
      .getByTestId('qr-logo-input')
      .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: makeLogo() });
    await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible();
    await page.getByRole('radio', { name: '512 px' }).press('Space');
    await make(page);
    const picture = toPng((await save(page, 'Download PNG')).bytes);
    expect(picture.width).toBe(512);
    expect(scansAs(picture, 'https://example.com')).toBe(true);
    // The logo is in the middle.
    const mid = (256 * 512 + 256) * 4;
    expect(picture.data[mid + 1]).toBeGreaterThan(150);
  });
}

test('Wi-Fi: asks for what is missing and writes the network the way phones read it', async ({
  page,
}) => {
  await page.goto('./#/tools/qr-code');
  await page.getByRole('radio', { name: 'Wi-Fi' }).press('Space');
  await page.getByRole('textbox', { name: 'Network name' }).fill('Cafe Blue');
  await expect(page.getByText('Add the Wi-Fi password, or pick No password.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make QR code' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Password' }).fill('flat;white42');
  await make(page);
  const png = await save(page, 'Download PNG');
  expect(png.name).toBe('qr-wifi-cafe-blue.png');
  expect(scansAs(toPng(png.bytes), String.raw`WIFI:T:WPA;S:Cafe Blue;P:flat\;white42;;`)).toBe(
    true,
  );
});

test('text that is too long is explained, and a broken logo is turned down', async ({ page }) => {
  await page.goto('./#/tools/qr-code');
  await page.getByTestId('qr-logo-input').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a picture'),
  });
  await expect(page.getByRole('alert')).toContainText('logo.png could not be opened');
  await page.getByRole('radio', { name: 'Text' }).press('Space');
  await page.getByRole('textbox', { name: 'Text' }).fill('x'.repeat(2500));
  await expect(page.getByText(/more than a QR code can hold/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make QR code' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Text' }).fill('नमस्ते 🦊');
  await make(page);
  expect(scansAs(toPng((await save(page, 'Download PNG')).bytes), 'नमस्ते 🦊')).toBe(true);
});

for (const theme of ['dark', 'light'] as const) {
  test(`no accessibility problems (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('pdfpip:theme', t), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#/tools/qr-code');
    await page.getByRole('textbox', { name: 'Link' }).fill('example.com');
    await expect(page.locator('[data-scan="scans"]')).toBeVisible({ timeout: 15_000 });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // Turned off for the same reason as in a11y.spec.ts.
      .disableRules(['label-content-name-mismatch'])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
}

function makeLogo() {
  return Buffer.from(makePng(64, 64));
}
