// Lighthouse CI: `npm run lighthouse` (after `npm run build`).
// Checks the production build, served gzipped like GitHub Pages, on a phone
// profile. Scores below a budget fail the run; the numbers are kept a little
// under what CI measures so normal run-to-run noise does not turn it red.
//
// Why home performance is only ~0.7: Lighthouse runs without a GPU, and
// drawing the soft card shadows and the 3D Pip in software costs a few seconds
// of main thread. Real phones with a GPU don't pay this. Tool pages score
// ~0.9 in CI, so they get a stricter performance budget.

const PORT = 4180;
const BASE = `http://localhost:${PORT}/pdfpip/`;

/** Pages checked: home plus a few tools that load different code. */
const PAGES = ['', 'tools/merge/', 'tools/compress-image/', 'tools/sign/', 'tools/image-to-text/'];

const KB = 1024;

/**
 * Budgets for one page. Each is compared with the median of the 3 runs.
 * Sizes are as sent over the wire (gzipped) during the first load. Home also
 * fetches three.js once the page is idle, for the 3D Pip, so it gets more room.
 */
function budgets({ perf, scriptKb, totalKb }) {
  const max = (value, level = 'error') => [
    level,
    { maxNumericValue: value, aggregationMethod: 'median-run' },
  ];
  const min = (score) => ['error', { minScore: score, aggregationMethod: 'median-run' }];
  return {
    'categories:performance': min(perf),
    'categories:accessibility': min(1),
    'categories:best-practices': min(1),
    'categories:seo': min(1),

    'first-contentful-paint': max(3000),
    'largest-contentful-paint': max(4500),
    'cumulative-layout-shift': max(0.05),
    'total-blocking-time': max(3500, 'warn'),

    'resource-summary:script:size': max(scriptKb * KB),
    'resource-summary:stylesheet:size': max(40 * KB),
    'resource-summary:font:size': max(100 * KB),
    'resource-summary:total:size': max(totalKb * KB),
    // Never anything from another site.
    'resource-summary:third-party:count': max(0),
  };
}

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/serve-dist.mjs ${PORT}`,
      startServerReadyPattern: 'dist served at',
      url: PAGES.map((p) => BASE + p),
      numberOfRuns: 3,
      settings: {
        chromeFlags: '--headless=new --no-sandbox',
        // The service worker would serve the second and third runs from cache.
        disableStorageReset: false,
      },
    },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '/pdfpip/$',
          assertions: budgets({ perf: 0.5, scriptKb: 400, totalKb: 520 }),
        },
        {
          matchingUrlPattern: '/tools/',
          assertions: budgets({ perf: 0.8, scriptKb: 280, totalKb: 420 }),
        },
      ],
    },
    upload: {
      // Reports stay in the run (.lighthouseci/), nothing is sent anywhere.
      target: 'filesystem',
      outputDir: '.lighthouseci/reports',
    },
  },
};
