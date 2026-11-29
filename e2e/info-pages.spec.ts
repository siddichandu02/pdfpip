import { expect, test } from '@playwright/test';

test('footer links reach privacy, questions and about', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const footer = page.getByRole('contentinfo');
  // Scroll from the page: Playwright's WebKit build on Windows won't scroll there itself.
  const reach = (name: string) =>
    footer.getByRole('link', { name }).evaluate((el) => el.scrollIntoView({ block: 'center' }));

  await reach('Privacy');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/#\/privacy$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'We never see your files.' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Privacy | PDFPip');

  await reach('Questions');
  await footer.getByRole('link', { name: 'Questions' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Questions, answered.' })).toBeVisible();

  await reach('About');
  await footer.getByRole('link', { name: 'About' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Small tools, kept close.' }),
  ).toBeVisible();
});

test('privacy page: live check reads zero and the diagram fits the screen', async ({ page }) => {
  await page.goto('./#/privacy');
  await expect(page.getByTestId('privacy-diagram')).toBeVisible();
  const proof = page.getByRole('region', { name: 'Privacy check' });
  await expect(proof.getByTestId('bytes-sent')).toHaveText('0');
  await expect(proof).toHaveAttribute('data-clean', 'true');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('privacy page forgets saved settings', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('pdfpip:sound', 'on');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('./#/privacy');
  const list = page.getByTestId('saved-settings');
  await expect(list).toContainText('Sound effects on');
  await page.getByRole('button', { name: 'Forget my settings' }).click();
  await expect(list).toContainText('Nothing saved right now.');
  expect(await page.evaluate(() => localStorage.getItem('pdfpip:sound'))).toBeNull();
});

test('faq search narrows the questions', async ({ page }) => {
  await page.goto('./#/faq');
  await page.getByRole('searchbox', { name: 'Search the questions' }).fill('gps');
  await expect(page.getByText('1 question matches.')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'What about the location saved in my photos?' }),
  ).toBeVisible();
});

test('palette opens the about page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard only');
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('about');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Small tools, kept close.' }),
  ).toBeVisible();
});
