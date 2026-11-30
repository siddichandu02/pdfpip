import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages: number) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

/** Text drawn on each page, in page order; blank pages read as ''. */
async function pageLabels(file: Buffer) {
  const doc = await PDFDocument.load(file);
  return doc.getPages().map((p) => {
    const contents = p.node.Contents();
    const bytes = contents && 'getContents' in contents ? contents.getContents() : undefined;
    const text = bytes ? Buffer.from(bytes).toString('latin1') : '';
    return /\((.+)\) Tj/.exec(text)?.[1] ?? '';
  });
}

const sources = (page: Page) =>
  page
    .getByTestId('board-tile')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.source));

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save PDF' }).click();
  await expect(page.getByRole('heading', { name: 'Your PDF is ready' })).toBeVisible({
    timeout: 20_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  return download;
}

test('mixes, copies and adds pages across two files on the device', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/organize');
  await page.getByTestId('file-input').setInputFiles([pdf('a.pdf', 3), pdf('b.pdf', 2)]);
  const tiles = page.getByTestId('board-tile');
  await expect(tiles).toHaveCount(5, { timeout: 15_000 });
  await expect.poll(() => sources(page)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2']);
  await expect(page.getByRole('list', { name: 'Pages used from each file' })).toContainText(
    'a.pdf',
  );

  // Keyboard: Shift+Left moves B1 to the front, D copies it, B adds a blank after A1.
  await tiles.nth(3).focus();
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(() => sources(page)).toEqual(['A1', 'B1', 'A2', 'A3', 'B2']);
  await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(() => sources(page)).toEqual(['B1', 'A1', 'A2', 'A3', 'B2']);
  await expect(tiles.nth(0)).toBeFocused();
  await page.keyboard.press('d');
  await expect.poll(() => sources(page)).toEqual(['B1', 'B1', 'A1', 'A2', 'A3', 'B2']);
  await tiles.nth(2).focus();
  await page.keyboard.press('b');
  await expect.poll(() => sources(page)).toEqual(['B1', 'B1', 'A1', 'blank', 'A2', 'A3', 'B2']);

  // Buttons: remove A3, then undo and remove it again.
  await page.getByRole('button', { name: 'Remove page 6' }).first().click();
  await expect.poll(() => sources(page)).toEqual(['B1', 'B1', 'A1', 'blank', 'A2', 'B2']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(tiles).toHaveCount(7);
  await tiles.nth(5).focus();
  await page.keyboard.press('Delete');
  await expect(tiles).toHaveCount(6);
  await page.keyboard.press('r');
  await expect(tiles.nth(5)).toHaveAttribute('data-angle', '90');

  await expect(page.getByText('The new PDF has 6 pages, 1 of them blank.')).toBeVisible();
  const download = await save(page);
  expect(download.suggestedFilename()).toBe('a-organized.pdf');
  const file = await readFile(await download.path());
  expect(await pageLabels(file)).toEqual([
    'b.pdf 1',
    'b.pdf 1',
    'a.pdf 1',
    '',
    'a.pdf 2',
    'b.pdf 2',
  ]);
  const doc = await PDFDocument.load(file);
  expect(doc.getPage(5).getRotation().angle).toBe(90);
  expect(doc.getPage(3).getWidth()).toBe(612);

  // Keep editing brings the board back as it was.
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect.poll(() => sources(page)).toEqual(['B1', 'B1', 'A1', 'blank', 'A2', 'B2']);
  expect(outside).toEqual([]);
});

test('drags a page to a new place with the mouse', async ({ page }, info) => {
  test.skip(!!info.project.use.isMobile, 'touch uses a long press; covered in unit tests');
  await page.goto('./#/tools/organize');
  await page.getByTestId('file-input').setInputFiles([pdf('deck.pdf', 4)]);
  const tiles = page.getByTestId('board-tile');
  await expect(tiles).toHaveCount(4, { timeout: 15_000 });
  const save = page.getByRole('button', { name: 'Save PDF' });
  await expect(save).toBeDisabled();
  await expect(page.getByText('Move, copy or add a page to begin.')).toBeVisible();

  await tiles.nth(0).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const from = await tiles.nth(0).boundingBox();
  const to = await tiles.nth(2).boundingBox();
  if (!from || !to) throw new Error('tiles not on screen');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  // The board reorders live after a short settle; on a busy machine give it a
  // few small nudges and let go only once the page shows in its new place.
  let nudge = 0;
  await expect
    .poll(async () => {
      nudge = (nudge + 1) % 2;
      await page.mouse.move(to.x + to.width / 2 + nudge * 3, to.y + to.height / 2);
      return sources(page);
    })
    .toEqual(['A2', 'A3', 'A1', 'A4']);
  await page.mouse.up();

  await expect.poll(() => sources(page)).toEqual(['A2', 'A3', 'A1', 'A4']);
  await expect(save).toBeEnabled();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect.poll(() => sources(page)).toEqual(['A1', 'A2', 'A3', 'A4']);
});
