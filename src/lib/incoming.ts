/**
 * Files that reach the app from outside the page: shared from another app
 * (Android share sheet, through the offline copy in sw.js) or opened with
 * the installed app from the desktop ("Open with PDFPip"). Both stay on the
 * device; this only hands them to the page like a drop.
 */

/** Where sw.js keeps shared files until the page takes them. Keep in step with build/sw.js. */
export const SHARED_CACHE = 'shared-files';

/** How the files arrived, so the page can say so. */
export type Arrival = 'shared' | 'opened';

/** True when the address says files were just shared with the app. */
export const cameFromShare = (search: string) => new URLSearchParams(search).has('shared');

/** Turn one cached response back into the file that was shared. */
export async function fileFrom(response: Response, fallback: string): Promise<File> {
  const raw = response.headers.get('X-File-Name');
  let name = fallback;
  if (raw) {
    try {
      name = decodeURIComponent(raw);
    } catch {
      name = raw;
    }
  }
  const type = response.headers.get('Content-Type') ?? '';
  const modified = Number(response.headers.get('X-Last-Modified')) || Date.now();
  // Raw bytes rather than a Blob: a Blob from another realm (a test runner's
  // fetch) is not always taken as file content.
  const bytes = await response.arrayBuffer();
  return new File([bytes], name, {
    type: type === 'application/octet-stream' ? '' : type,
    lastModified: modified,
  });
}

/**
 * Take the shared files out of the cache, in the order they were shared,
 * and remove them so they are only ever picked up once.
 */
export async function takeSharedFiles(
  store: CacheStorage | undefined = typeof caches === 'undefined' ? undefined : caches,
): Promise<File[]> {
  if (!store || !(await store.has(SHARED_CACHE))) return [];
  const cache = await store.open(SHARED_CACHE);
  const keys = await cache.keys();
  const index = (req: Request) => Number(req.url.split('/').pop()) || 0;
  const sorted = [...keys].sort((a, b) => index(a) - index(b));
  const files: File[] = [];
  for (const key of sorted) {
    const res = await cache.match(key);
    if (res) files.push(await fileFrom(res, `shared-${index(key) + 1}`));
  }
  await store.delete(SHARED_CACHE);
  return files;
}

/** The parts of the File Handling API this app uses. */
interface LaunchParams {
  files?: readonly { kind?: string; getFile(): Promise<File> }[];
}
export interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void;
}

const launchQueueOf = (): LaunchQueue | undefined =>
  (window as unknown as { launchQueue?: LaunchQueue }).launchQueue;

/**
 * Files opened with the installed app ("Open with PDFPip" on the desktop).
 * The browser keeps the launch until a consumer is set, so this can run
 * whenever the page is ready. Returns a function that stops listening.
 */
export function onLaunchFiles(
  take: (files: File[]) => void,
  queue: LaunchQueue | undefined = launchQueueOf(),
): () => void {
  if (!queue) return () => {};
  let live = true;
  queue.setConsumer((params) => {
    const handles = (params.files ?? []).filter((h) => !h.kind || h.kind === 'file');
    if (!handles.length) return;
    void Promise.all(handles.map((h) => h.getFile()))
      .then((files) => {
        if (live && files.length) take(files);
      })
      .catch(() => {});
  });
  return () => {
    live = false;
  };
}
