/**
 * React side of Pip's badges: the tool a result belongs to (set by the tool
 * page), the saved state as a live value, and the badges a finished result
 * has just earned.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  BADGES_KEY,
  onBadgesChange,
  readBadges,
  recordFinish,
  type BadgeId,
  type BadgeState,
} from '../../lib/badges';

/** The id of the tool whose page is open, or null outside a tool page. */
export const ToolIdContext = createContext<string | null>(null);

let cachedRaw: string | null | undefined;
let cached: BadgeState = readBadges(null);

function snapshot(): BadgeState {
  let raw: string | null;
  try {
    raw = globalThis.localStorage?.getItem(BADGES_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = readBadges();
  }
  return cached;
}

function subscribe(listener: () => void) {
  const stop = onBadgesChange(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === BADGES_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    stop();
    window.removeEventListener('storage', onStorage);
  };
}

/** The saved badges, kept up to date (also when another tab earns one). */
export function useBadges(): BadgeState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * Counts this result once, when it first shows, and returns the badges it
 * earned. Outside a tool page nothing is counted.
 */
export function useFreshBadges(): BadgeId[] {
  const tool = useContext(ToolIdContext);
  const counted = useRef(false);
  const [fresh, setFresh] = useState<BadgeId[]>([]);
  useEffect(() => {
    if (!tool || counted.current) return;
    counted.current = true;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setFresh(recordFinish({ tool, at: new Date(), offline }));
  }, [tool]);
  return fresh;
}
