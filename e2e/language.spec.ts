import { expect, test } from '@playwright/test';

test('picks a language from the header and keeps it after a reload', async ({ page }) => {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') elsewhere.push(r.url());
  });

  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('menuitemradio', { name: /Español/ }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: /herramientas de PDF e imagen/ }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'Unir PDF' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Idioma: Español' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('en tu navegador');

  // Searching by the English name still finds the tool.
  await page.getByRole('searchbox', { name: 'Buscar herramientas' }).fill('merge');
  await expect(page.getByRole('heading', { name: 'Unir PDF' })).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test.describe('with a Hindi browser', () => {
  test.use({ locale: 'hi-IN' });

  test('starts in Hindi and names the tool page', async ({ page }) => {
    await page.goto('./#/tools/merge');
    await expect(page.getByRole('heading', { level: 1, name: 'PDF जोड़ें' })).toBeVisible();
    await expect(page).toHaveTitle('PDF जोड़ें | PDFPip');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  });
});
