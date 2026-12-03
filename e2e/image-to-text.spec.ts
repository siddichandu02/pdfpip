import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { makePng } from '../src/test/make-image';

// Reading is real work; give slow machines room.
test.describe.configure({ timeout: 90_000 });

/** A picture of words, drawn by the browser itself. `turn` lays it on its side. */
async function wordsPng(page: Page, lines: string[], turn = 0) {
  const url = await page.evaluate(
    ({ lines, turn }) => {
      const w = 1100;
      const h = 120 + lines.length * 80;
      const canvas = document.createElement('canvas');
      canvas.width = turn % 2 ? h : w;
      canvas.height = turn % 2 ? w : h;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((turn * Math.PI) / 2);
      ctx.fillStyle = '#111';
      ctx.font = '44px Arial, Helvetica, sans-serif';
      lines.forEach((line, i) => ctx.fillText(line, -w / 2 + 60, -h / 2 + 100 + i * 80));
      return canvas.toDataURL('image/png');
    },
    { lines, turn },
  );
  return Buffer.from(url.split(',')[1] ?? '', 'base64');
}

const png = (name: string, buffer: Buffer) => ({ name, mimeType: 'image/png', buffer });
const NOTE = ['Bring paper and tape', 'to the workshop on Monday', 'at 10 in the morning'];
const text = (page: Page) => page.getByRole('textbox', { name: /^Text from/ });
/** The words in order; where the reader sees a paragraph break depends on the machine's fonts. */
const reads = (page: Page, words: string) =>
  expect
    .poll(async () => (await text(page).inputValue()).split(/\s+/).join(' ').trim())
    .toBe(words);
const ready = (page: Page) => page.getByRole('heading', { name: 'Your text is ready' });

test('reads a photo on this device, finds words and saves the text', async ({ page }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && url.hostname !== 'localhost') outside.push(r.url());
  });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./#/tools/image-to-text');
  await page.getByTestId('file-input').setInputFiles([png('note.png', await wordsPng(page, NOTE))]);
  await expect(page.getByText(/Mixed writing/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Read the text' }).first().click();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  await reads(page, NOTE.join(' '));

  // A word on the photo selects the same word in the text.
  await page.locator('[data-word="workshop"]').click();
  const picked = await text(page).evaluate((el: HTMLTextAreaElement) =>
    el.value.slice(el.selectionStart, el.selectionEnd),
  );
  expect(picked).toBe('workshop');

  await page.getByText('Paragraphs', { exact: true }).click();
  await reads(page, NOTE.join(' '));
  expect(await text(page).inputValue()).not.toMatch(/tape\n/);
  await text(page).fill('Fixed by hand');
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Save as .txt' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('note.txt');
  expect(await readFile(await file.path(), 'utf8')).toBe('Fixed by hand\n');

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .disableRules(['label-content-name-mismatch']) // see a11y.spec.ts
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('turning a sideways photo makes it readable', async ({ page }) => {
  await page.goto('./#/tools/image-to-text');
  // Lying on its left side: one turn right stands it up.
  await page
    .getByTestId('file-input')
    .setInputFiles([png('side.png', await wordsPng(page, NOTE, 3))]);
  await page.getByRole('button', { name: 'Turn side.png right' }).click();
  await page.getByRole('button', { name: 'Read the text' }).first().click();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  await reads(page, NOTE.join(' '));
});

test('reads several photos, in two languages, and names the one that will not open', async ({
  page,
}) => {
  await page.goto('./#/tools/image-to-text');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      png('one.png', await wordsPng(page, ['Hello from the first one'])),
      png('dos.png', await wordsPng(page, ['El niño comió una manzana'])),
      png('broken.png', Buffer.concat([makePng(4, 4).slice(0, 30)] as Uint8Array[])),
    ]);
  await page.getByText('Español').click();
  await page.getByRole('button', { name: 'Read 3 photos' }).first().click();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Left out broken.png')).toBeVisible();
  await expect(text(page)).toHaveValue('Hello from the first one');
  await page.getByRole('button', { name: 'dos.png' }).click();
  await expect(text(page)).toHaveValue('El niño comió una manzana');
});

test('a photo with no words says what to try', async ({ page }) => {
  await page.goto('./#/tools/image-to-text');
  await page
    .getByTestId('file-input')
    .setInputFiles([png('blank.png', Buffer.from(makePng(300, 200)))]);
  await page.getByRole('button', { name: 'Read the text' }).first().click();
  await expect(page.getByRole('heading', { name: 'No words found' })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Turn blank.png right' })).toBeVisible();
});

test('a missing language pack is explained, and trying again works', async ({ page }) => {
  await page.goto('./#/tools/image-to-text');
  await page.route(/\.traineddata-/, (route) => route.abort());
  await page.getByTestId('file-input').setInputFiles([png('note.png', await wordsPng(page, NOTE))]);
  await page.getByRole('button', { name: 'Read the text' }).first().click();
  await expect(page.getByRole('alert')).toContainText('English language pack', { timeout: 15_000 });
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('once used, it keeps reading with no connection', async ({ page, context }) => {
    await page.goto('./');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r));
    });
    await page.goto('./#/tools/image-to-text');
    const note = png('note.png', await wordsPng(page, NOTE));
    await page.getByTestId('file-input').setInputFiles([note]);
    await page.getByRole('button', { name: 'Read the text' }).first().click();
    await expect(ready(page)).toBeVisible({ timeout: 60_000 });

    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('file-input').setInputFiles([note]);
    await page.getByRole('button', { name: 'Read the text' }).first().click();
    await expect(ready(page)).toBeVisible({ timeout: 60_000 });
    await reads(page, NOTE.join(' '));
  });
});
