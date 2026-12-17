// Serves the production build (dist/) under /pdfpip/ the way GitHub Pages
// does: gzip for text files, folders open their index.html, 404 otherwise.
// Lighthouse needs the gzip part; without it the numbers are far worse than
// the live site.
//
//   node scripts/serve-dist.mjs [port]     default port 4180

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';

const BASE = '/pdfpip/';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.argv[2] ?? process.env.PORT ?? 4180);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.traineddata': 'application/octet-stream',
};
const ZIP = /^(text\/|application\/(json|manifest|xml|wasm)|image\/svg)/;

/** Maps a request path to a file in dist/, or null. */
function resolveFile(urlPath) {
  if (!urlPath.startsWith(BASE)) return null;
  let rel = decodeURIComponent(urlPath.slice(BASE.length));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(root, rel));
  if (!file.startsWith(root.replace(/[\\/]$/, '') + sep)) return null;
  if (!existsSync(file)) return null;
  if (statSync(file).isDirectory()) {
    const index = join(file, 'index.html');
    return existsSync(index) ? index : null;
  }
  return file;
}

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split(/[?#]/)[0];
  if (path === '/' || path === BASE.slice(0, -1)) {
    res.writeHead(302, { location: BASE }).end();
    return;
  }
  const file = resolveFile(path);
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const gzip = ZIP.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(200, {
    'content-type': type,
    'cache-control': 'max-age=600',
    ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}),
  });
  const stream = createReadStream(file);
  (gzip ? stream.pipe(createGzip()) : stream).pipe(res);
});

server.listen(port, () => {
  console.log(`dist served at http://localhost:${port}${BASE}`);
});
