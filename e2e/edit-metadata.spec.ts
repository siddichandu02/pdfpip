import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFHexString, PDFName } from 'pdf-lib';
import { makePdf } from './make-pdf';

/** A two-page PDF that says a lot about itself, XMP copy included. */
async function boardPdf() {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.addPage();
  doc.addPage();
  doc.setTitle('Q3 board pack DRAFT');
  doc.setAuthor('Dana Reyes');
  doc.setSubject('October meeting');
  doc.setCreator('Writer 7');
  doc.setProducer('PDF Maker 2');
  doc.setCreationDate(new Date('2024-03-05T10:20:00Z'));
  doc.setModificationDate(new Date('2024-04-01T08:00:00Z'));
  const info = doc.context.lookup(doc.context.trailerInfo.Info, PDFDict);
  info.set(PDFName.of('Keywords'), PDFHexString.fromText('board, draft'));
  info.set(PDFName.of('Company'), PDFHexString.fromText('Acme Ltd'));
  const xmp = doc.context.stream('<x:xmpmeta/>', { Type: 'Metadata', Subtype: 'XML' });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmp));
  return { name: 'board.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}

async function download(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  const bytes = await readFile((await file.path()) ?? '');
  return {
    name: file.suggestedFilename(),
    doc: await PDFDocument.load(bytes, { updateMetadata: false }),
  };
}

const title = (page: Page) => page.getByLabel('Title', { exact: true });
const keywords = (page: Page) => page.getByLabel('Keywords', { exact: true });

test('writes the new title and keywords and drops what was switched off', async ({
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

  await page.goto('./#/tools/edit-metadata');
  await page.getByTestId('file-input').setInputFiles([await boardPdf()]);
  await expect(title(page)).toHaveValue('Q3 board pack DRAFT', { timeout: 15_000 });
  await expect(page.getByText(/Found 9 details/)).toBeVisible();
  await expect(page.getByTestId('xmp-note')).toBeVisible();

  await title(page).fill('Q3 board pack');
  await expect(page.getByTestId('folder-preview')).toContainText('Q3 board pack');
  await page.getByRole('button', { name: 'Remove keyword draft' }).click();
  await keywords(page).fill('final');
  await keywords(page).press('Enter');
  await page.getByRole('switch', { name: 'Keep apps that made it' }).click();
  await expect(page.getByRole('switch', { name: 'Keep apps that made it' })).toHaveAttribute(
    'aria-checked',
    'false',
  );

  await page.getByRole('button', { name: 'Save the PDF' }).click();
  await expect(page.getByRole('heading', { name: 'Your new details are on' })).toBeVisible({
    timeout: 30_000,
  });
  const { name, doc } = await download(page);
  expect(name).toBe('board-edited.pdf');
  expect(doc.getPageCount()).toBe(2);
  expect(doc.getTitle()).toBe('Q3 board pack');
  expect(doc.getAuthor()).toBe('Dana Reyes');
  expect(doc.getKeywords()).toBe('board, final');
  expect(doc.getCreator()).toBeUndefined();
  expect(doc.getProducer()).toBeUndefined();
  expect(doc.getCreationDate()?.toISOString()).toBe('2024-03-05T10:20:00.000Z');
  expect(doc.catalog.has(PDFName.of('Metadata'))).toBe(false);
  expect(outside).toEqual([]);

  // Change the details keeps the same file and starts from the last edits.
  await page.getByRole('button', { name: 'Change the details' }).click();
  await expect(title(page)).toHaveValue('Q3 board pack');
});

test('remove all saves a clean copy with nothing left inside', async ({ page }) => {
  await page.goto('./#/tools/edit-metadata');
  await page.getByTestId('file-input').setInputFiles([await boardPdf()]);
  await expect(title(page)).toHaveValue('Q3 board pack DRAFT', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Remove all' }).click();
  await expect(page.getByTestId('folder-preview')).toHaveAttribute('data-wiped', 'true');
  await expect(page.getByText('no details at all')).toBeVisible();

  await page.getByRole('button', { name: 'Save a clean copy' }).click();
  await expect(page.getByRole('heading', { name: 'Your clean copy is ready' })).toBeVisible({
    timeout: 30_000,
  });
  const { name, doc } = await download(page);
  expect(name).toBe('board-clean.pdf');
  expect(doc.context.trailerInfo.Info).toBeUndefined();
  expect(doc.getTitle()).toBeUndefined();
  expect(doc.catalog.has(PDFName.of('Metadata'))).toBe(false);
});

test('a file with no details can get a title, and saving waits for a change', async ({ page }) => {
  await page.goto('./#/tools/edit-metadata');
  await page
    .getByTestId('file-input')
    .setInputFiles([{ name: 'plain.pdf', mimeType: 'application/pdf', buffer: makePdf(1) }]);
  await expect(page.getByText(/carries no details yet/)).toBeVisible({ timeout: 15_000 });
  const save = page.getByRole('button', { name: /Save/ }).last();
  await expect(save).toBeDisabled();
  await title(page).fill('Lease 2025');
  await page.getByRole('button', { name: 'Save the PDF' }).click();
  await expect(page.getByRole('heading', { name: 'Your new details are on' })).toBeVisible({
    timeout: 30_000,
  });
  const { doc } = await download(page);
  expect(doc.getTitle()).toBe('Lease 2025');
});

test('a locked PDF gets a clear message', async ({ page }) => {
  await page.goto('./#/tools/edit-metadata');
  await page.getByTestId('file-input').setInputFiles([
    {
      name: 'locked.pdf',
      mimeType: 'application/pdf',
      buffer: makePdf(1, 'x', { locked: true }),
    },
  ]);
  await expect(page.getByRole('heading', { name: 'This PDF has a password' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(title(page)).toHaveCount(0);
});
