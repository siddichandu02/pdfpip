import { expect, test } from '@playwright/test';
import { makePdf } from './make-pdf';

// A browser that has never been here: no tour seen, no badges.
test.use({ storageState: { cookies: [], origins: [] } });

test('first visit tour shows three stops and stays gone once done', async ({ page }) => {
  await page.goto('./');
  const card = page.getByRole('dialog', { name: 'Drop a file here' });
  await expect(card).toBeVisible();
  // The card stays inside the screen.
  const box = await card.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);

  await card.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('dialog', { name: 'Or pick a tool yourself' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  const last = page.getByRole('dialog', { name: 'Check it for yourself' });
  await expect(last).toBeVisible();
  await last.getByRole('button', { name: 'Got it' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a first merge earns two badges, shown on the about page', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pdfpip:tour', 'done');
    localStorage.setItem('pdfpip:story-ms', '0');
  });
  // Midday, so the late night badge does not join in.
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12));
  await page.goto('./#/tools/merge');
  await page.getByTestId('file-input').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: makePdf(1, 'a') },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: makePdf(1, 'b') },
  ]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  const news = page.getByTestId('badge-news');
  await expect(news).toContainText('First fold, Glued together', { timeout: 20_000 });
  await news.getByRole('link', { name: 'See all badges' }).click();
  const shelf = page.getByRole('region', { name: 'Pip’s badges' });
  await expect(shelf).toContainText('2 of 6 earned');
  await expect(shelf).toBeInViewport();
});
