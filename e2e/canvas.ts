import { test, type Page } from '@playwright/test';

/** True when the page's browser can redraw photos in a worker. */
export const hasWorkerCanvas = (page: Page) =>
  page.evaluate(() => typeof OffscreenCanvas === 'function');

/**
 * Photo tools need a worker canvas. Real Safari has one (16.4+), but
 * Playwright's WebKit build for Windows does not, so skip the redraw flows
 * there; every-tool.spec.ts checks the notice those browsers get instead.
 */
export function needsWorkerCanvas() {
  test.beforeEach(async ({ page }) => {
    test.skip(!(await hasWorkerCanvas(page)), 'this test browser has no OffscreenCanvas');
  });
}
