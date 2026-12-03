import { expect, test } from '@playwright/test';
import { TOOLS } from '../src/tools';
import { hasWorkerCanvas } from './canvas';

// A quick pass over every tool page: it opens cleanly, names itself, asks for
// the right kind of file and throws nothing on the way. The deeper flows live
// in each tool's own spec.
for (const tool of TOOLS) {
  test(`${tool.name} opens cleanly and asks for the right files`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(`./#/tools/${tool.id}`);
    await expect(page.getByRole('heading', { level: 1, name: tool.name })).toBeVisible();
    await expect(page).toHaveTitle(`${tool.name} | PDFPip`);
    await expect(page.getByText('Being built right now')).toHaveCount(0);
    if (tool.needsCanvas && !(await hasWorkerCanvas(page))) {
      await expect(page.getByTestId('browser-too-old')).toBeVisible();
      expect(errors).toEqual([]);
      return;
    }

    if (!tool.input) {
      await expect(page.locator('[data-main-action]')).toBeVisible();
      await expect(page.getByTestId('file-input')).toHaveCount(0);
      expect(errors).toEqual([]);
      return;
    }

    const input = page.getByTestId('file-input');
    const accept = (await input.getAttribute('accept')) ?? '';
    if (tool.input.kind === 'pdf') expect(accept).toContain('pdf');
    else expect(accept).toMatch(/image|jpe?g|png/);
    expect(await input.evaluate((el: HTMLInputElement) => el.multiple)).toBe(tool.input.multiple);

    expect(errors).toEqual([]);
  });
}

test('photo tools explain what to do on a browser without a worker canvas', async ({ page }) => {
  await page.addInitScript(() => {
    // Safari before 16.4.
    delete (window as { OffscreenCanvas?: unknown }).OffscreenCanvas;
  });
  for (const tool of TOOLS.filter((t) => t.needsCanvas)) {
    await page.goto(`./#/tools/${tool.id}`);
    await expect(
      page.getByRole('heading', { name: "This browser can't redraw photos yet" }),
    ).toBeVisible();
    await expect(page.getByTestId('file-input')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'See the other tools' }).click();
  await expect(page).toHaveURL(/#\/$/);

  // Tools that never redraw photos are untouched.
  await page.goto('./#/tools/merge');
  await expect(page.getByTestId('file-input')).toBeAttached();
  await expect(page.getByTestId('browser-too-old')).toHaveCount(0);
});
