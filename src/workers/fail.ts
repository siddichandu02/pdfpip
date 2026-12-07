/*
 * Turning errors from a job into messages people can act on: out of memory,
 * a picked file that can no longer be read, a browser too old to redraw
 * photos, or the tool's own plain fallback. Used by the workers and by the
 * job hooks that run them.
 */
import { isMissingCanvas } from '../lib/browserSupport';

/** Shown when the browser runs out of room for a job. */
export const MEMORY_MESSAGE =
  'Your browser ran out of memory on this one. Try fewer or smaller files at a time.';

/** Shown when the browser can no longer read a file the user picked. */
export const UNREADABLE_MESSAGE =
  'One of your files could not be opened. It may have been moved or changed since you added it. Remove it and add it again.';

/** Shown when the browser has no worker canvas to redraw a photo on (Safari before 16.4). */
export const OLD_BROWSER_MESSAGE =
  "This browser can't redraw photos yet. Update Safari (16.4 or later), or use Chrome, Firefox or Edge.";

/** True when an error looks like the browser could not allocate memory. */
export function isOutOfMemory(err: unknown): boolean {
  return (
    err instanceof RangeError ||
    (err instanceof Error && /out of memory|allocation failed|array buffer/i.test(err.message))
  );
}

/**
 * The friendly message for an error a tool did not expect. Logs the real
 * error during development so it is not hidden behind the friendly text.
 */
export function unexpectedMessage(err: unknown, fallback: string): string {
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') console.error(err);
  if (isMissingCanvas(err)) return OLD_BROWSER_MESSAGE;
  if (isOutOfMemory(err)) return MEMORY_MESSAGE;
  // A File is a snapshot: once the original is moved or edited, reading it
  // fails every time, so retrying alone will not help.
  if (err instanceof DOMException && err.name === 'NotReadableError') return UNREADABLE_MESSAGE;
  return fallback;
}
