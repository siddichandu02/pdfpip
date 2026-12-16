import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;
const BASE = `http://localhost:${PORT}/pdfpip/`;

/**
 * Screenshot checks for every tool page. Pictures differ a little between
 * operating systems (font smoothing, GPU), so the stored ones are made and
 * compared inside the official Playwright Linux image, the same one CI uses.
 * See CONTRIBUTING.md, "Screenshot tests".
 */
export default defineConfig({
  testDir: './visual',
  testMatch: '*.visual.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      // Tiny anti-aliasing noise is fine; a moved button or a wrong colour is not.
      maxDiffPixelRatio: 0.002,
      threshold: 0.2,
    },
  },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: BASE,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: BASE,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
