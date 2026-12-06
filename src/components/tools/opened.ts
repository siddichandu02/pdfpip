import { useSyncExternalStore } from 'react';
import { TOOLS, getTool } from '../../tools';

/** Tools this browser has opened at least once, so their "New" badge can go. */
export const OPENED_KEY = 'pdfpip:opened-tools';
const listeners = new Set<() => void>();
const EMPTY: ReadonlySet<string> = new Set();
let cache: ReadonlySet<string> | null = null;

function read(): ReadonlySet<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(OPENED_KEY) ?? '[]');
    if (!Array.isArray(raw)) return EMPTY;
    return new Set(raw.filter((id): id is string => typeof id === 'string' && !!getTool(id)));
  } catch {
    // Private windows and blocked storage: every new tool keeps its badge.
    return EMPTY;
  }
}

export function getOpenedTools(): ReadonlySet<string> {
  cache ??= read();
  return cache;
}

/** Note that a tool was opened. Storage failures are ignored. */
export function markOpened(id: string) {
  const now = getOpenedTools();
  if (!getTool(id) || now.has(id)) return;
  // Keep the list in registry order and never longer than the registry.
  const next = new Set(TOOLS.map((t) => t.id).filter((t) => t === id || now.has(t)));
  cache = next;
  try {
    localStorage.setItem(OPENED_KEY, JSON.stringify([...next]));
  } catch {
    // Still gone for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== OPENED_KEY && e.key !== null) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useOpenedTools(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, getOpenedTools, () => EMPTY);
}

/** Test helper: drop the in-memory copy so the next read hits storage. */
export function resetOpenedCache() {
  cache = null;
}
