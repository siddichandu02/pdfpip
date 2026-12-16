import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Screenshots are made and compared inside the Playwright Linux image. If the
// image and the installed Playwright drift apart, the browser changes under the
// stored pictures and every check fails for no visible reason.
const installed = JSON.parse(
  readFileSync('node_modules/@playwright/test/package.json', 'utf8'),
) as { version: string };

describe('playwright image', () => {
  for (const file of ['.github/workflows/ci.yml', '.github/workflows/screenshots.yml']) {
    it(`${file} uses the installed version`, () => {
      const tags = [...readFileSync(file, 'utf8').matchAll(/playwright:v([\d.]+)-/g)].map(
        (m) => m[1],
      );
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) expect(tag).toBe(installed.version);
    });
  }
});
