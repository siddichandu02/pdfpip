import { expect, test, type Page } from '@playwright/test';
import { makePdf } from './make-pdf';
import { hasWebGL, withoutWebGL } from './webgl';

const pdf = (name: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(1, name),
});

async function pdfTransfer(page: Page) {
  return page.evaluateHandle(
    (b64) => {
      const dt = new DataTransfer();
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      dt.items.add(new File([bytes], 'a.pdf', { type: 'application/pdf' }));
      return dt;
    },
    Buffer.from(makePdf(1, 'a.pdf')).toString('base64'),
  );
}

/** The drop zone itself must still get the click wherever the canvas covers it. */
async function zoneTakesClicks(page: Page) {
  const zone = page.getByRole('button', { name: /(drop|choose) a file to start/i });
  const box = await zone.boundingBox();
  expect(box).not.toBeNull();
  const hit = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest('[role="button"]'),
    [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2],
  );
  expect(hit).toBe(true);
}

test('pip turns 3D on the drop card and reacts to the visitor', async ({ page }, info) => {
  await page.goto('./');
  test.skip(!(await hasWebGL(page)), 'this browser has no WebGL; the flat Pip is tested below');
  const stage = page.getByTestId('pip-stage');
  await expect(stage).toHaveAttribute('data-pip', '3d', { timeout: 10_000 });
  await expect(page.getByTestId('hero-pip-3d').locator('canvas')).toBeAttached();
  await expect(page.getByTestId('hero-pip-3d')).toHaveAttribute('aria-hidden', 'true');
  await expect(stage).toHaveAttribute('data-mood', 'idle');
  await zoneTakesClicks(page);

  if (!info.project.use.isMobile) {
    const card = await page.getByTestId('hero-drop').boundingBox();
    await page.mouse.move((card?.x ?? 0) + 40, (card?.y ?? 0) + 30);
    await expect(stage).toHaveAttribute('data-mood', 'hover');
    await page.mouse.move(5, 5);
    await expect(stage).toHaveAttribute('data-mood', 'idle');
  }

  // A tap on Pip sets off a reaction, then it goes back to playing.
  await stage.dispatchEvent('click');
  await expect(stage).toHaveAttribute('data-mood', 'react');
  await expect(stage).toHaveAttribute('data-mood', 'idle', { timeout: 4000 });

  // A file dragged over: Pip holds out its tray. Dropped: Pip catches it.
  const zone = page.getByTestId('hero-drop');
  const data = await pdfTransfer(page);
  await zone.dispatchEvent('dragenter', { dataTransfer: data });
  await expect(stage).toHaveAttribute('data-mood', 'drag');
  await zone.dispatchEvent('drop', { dataTransfer: data });
  await expect(stage).toHaveAttribute('data-mood', 'caught');
  const group = page.getByRole('group', { name: 'What should we do with it?' });
  await expect(group).toBeVisible();

  await group.getByRole('button', { name: 'Pick another' }).click();
  await expect(stage).toHaveAttribute('data-mood', /idle|hover/);

  // The 3D Pip is drawn from our own files only.
  const outside = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n)),
  );
  expect(outside).toEqual([]);
});

test('without WebGL the flat pip stays and the drop card works as before', async ({ page }) => {
  await withoutWebGL(page);
  await page.goto('./');
  const stage = page.getByTestId('pip-stage');
  await expect(stage.locator('svg[data-pose="wave"]')).toBeVisible();
  // Give the idle-time loader its chance; nothing should swap in.
  await page.waitForTimeout(3000);
  await expect(stage).toHaveAttribute('data-pip', 'flat');
  await expect(page.getByTestId('hero-pip-3d')).toHaveCount(0);
  await zoneTakesClicks(page);

  await page.getByTestId('hero-file-input').setInputFiles([pdf('a.pdf'), pdf('b.pdf')]);
  await expect(stage).toHaveAttribute('data-mood', 'caught');
  await page.getByRole('button', { name: /Merge PDF/ }).click();
  await expect(page).toHaveURL(/#\/tools\/merge$/);
  await expect(page.getByTestId('file-row')).toHaveCount(2);
});

test('the 3D canvas never takes keyboard focus', async ({ page }) => {
  await page.goto('./');
  const zone = page.getByRole('button', { name: /(drop|choose) a file to start/i });
  await zone.focus();
  await expect(zone).toBeFocused();
  await expect(page.locator('[data-testid="hero-pip-3d"] canvas[tabindex]')).toHaveCount(0);
  await expect(page.getByTestId('pip-stage')).not.toHaveAttribute('tabindex');
});

test('the drop button stays on the first screen of a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  const zone = page.getByRole('button', { name: /(drop|choose) a file to start/i });
  const box = await zone.boundingBox();
  expect((box?.y ?? 9999) + (box?.height ?? 0)).toBeLessThanOrEqual(640);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
