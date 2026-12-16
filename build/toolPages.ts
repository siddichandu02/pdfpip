import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { TOOLS, type ToolInfo } from '../src/tools.ts';

/** Where the live site is served. Search engines and link previews need full URLs. */
export const SITE = 'https://siddichandu02.github.io/pdfpip/';

/** The tools that get their own page: every one that works end to end. */
export const pageTools = (tools: readonly ToolInfo[] = TOOLS) => tools.filter((t) => t.ready);

/** Path of a tool's own page, relative to the site root. */
export const toolPath = (id: string) => `tools/${id}/`;

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** What a tool page says in search results and link previews. */
export function toolDescription(tool: ToolInfo): string {
  const kind = tool.category === 'pdf' ? 'files' : 'photos';
  return `${tool.blurb} Free, in your browser: your ${kind} stay on your device and are never sent to a server.`;
}

/** Replace the content of one <meta> or <link> tag, found by its key attribute. */
function setTag(html: string, key: string, attr: 'content' | 'href', value: string): string {
  const re = new RegExp(`(<(?:meta|link)\\s+${key}\\s+${attr}=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`index.html has no tag ${key}`);
  return html.replace(re, `$1${escape(value)}$2`);
}

/**
 * The app's index.html with a tool's own title, description, address and
 * share picture. The app itself is the same; a small script in the page
 * opens the tool (see index.html).
 */
export function toolPageHtml(index: string, tool: ToolInfo, site = SITE): string {
  const url = `${site}${toolPath(tool.id)}`;
  const title = `${tool.name}, free and private | PDFPip`;
  const description = toolDescription(tool);
  const image = `${site}og/${tool.id}.jpg`;
  let html = index.replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`);
  html = setTag(html, 'name="description"', 'content', description);
  html = setTag(html, 'rel="canonical"', 'href', url);
  html = setTag(html, 'property="og:title"', 'content', title);
  html = setTag(html, 'property="og:description"', 'content', description);
  html = setTag(html, 'property="og:url"', 'content', url);
  html = setTag(html, 'property="og:image"', 'content', image);
  html = setTag(html, 'name="twitter:title"', 'content', title);
  html = setTag(html, 'name="twitter:description"', 'content', description);
  // Without scripts the page still says what the tool is and how to open it.
  const fallback = `<noscript><h1>${escape(tool.name)}</h1><p>${escape(tool.blurb)}</p><p>PDFPip runs in your browser, so it needs JavaScript turned on. <a href="${site}#/tools/${tool.id}">Open ${escape(tool.name)}</a></p></noscript>`;
  return html.replace('<div id="root"></div>', `<div id="root"></div>\n    ${fallback}`);
}

/** sitemap.xml listing the home page and every tool page. */
export function sitemap(tools: readonly ToolInfo[] = pageTools(), site = SITE): string {
  const urls = [site, ...tools.map((t) => `${site}${toolPath(t.id)}`)];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((loc) => `  <url><loc>${loc}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Writes tools/<id>/index.html for every tool and the sitemap that lists them,
 * so each tool has an address search engines and link previews understand
 * (the app's own #/tools/<id> addresses all look like the home page to them).
 */
export function toolPages(): Plugin {
  let outDir = '';
  return {
    name: 'tool-pages',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = readFileSync(join(outDir, 'index.html'), 'utf8');
      for (const tool of pageTools()) {
        const dir = join(outDir, toolPath(tool.id));
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), toolPageHtml(index, tool));
      }
      writeFileSync(join(outDir, 'sitemap.xml'), sitemap());
    },
  };
}
