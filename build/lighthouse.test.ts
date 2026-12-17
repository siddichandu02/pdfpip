import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../src/tools';

interface LighthouseConfig {
  ci: {
    collect: { url: string[] };
    assert: { assertMatrix: { matchingUrlPattern: string }[] };
  };
}

const config = createRequire(import.meta.url)('../lighthouserc.cjs') as LighthouseConfig;
const urls = config.ci.collect.url;
const patterns = config.ci.assert.assertMatrix.map((m) => new RegExp(m.matchingUrlPattern));
const ready = new Set(TOOLS.filter((t) => t.ready).map((t) => t.id));

// The Lighthouse budgets only guard something if the pages they name exist
// and each one is held to exactly one set of budgets.
describe('lighthouse config', () => {
  it('checks home and real tool pages', () => {
    const paths = urls.map((u) => new URL(u).pathname);
    expect(paths).toContain('/pdfpip/');
    for (const path of paths.filter((p) => p !== '/pdfpip/')) {
      const id = /^\/pdfpip\/tools\/([^/]+)\/$/.exec(path)?.[1];
      expect(id && ready.has(id), path).toBe(true);
    }
  });

  it('gives every page exactly one set of budgets', () => {
    for (const url of urls) {
      expect(patterns.filter((p) => p.test(url)).length, url).toBe(1);
    }
  });
});
