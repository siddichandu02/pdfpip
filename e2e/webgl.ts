import type { Page } from '@playwright/test';

/**
 * Make the page act like a browser without WebGL, before any script runs.
 * Pip and the wait-scene helpers then stay flat, as they would on an old
 * phone or with hardware acceleration turned off.
 */
export async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      if (/webgl/i.test(kind)) return null;
      return (original as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof original;
  });
}

/** Whether this browser can draw WebGL at all. */
export async function hasWebGL(page: Page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  });
}
