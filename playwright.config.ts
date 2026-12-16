import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE = `http://localhost:${PORT}/pdfpip/`;

export default defineConfig({
  testDir: './e2e',
  // Whole tool flows (load pdf.js, run a worker, download) get slow when all
  // test workers run at once on a small machine.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: BASE,
    trace: 'on-first-retry',
    // The offline copy would answer requests before page.route sees them.
    // offline.spec.ts turns it back on.
    serviceWorkers: 'block',
    // Tool flows skip the six second wait story; story.spec.ts covers it.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PORT}`,
          localStorage: [
            { name: 'pdfpip:story-ms', value: '0' },
            // The first-visit tour is covered by tour.spec.ts.
            { name: 'pdfpip:tour', value: 'done' },
          ],
        },
      ],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    // Opt in with ALL_BROWSERS=1 (after `npx playwright install firefox webkit`).
    // CI only installs Chromium.
    ...(process.env.ALL_BROWSERS
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'iphone', use: { ...devices['iPhone 14'] } },
        ]
      : []),
  ],
  // Test the production build, served under the GitHub Pages base path.
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: BASE,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
