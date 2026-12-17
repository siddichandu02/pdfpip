import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const readme = readFileSync('README.md', 'utf8');
const images = [...readme.matchAll(/<img\s[^>]*>/g)].map((m) => m[0]);
const srcOf = (tag: string) => /\bsrc="([^"]+)"/.exec(tag)?.[1] ?? '';
// <picture> sources (the light-mode home shot) count as used pictures too.
const sources = [...readme.matchAll(/srcset="([^"]+)"/g)].map((m) => m[1]);
const local = [...images.map(srcOf), ...sources].filter((src) => !/^https?:/.test(src));
const screenshots = images.filter((tag) => srcOf(tag).startsWith('docs/media/'));

// The README pictures come from `npm run media`. These checks catch a renamed
// file, a picture nobody uses any more, or a GIF that got too heavy to load.
describe('readme media', () => {
  it('every picture it shows is in the repo', () => {
    expect(local.length).toBeGreaterThan(0);
    for (const src of local) expect(() => statSync(src), src).not.toThrow();
  });

  it('every screenshot and GIF says what it shows', () => {
    expect(screenshots.length).toBeGreaterThan(0);
    for (const tag of screenshots) expect(/alt="[^"]{20,}"/.test(tag), srcOf(tag)).toBe(true);
    // The logo is decoration, but it still needs an (empty) alt.
    for (const tag of images) expect(/\balt="/.test(tag), srcOf(tag)).toBe(true);
  });

  it('docs/media holds nothing the readme does not use', () => {
    const used = new Set(local.map((src) => src.replace(/^docs\/media\//, '')));
    for (const file of readdirSync('docs/media')) expect(used.has(file), file).toBe(true);
  });

  it('keeps each GIF under 5 MB', () => {
    for (const src of local.filter((s) => s.endsWith('.gif'))) {
      expect(statSync(src).size, src).toBeLessThan(5 * 1024 * 1024);
    }
  });
});
