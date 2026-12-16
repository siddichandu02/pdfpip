/**
 * Whether this browser has seen (or skipped) the home page tour. Kept in its
 * own module so tests can switch the tour off in one place.
 */

export const TOUR_KEY = 'pdfpip:tour';

export function isFirstVisit(): boolean {
  try {
    return globalThis.localStorage?.getItem(TOUR_KEY) === null;
  } catch {
    // Storage blocked: showing the tour on every visit would nag, so skip it.
    return false;
  }
}

export function markTourSeen() {
  try {
    globalThis.localStorage?.setItem(TOUR_KEY, 'done');
  } catch {
    // Nothing to keep.
  }
}
