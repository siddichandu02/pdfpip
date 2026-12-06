import { expect, test } from '@playwright/test';

const grid = (page: import('@playwright/test').Page) =>
  page
    .getByRole('region', { name: /all tools/i })
    .getByRole('list')
    .getByRole('link');

test('search narrows the grid and can be reset', async ({ page }) => {
  await page.goto('./');
  await expect(grid(page)).toHaveCount(26);

  await page.getByRole('searchbox', { name: /search tools/i }).fill('compress');
  await expect(grid(page)).toHaveCount(2);

  await page.getByRole('searchbox').fill('teleport');
  await expect(page.getByRole('heading', { name: /no tool called/i })).toBeVisible();
  await page.getByRole('button', { name: /show all tools/i }).click();
  await expect(grid(page)).toHaveCount(26);
});

test('category filter shows only image tools', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: /image/i }).click();
  await expect(grid(page)).toHaveCount(12);
  // Image tools keep their shelves: the first one sits on "Edit and sign".
  await expect(grid(page).first()).toHaveAccessibleName('Watermark image');
});

test('shelves: jump to one, and search lists matches from every shelf', async ({ page }) => {
  await page.goto('./');
  const region = page.getByRole('region', { name: /all tools/i });
  await region
    .getByRole('navigation', { name: /jump to a shelf/i })
    .getByRole('button', { name: /make something new/i })
    .click();
  const heading = region.getByRole('heading', { level: 3, name: /make something new/i });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();

  await page.getByRole('radio', { name: /pdf/i }).click();
  await page.getByRole('searchbox', { name: /search tools/i }).fill('gif');
  await expect(page.getByRole('heading', { name: /no pdf tool called “gif”/i })).toBeVisible();
  await page.getByRole('button', { name: /show image tools/i }).click();
  await expect(grid(page)).toHaveCount(1);
  await expect(grid(page).first()).toHaveAccessibleName('Images to GIF');
});

test('a new tool loses its badge once it has been opened', async ({ page }) => {
  // Pretend it is the day after the GIF tool went live.
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'));
  await page.goto('./');
  const card = page.getByRole('link', { name: 'Images to GIF', exact: true });
  await expect(card).toHaveAccessibleDescription(/^New /);
  await card.click();
  await expect(page).toHaveURL(/#\/tools\/images-to-gif$/);
  // The tool page arrives after the route change animation.
  await expect(page.getByRole('heading', { level: 1, name: 'Images to GIF' })).toBeVisible();
  await page.goBack();
  // Scoped to the grid card: the "Opened lately" row now has a link with the same name.
  await expect(
    page.locator('[data-card]').filter({ hasText: 'Images to GIF' }),
  ).not.toHaveAccessibleDescription(/^New /);
});

test('keyboard: slash to search, enter on a card opens it', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile, 'keyboard only');
  // Safari only moves Tab onto links when the user turns that on.
  test.skip(browserName === 'webkit', 'Safari skips links on Tab by default');
  await page.goto('./');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('sign');
  await expect(grid(page)).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /clear search/i })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(grid(page).first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/tools\/sign$/);
});

test('grid has no horizontal scroll on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  await page.getByRole('region', { name: /all tools/i }).scrollIntoViewIfNeeded();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
