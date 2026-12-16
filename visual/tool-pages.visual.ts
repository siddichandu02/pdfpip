import { expect, test, type Page } from '@playwright/test';
import { TOOLS } from '../src/tools';
import { withoutWebGL } from '../e2e/webgl';

// Every tool page (and home) in both themes, on a phone and a laptop. Pip is
// drawn flat and motion is reduced so the pictures come out the same each run.
const THEMES = ['dark', 'light'] as const;
const WIDTHS = [
  { name: '360', width: 360, height: 780 },
  { name: '1280', width: 1280, height: 800 },
] as const;

// The drifting gradient behind every page is fixed to the window, so a full
// page picture would show it cut off half way down. It is left out here (it has
// its own tests); everything in front of it is what these checks are about.
const STILL = '.mesh-root { display: none !important; }';

const PAGES = [
  // Home is long and fades its sections in as they scroll into view, so only
  // its first screen is checked; the tool cards below it appear on every tool
  // page's own picture anyway.
  { id: 'home', path: './#/', firstScreen: true },
  ...TOOLS.filter((t) => t.ready).map((t) => ({
    id: t.id,
    path: `./#/tools/${t.id}`,
    firstScreen: false,
  })),
];

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Two frames so anything that measures itself after fonts load has done so.
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}

for (const theme of THEMES) {
  for (const size of WIDTHS) {
    test.describe(`${theme} ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        colorScheme: theme,
        storageState: {
          cookies: [],
          origins: [
            {
              origin: 'http://localhost:4174',
              localStorage: [
                { name: 'pdfpip:theme', value: theme },
                { name: 'pdfpip:story-ms', value: '0' },
                { name: 'pdfpip:tour', value: 'done' },
                { name: 'pdfpip:install-later', value: String(Date.now() + 864e5 * 365) },
              ],
            },
          ],
        },
      });

      for (const p of PAGES) {
        test(p.id, async ({ page }) => {
          await withoutWebGL(page);
          await page.goto(p.path, { waitUntil: 'networkidle' });
          await expect(page.locator('h1').first()).toBeVisible();
          await page.addStyleTag({ content: STILL });
          await settle(page);
          await expect(page).toHaveScreenshot(`${p.id}-${theme}-${size.name}.png`, {
            fullPage: !p.firstScreen,
          });
        });
      }
    });
  }
}
