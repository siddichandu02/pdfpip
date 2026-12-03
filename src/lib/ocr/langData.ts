import { LANG_URLS } from './langFiles';
import { languageName } from './languages';

/** A language pack could not be downloaded, usually because there is no connection. */
export class LangPackError extends Error {
  constructor(code: string) {
    super(
      `The ${languageName(code)} language pack could not be downloaded. Check your connection and try again. It is only needed once.`,
    );
    this.name = 'LangPackError';
  }
}

export interface LangPack {
  code: string;
  data: Uint8Array;
}

type Watcher = (share: number) => void;

interface Entry {
  share: number;
  ready: boolean;
  watchers: Set<Watcher>;
  pack: Promise<LangPack>;
}

const packs = new Map<string, Entry>();

/** Read a response while reporting how much has arrived. */
async function readAll(res: Response, onShare: Watcher): Promise<Uint8Array> {
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onShare(Math.min(1, got / total));
  }
  const out = new Uint8Array(got);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Packs are stored gzipped; some servers unpack them on the way, so look before unpacking. */
async function unpack(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const gunzip = new DecompressionStream('gzip');
  const writer = gunzip.writable.getWriter();
  // The reading side reports a broken stream; this side must not report it twice.
  void writer.write(bytes as BufferSource).catch(() => {});
  void writer.close().catch(() => {});
  return new Uint8Array(await new Response(gunzip.readable).arrayBuffer());
}

/**
 * Get one language pack from this site. Each is fetched once per visit, and the
 * offline copy keeps it after that. A failed download is forgotten, so the next
 * try starts again.
 */
export function loadLang(code: string, onShare?: Watcher): Promise<LangPack> {
  let entry = packs.get(code);
  if (!entry) {
    const state = { share: 0, ready: false, watchers: new Set<Watcher>() };
    const load = async () => {
      try {
        await Promise.resolve(); // So a failure always lands after this entry is stored.
        const res = await fetch(LANG_URLS[code] ?? '');
        if (!res.ok) throw new Error(String(res.status));
        const bytes = await readAll(res, (share) => {
          state.share = share;
          state.watchers.forEach((w) => w(share));
        });
        const data = await unpack(bytes);
        state.ready = true;
        return { code, data };
      } catch {
        packs.delete(code);
        throw new LangPackError(code);
      } finally {
        state.watchers.clear();
      }
    };
    entry = Object.assign(state, { pack: load() });
    packs.set(code, entry);
  }
  if (onShare && !entry.ready) {
    entry.watchers.add(onShare);
    onShare(entry.share);
  }
  return entry.pack;
}

/** True once the pack is in memory. */
export const isLangReady = (code: string) => packs.get(code)?.ready ?? false;
