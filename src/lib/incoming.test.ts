import { describe, expect, it, vi } from 'vitest';
import {
  SHARED_CACHE,
  cameFromShare,
  onLaunchFiles,
  takeSharedFiles,
  type LaunchQueue,
} from './incoming';

/** A tiny CacheStorage with one cache, enough for the share pickup. */
function fakeCaches(entries: [string, Response][]) {
  const map = new Map(entries);
  let exists = entries.length > 0;
  const cache = {
    keys: async () => [...map.keys()].map((url) => new Request(url)),
    match: async (req: Request) => map.get(req.url)?.clone(),
  };
  const store = {
    has: async (name: string) => exists && name === SHARED_CACHE,
    open: async () => cache,
    delete: vi.fn(async () => {
      exists = false;
      map.clear();
      return true;
    }),
  };
  return store as unknown as CacheStorage & { delete: typeof store.delete };
}

const shared = (body: string, name: string, type: string) =>
  new Response(body, {
    headers: {
      'Content-Type': type,
      'X-File-Name': encodeURIComponent(name),
      'X-Last-Modified': '1700000000000',
    },
  });

describe('files shared from another app', () => {
  it('spots the shared marker in the address', () => {
    expect(cameFromShare('?shared')).toBe(true);
    expect(cameFromShare('?shared=1&x=2')).toBe(true);
    expect(cameFromShare('')).toBe(false);
    expect(cameFromShare('?share')).toBe(false);
  });

  it('gives the files back in the order they were shared, with names and types', async () => {
    const store = fakeCaches([
      ['https://x.test/pdfpip/shared/1', shared('two', 'café menu.png', 'image/png')],
      ['https://x.test/pdfpip/shared/0', shared('%PDF-1.7', 'report.pdf', 'application/pdf')],
    ]);
    const files = await takeSharedFiles(store);
    expect(files.map((f) => f.name)).toEqual(['report.pdf', 'café menu.png']);
    expect(files.map((f) => f.type)).toEqual(['application/pdf', 'image/png']);
    expect(files[0]?.lastModified).toBe(1700000000000);
    expect(await files[0]?.text()).toBe('%PDF-1.7');
  });

  it('removes them so they are only picked up once', async () => {
    const store = fakeCaches([
      ['https://x.test/pdfpip/shared/0', shared('a', 'a.pdf', 'application/pdf')],
    ]);
    expect(await takeSharedFiles(store)).toHaveLength(1);
    expect(store.delete).toHaveBeenCalledWith(SHARED_CACHE);
    expect(await takeSharedFiles(store)).toEqual([]);
  });

  it('leaves an unknown type blank so the name decides, and survives a bad name', async () => {
    const odd = new Response('x', {
      headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': '%E0%A4%A' },
    });
    const [file] = await takeSharedFiles(fakeCaches([['https://x.test/shared/0', odd]]));
    expect(file?.type).toBe('');
    expect(file?.name).toBe('%E0%A4%A');
  });

  it('does nothing without a cache or without shared files', async () => {
    expect(await takeSharedFiles(undefined)).toEqual([]);
    expect(await takeSharedFiles(fakeCaches([]))).toEqual([]);
  });
});

describe('files opened with the installed app', () => {
  const queue = () => {
    let consumer: Parameters<LaunchQueue['setConsumer']>[0] = () => {};
    return {
      setConsumer: (c: typeof consumer) => {
        consumer = c;
      },
      launch: (files: { kind?: string; getFile(): Promise<File> }[]) => consumer({ files }),
    };
  };
  const handle = (name: string, kind = 'file') => ({
    kind,
    getFile: async () => new File(['x'], name, { type: 'application/pdf' }),
  });

  it('hands the opened files over', async () => {
    const q = queue();
    const take = vi.fn();
    onLaunchFiles(take, q);
    q.launch([handle('a.pdf'), handle('folder', 'directory'), handle('b.pdf')]);
    await vi.waitFor(() => expect(take).toHaveBeenCalledTimes(1));
    expect((take.mock.calls[0]?.[0] as File[]).map((f) => f.name)).toEqual(['a.pdf', 'b.pdf']);
  });

  it('ignores a plain launch with no files, and launches after it stopped', async () => {
    const q = queue();
    const take = vi.fn();
    const stop = onLaunchFiles(take, q);
    q.launch([]);
    stop();
    q.launch([handle('late.pdf')]);
    await new Promise((r) => setTimeout(r, 10));
    expect(take).not.toHaveBeenCalled();
  });

  it('is a no-op where the browser has no launch queue', () => {
    expect(() => onLaunchFiles(() => {}, undefined)()).not.toThrow();
  });
});
