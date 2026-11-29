import { expect, test } from '@playwright/test';
import { TOOLS } from '../src/tools';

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

    const input = page.getByTestId('file-input');
    const accept = (await input.getAttribute('accept')) ?? '';
    if (tool.input.kind === 'pdf') expect(accept).toContain('pdf');
    else expect(accept).toMatch(/image|jpe?g|png/);
    expect(await input.evaluate((el: HTMLInputElement) => el.multiple)).toBe(tool.input.multiple);

    expect(errors).toEqual([]);
  });
}
