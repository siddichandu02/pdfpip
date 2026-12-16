/**
 * Pip's badges: small milestones earned by using the tools, kept in this
 * browser only (localStorage). Nothing about the files is stored, just a
 * count of finished results, which tools were used and when each badge was
 * earned.
 */

export const BADGES_KEY = 'pdfpip:badges';

export type BadgeId = 'first' | 'merge' | 'ten' | 'explorer' | 'offline' | 'night';

/** In the order they are shown on the shelf. */
export const BADGE_IDS: readonly BadgeId[] = [
  'first',
  'merge',
  'ten',
  'explorer',
  'offline',
  'night',
];

/** Finished results needed for the "ten" badge, different tools for "explorer". */
export const TEN = 10;
export const EXPLORER_TOOLS = 5;

export interface BadgeState {
  /** Results finished so far (one per done card). */
  done: number;
  /** Tool ids that have finished at least once. */
  tools: string[];
  /** Badge id -> when it was earned (ms since 1970). */
  earned: Partial<Record<BadgeId, number>>;
}

export const EMPTY: BadgeState = { done: 0, tools: [], earned: {} };

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Reads the saved state; anything broken or missing reads as a fresh start. */
export function readBadges(store: Storage | null = storage()): BadgeState {
  try {
    const raw = store?.getItem(BADGES_KEY);
    if (!raw) return EMPTY;
    const v = JSON.parse(raw) as Partial<BadgeState>;
    const done = typeof v.done === 'number' && v.done >= 0 ? Math.floor(v.done) : 0;
    const tools = Array.isArray(v.tools) ? v.tools.filter((t) => typeof t === 'string') : [];
    const earned: BadgeState['earned'] = {};
    if (v.earned && typeof v.earned === 'object') {
      for (const id of BADGE_IDS) {
        const at = (v.earned as Record<string, unknown>)[id];
        if (typeof at === 'number') earned[id] = at;
      }
    }
    return { done, tools, earned };
  } catch {
    return EMPTY;
  }
}

export interface Finish {
  tool: string;
  /** When the result finished. */
  at: Date;
  /** Whether the browser was offline at the time. */
  offline: boolean;
}

/** Which badges a state qualifies for, given the finish that just happened. */
function qualifies(state: BadgeState, finish: Finish): BadgeId[] {
  const out: BadgeId[] = [];
  if (state.done >= 1) out.push('first');
  if (finish.tool === 'merge') out.push('merge');
  if (state.done >= TEN) out.push('ten');
  if (state.tools.length >= EXPLORER_TOOLS) out.push('explorer');
  if (finish.offline) out.push('offline');
  const hour = finish.at.getHours();
  if (hour >= 0 && hour < 5) out.push('night');
  return out;
}

/**
 * Counts one finished result and returns the new state plus the badges it
 * earned just now (in shelf order). Pure, so it is easy to test.
 */
export function addFinish(state: BadgeState, finish: Finish) {
  const tools = state.tools.includes(finish.tool) ? state.tools : [...state.tools, finish.tool];
  const next: BadgeState = { done: state.done + 1, tools, earned: { ...state.earned } };
  const fresh: BadgeId[] = [];
  for (const id of qualifies(next, finish)) {
    if (next.earned[id] === undefined) {
      next.earned[id] = finish.at.getTime();
      fresh.push(id);
    }
  }
  fresh.sort((a, b) => BADGE_IDS.indexOf(a) - BADGE_IDS.indexOf(b));
  return { state: next, fresh };
}

const listeners = new Set<() => void>();

/** Saves one finished result. Returns the badges earned by it. */
export function recordFinish(finish: Finish, store: Storage | null = storage()): BadgeId[] {
  const { state, fresh } = addFinish(readBadges(store), finish);
  try {
    store?.setItem(BADGES_KEY, JSON.stringify(state));
  } catch {
    // Blocked storage: the badge still shows this once, it just is not kept.
  }
  listeners.forEach((l) => l());
  return fresh;
}

/** Called whenever the saved badges change in this tab. */
export function onBadgesChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Starts the count again from nothing. */
export function resetBadges(store: Storage | null = storage()) {
  try {
    store?.removeItem(BADGES_KEY);
  } catch {
    // Nothing was saved.
  }
  listeners.forEach((l) => l());
}

/** How far along a badge that counts something is, for the shelf. */
export function progressOf(id: BadgeId, state: BadgeState): { have: number; need: number } | null {
  if (id === 'ten') return { have: Math.min(state.done, TEN), need: TEN };
  if (id === 'explorer')
    return { have: Math.min(state.tools.length, EXPLORER_TOOLS), need: EXPLORER_TOOLS };
  return null;
}
