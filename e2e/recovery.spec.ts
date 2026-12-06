import { expect, test, type Page } from '@playwright/test';
import { makePng } from '../src/test/make-image';
import { hasWorkerCanvas } from './canvas';
import { makeForm } from './make-form';
import { makePdf } from './make-pdf';

const pdf = (name: string, pages = 1) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

interface Tool {
  name: string;
  path: string;
  worker: string;
  /** Add files and settings, then return the button that starts the job. */
  prepare: (page: Page) => Promise<ReturnType<Page['getByRole']>>;
}

const TOOLS: Tool[] = [
  {
    name: 'merge',
    path: 'merge',
    worker: 'merge',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('a.pdf'), pdf('b.pdf', 2)]);
      return page.getByRole('button', { name: 'Merge 2 PDFs' });
    },
  },
  {
    name: 'split',
    path: 'split',
    worker: 'split',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('book.pdf', 3)]);
      await expect(page.getByTestId('page-tile')).toHaveCount(3, { timeout: 15_000 });
      await page.getByLabel('Pages to keep').fill('1-2');
      return page.getByRole('button', { name: 'Extract 2 pages' });
    },
  },
  {
    name: 'rotate',
    path: 'rotate',
    worker: 'rotate',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('scan.pdf', 2)]);
      await page.getByRole('button', { name: 'Turn page 1 right' }).click({ timeout: 15_000 });
      return page.getByRole('button', { name: 'Save PDF' });
    },
  },
  {
    name: 'redact',
    path: 'redact',
    worker: 'redact',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('lease.pdf', 2)]);
      await page.getByRole('button', { name: 'Add a box' }).click({ timeout: 15_000 });
      return page.getByRole('button', { name: 'Redact for good' });
    },
  },
  {
    name: 'watermark',
    path: 'watermark',
    worker: 'watermark',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('deal.pdf', 2)]);
      await expect(page.getByTestId('mark-layer')).toBeVisible({ timeout: 15_000 });
      return page.getByRole('button', { name: 'Add watermark' });
    },
  },
  {
    name: 'pdf to images',
    path: 'pdf-to-images',
    worker: 'shots',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('slides.pdf', 2)]);
      await expect(page.getByTestId('px-150')).toBeVisible({ timeout: 15_000 });
      return page.getByRole('button', { name: 'Save 2 pictures' });
    },
  },
  {
    name: 'page numbers',
    path: 'page-numbers',
    worker: 'numbers',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('thesis.pdf', 2)]);
      await expect(page.getByTestId('preview-label')).toBeVisible({ timeout: 15_000 });
      return page.getByRole('button', { name: 'Add page numbers' });
    },
  },
  {
    name: 'images to pdf',
    path: 'images-to-pdf',
    worker: 'images',
    prepare: async (page) => {
      await page
        .getByTestId('file-input')
        .setInputFiles([
          { name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(makePng(40, 30)) },
        ]);
      return page.getByRole('button', { name: 'Make PDF' });
    },
  },
  {
    name: 'image to text',
    path: 'image-to-text',
    worker: 'ocr',
    prepare: async (page) => {
      // Any picture will do: no words is also an answer.
      await page
        .getByTestId('file-input')
        .setInputFiles([
          { name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(makePng(40, 30)) },
        ]);
      return page.getByRole('button', { name: 'Read the text' });
    },
  },
  {
    name: 'sign',
    path: 'sign',
    worker: 'sign',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('form.pdf', 2)]);
      await expect(page.getByText('Page 1 of 2')).toBeVisible({ timeout: 15_000 });
      await page.getByText('Type', { exact: true }).click();
      await page.getByLabel('Your name').fill('Alex Morgan');
      return page.getByRole('button', { name: 'Sign PDF' });
    },
  },
  {
    name: 'compress',
    path: 'compress-pdf',
    worker: 'compress',
    prepare: async (page) => {
      await page.getByTestId('file-input').setInputFiles([pdf('notes.pdf', 2)]);
      return page.getByRole('button', { name: 'Compress PDF' });
    },
  },
];

const finished = (page: Page) =>
  page.getByRole('heading', {
    name: /is ready|are ready|is smaller|already lean|are numbered|watermark is on|are out|is out|are on|No words found|is framed|palette is saved|GIF is ready/,
  });

/** Make the tool's worker file vanish, as it does when a deploy replaces the site. */
const loseWorker = (page: Page, worker: string) =>
  page.route(new RegExp(String.raw`/${worker}\.worker-[\w-]+\.js`), (route) =>
    route.fulfill({ status: 404, body: 'Not found' }),
  );

/** Answer the app's version check with a page that names a newer entry script. */
const announceNewVersion = (page: Page) =>
  page.route(/\/pdfpip\/\?check=/, async (route) => {
    const res = await route.fetch();
    const html = (await res.text()).replace(/assets\/index-[\w-]+\.js/, 'assets/index-NEWER123.js');
    await route.fulfill({ response: res, body: html });
  });

for (const tool of TOOLS) {
  test.describe(tool.name, () => {
    test('a failed run never sticks: try again works in the same session', async ({ page }) => {
      await page.goto(`./#/tools/${tool.path}`);
      await loseWorker(page, tool.worker);
      await (await tool.prepare(page)).click();
      await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

      await page.unrouteAll();
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect(finished(page)).toBeVisible({ timeout: 15_000 });
    });

    test('after a deploy it asks for a reload, and the reload works', async ({ page }) => {
      await page.goto(`./#/tools/${tool.path}`);
      await loseWorker(page, tool.worker);
      await announceNewVersion(page);
      await (await tool.prepare(page)).click();

      await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);

      await page.unrouteAll();
      // Wait for the new page itself; the old one is already "loaded".
      await Promise.all([
        page.waitForEvent('load'),
        page.getByRole('button', { name: 'Reload page' }).click(),
      ]);
      await (await tool.prepare(page)).click();
      await expect(finished(page)).toBeVisible({ timeout: 15_000 });
    });
  });
}

// Extract images looks through the PDF in its worker as soon as it is added,
// so a missing worker shows up there first, before Save is ever pressed.
test.describe('image watermark', () => {
  const mark = async (page: Page) => {
    await page.getByTestId('file-input').setInputFiles([
      {
        name: 'a.png',
        mimeType: 'image/png',
        buffer: Buffer.from(makePng(60, 40, [90, 80, 200])),
      },
    ]);
    await page.getByRole('button', { name: 'Watermark photo' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/image-watermark');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'mark-photos');
    await mark(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/image-watermark');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'mark-photos');
    await announceNewVersion(page);
    await mark(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('collage', () => {
  const make = async (page: Page) => {
    const png = (name: string) => ({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(makePng(60, 40, [90, 80, 200])),
    });
    await page.getByTestId('file-input').setInputFiles([png('a.png'), png('b.png')]);
    await page.getByRole('button', { name: 'Make the collage' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/collage');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'collage');
    await make(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/collage');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'collage');
    await announceNewVersion(page);
    await make(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('screenshot', () => {
  const frame = async (page: Page) => {
    await page.getByTestId('file-input').setInputFiles([
      {
        name: 'shot.png',
        mimeType: 'image/png',
        buffer: Buffer.from(makePng(80, 50, [40, 120, 200])),
      },
    ]);
    await page.getByRole('button', { name: 'Save framed screenshot' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/screenshot');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'beautify');
    await frame(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/screenshot');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'beautify');
    await announceNewVersion(page);
    await frame(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('colour palette', () => {
  const save = async (page: Page) => {
    await page.getByTestId('file-input').setInputFiles([
      {
        name: 'sunset.png',
        mimeType: 'image/png',
        buffer: Buffer.from(makePng(80, 50, [240, 120, 40])),
      },
    ]);
    await page.getByRole('button', { name: 'Save palette' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/palette');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'palette');
    await save(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/palette');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'palette');
    await announceNewVersion(page);
    await save(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('favicon maker', () => {
  const save = async (page: Page) => {
    await page.getByTestId('file-input').setInputFiles([
      {
        name: 'logo.png',
        mimeType: 'image/png',
        buffer: Buffer.from(makePng(64, 64, [76, 201, 240])),
      },
    ]);
    await page.getByRole('button', { name: 'Save icons' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/favicon');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'icons');
    await save(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/favicon');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'icons');
    await announceNewVersion(page);
    await save(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('images to gif', () => {
  const save = async (page: Page) => {
    await page.getByTestId('file-input').setInputFiles(
      ['a.png', 'b.png'].map((name, i) => ({
        name,
        mimeType: 'image/png',
        buffer: Buffer.from(makePng(48, 48, [200 * i, 120, 60])),
      })),
    );
    await page.getByRole('button', { name: 'Make the GIF' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/images-to-gif');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'gif');
    await save(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/images-to-gif');
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
    await loseWorker(page, 'gif');
    await announceNewVersion(page);
    await save(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe('extract images', () => {
  const pngPdf = async () => {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.addPage().drawImage(await doc.embedPng(makePng(80, 60)), { x: 10, y: 10 });
    return { name: 'pics.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
  };

  test('a failed look-through never sticks: try again works', async ({ page }) => {
    await page.goto('./#/tools/extract-images');
    await loseWorker(page, 'pictures');
    await page.getByTestId('file-input').setInputFiles([await pngPdf()]);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('button', { name: 'Save the picture' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload, and the reload works', async ({ page }) => {
    await page.goto('./#/tools/extract-images');
    await loseWorker(page, 'pictures');
    await announceNewVersion(page);
    await page.getByTestId('file-input').setInputFiles([await pngPdf()]);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });

    await page.unrouteAll();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Reload page' }).click(),
    ]);
    await page.getByTestId('file-input').setInputFiles([await pngPdf()]);
    await page.getByRole('button', { name: 'Save the picture' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });
});

// Edit metadata also reads the file in its worker as soon as it is added.
test.describe('edit metadata', () => {
  const plain = () => ({ name: 'plain.pdf', mimeType: 'application/pdf', buffer: makePdf(1) });
  const retitle = async (page: Page) => {
    await page.getByLabel('Title', { exact: true }).fill('New title');
    await page.getByRole('button', { name: 'Save the PDF' }).click();
  };

  test('a failed read never sticks: try again works', async ({ page }) => {
    await page.goto('./#/tools/edit-metadata');
    await loseWorker(page, 'details');
    await page.getByTestId('file-input').setInputFiles([plain()]);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await retitle(page);
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload, and the reload works', async ({ page }) => {
    await page.goto('./#/tools/edit-metadata');
    await loseWorker(page, 'details');
    await announceNewVersion(page);
    await page.getByTestId('file-input').setInputFiles([plain()]);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });

    await page.unrouteAll();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Reload page' }).click(),
    ]);
    await page.getByTestId('file-input').setInputFiles([plain()]);
    await retitle(page);
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });
});

// Fill form looks for fields in its worker as soon as the file is added.
test.describe('fill form', () => {
  const flatten = async (page: Page) =>
    page.getByRole('button', { name: 'Flatten the form' }).click();

  test('a failed read never sticks: try again works', async ({ page }) => {
    await page.goto('./#/tools/fill-form');
    await loseWorker(page, 'forms');
    await page.getByTestId('file-input').setInputFiles([await makeForm()]);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await flatten(page);
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload, and the reload works', async ({ page }) => {
    await page.goto('./#/tools/fill-form');
    await loseWorker(page, 'forms');
    await announceNewVersion(page);
    await page.getByTestId('file-input').setInputFiles([await makeForm()]);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });

    await page.unrouteAll();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Reload page' }).click(),
    ]);
    await page.getByTestId('file-input').setInputFiles([await makeForm()]);
    await flatten(page);
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('qr code', () => {
  const make = async (page: Page) => {
    await page.getByRole('textbox', { name: 'Link' }).fill('example.com');
    await page.getByRole('button', { name: 'Make QR code' }).click();
  };

  test('a failed run never sticks: try again works in the same session', async ({ page }) => {
    await page.goto('./#/tools/qr-code');
    await loseWorker(page, 'qr');
    await make(page);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(finished(page)).toBeVisible({ timeout: 15_000 });
  });

  test('after a deploy it asks for a reload', async ({ page }) => {
    await page.goto('./#/tools/qr-code');
    await loseWorker(page, 'qr');
    await announceNewVersion(page);
    await make(page);
    await expect(page.getByRole('heading', { name: 'A newer version is ready' })).toBeVisible({
      timeout: 15_000,
    });
  });
});

test('merge recovers from a broken file without a reload', async ({ page }) => {
  await page.goto('./#/tools/merge');
  await page
    .getByTestId('file-input')
    .setInputFiles([
      pdf('fine.pdf'),
      { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 nope') },
    ]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  await expect(page.getByRole('alert')).toContainText('broken.pdf', { timeout: 15_000 });

  await page.getByRole('button', { name: 'Back to your files' }).click();
  await page.getByRole('button', { name: 'Remove broken.pdf' }).click();
  await page.getByTestId('file-input').setInputFiles([pdf('also-fine.pdf', 2)]);
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  await expect(page.getByText(/2 files joined, 3 pages/)).toBeVisible({ timeout: 15_000 });
});
