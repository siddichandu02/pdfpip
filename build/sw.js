// Offline copy of the app. Written into the build by build/offline.ts, which
// fills in the file list and version. It only ever stores this site's own
// files; it never sees or keeps anything you open in the tools.

const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `ptk-${VERSION}`;
// The text reader and its language packs are big and rarely change, so once
// used they are kept apart from the app's own files and survive its updates.
const BIG_CACHE = 'big-files';
const BIG = /\.traineddata-|tesseract-core[^/]*\.wasm$/;
const SCOPE = self.registration.scope;
const SHELL = new URL('index.html', SCOPE).href;
const ASSETS = new URL('assets/', SCOPE).href;
// A page on a slow connection waits this long before the saved copy is used.
const NAV_TIMEOUT_MS = 4000;
// Files sent to the installed app from another app's share sheet. They are
// held here on the device just long enough for the page to pick them up.
const SHARE = new URL('share', SCOPE).href;
const SHARED_CACHE = 'shared-files';
const SHARED = new URL('shared/', SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(FILES.map((file) => new Request(new URL(file, SCOPE), { cache: 'reload' }))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('ptk-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** The live page when the network answers in time, else the saved one. */
async function page(request) {
  const saved = caches.match(SHELL, { ignoreVary: true });
  try {
    const live = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), NAV_TIMEOUT_MS)),
    ]);
    if (live.ok) return live;
    return (await saved) ?? live;
  } catch {
    const copy = await saved;
    if (copy) return copy;
    return Response.error();
  }
}

/** Keep one copy of a big file, and drop any older build of the same one. */
async function keepBig(request, response) {
  const cache = await caches.open(BIG_CACHE);
  const base = (url) => url.replace(/-[\w-]{8}(?=\.\w+$)/, '');
  for (const old of await cache.keys())
    if (base(old.url) === base(request.url)) await cache.delete(old);
  await cache.put(request, response);
}

/** Hashed files never change, so a saved copy is always right. */
async function asset(request) {
  // Module scripts are asked for with an Origin header; servers that answer
  // with "Vary: Origin" would otherwise never match the saved copy.
  const saved = await caches.match(request, { ignoreVary: true });
  if (saved) return saved;
  const live = await fetch(request);
  if (live.ok && request.url.startsWith(ASSETS)) {
    const copy = live.clone();
    if (BIG.test(request.url)) keepBig(request, copy).catch(() => {});
    else caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return live;
}

/**
 * Another app shared files with PDFPip. Keep them in a local cache (never
 * sent anywhere) and open the home page, which takes them like a drop.
 */
async function share(request) {
  const home = `${SCOPE}#/?shared`;
  try {
    const form = await request.formData();
    const files = form.getAll('files').filter((item) => typeof item !== 'string');
    await caches.delete(SHARED_CACHE);
    const cache = await caches.open(SHARED_CACHE);
    await Promise.all(
      files.map((file, i) =>
        cache.put(
          `${SHARED}${i}`,
          new Response(file, {
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'X-File-Name': encodeURIComponent(file.name),
              'X-Last-Modified': String(file.lastModified || Date.now()),
            },
          }),
        ),
      ),
    );
    return Response.redirect(files.length ? home : SCOPE, 303);
  } catch {
    return Response.redirect(SCOPE, 303);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'POST' && request.url === SHARE) {
    event.respondWith(share(request));
    return;
  }
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Other sites, and the "is there a newer version" check, go straight to the network.
  if (url.origin !== self.location.origin || url.search) return;
  if (request.mode === 'navigate') {
    event.respondWith(page(request));
    return;
  }
  if (!request.url.startsWith(SCOPE)) return;
  event.respondWith(asset(request));
});
