import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../src/tools';
import { pageTools, sitemap, SITE, toolDescription, toolPageHtml } from './toolPages';

const index = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const tool = (id: string) => {
  const found = TOOLS.find((t) => t.id === id);
  if (!found) throw new Error(`no tool ${id}`);
  return found;
};
const merge = tool('merge');
const meta = (html: string, key: string) =>
  html.match(new RegExp(`<(?:meta|link)\\s+${key}\\s+(?:content|href)="([^"]*)"`))?.[1];

describe('toolPageHtml', () => {
  const html = toolPageHtml(index, merge);

  it('gives the tool its own title, description and address', () => {
    expect(html).toContain('<title>Merge PDF, free and private | PDFPip</title>');
    expect(meta(html, 'name="description"')).toBe(toolDescription(merge));
    expect(meta(html, 'rel="canonical"')).toBe(`${SITE}tools/merge/`);
    expect(meta(html, 'property="og:url"')).toBe(`${SITE}tools/merge/`);
    expect(meta(html, 'property="og:title"')).toBe('Merge PDF, free and private | PDFPip');
    expect(meta(html, 'name="twitter:title"')).toBe('Merge PDF, free and private | PDFPip');
  });

  it('points link previews at the tool picture', () => {
    expect(meta(html, 'property="og:image"')).toBe(`${SITE}og/merge.jpg`);
    expect(meta(html, 'name="twitter:card"')).toBe('summary_large_image');
  });

  it('keeps the app itself and says what the tool is without scripts', () => {
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('src="/src/main.tsx"');
    expect(html).toMatch(/<noscript><h1>Merge PDF<\/h1><p>Combine several PDFs/);
    expect(html).toContain(`href="${SITE}#/tools/merge"`);
  });

  it('describes photo tools as photos', () => {
    const exif = tool('exif');
    expect(toolDescription(exif)).toContain('your photos stay on your device');
    expect(toolDescription(merge)).toContain('your files stay on your device');
  });

  it('escapes text that would break the markup', () => {
    const odd = { ...merge, name: 'A & "B" <c>' };
    const out = toolPageHtml(index, odd);
    expect(out).toContain(
      '<title>A &amp; &quot;B&quot; &lt;c&gt;, free and private | PDFPip</title>',
    );
  });

  it('refuses an index.html that lost a tag it fills in', () => {
    expect(() => toolPageHtml(index.replace(/<link rel="canonical"[^>]*>/, ''), merge)).toThrow(
      /canonical/,
    );
  });
});

describe('sitemap', () => {
  it('lists the home page and every working tool once', () => {
    const xml = sitemap();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs[0]).toBe(SITE);
    expect(locs.slice(1)).toEqual(pageTools().map((t) => `${SITE}tools/${t.id}/`));
    expect(new Set(locs).size).toBe(locs.length);
    expect(pageTools().length).toBeGreaterThan(20);
  });
});

describe('link preview pictures', () => {
  // Made by `npm run og`. A new tool needs its picture before it ships.
  it('exist for the home page and every tool page', () => {
    const missing = ['home', ...pageTools().map((t) => t.id)].filter(
      (id) => !existsSync(resolve(__dirname, `../public/og/${id}.jpg`)),
    );
    expect(missing).toEqual([]);
  });
});
