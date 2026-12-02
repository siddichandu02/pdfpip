import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFName } from 'pdf-lib';
import { makeForm } from './make-form';
import { makePdf } from './make-pdf';

async function open(page: Page) {
  await page.goto('./#/tools/fill-form');
  await page.getByTestId('file-input').setInputFiles([await makeForm()]);
  await expect(page.getByTestId('form-status')).toHaveText('0 of 6 fields filled in.', {
    timeout: 15_000,
  });
}

/** Phones start on the list; these checks want a known view. */
async function view(page: Page, name: 'On the page' | 'As a list') {
  await page.getByText(name, { exact: true }).click();
}

async function download(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  const bytes = await readFile((await file.path()) ?? '');
  return { name: file.suggestedFilename(), doc: await PDFDocument.load(bytes) };
}

const isReady = (page: Page) =>
  expect(page.getByRole('heading', { name: 'Your filled form is ready' })).toBeVisible({
    timeout: 30_000,
  });

test('fills in on the page, keeps it fillable, then locks the answers in', async ({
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

  await open(page);
  await view(page, 'On the page');
  const sheet = page.getByTestId('form-page');
  await expect(sheet.getByRole('img', { name: 'Page 1' })).toBeVisible({ timeout: 15_000 });
  // The box lies where the PDF has it: 56 of 612 points from the left.
  const at = await sheet.boundingBox();
  const box = await sheet.getByLabel('Full name').boundingBox();
  expect(((box?.x ?? 0) - (at?.x ?? 0)) / (at?.width ?? 1)).toBeCloseTo(56 / 612, 2);

  await sheet.getByLabel('Full name').fill('Ana Núñez');
  await sheet.getByLabel('Zip code').fill('43004');
  await sheet.getByLabel('Why this flat?').fill('Close to work\nand sunny');
  await sheet.getByLabel('Pets').press('Space');
  await sheet.getByLabel('Lease: 12 months').press('Space');
  await page.getByRole('button', { name: 'Next empty field' }).click();
  await expect(sheet).toHaveAttribute('data-page', '2');
  await expect(sheet.getByLabel('Home state')).toBeFocused();
  await sheet.getByLabel('Home state').selectOption('Texas');
  await expect(page.getByTestId('form-status')).toHaveText('All 6 fields filled in.');

  await page.getByText('Keep it fillable').click();
  await page.getByRole('button', { name: 'Save the form' }).click();
  await isReady(page);
  const open1 = await download(page);
  expect(open1.name).toBe('rental-filled.pdf');
  const form = open1.doc.getForm();
  expect(form.getTextField('applicant.fullName').getText()).toBe('Ana Núñez');
  expect(form.getTextField('why').getText()).toBe('Close to work\nand sunny');
  expect(form.getCheckBox('pets').isChecked()).toBe(true);
  expect(form.getRadioGroup('lease').getSelected()).toBe('12 months');
  expect(form.getDropdown('home_state').getSelected()).toEqual(['Texas']);

  await page.getByRole('button', { name: 'Change the answers' }).click();
  await expect(page.getByTestId('form-status')).toHaveText('All 6 fields filled in.');
  await page.getByText('Lock the answers in').click();
  await page.getByRole('button', { name: 'Save the form' }).click();
  await isReady(page);
  const flat = await download(page);
  expect(flat.doc.catalog.has(PDFName.of('AcroForm'))).toBe(false);
  expect(flat.doc.getPage(0).node.Annots()).toBeUndefined();
  expect(flat.doc.getPageCount()).toBe(2);
  expect(outside).toEqual([]);
});

test('fills in as a list with the keyboard', async ({ page }) => {
  await open(page);
  await view(page, 'As a list');
  const list = page.getByTestId('field-list');
  await list.getByLabel(/Full name/).focus();
  await page.keyboard.type('Sam Lee');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1234567');
  await expect(list.getByLabel('Zip code')).toHaveValue('12345');
  await expect(list.getByText('5 of 5 characters')).toBeVisible();
  await page.getByRole('button', { name: 'Save the form' }).click();
  await isReady(page);
  await expect(page.getByText(/now part of the page/)).toBeVisible();
});

test('letters the font cannot write stop the save and say where', async ({ page }) => {
  await open(page);
  await view(page, 'As a list');
  await page.getByLabel(/Full name/).fill('Привет');
  await expect(page.getByRole('button', { name: 'Save the form' })).toBeDisabled();
  await page.getByRole('button', { name: 'Go to it' }).click();
  await expect(page.getByLabel(/Full name/)).toBeFocused();
});

test('a PDF without fields points to Sign PDF, a locked one says so', async ({ page }) => {
  await page.goto('./#/tools/fill-form');
  await page
    .getByTestId('file-input')
    .setInputFiles([{ name: 'plain.pdf', mimeType: 'application/pdf', buffer: makePdf(1) }]);
  await expect(page.getByRole('heading', { name: 'No fields to fill in' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator('main').getByRole('link', { name: 'Sign PDF' }).first()).toBeVisible();

  await page.reload();
  await page.goto('./#/tools/fill-form');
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
});
