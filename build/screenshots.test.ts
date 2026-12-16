import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../src/tools';

// Every page has its four stored pictures (two themes, two widths), and none
// are left over from a page that is gone.
const stored = new Set(readdirSync('visual/__screenshots__'));
const pages = ['home', ...TOOLS.filter((t) => t.ready).map((t) => t.id)];
const expected = pages.flatMap((id) =>
  ['dark', 'light'].flatMap((theme) => ['360', '1280'].map((w) => `${id}-${theme}-${w}.png`)),
);

describe('stored screenshots', () => {
  it('cover every page', () => {
    expect(expected.filter((name) => !stored.has(name))).toEqual([]);
  });

  it('have no leftovers', () => {
    const wanted = new Set(expected);
    expect([...stored].filter((name) => !wanted.has(name))).toEqual([]);
  });
});
