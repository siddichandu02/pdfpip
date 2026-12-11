import { expect, test, type Page } from '@playwright/test';
import { makePdf } from './make-pdf';
import { hasWebGL, withoutWebGL } from './webgl';

const pdf = (name: string, pages = 1) => ({
  name,
  mimeType: 'application/pdf',
  buffer: makePdf(pages, name),
});

/** Requests that left this site (none are allowed). */
function watchOutside(page: Page, baseURL: string | undefined) {
  const origin = new URL(baseURL ?? '').origin;
  const outside: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) outside.push(url);
  });
  return outside;
}

const pilots = (page: Page) => page.getByRole('region', { name: '3D pilots' });

test('the lab shows 2D and 3D Pip side by side in the same colour', async ({ page }) => {
  await page.goto('./#/lab/pip');
  test.skip(!(await hasWebGL(page)), 'this browser has no WebGL');
  const compare = page.getByTestId('pip-compare');
  await expect(compare.getByRole('img', { name: 'Flat Pip in coral' })).toBeVisible();
  const still = compare.getByTestId('pip-still-3d');
  await expect(still).toHaveAttribute('data-drawn', 'true');
  await page.getByRole('button', { name: 'violet' }).click();
  await expect(compare.getByRole('img', { name: 'Flat Pip in violet' })).toBeVisible();
  await page.getByRole('button', { name: '2x' }).click();
  await expect(still).toHaveAttribute('data-drawn', 'true');
  // The canvas draws at the picked density.
  const ratio = await still
    .locator('canvas')
    .evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth);
  expect(ratio).toBeCloseTo(2, 1);
});

test('the lab plays every 3D scene to the end', async ({ page, baseURL }) => {
  // Twenty-four stages, each scrolled to and played to its finale.
  test.setTimeout(290_000);
  const outside = watchOutside(page, baseURL);
  await page.goto('./#/lab/pip');
  test.skip(!(await hasWebGL(page)), 'this browser has no WebGL; the flat scenes are tested below');
  const bench = pilots(page);
  // Stages only mount near the screen (each 3D scene needs WebGL contexts), so scroll to each.
  const stages = bench.locator('.grid > div');
  const show = async (i: number) => {
    await stages.nth(i).scrollIntoViewIfNeeded();
  };
  const marker = bench.getByTestId('marker-scene');
  const jar = bench.getByTestId('jar-scene');
  const bread = bench.getByTestId('bread-scene');
  const pizza = bench.getByTestId('pizza-scene');
  const quill = bench.getByTestId('quill-scene');
  const suitcase = bench.getByTestId('suitcase-scene');
  const scrapbook = bench.getByTestId('scrapbook-scene');
  const wash = bench.getByTestId('wash-scene');
  const tailor = bench.getByTestId('tailor-scene');
  const shredder = bench.getByTestId('shredder-scene');
  const cards = bench.getByTestId('cards-scene');
  const stamp = bench.getByTestId('stamp-scene');
  const roller = bench.getByTestId('roller-scene');
  const camera = bench.getByTestId('camera-scene');
  const fishing = bench.getByTestId('fishing-scene');
  const folder = bench.getByTestId('folder-scene');
  const pencil = bench.getByTestId('pencil-scene');
  const lens = bench.getByTestId('lens-scene');
  const blocks = bench.getByTestId('blocks-scene');
  const board = bench.getByTestId('board-scene');
  const frame = bench.getByTestId('frame-scene');
  const paint = bench.getByTestId('paint-scene');
  const ray = bench.getByTestId('ray-scene');
  const flip = bench.getByTestId('flipbook-scene');
  const print = bench.getByTestId('print-scene');

  // The 3D Pip takes over from the flat one in every scene.
  await expect(marker).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(marker.getByTestId('pip-3d').locator('canvas')).toBeAttached();
  // The flat ink still follows the story under the 3D marker.
  await expect(marker).toHaveAttribute('data-marked', /[1-4]/, { timeout: 8_000 });
  // On phones the stages stack, so the jar is a scroll away.
  await show(1);
  await expect(jar).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(jar.getByTestId('pip-3d').locator('canvas')).toBeAttached();
  await show(2);
  await expect(bread).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(bread.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'split');
  await show(3);
  await expect(pizza).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(pizza.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'rotate');
  // The flat pages step aside for the 3D ones.
  await expect(pizza.locator('[data-part="page-spinning"]')).toHaveCount(0);
  await show(4);
  await expect(quill).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(quill.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'sign');
  // The flat desk steps aside for the 3D one; the helper keeps fanning.
  await expect(quill.locator('[data-part="desk-flat"]')).toBeHidden();
  await expect(quill.locator('[data-job="fan"]')).toHaveCount(1);
  await show(5);
  await expect(suitcase).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(suitcase.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'compress');
  // The flat case steps aside for the 3D one; the helper keeps shoving.
  await expect(suitcase.locator('[data-part="case-flat"]')).toBeHidden();
  await expect(suitcase.locator('[data-job="shove"]')).toHaveCount(1);
  await show(6);
  await expect(scrapbook).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(scrapbook.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'images');
  // The flat book steps aside for the 3D one; the helper keeps gluing.
  await expect(scrapbook.locator('[data-part="book-flat"]')).toBeHidden();
  await expect(scrapbook.locator('[data-job="glue"]')).toHaveCount(1);
  await show(7);
  await expect(wash).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(wash.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'convert');
  // The flat machine steps aside for the 3D one; the helper keeps shaking soap in.
  await expect(wash.locator('[data-part="washer-flat"]')).toBeHidden();
  await expect(wash.locator('[data-job="soap"]')).toHaveCount(1);
  await show(8);
  await expect(tailor).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(tailor.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'resize');
  // The flat table steps aside for the 3D one; the helper keeps the tape measure taut.
  await expect(tailor.locator('[data-part="tailor-flat"]')).toBeHidden();
  await expect(tailor.locator('[data-job="measure"]')).toHaveCount(1);
  await show(9);
  await expect(shredder).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(shredder.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'exif');
  // The flat shredder steps aside for the 3D one; the helper keeps sweeping.
  await expect(shredder.locator('[data-part="shredder-flat"]')).toBeHidden();
  await expect(shredder.locator('[data-job="sweep"]')).toHaveCount(1);
  await show(10);
  await expect(cards).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(cards.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'organize');
  // The flat table steps aside for the 3D one; the helper keeps carrying strays.
  await expect(cards.locator('[data-part="cards-flat"]')).toBeHidden();
  await expect(cards.locator('[data-job="carry"]')).toHaveCount(1);
  await show(11);
  await expect(stamp).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(stamp.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'numbers');
  // The flat desk steps aside for the 3D one; the helper keeps fetching sheets.
  await expect(stamp.locator('[data-part="stamp-flat"]')).toBeHidden();
  await expect(stamp.locator('[data-job="feed"]')).toHaveCount(1);
  await show(12);
  await expect(roller).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(roller.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'watermark');
  // The flat easel steps aside for the 3D one; the helper keeps topping up the paint.
  await expect(roller.locator('[data-part="roller-flat"]')).toBeHidden();
  await expect(roller.locator('[data-job="refill"]')).toHaveCount(1);
  await show(13);
  await expect(camera).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(camera.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'pdf-images');
  // The flat camera and line step aside for the 3D ones; the helper keeps feeding pages.
  await expect(camera.locator('[data-part="camera-flat"]')).toBeHidden();
  await expect(camera.locator('[data-job="feed"]')).toHaveCount(1);
  await show(14);
  await expect(fishing).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(fishing.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'extract');
  // The flat pond and bucket step aside for the 3D ones; the helper keeps netting.
  await expect(fishing.locator('[data-part="fishing-flat"]')).toBeHidden();
  await expect(fishing.locator('[data-job="net"]')).toHaveCount(1);
  await show(15);
  await expect(folder).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(folder.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'details');
  // The flat desk and folder step aside for the 3D ones; the helper keeps clearing scraps.
  await expect(folder.locator('[data-part="folder-flat"]')).toBeHidden();
  await expect(folder.locator('[data-job="clear"]')).toHaveCount(1);
  await show(16);
  await expect(pencil).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(pencil.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'forms');
  // The flat clipboard and pencil step aside for the 3D ones; the helper keeps sweeping.
  await expect(pencil.locator('[data-part="pencil-flat"]')).toBeHidden();
  await expect(pencil.locator('[data-job="sweep"]')).toHaveCount(1);
  await show(17);
  await expect(lens).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(lens.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'ocr');
  // The flat photo and glass step aside for the 3D ones; the helper keeps carrying letters.
  await expect(lens.locator('[data-part="lens-flat"]')).toBeHidden();
  await expect(lens.locator('[data-job="carry"]')).toHaveCount(1);
  await show(18);
  await expect(blocks).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(blocks.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'qr');
  // The flat table and blocks step aside for the 3D ones; the helper keeps tapping rows level.
  await expect(blocks.locator('[data-part="blocks-flat"]')).toBeHidden();
  await expect(blocks.locator('[data-job="tap"]')).toHaveCount(1);
  await show(19);
  await expect(board).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(board.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'collage');
  // The flat board steps aside for the 3D one; the helper screws in the bulbs instead.
  await expect(board.locator('[data-part="board-flat"]')).toBeHidden();
  await expect(board.locator('[data-job="lights"]')).toHaveCount(1);

  await show(20);
  await expect(frame).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(frame.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'shot');
  // The flat easel steps aside for the turntable; the helper keeps carrying sticks.
  await expect(frame.locator('[data-part="frame-flat"]')).toBeHidden();
  await expect(frame.locator('[data-job="carry"]')).toHaveCount(1);

  await show(21);
  await expect(paint).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(paint.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'palette');
  // The flat easel and cans step aside for the 3D ones; the helper keeps carrying lids.
  await expect(paint.locator('[data-part="paint-flat"]')).toBeHidden();
  await expect(paint.locator('[data-job="carry"]')).toHaveCount(1);

  await show(22);
  await expect(ray).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(ray.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'favicon');
  // The flat stand and rack step aside for the 3D ones; the helper keeps carrying copies.
  await expect(ray.locator('[data-part="ray-flat"]')).toBeHidden();
  await expect(ray.locator('[data-job="carry"]')).toHaveCount(1);

  await show(23);
  await expect(flip).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(flip.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'gif');
  // The flat easel and book step aside for the 3D ones; the helper keeps feeding photos.
  await expect(flip.locator('[data-part="flip-flat"]')).toBeHidden();
  await expect(flip.locator('[data-job="feed"]')).toHaveCount(1);

  await show(24);
  await expect(print).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(print.getByTestId('pip-3d')).toHaveAttribute('data-kind', 'photo-mark');
  // The flat belt and drum step aside for the 3D press; the helper keeps running on the drum.
  await expect(print.locator('[data-part="print-flat"]')).toBeHidden();
  await expect(print.locator('[data-job="run"]')).toHaveCount(1);

  // Every scene reaches its finale.
  await expect(print).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(print).toHaveAttribute('data-hung', '4');
  await show(23);
  await expect(flip).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(flip).toHaveAttribute('data-flips', '6');
  await show(22);
  await expect(ray).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(ray).toHaveAttribute('data-zaps', '6');
  await expect(ray).toHaveAttribute('data-in-tab', 'true');
  await show(21);
  await expect(paint).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(paint).toHaveAttribute('data-full', '5');
  await show(20);
  await expect(frame).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(frame).toHaveAttribute('data-sides', '4');
  await expect(frame).toHaveAttribute('data-hung', 'true');
  await show(19);
  await expect(board).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(board).toHaveAttribute('data-pinned', '6');
  await expect(board).toHaveAttribute('data-lit', '9');
  await show(18);
  await expect(blocks).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(blocks).toHaveAttribute('data-laid', '25');
  await show(17);
  await expect(lens).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(lens).toHaveAttribute('data-letters', '28');
  await show(16);
  await expect(pencil).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(pencil).toHaveAttribute('data-written', '4');
  await expect(pencil).toHaveAttribute('data-flat', 'true');
  await show(15);
  await expect(folder).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(folder).toHaveAttribute('data-written', 'Board minutes');
  await show(14);
  await expect(fishing).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(fishing).toHaveAttribute('data-caught', '4');
  await show(13);
  await expect(camera).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(camera).toHaveAttribute('data-shots', '6');
  await show(12);
  await expect(roller).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(roller).toHaveAttribute('data-painted', '4');
  await show(11);
  await expect(stamp).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(stamp).toHaveAttribute('data-stamped', '5');
  await show(10);
  await expect(cards).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(cards).toHaveAttribute('data-landed', '6');
  await show(9);
  await expect(shredder).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(shredder).toHaveAttribute('data-shredded', '3');
  await show(8);
  await expect(tailor).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(tailor).toHaveAttribute('data-cut', '100');
  await show(7);
  await expect(wash).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(wash).toHaveAttribute('data-lit', '12');
  await show(6);
  await expect(scrapbook).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(scrapbook).toHaveAttribute('data-pinned', '4');
  await show(5);
  await expect(suitcase).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(suitcase).toHaveAttribute('data-zipped', 'true');
  await show(4);
  await expect(quill).toHaveAttribute('data-phase', 'done');
  await show(3);
  await expect(pizza).toHaveAttribute('data-act', 'finale');
  await expect(pizza).toHaveAttribute('data-landed', '5');
  await show(2);
  await expect(bread).toHaveAttribute('data-act', 'finale');
  await expect(bread).toHaveAttribute('data-cut', '6');
  // The helper still pushed the loaf and cheers at the end, in 3D as in the flat scene.
  await expect(bread).toHaveAttribute('data-helper', 'cheer');
  await show(1);
  await expect(jar).toHaveAttribute('data-act', 'finale');
  // With the 3D Pip stirring, three helpers toss pages instead of two.
  await expect(jar).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
  await expect(jar.locator('[data-job="toss"]')).toHaveCount(3);
  await show(0);
  await expect(marker).toHaveAttribute('data-act', 'finale');

  // Play again starts the story over.
  await bench.getByRole('button', { name: 'Play again' }).click();
  await expect(marker).toHaveAttribute('data-act', 'mark');
  expect(outside).toEqual([]);
});

test.describe('with the real story length', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('merging a real file plays the 3D jar scene', async ({ page, baseURL }) => {
    const outside = watchOutside(page, baseURL);
    await page.goto('./#/tools/merge');
    test.skip(!(await hasWebGL(page)), 'this browser has no WebGL');
    await page.getByTestId('file-input').setInputFiles([pdf('one.pdf', 2), pdf('two.pdf')]);
    await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
    const jar = page.getByTestId('jar-scene');
    await expect(jar).toHaveAttribute('data-pip-3d', 'true', { timeout: 10_000 });
    await expect(page.getByRole('heading', { name: 'Your PDF is ready' })).toBeVisible({
      timeout: 20_000,
    });
    expect(outside).toEqual([]);
  });
});

test('without WebGL the pilots stay flat and still finish', async ({ page }) => {
  await withoutWebGL(page);
  await page.goto('./#/lab/pip');
  const bench = pilots(page);
  const marker = bench.getByTestId('marker-scene');
  await expect(marker).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(marker).toHaveAttribute('data-pip-3d', 'false');
  await expect(bench.getByTestId('pip-3d')).toHaveCount(0);
  const stages = bench.locator('.grid > div');
  await stages.nth(1).scrollIntoViewIfNeeded();
  await expect(bench.getByTestId('jar-scene')).toHaveAttribute('data-pip-3d', 'false');
  await expect(bench.getByTestId('jar-scene').locator('[data-job="toss"]')).toHaveCount(2);
  await stages.nth(2).scrollIntoViewIfNeeded();
  await expect(bench.getByTestId('bread-scene')).toHaveAttribute('data-pip-3d', 'false');
  // The flat loaf and knife are back.
  await expect(bench.getByTestId('bread-scene').locator('[data-part="knife"]')).toHaveCount(1);
  // The flat pages and counter are back in Rotate.
  await stages.nth(3).scrollIntoViewIfNeeded();
  const pizza = bench.getByTestId('pizza-scene');
  await expect(pizza).toHaveAttribute('data-pip-3d', 'false');
  await expect(pizza.locator('[data-part="page-landed"]')).toHaveCount(5);
  // And the flat desk, quill and seal in Sign.
  await stages.nth(4).scrollIntoViewIfNeeded();
  const quill = bench.getByTestId('quill-scene');
  await expect(quill).toHaveAttribute('data-pip-3d', 'false');
  await expect(quill.locator('[data-part="desk-flat"]')).toBeVisible();
  await expect(quill.locator('[data-part="seal"]')).toHaveCount(1);
  // And the flat suitcase, zipped, with its sticker in Compress.
  await stages.nth(5).scrollIntoViewIfNeeded();
  const suitcase = bench.getByTestId('suitcase-scene');
  await expect(suitcase).toHaveAttribute('data-pip-3d', 'false');
  await expect(suitcase.locator('[data-part="case-flat"]')).toBeVisible();
  await expect(suitcase.locator('[data-part="sticker"]')).toHaveCount(1);
  // And the flat scrapbook, shut and tied with its bow, in Images to PDF.
  await stages.nth(6).scrollIntoViewIfNeeded();
  const scrapbook = bench.getByTestId('scrapbook-scene');
  await expect(scrapbook).toHaveAttribute('data-pip-3d', 'false');
  await expect(scrapbook.locator('[data-part="book-flat"]')).toBeVisible();
  await expect(scrapbook.locator('[data-part="bow"]')).toHaveCount(1);
  // And the flat washing machine, with the photo on the line, in Convert.
  await stages.nth(7).scrollIntoViewIfNeeded();
  const wash = bench.getByTestId('wash-scene');
  await expect(wash).toHaveAttribute('data-pip-3d', 'false');
  await expect(wash.locator('[data-part="washer-flat"]')).toBeVisible();
  await expect(wash.locator('[data-part="hung"]')).toHaveCount(1);
  // And the flat tailor's table, with the cut piece and its size tag, in Resize.
  await stages.nth(8).scrollIntoViewIfNeeded();
  const tailor = bench.getByTestId('tailor-scene');
  await expect(tailor).toHaveAttribute('data-pip-3d', 'false');
  await expect(tailor.locator('[data-part="tailor-flat"]')).toBeVisible();
  await expect(tailor.locator('[data-part="size-tag"]')).toHaveCount(1);
  // And the flat shredder, with Pip in its sunglasses, in Remove EXIF.
  await stages.nth(9).scrollIntoViewIfNeeded();
  const shredder = bench.getByTestId('shredder-scene');
  await expect(shredder).toHaveAttribute('data-pip-3d', 'false');
  await expect(shredder.locator('[data-part="shredder-flat"]')).toBeVisible();
  await expect(shredder.locator('[data-accessory="sunglasses"]')).toHaveCount(1);
  // And the flat card table, with every page on the pile, in Organize.
  await stages.nth(10).scrollIntoViewIfNeeded();
  const cards = bench.getByTestId('cards-scene');
  await expect(cards).toHaveAttribute('data-pip-3d', 'false');
  await expect(cards.locator('[data-part="cards-flat"]')).toBeVisible();
  await expect(cards.locator('[data-part="card-pile"]')).toHaveCount(6);
  // And the flat stamping desk, every page numbered, in Page numbers.
  await stages.nth(11).scrollIntoViewIfNeeded();
  const stamp = bench.getByTestId('stamp-scene');
  await expect(stamp).toHaveAttribute('data-pip-3d', 'false');
  await expect(stamp.locator('[data-part="stamp-flat"]')).toBeVisible();
  await expect(stamp.locator('[data-part="page-done"]')).toHaveCount(5);
  await expect(stamp.locator('[data-part="stamp-mark"]')).toHaveCount(5);
  // And the flat easel, every page painted, in Watermark.
  await stages.nth(12).scrollIntoViewIfNeeded();
  const roller = bench.getByTestId('roller-scene');
  await expect(roller).toHaveAttribute('data-pip-3d', 'false');
  await expect(roller.locator('[data-part="roller-flat"]')).toBeVisible();
  await expect(roller.locator('[data-part="page-done"]')).toHaveCount(3);
  await expect(roller.locator('[data-part="roller-mark"]')).toHaveCount(1);
  // And the flat camera, every print on the line, in PDF to images.
  await stages.nth(13).scrollIntoViewIfNeeded();
  const camera = bench.getByTestId('camera-scene');
  await expect(camera).toHaveAttribute('data-pip-3d', 'false');
  await expect(camera.locator('[data-part="camera-flat"]')).toBeVisible();
  await expect(camera.locator('[data-part="print"]')).toHaveCount(6);
  // And the flat pond, every picture in the bucket, in Extract images.
  await stages.nth(14).scrollIntoViewIfNeeded();
  const fishing = bench.getByTestId('fishing-scene');
  await expect(fishing).toHaveAttribute('data-pip-3d', 'false');
  await expect(fishing.locator('[data-part="fishing-flat"]')).toBeVisible();
  await expect(fishing.locator('[data-part="kept"]')).toHaveCount(4);
  // And the flat folder, its new label stuck on, in Edit details.
  await stages.nth(15).scrollIntoViewIfNeeded();
  const folder = bench.getByTestId('folder-scene');
  await expect(folder).toHaveAttribute('data-pip-3d', 'false');
  await expect(folder.locator('[data-part="folder-flat"]')).toBeVisible();
  await expect(folder.locator('[data-part="label-text"]')).toHaveText('Board minutes');
  // And the flat clipboard, every answer written, in Fill form.
  await stages.nth(16).scrollIntoViewIfNeeded();
  const pencil = bench.getByTestId('pencil-scene');
  await expect(pencil).toHaveAttribute('data-pip-3d', 'false');
  await expect(pencil.locator('[data-part="pencil-flat"]')).toBeVisible();
  await expect(pencil).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(pencil.locator('[data-part="row"][data-done="true"]')).toHaveCount(3);
  // And the flat photo, every letter in the notebook, in Image to text.
  await stages.nth(17).scrollIntoViewIfNeeded();
  const lens = bench.getByTestId('lens-scene');
  await expect(lens).toHaveAttribute('data-pip-3d', 'false');
  await expect(lens.locator('[data-part="lens-flat"]')).toBeVisible();
  await expect(lens).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(lens.locator('[data-part="letter"]')).toHaveCount(25);
  // And the flat wall, every block laid, in QR.
  await stages.nth(18).scrollIntoViewIfNeeded();
  const blocks = bench.getByTestId('blocks-scene');
  await expect(blocks).toHaveAttribute('data-pip-3d', 'false');
  await expect(blocks.locator('[data-part="blocks-flat"]')).toBeVisible();
  await expect(blocks).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(blocks.locator('[data-part="block"]')).toHaveCount(25);
  // And the flat cork board, every photo pinned, in Collage.
  await stages.nth(19).scrollIntoViewIfNeeded();
  const board = bench.getByTestId('board-scene');
  await expect(board).toHaveAttribute('data-pip-3d', 'false');
  await expect(board.locator('[data-part="board-flat"]')).toBeVisible();
  await expect(board).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(board.locator('[data-part="pinned-photo"]')).toHaveCount(6);
  // And the flat easel, all four sides on and hung up, in Screenshot beautifier.
  await stages.nth(20).scrollIntoViewIfNeeded();
  const frame = bench.getByTestId('frame-scene');
  await expect(frame).toHaveAttribute('data-pip-3d', 'false');
  await expect(frame.locator('[data-part="frame-flat"]')).toBeVisible();
  await expect(frame).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(frame.locator('[data-part="frame-side"]')).toHaveCount(4);
  // And the flat cans, every one full and lidded, in Color palette.
  await stages.nth(21).scrollIntoViewIfNeeded();
  const paint = bench.getByTestId('paint-scene');
  await expect(paint).toHaveAttribute('data-pip-3d', 'false');
  await expect(paint.locator('[data-part="paint-flat"]')).toBeVisible();
  await expect(paint).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(paint.locator('[data-part="lid"]')).toHaveCount(5);
  // And the flat ray, every size on the shelf and the last one in the tab, in Favicon maker.
  await stages.nth(22).scrollIntoViewIfNeeded();
  const ray = bench.getByTestId('ray-scene');
  await expect(ray).toHaveAttribute('data-pip-3d', 'false');
  await expect(ray.locator('[data-part="ray-flat"]')).toBeVisible();
  await expect(ray).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(ray).toHaveAttribute('data-in-tab', 'true');
  await expect(ray.locator('[data-part="copy"]')).toHaveCount(5);
  // And the flat flipbook, thumbed through at the end, in Make GIF.
  await stages.nth(23).scrollIntoViewIfNeeded();
  const flip = bench.getByTestId('flipbook-scene');
  await expect(flip).toHaveAttribute('data-pip-3d', 'false');
  await expect(flip.locator('[data-part="flip-flat"]')).toBeVisible();
  await expect(flip).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(flip.locator('[data-part="flick"]')).toHaveCount(1);
  // And the flat belt, every photo through the drum, in Watermark image.
  await stages.nth(24).scrollIntoViewIfNeeded();
  const print = bench.getByTestId('print-scene');
  await expect(print).toHaveAttribute('data-pip-3d', 'false');
  await expect(print.locator('[data-part="print-flat"]')).toBeVisible();
  await expect(print).toHaveAttribute('data-act', 'finale', { timeout: 12_000 });
  await expect(print).toHaveAttribute('data-printed', '4');
});

test('with reduced motion no 3D layer loads', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/lab/pip');
  const bench = pilots(page);
  // The calm wait screen shows a progress bar instead of the scenes.
  await expect(bench.getByRole('progressbar', { name: 'Redacting contract.pdf' })).toBeVisible();
  await expect(bench.getByText(/asks for less motion/)).toBeVisible();
  await expect(bench.getByTestId('pip-3d')).toHaveCount(0);
});
