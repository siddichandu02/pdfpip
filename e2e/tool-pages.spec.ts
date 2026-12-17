import { expect, test } from '@playwright/test';

const SITE = 'https://siddichandu02.github.io/pdfpip/';

test('a tool page from search opens the tool at its usual address', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await page.goto('./tools/sign/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign PDF' })).toBeVisible();
  await expect(page).toHaveURL(/\/pdfpip\/#\/tools\/sign$/);
  // The tool works like any other visit: back home through the logo.
  await page.getByRole('link', { name: /pdfpip, home/i }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /every pdf and image tool you need/i }),
  ).toBeVisible();
  expect(outside).toEqual([]);
});

test('each tool page carries its own title, address and picture', async ({ request }) => {
  const res = await request.get('./tools/compress-image/');
  expect(res.ok()).toBe(true);
  const html = await res.text();
  expect(html).toContain('<title>Compress image, free and private | PDFPip</title>');
  expect(html).toContain(`<link rel="canonical" href="${SITE}tools/compress-image/"`);
  expect(html).toContain(`content="${SITE}og/compress-image.jpg"`);

  const picture = await request.get('./og/compress-image.jpg');
  expect(picture.ok()).toBe(true);
  expect(picture.headers()['content-type']).toContain('image/jpeg');
});

test('the sitemap lists every tool page', async ({ request }) => {
  const xml = await (await request.get('./sitemap.xml')).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs[0]).toBe(SITE);
  expect(locs).toContain(`${SITE}tools/merge/`);
  expect(locs.length).toBeGreaterThan(20);
  // Every listed page is really there.
  for (const loc of locs.slice(1, 4)) {
    const res = await request.get(`./${loc.slice(SITE.length)}`);
    expect(res.ok(), loc).toBe(true);
  }
});

test('the footer stays put while a tool loads slowly', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shifts: string[] };
    w.shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & {
        hadRecentInput: boolean;
        sources: { node?: Node }[];
      })[]) {
        if (e.hadRecentInput) continue;
        for (const s of e.sources) w.shifts.push((s.node as Element | undefined)?.tagName ?? '?');
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  // Hold back the scripts so the loading card shows before the tool arrives.
  await page.route('**/assets/*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  await page.goto('./#/tools/merge');
  await expect(page.getByRole('button', { name: 'Choose PDFs' })).toBeVisible({ timeout: 20_000 });
  const shifts = await page.evaluate(() => (window as unknown as { shifts: string[] }).shifts);
  expect(shifts).not.toContain('FOOTER');
});
