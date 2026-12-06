import { expect, test } from '@playwright/test';
import { withoutWebGL } from './webgl';

// The flat Pip on home. Where WebGL works a 3D Pip takes over the drop card
// after load (see hero-pip.spec.ts), so these run as a browser without it.
const FLAT_HOME = [
  'pip waves on the home page',
  'pip holds still with reduced motion',
  'pip dresses up for the tool card under the mouse',
  'petting pip floats hearts and five quick pets make it flip',
  'pip dozes off when home is left alone and wakes on a key press',
];
test.beforeEach(async ({ page }, info) => {
  if (FLAT_HOME.includes(info.title)) await withoutWebGL(page);
});

test('pip waves on the home page', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('svg[data-pose="wave"]:visible')).toHaveCount(1);
});

test('pip holds still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const pip = page.locator('svg[data-pose="wave"]:visible');
  await expect(pip).toHaveAttribute('data-animated', 'false');
});

test('lab page shows the wait screen progress', async ({ page }) => {
  await page.goto('./#/lab/pip');
  // The 3D layers start up here, which is slow on CI machines.
  await expect(page.getByRole('heading', { level: 1, name: 'Pip lab' })).toBeVisible({
    timeout: 25_000,
  });
  await page.getByRole('heading', { name: 'Wait screen' }).scrollIntoViewIfNeeded();
  const bar = page.getByRole('progressbar', { name: 'Merging 3 PDFs' });
  await expect(bar).toHaveAttribute('aria-valuenow', '40');
  await page.getByRole('slider', { name: 'Progress' }).fill('1');
  await expect(bar).toHaveAttribute('aria-valuenow', '100');
  // Every stage below shares the slider (they mount as they come near the
  // screen); the ones on screen all reach the last step.
  await bar.scrollIntoViewIfNeeded();
  const split = page.getByRole('progressbar', { name: 'Splitting report.pdf' });
  await expect(split).toHaveAttribute('aria-valuenow', '100');
  const last = page
    .getByRole('region')
    .filter({ has: page.getByRole('progressbar', { name: /Merging 3 PDFs|Splitting report/ }) })
    .getByRole('listitem')
    .filter({ hasText: 'Packing it up' });
  await expect(last).toHaveCount(2);
  for (const item of await last.all()) await expect(item).toHaveAttribute('aria-current', 'step');
});

test('lab page has no horizontal scroll', async ({ page }) => {
  await page.goto('./#/lab/pip');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('pip dresses up for the tool card under the mouse', async ({ page }, info) => {
  test.skip(!!info.project.use.isMobile, 'needs a mouse');
  await page.goto('./');
  const hero = page.getByTestId('hero-drop').locator('..');
  await page.getByRole('link', { name: 'Merge PDF' }).hover();
  await expect(hero.locator('[data-accessory="chef-hat"]')).toBeVisible();
  await page.getByRole('link', { name: 'Split PDF' }).hover();
  await expect(hero.locator('[data-accessory="knife"]')).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(hero.locator('[data-accessory]')).toHaveCount(0);
});

test('petting pip floats hearts and five quick pets make it flip', async ({ page }) => {
  await page.goto('./');
  const pet = page.getByTestId('pet-pip').filter({ visible: true });
  await expect(pet).toBeVisible();
  await pet.click();
  await expect(pet.locator('[data-part="heart"]').first()).toBeAttached();
  // Pip hops after each pet, so a real click would wait for it to land and
  // a busy machine could stretch the burst past its window.
  for (let i = 0; i < 4; i++) await pet.dispatchEvent('click');
  await expect(pet).toHaveAttribute('data-flipping', 'true');
  await expect(pet.locator('svg[data-pose="celebrate"]')).toHaveCount(1);
  await expect(pet).not.toHaveAttribute('data-flipping', 'true');
  await expect(pet.locator('svg[data-pose="wave"]')).toHaveCount(1);
});

test('pip dozes off when home is left alone and wakes on a key press', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  const pip = page.locator('svg[data-pose="wave"]:visible');
  await expect(pip).toHaveCount(1);
  await page.clock.fastForward(46_000);
  const sleeping = page.locator('svg[data-asleep="true"]:visible');
  await expect(sleeping).toHaveCount(1);
  await expect(sleeping.locator('[data-part="snooze"]')).toBeAttached();
  await page.keyboard.press('Shift');
  await expect(sleeping).toHaveCount(0);
  await expect(pip).toHaveCount(1);
});

test('typing pip calls pip over to say hi, but not inside a text field', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Search tools' }).click();
  const palette = page.getByRole('dialog', { name: /search tools and actions/i });
  await palette.getByRole('combobox').pressSequentially('pip');
  await expect(page.getByTestId('pip-dash')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(palette).toHaveCount(0);

  await page.keyboard.type('pip');
  const dash = page.getByTestId('pip-dash');
  await expect(dash).toBeVisible();
  await expect(dash.getByText('Hi! You found me.')).toBeVisible();
  await expect(dash).toHaveCount(0, { timeout: 8000 });
});
