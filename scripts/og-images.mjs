// Link preview pictures (1200 x 630 JPEG) for the home page and every tool page,
// written to public/og. Run it after adding a tool or changing a name, icon,
// blurb or accent:
//
//   npm run og
//
// The tool list, icons and Pip's head come from the app's own code (loaded
// through Vite), so the pictures can't drift from what the site shows. A test
// checks that every tool page has its picture.

import { mkdir, readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const OUT = 'public/og';
const only = process.argv.slice(2);

const ACCENTS = {
  violet: '#7c5cff',
  coral: '#ff6b8b',
  mint: '#3ddc97',
  sunshine: '#ffc857',
  sky: '#4cc9f0',
};

const font = async (pkg, file) =>
  (await readFile(`node_modules/@fontsource-variable/${pkg}/files/${file}`)).toString('base64');

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * One card. The left column carries the words; on the right a sheet of paper
 * in the tool's colour, corner folded over like Pip, with the tool's icon
 * drawn on it, lying on a second clear sheet.
 */
function card({ display, jakarta, title, line, accent, mark, wordmarkHead, big }) {
  return `<!doctype html><html><head><style>
@font-face { font-family: 'Bricolage'; src: url(data:font/woff2;base64,${display}) format('woff2'); font-weight: 200 800; }
@font-face { font-family: 'Jakarta'; src: url(data:font/woff2;base64,${jakarta}) format('woff2'); font-weight: 200 800; }
* { margin: 0; box-sizing: border-box; }
:root { --coral: #ff6b8b; --a: ${accent}; }
body { width: 1200px; height: 630px; overflow: hidden; background: #0b0b1a; color: #f5f5ff;
  font-family: 'Jakarta', sans-serif; position: relative; }
.glow { position: absolute; border-radius: 50%; filter: blur(90px); }
.g1 { width: 620px; height: 620px; right: -140px; top: -180px; background: var(--a); opacity: .34; }
.g2 { width: 520px; height: 420px; left: -200px; bottom: -260px; background: #7c5cff; opacity: .22; }
.text { position: absolute; left: 80px; top: 72px; bottom: 72px; width: ${big ? 640 : 620}px;
  display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 14px; font-family: 'Bricolage';
  font-weight: 700; font-size: 34px; letter-spacing: -0.02em; }
.brand svg { width: 48px; height: 52px; }
.i { position: relative; display: inline-block; }
.i b { position: absolute; left: 50%; top: 0.02em; width: 0; height: 0; transform: translateX(-50%);
  border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 10px solid #ff6b8b; }
h1 { margin-top: auto; padding-top: 28px; font-family: 'Bricolage'; font-weight: 700; font-size: ${big ? 68 : 100}px;
  line-height: .98; letter-spacing: -0.035em; text-wrap: balance; }
p { margin-top: 26px; font-size: 30px; line-height: 1.38; color: #c2c2dc; text-wrap: pretty; }
.promise { margin-top: auto; padding-top: 30px; font-size: 22px; font-weight: 600; color: #a3a3c2;
  display: flex; align-items: center; gap: 12px; }
.promise i { width: 10px; height: 10px; border-radius: 50%; background: #3ddc97;
  box-shadow: 0 0 0 5px rgba(61,220,151,.18); }
.stack { position: absolute; right: 96px; top: 104px; width: 330px; height: 420px; }
.under { position: absolute; inset: 0; transform: rotate(7deg) translate(26px, 10px); border-radius: 22px;
  background: rgba(255,255,255,.06); border: 1.5px solid rgba(255,255,255,.14); }
.sheet { position: absolute; inset: 0; transform: rotate(-5deg); border-radius: 22px;
  background: linear-gradient(160deg, color-mix(in srgb, var(--a) 82%, white) 0%, var(--a) 55%, color-mix(in srgb, var(--a) 80%, #1b1033) 100%);
  clip-path: polygon(0 0, calc(100% - 92px) 0, 100% 92px, 100% 100%, 0 100%);
  box-shadow: 0 40px 80px -30px rgba(0,0,0,.6); }
.fold { position: absolute; right: 0; top: 0; width: 92px; height: 92px; transform-origin: 0 0;
  background: linear-gradient(225deg, transparent 50%, color-mix(in srgb, var(--a) 58%, #1b1033) 50%);
  border-bottom-left-radius: 14px; }
.crease { position: absolute; left: 0; right: 0; top: 50%; border-top: 2px dashed rgba(27,22,51,.22); }
.mark { position: absolute; inset: 0; display: grid; place-items: center; color: #1b1633; }
.mark svg { width: ${big ? 230 : 200}px; height: ${big ? 230 : 200}px; }
.mark svg * { stroke-width: 1.5; }
</style></head><body>
<div class="glow g1"></div><div class="glow g2"></div>
<div class="text">
  <div class="brand">${wordmarkHead}<span>PDFP<span class="i">ı<b></b></span>p</span></div>
  <h1>${escape(title)}</h1>
  <p>${escape(line)}</p>
  <div class="promise"><i></i>Free, and your files never leave your device</div>
</div>
<div class="stack"><div class="under"></div>
  <div class="sheet"><div class="fold"></div><div class="crease"></div><div class="mark">${mark}</div></div>
</div>
</body></html>`;
}

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { TOOLS } = await vite.ssrLoadModule('/src/tools.ts');
  const { ToolIcon } = await vite.ssrLoadModule('/src/components/tools/ToolIcon.tsx');
  const { WordmarkIcon } = await vite.ssrLoadModule('/src/components/layout/Wordmark.tsx');
  const svg = (el) => renderToStaticMarkup(el);
  const fonts = {
    display: await font('bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2'),
    jakarta: await font('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2'),
  };
  const wordmarkHead = svg(createElement(WordmarkIcon));

  const cards = [
    {
      id: 'home',
      title: 'Every PDF and image tool you need, right in your browser.',
      line: 'Merge, split, compress, sign and convert, with Pip lending a paw.',
      accent: ACCENTS.violet,
      mark: svg(createElement(WordmarkIcon)),
      big: true,
    },
    ...TOOLS.filter((t) => t.ready).map((t) => ({
      id: t.id,
      title: t.name,
      line: t.blurb,
      accent: ACCENTS[t.accent],
      mark: svg(createElement(ToolIcon, { id: t.id })),
    })),
  ].filter((c) => only.length === 0 || only.includes(c.id));

  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const c of cards) {
    await page.setContent(card({ ...fonts, ...c, wordmarkHead }));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/${c.id}.jpg`, quality: 88 });
    console.log(`${OUT}/${c.id}.jpg`);
  }
  await browser.close();
} finally {
  await vite.close();
}
