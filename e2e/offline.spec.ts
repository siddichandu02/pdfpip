import { expect, test } from '@playwright/test';
import { makePdf } from './make-pdf';

test.use({ serviceWorkers: 'allow' });

const pdf = (name: string, pages = 1) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

test('after one visit the app opens and merges with no connection', async ({ page, context }) => {
  await page.goto('./');
  // Wait until the offline copy is stored and in charge of this page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r));
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('right in your browser');
  // The privacy check says the tools come from the copy on this device.
  await page.getByRole('button', { name: 'How can I check?' }).click();
  await expect(page.getByTestId('saved-copy')).toHaveAttribute('data-state', 'ready');
  await expect(page.getByTestId('offline-tip')).toContainText("You're offline");

  // A tool that was never opened online: its page, worker and pdf.js all come from the copy.
  await page.goto('./#/tools/merge');
  await page.getByTestId('file-input').setInputFiles([pdf('a.pdf', 1), pdf('b.pdf', 2)]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your PDF is ready' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(/2 files joined, 3 pages/)).toBeVisible();
});

test('can be installed: manifest and icons are served', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const res = await request.get(new URL(href ?? '', page.url()).href);
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as {
    display: string;
    icons: { src: string; purpose: string }[];
    start_url: string;
  };
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((i) => i.purpose)).toContain('maskable');
  for (const icon of manifest.icons) {
    const file = await request.get(new URL(icon.src, res.url()).href);
    expect(file.headers()['content-type']).toContain('image/png');
  }
});

test('files shared from another app open in the hero, without leaving the device', async ({
  page,
}) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== 'localhost') outside.push(r.url());
  });
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r));
  });

  // What the Android share sheet sends to the installed app: a form post to ./share.
  const landed = await page.evaluate(async () => {
    const form = new FormData();
    form.append('files', new File(['%PDF-1.7\n'], 'lease draft.pdf', { type: 'application/pdf' }));
    form.append('files', new File(['x'], 'beach.jpg', { type: 'image/jpeg' }));
    const res = await fetch('share', { method: 'POST', body: form });
    return res.url;
  });
  expect(landed).toMatch(/\/pdfpip\/(#\/\?shared)?$/);

  await page.goto('./#/?shared');
  await expect(page.getByRole('heading', { name: 'What should we do with it?' })).toBeVisible();
  await expect(page.getByTestId('hero-arrival')).toHaveText('Shared from another app');
  await expect(page.getByTestId('hero-drop-file')).toHaveText(/1 PDF and 1 image/);
  // The marker is gone, so a reload starts fresh.
  await expect(page).toHaveURL(/#\/$/);
  await page.reload();
  await expect(page.getByTestId('hero-arrival')).toHaveCount(0);
  expect(outside).toEqual([]);
});

test('the manifest offers PDFPip in the share sheet and "Open with"', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = (await (await request.get(new URL(href ?? '', page.url()).href)).json()) as {
    share_target: { action: string; method: string; params: { files: { accept: string[] }[] } };
    file_handlers: { accept: Record<string, string[]> }[];
  };
  expect(manifest.share_target.method).toBe('POST');
  expect(manifest.share_target.action).toBe('./share');
  expect(manifest.share_target.params.files[0]?.accept).toEqual(
    expect.arrayContaining(['application/pdf', 'image/jpeg', 'image/heic']),
  );
  expect(Object.keys(manifest.file_handlers[0]?.accept ?? {})).toContain('application/pdf');
});
