// Screenshots and the demo GIF for the README, taken from the production build.
//
//   npm run build && npm run media
//
// Starts `vite preview` on its own port, drives the real app with Playwright
// and writes everything to docs/media. Sample files are made here, so nothing
// personal ends up in a picture. Pass names to retake only some of them:
//
//   npm run media -- merge-gif redact-gif

import { spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PNG } from 'pngjs';
import gifenc from 'gifenc';

const { GIFEncoder, quantize, applyPalette } = gifenc;

const PORT = 4480;
const BASE = `http://localhost:${PORT}/pdfpip/`;
const OUT = 'docs/media';
const only = process.argv.slice(2);
const wanted = (name) => only.length === 0 || only.includes(name);

/** A believable document: a coloured title band, a heading and grey text lines. */
async function samplePdf(title, pages, hue) {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const accent = rgb(...hue);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawRectangle({ x: 0, y: 712, width: 612, height: 80, color: accent });
    page.drawText(title, { x: 56, y: 740, size: 22, font: bold, color: rgb(1, 1, 1) });
    page.drawText(`Section ${i + 1}`, { x: 56, y: 660, size: 18, font: bold });
    let y = 628;
    for (let line = 0; line < 22; line++) {
      const width = 380 + ((line * 53 + i * 31) % 120);
      const end = line % 6 === 5;
      page.drawRectangle({
        x: 56,
        y,
        width: end ? width * 0.55 : width,
        height: 7,
        color: rgb(0.78, 0.78, 0.84),
      });
      y -= end ? 30 : 18;
    }
    page.drawText(`${i + 1}`, { x: 300, y: 36, size: 10, font: regular });
  }
  return { name: `${title.toLowerCase().replace(/\s+/g, '-')}.pdf`, pages, doc };
}

async function asFile(sample) {
  return {
    name: sample.name,
    mimeType: 'application/pdf',
    buffer: Buffer.from(await sample.doc.save()),
  };
}

function startPreview() {
  return spawn(`npx vite preview --port ${PORT} --strictPort`, { shell: true, stdio: 'ignore' });
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`preview did not start on ${BASE} (run npm run build first)`);
}

async function newPage(browser, { theme = 'dark', width = 1280, height = 800, scale = 1 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  });
  await context.addInitScript((t) => {
    localStorage.setItem('pdfpip:theme', t);
    // A returning visitor: no first-visit tour over the page.
    localStorage.setItem('pdfpip:tour', 'done');
  }, theme);
  const page = await context.newPage();
  return page;
}

async function settle(page, ms = 1800) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function home(browser, theme) {
  const page = await newPage(browser, { theme });
  await page.goto(BASE);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await settle(page, 3500);
  await page.screenshot({ path: `${OUT}/home-${theme}.png` });
  await page.context().close();
}

async function phone(browser) {
  const page = await newPage(browser, { width: 390, height: 844, scale: 2 });
  await page.goto(BASE);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await settle(page, 3000);
  await page.screenshot({ path: `${OUT}/phone-home.png` });
  await page.context().close();
}

const report = () => samplePdf('Quarterly report', 3, [0.486, 0.361, 1]);
const appendix = () => samplePdf('Appendix', 2, [1, 0.42, 0.545]);
const book = () => samplePdf('Field notes', 8, [0.24, 0.86, 0.59]);

/** The wait story or the done card, with a little room around it. */
async function panelClip(page, inside) {
  const panel = page.locator('.rounded-panel', { has: inside }).last();
  const box = await panel.boundingBox();
  if (!box) throw new Error('panel not on screen');
  const pad = 28;
  return {
    x: box.x - pad,
    y: box.y - pad,
    width: box.width + pad * 2,
    height: box.height + pad * 2,
  };
}

async function addMergeFiles(page) {
  await page.goto(`${BASE}#/tools/merge`);
  await page
    .getByTestId('file-input')
    .setInputFiles([await asFile(await report()), await asFile(await appendix())]);
  const button = page.getByRole('button', { name: 'Merge 2 PDFs' });
  await button.waitFor();
  return button;
}

/** Redact: cover the title on every page, the way someone would hide a name. */
async function addRedactFiles(page) {
  await page.goto(`${BASE}#/tools/redact`);
  await page.getByTestId('file-input').setInputFiles([await asFile(await report())]);
  await page.getByTestId('redact-page').getByRole('img', { name: 'Page 1' }).waitFor();
  await page.getByLabel('Cover a word everywhere').fill('Quarterly');
  await page.keyboard.press('Enter');
  await page
    .getByTestId('find-result')
    .getByText(/3 places/)
    .waitFor();
  const button = page.getByRole('button', { name: 'Redact for good' });
  await button.waitFor();
  return button;
}

async function split(browser) {
  // Tall, so the options, the preview and every page fit without scrolling.
  const page = await newPage(browser, { theme: 'light', height: 1900 });
  await page.goto(`${BASE}#/tools/split`);
  await page.getByTestId('file-input').setInputFiles([await asFile(await book())]);
  await page.getByTestId('page-tile').nth(7).waitFor({ timeout: 15_000 });
  await page.getByText('Split into parts').click();
  const ranges = page.getByLabel('Ranges, one file each');
  await ranges.fill('1-3, 4-6, 7-8');
  await page.getByTestId('output-file').nth(2).waitFor();
  // Click empty space so the field loses its focus ring.
  await page.mouse.click(1240, 1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page, 3000);

  const field = await ranges.boundingBox();
  const top = await page.getByText('What do you want?').boundingBox();
  const lowest = await page.getByTestId('page-tile').last().boundingBox();
  const y = top.y - 48;
  await page.screenshot({
    path: `${OUT}/split.png`,
    clip: {
      x: field.x - 56,
      y,
      width: field.width + 112,
      height: lowest.y + lowest.height + 36 - y,
    },
  });
  await page.context().close();
}

/**
 * A tool's wait story as a GIF, from the click to the done card. Frames come
 * from the browser's screencast with their own timestamps, then get resampled
 * to a steady frame rate so the animation keeps its real speed.
 */
async function storyGif(browser, { addFiles, out }) {
  const fps = 10;
  const page = await newPage(browser, { width: 1000, height: 1240 });
  // Every badge already earned, so the done card doesn't show a "New badges"
  // slip (a night-time recording would even earn the night owl one).
  await page.context().addInitScript(() => {
    const earned = Object.fromEntries(
      ['first', 'merge', 'ten', 'explorer', 'offline', 'night'].map((id) => [id, 1]),
    );
    localStorage.setItem('pdfpip:badges', JSON.stringify({ done: 10, tools: [], earned }));
  });
  const button = await addFiles(page);
  // The wait story is shorter than the done card, so the footer would peek in
  // under it. Hidden, not removed, so nothing moves.
  await page.addStyleTag({ content: 'footer { visibility: hidden; }' });
  await settle(page, 2000);
  await button.click({ trial: true });

  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ data, time: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png' });
  await page.waitForTimeout(600);
  await button.click();
  const scene = page.getByTestId('scene');
  await scene.waitFor();
  // Screencast timestamps are seconds since the epoch. Frames from before the
  // story started only show part of the file list, so they are left out.
  const storyAt = Date.now() / 1000 - 0.1;
  const wait = await panelClip(page, scene);
  const download = page.getByRole('link', { name: 'Download PDF' });
  await download.waitFor({ timeout: 20_000 });
  await page.waitForTimeout(2200);
  // The done card is a little taller than the story, so keep room for both.
  const done = await panelClip(page, download);
  const clip = {
    x: Math.min(wait.x, done.x),
    y: Math.min(wait.y, done.y),
    width: Math.max(wait.x + wait.width, done.x + done.width) - Math.min(wait.x, done.x),
    height: Math.max(wait.y + wait.height, done.y + done.height) - Math.min(wait.y, done.y),
  };
  await cdp.send('Page.stopScreencast');
  await page.context().close();

  const kept = frames.filter((f) => f.time >= storyAt);
  frames.splice(0, frames.length, ...kept);
  if (frames.length < 2) throw new Error('screencast gave no frames');
  const x = Math.round(clip.x);
  const y = Math.round(clip.y);
  const width = Math.round(clip.width);
  const height = Math.round(clip.height);
  const decoded = new Map();
  const crop = (frame) => {
    if (!decoded.has(frame)) {
      const png = PNG.sync.read(Buffer.from(frame.data, 'base64'));
      if (x < 0 || y < 0 || x + width > png.width || y + height > png.height) {
        throw new Error(
          `${out}: story at ${x},${y} ${width}x${height} is outside the ${png.width}x${png.height} window`,
        );
      }
      const cropped = new PNG({ width, height });
      PNG.bitblt(png, cropped, x, y, width, height, 0, 0);
      decoded.set(frame, cropped.data);
    }
    return decoded.get(frame);
  };

  const gif = GIFEncoder();
  const start = frames[0].time;
  const end = frames[frames.length - 1].time;
  let at = 0;
  for (let t = start; t <= end; t += 1 / fps) {
    while (at + 1 < frames.length && frames[at + 1].time <= t) at++;
    const data = crop(frames[at]);
    const palette = quantize(data, 256, { format: 'rgb565' });
    const index = applyPalette(data, palette, 'rgb565');
    gif.writeFrame(index, width, height, { palette, delay: Math.round(1000 / fps) });
  }
  gif.finish();
  const bytes = gif.bytes();
  await writeFile(`${OUT}/${out}`, bytes);
  // GitHub shows GIFs up to 10 MB inline; keep well under so the README loads fast.
  const mb = bytes.length / 1024 / 1024;
  if (mb > 5) console.warn(`\n${out} is ${mb.toFixed(1)} MB, over the 5 MB aim`);
}

const jobs = [
  ['home', (b) => home(b, 'dark').then(() => home(b, 'light'))],
  ['split', split],
  ['phone', phone],
  ['merge-gif', (b) => storyGif(b, { addFiles: addMergeFiles, out: 'merge-story.gif' })],
  ['redact-gif', (b) => storyGif(b, { addFiles: addRedactFiles, out: 'redact-story.gif' })],
];

/**
 * Headless Chromium draws WebGL in software by default, and the 3D Pip then
 * drops to a low resolution and frame rate. On Windows these flags use the
 * real graphics card instead, so the GIFs show the 3D scenes at full quality.
 */
const launchArgs = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : [];

await mkdir(OUT, { recursive: true });
const server = startPreview();
try {
  await waitForServer();
  const browser = await chromium.launch({ args: launchArgs });
  try {
    for (const [name, job] of jobs) {
      if (!wanted(name)) continue;
      process.stdout.write(`${name}... `);
      await job(browser);
      console.log('done');
    }
  } finally {
    await browser.close();
  }
} finally {
  if (process.platform === 'win32') {
    // Wait for it: the script exiting first would leave the server running.
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill();
  }
}
