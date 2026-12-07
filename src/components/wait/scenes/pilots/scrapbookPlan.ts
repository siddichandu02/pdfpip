/*
 * The Images to PDF scene's story in plain numbers (scene units, y down),
 * shared by the flat scrapbook, the 3D layer and the tests: where the open
 * book lies, where each photo gets pinned, how the book leans back on its
 * stand, what Pip is doing with the current photo at a given progress
 * (plucking a pin from the cushion on its wrist and taking a print off its
 * fan, walking it over, pressing the pin in), and
 * the finale's beats (book claps shut, ribbon, bow, cheer).
 */

/** The flat scene's size. */
export const BOOK_W = 300;
export const BOOK_H = 180;

/** The book's spine, and its pages: top edge, height and one page's width. */
export const SPINE = 234;
export const BOOK = { top: 104, h: 52, page: 56 };
/** The desk under the book in the flat scene. */
export const DESK_Y = BOOK.top + BOOK.h + 4;
/** One print, white border included. */
export const PHOTO = { w: 22, h: 25 };

/** Where each photo lands: two per page, a little crooked like real scrapbooks. */
export const SLOTS = [
  { x: 192, y: 122, r: -7 },
  { x: 214, y: 140, r: 5 },
  { x: 254, y: 121, r: 6 },
  { x: 276, y: 139, r: -4 },
] as const;

/** The paper helper perches on the top corner of the right page. */
export const PERCH = { x: SPINE + BOOK.page - 9, y: BOOK.top - 2 - 15.6 };
/** The ribbon runs down the closed cover, with a bow near the top. */
export const RIBBON_X = SPINE + BOOK.page - 14;

/** The book in 3D: it leans back this far (radians) on its stand, from its bottom edge at this depth. */
export const BOOK_3D = { z: 6, lean: 0.3 };
/** Pip in 3D: drawn this many times its model size, on the floor in front of the desk. */
export const BOOK_SCALE = 1.7;
export const BOOK_FLOOR = 178;
export const BOOK_Z = 18;
/** How far Pip turns toward the book. */
export const BOOK_TURN = 0.95;
/** The desk top. */
export const DESK_TOP = 160;
/** Pip stands this far left of the pin it is pressing. */
export const PIN_GAP = 15;
/** Where Pip stands before the first photo, and where it steps back to for the finale. */
export const HOME_X = 150;
export const FINALE_X = SPINE - 36;
/** How far the pin's point sinks into the page, and how long it is, point to head. */
export const PIN_LEN = 5;

/** Each photo's share of the progress: take a pin and a print, walk it over, press it in. */
export const TRIP = { fetch: 0.3, carry: 0.6 };

/** Finale beats, seconds after the last pin goes in. */
export const BOOK_FINALE = { clap: 0.5, ribbon: 0.8, bow: 1.05, cheer: 1.3 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many photos are pinned at progress p (one per share, as in the flat scene). */
export const pinnedAt = (p: number) =>
  Math.min(SLOTS.length, Math.floor(safe(p) * SLOTS.length + 1e-9));

/** The top middle of a slot's print, where its pin goes in (before the print's own tilt). */
export const pinSpot = (i: number) => {
  const s = SLOTS[Math.min(SLOTS.length - 1, Math.max(0, i))] ?? SLOTS[0];
  const a = (s.r * Math.PI) / 180;
  // The print turns about its middle, so its top edge swings with it.
  const up = PHOTO.h / 2 - 2;
  return { x: s.x + Math.sin(a) * up, y: s.y - Math.cos(a) * up };
};

export type BookAct = 'fetch' | 'carry' | 'press' | 'finale';

export interface BookTrip {
  act: BookAct;
  /** The photo being worked on. */
  i: number;
  /** How far through its act, 0 to 1. */
  k: number;
  /** Where Pip's feet should be. */
  standX: number;
}

/** What Pip is doing at progress p. */
export function bookTrip(p: number): BookTrip {
  const k = safe(p);
  const n = SLOTS.length;
  // Finale: a few steps back to the left, so the whole shut book shows.
  if (k >= 1) return { act: 'finale', i: n - 1, k: 1, standX: FINALE_X };
  const i = pinnedAt(k);
  const w = k * n - i;
  const at = pinSpot(i).x - PIN_GAP;
  // Pip picks up the next photo wherever it pinned the last one, then walks over.
  const was = i > 0 ? pinSpot(i - 1).x - PIN_GAP : HOME_X;
  if (w < TRIP.fetch) return { act: 'fetch', i, k: w / TRIP.fetch, standX: was };
  if (w < TRIP.carry) {
    const c = (w - TRIP.fetch) / (TRIP.carry - TRIP.fetch);
    return { act: 'carry', i, k: c, standX: was + (at - was) * smooth(c) };
  }
  return { act: 'press', i, k: (w - TRIP.carry) / (1 - TRIP.carry), standX: at };
}

/**
 * How far the pin is from the page while pressing (k from 0 to 1): it comes
 * in, hovers a moment lined up, then pushes home.
 */
export function pressLift(k: number) {
  if (k < 0.45) return 12 * (1 - smooth(k / 0.45)) + 3;
  if (k < 0.6) return 3;
  return 3 * (1 - smooth((k - 0.6) / 0.25));
}

/**
 * A point on the open book (scene x, y as drawn flat) in the 3D world: the
 * book leans back on its stand from its bottom edge, so points higher up sit
 * further back. `off` lifts the point off the page toward the viewer.
 */
export function onPage(x: number, y: number, off = 0) {
  const bottom = BOOK.top + BOOK.h;
  const d = bottom - y;
  const { lean } = BOOK_3D;
  return {
    x,
    y: -(bottom - d * Math.cos(lean)) + off * Math.sin(lean),
    z: BOOK_3D.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** The finale's beats at s seconds after the last pin goes in. */
export function bookFinale(s: number) {
  const f = BOOK_FINALE;
  return {
    /** Pip steps back and the left half swings over, 0 to 1 (eased in, so it claps). */
    close: clamp01((s - 0.1) / (f.clap - 0.1)) ** 2,
    /** The puff of paper dust and the little jump of the book as it claps. */
    clapped: s >= f.clap,
    jolt: Math.sin(clamp01((s - f.clap) / 0.25) * Math.PI),
    /** The ribbon running down the cover. */
    ribbon: smooth((s - f.clap) / (f.ribbon - f.clap)),
    /** The bow popping on, with overshoot. */
    bow: clamp01((s - f.ribbon) / (f.bow - f.ribbon)),
    /** Cheering with both paws, plus a hop. */
    cheer: smooth((s - f.bow) / (f.cheer - f.bow)),
    hop: Math.sin(clamp01((s - f.bow) / 0.45) * Math.PI),
  };
}
