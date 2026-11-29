import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages = 1) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

test('merges PDFs on the device and downloads one file', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });

  await page.goto('./#/tools/merge');
  await expect(page.getByText('Being built right now')).toHaveCount(0);
  await page.getByTestId('file-input').setInputFiles([pdf('first.pdf', 2)]);
  await expect(page.getByRole('button', { name: 'Merge PDFs' })).toBeDisabled();

  await page.getByTestId('file-input').setInputFiles([pdf('second.pdf', 3)]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();

  const heading = page.getByRole('heading', { name: 'Your PDF is ready' });
  await expect(heading).toBeVisible({ timeout: 15_000 });
  await expect(heading).toBeFocused();
  await expect(page.getByText('first-merged.pdf')).toBeVisible();
  await expect(page.getByText(/2 files joined, 5 pages/)).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('first-merged.pdf');
  const merged = await PDFDocument.load(await readFile(await download.path()));
  expect(merged.getPageCount()).toBe(5);

  // Back to the list keeps the files; starting over clears them.
  await page.getByRole('button', { name: 'Change the order' }).click();
  await expect(page.getByTestId('file-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  await page.getByRole('button', { name: 'Merge other PDFs' }).click();
  await expect(page.getByRole('button', { name: 'Choose PDFs' })).toBeVisible();

  expect(outside).toEqual([]);
});

test('a broken file gets a clear message and a way back', async ({ page }) => {
  await page.goto('./#/tools/merge');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      pdf('fine.pdf'),
      { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 nope') },
    ]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('broken.pdf could not be read', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Back to your files' }).click();
  await page.getByRole('button', { name: 'Remove broken.pdf' }).click();
  await expect(page.getByRole('button', { name: 'Merge PDFs' })).toBeDisabled();
});

/** Text drawn on each page of a merged file, in page order. */
async function pageLabels(file: Buffer) {
  const doc = await PDFDocument.load(file);
  return doc.getPages().map((p) => {
    const contents = p.node.Contents();
    const bytes = contents && 'getContents' in contents ? contents.getContents() : undefined;
    const text = bytes ? Buffer.from(bytes).toString('latin1') : '';
    return /\((.+)\) Tj/.exec(text)?.[1] ?? '';
  });
}

test('the merged file follows the order in the list', async ({ page }) => {
  await page.goto('./#/tools/merge');
  await page
    .getByTestId('file-input')
    .setInputFiles([pdf('a.pdf', 1), pdf('b.pdf', 2), pdf('c.pdf', 1)]);
  await expect(page.getByTestId('file-row')).toHaveCount(3);

  // c to the top, then a below b: c, b, a. The grips take arrow keys on every
  // screen size (the up/down buttons only show on wider screens).
  const grip = (name: string) => page.getByRole('button', { name: new RegExp(`^Reorder ${name}`) });
  await grip('c.pdf').press('ArrowUp');
  await grip('c.pdf').press('ArrowUp');
  await grip('a.pdf').press('ArrowDown');
  await expect(page.getByTestId('file-row')).toHaveText([/c\.pdf/, /b\.pdf/, /a\.pdf/]);

  await page.getByRole('button', { name: 'Merge 3 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your PDF is ready' })).toBeVisible({
    timeout: 15_000,
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  const labels = await pageLabels(await readFile(await download.path()));
  expect(labels).toEqual(['c.pdf 1', 'b.pdf 1', 'b.pdf 2', 'a.pdf 1']);
});
