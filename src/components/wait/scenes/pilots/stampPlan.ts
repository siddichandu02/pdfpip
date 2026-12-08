/*
 * The Page numbers scene's story in plain numbers (scene units, y down),
 * shared by the 3D layer and the tests. Pip stands at a stamping desk: an
 * ink pad on the left, the user's pages in a stack on a stamping board in
 * the middle, and a wire tray on the right where finished pages go. For each
 * page Pip lifts the big rubber stamp, dabs it on the pad, carries it over,
 * takes aim at the corner the user picked and thumps it down. The number
 * appears at the moment of contact, exactly when the flat scene counts the
 * page (progress passes (i + 1) / count); the page then flies to the tray
 * while Pip goes back to the pad for the next one. Pages without a number
 * (the user skipped them) get a hover and a little head shake instead.
 *
 * Board coordinates: a page's own flat drawing, x from its middle, y up from
 * its middle. `onBoard` turns them into world points.
 */
import type { NumberPosition } from '../../../../lib/pdf/number-format';

/** The flat scene's size. */
export const STAMP_W = 300;
export const STAMP_H = 180;

/** Pip in 3D: this many times its model size, on the floor in front of the desk. */
export const STAMP_SCALE = 2;
export const STAMP_FLOOR = 178;
export const STAMP_Z = 22;
/** How far Pip turns toward the desk. */
export const STAMP_TURN = 0.8;
/** Pip's feet stay this far left of the stamp, so the arm reaches. */
export const STAND = { gap: 22, min: 100, max: 204 };
/** Where Pip stands before the first page and in the finale. */
export const STAMP_HOME = 116;

export const DESK_TOP = 160;
/** The ink pad on the desk's left end: middle, size, and the height of its felt. */
export const PAD_3D = { x: 146, z: 10, w: 20, d: 13, h: 4 };
/**
 * The stamping board: its middle along the desk, the bottom edge it stands
 * on, its height up the slope and how far it leans back (radians from
 * upright). It leans well back so the stamp can come down square on it.
 */
export const BOARD = { x: 214, bottom: 157, h: 56, w: 46, z: 10, lean: 0.7 };
/** A page on the board (and in the tray), and how thick each page in a stack is. */
export const PAGE_3D = { w: 34, h: 44, t: 0.45 };
/** The page's middle sits this far up the board from its bottom edge. */
export const PAGE_UP = 4 + PAGE_3D.h / 2;
/** The wire tray for finished pages: middle, bottom edge, lean back. */
export const TRAY = { x: 272, bottom: 158, z: 0, lean: 0.85 };
/** Most pages the story stamps, like the flat scene. */
export const MAX_PAGES = 8;

/** Steps of one page's trip, as shares of its slice of progress. */
export const TRIP = { lift: 0.12, toPad: 0.35, dab: 0.55, toPage: 0.8, aim: 0.9 };
/** How high the stamp hovers over a page before the thump, and how high it rides when carried. */
export const HOVER = 12;
export const ARC = 10;
/** The finished page flies to the tray during this part of the next trip. */
export const FLY = { from: 0.12, to: 0.45 };

/** Finale beats, seconds after the last thump. */
export const STAMP_FINALE = { fly: 0.45, park: 0.55, square: 0.75, cheer: 0.8 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** How many pages the story stamps: 1 to MAX_PAGES, 5 when unknown. */
export const pageCount = (pages: number | undefined) =>
  Number.isFinite(pages) ? Math.max(1, Math.min(MAX_PAGES, Math.floor(pages ?? 5))) : 5;

/** Pages with their number on at progress p: the same count the flat scene shows. */
export function stampedAt(progress: number, n: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return Math.min(n, Math.floor(p * n + 1e-9));
}

/** Where on a page the number goes (board coordinates), for each corner the user can pick. */
export function markSpot(position: NumberPosition) {
  const [row, col] = position.split('-');
  const x = col === 'left' ? -PAGE_3D.w / 2 + 8 : col === 'right' ? PAGE_3D.w / 2 - 8 : 0;
  const y = row === 'top' ? PAGE_3D.h / 2 - 6 : -PAGE_3D.h / 2 + 5;
  return { x, y };
}

/**
 * A point on a page lying on the stamping board, in the world. x and y are
 * board coordinates; `off` lifts the point off the paper toward the viewer.
 */
export function onBoard(x: number, y: number, off = 0): Pt3 {
  const d = PAGE_UP + y;
  const { lean } = BOARD;
  return {
    x: BOARD.x + x,
    y: -BOARD.bottom + d * Math.cos(lean) + off * Math.sin(lean),
    z: BOARD.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** A point on a page lying in the tray, like `onBoard`. */
export function onTray(x: number, y: number, off = 0): Pt3 {
  const d = PAGE_UP + y;
  const { lean } = TRAY;
  return {
    x: TRAY.x + x,
    y: -TRAY.bottom + d * Math.cos(lean) + off * Math.sin(lean),
    z: TRAY.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** How high page i sits in the waiting stack (the lowest number on top). */
export const stackOff = (i: number, n: number) => 0.6 + (n - 1 - i) * PAGE_3D.t;
/** How high page i sits in the tray once it has landed. */
export const trayOff = (i: number) => 0.6 + i * PAGE_3D.t;

/** The pad's felt, where the rubber face dabs (a little lower when pressed in). */
export const padPoint = (press = 0): Pt3 => ({
  x: PAD_3D.x,
  y: -(DESK_TOP - PAD_3D.h) - press * 1.2,
  z: PAD_3D.z,
});

export type StampStep = 'lift' | 'toPad' | 'dab' | 'toPage' | 'aim' | 'thump' | 'finale';

export interface StampPlan {
  step: StampStep;
  /** The page being worked on (n in the finale). */
  page: number;
  /** Pages with their number on. */
  stamped: number;
  /** The rubber face's target in the world, and how hard it presses into the pad (0..1). */
  face: Pt3;
  press: number;
  /** True while the stamp is down in the pad, and how fresh its ink is (0..1). */
  inPad: boolean;
  ink: number;
  /** True for a page the user left without a number: Pip only hovers over it. */
  skip: boolean;
  /** Where Pip's feet are heading. */
  standX: number;
}

/** Carries a point from a to b along an arc that rises `up` in the middle. */
function arc(a: Pt3, b: Pt3, k: number, up = ARC): Pt3 {
  const e = smooth(k);
  return {
    x: mix(a.x, b.x, e),
    y: mix(a.y, b.y, e) + Math.sin(e * Math.PI) * up,
    z: mix(a.z, b.z, e) + Math.sin(e * Math.PI) * 4,
  };
}

const lerp3 = (a: Pt3, b: Pt3, k: number): Pt3 => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  z: mix(a.z, b.z, k),
});

const stand = (x: number) => Math.min(STAND.max, Math.max(STAND.min, x - STAND.gap));

/**
 * What the scene shows at a given real progress (0 to 1; 1 is the finale).
 * `numbered(i)` says whether page i gets a number.
 */
export function stampPlan(
  progress: number,
  n: number,
  position: NumberPosition = 'bottom-center',
  numbered: (i: number) => boolean = () => true,
): StampPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const stamped = stampedAt(p, n);
  const spot = markSpot(position);
  if (p >= 1) {
    return {
      step: 'finale',
      page: n,
      stamped: n,
      face: padPoint(),
      press: 0,
      inPad: false,
      ink: 0.4,
      skip: false,
      standX: STAMP_HOME,
    };
  }
  const page = Math.min(n - 1, stamped);
  const k = clamp01(p * n - page);
  const skip = !numbered(page);
  const off = stackOff(page, n);
  const prevOff = page > 0 ? stackOff(page - 1, n) : off;
  const hoverPrev = onBoard(spot.x, spot.y, prevOff + HOVER);
  const pad = padPoint();
  const above = { ...pad, y: pad.y + HOVER };
  const hover = onBoard(spot.x, spot.y, off + HOVER);
  const down = onBoard(spot.x, spot.y, off + (skip ? HOVER * 0.55 : 0.25));
  const base = { page, stamped, skip };

  if (k < TRIP.lift) {
    // Up off the last page (or out of Pip's hold at the start).
    const e = smooth(k / TRIP.lift);
    const from = page > 0 ? onBoard(spot.x, spot.y, prevOff + 0.25) : hoverPrev;
    const face = lerp3(from, hoverPrev, e);
    return { ...base, step: 'lift', face, press: 0, inPad: false, ink: 0.4, standX: stand(face.x) };
  }
  if (k < TRIP.toPad) {
    const face = arc(hoverPrev, above, (k - TRIP.lift) / (TRIP.toPad - TRIP.lift));
    return {
      ...base,
      step: 'toPad',
      face,
      press: 0,
      inPad: false,
      ink: 0.4,
      standX: stand(face.x),
    };
  }
  if (k < TRIP.dab) {
    // Two dabs into the pad.
    const d = (k - TRIP.toPad) / (TRIP.dab - TRIP.toPad);
    const bob = Math.abs(Math.sin(d * Math.PI * 2));
    const press = clamp01((bob - 0.75) / 0.25);
    const face = { ...pad, y: pad.y + (1 - bob) * HOVER - press * 1.2 };
    return {
      ...base,
      step: 'dab',
      face,
      press,
      inPad: bob > 0.85,
      ink: mix(0.4, 1, smooth(d * 1.6)),
      standX: stand(pad.x),
    };
  }
  if (k < TRIP.toPage) {
    const face = arc(above, hover, (k - TRIP.dab) / (TRIP.toPage - TRIP.dab));
    return { ...base, step: 'toPage', face, press: 0, inPad: false, ink: 1, standX: stand(face.x) };
  }
  if (k < TRIP.aim) {
    // A small wiggle while lining up the corner.
    const a = (k - TRIP.toPage) / (TRIP.aim - TRIP.toPage);
    const face = { ...hover, x: hover.x + Math.sin(a * Math.PI * 2) * 1.2 };
    return { ...base, step: 'aim', face, press: 0, inPad: false, ink: 1, standX: stand(hover.x) };
  }
  // Thump: speeding up into the page, contact at the end of the slice.
  const e = clamp01((k - TRIP.aim) / (1 - TRIP.aim));
  const face = lerp3(hover, down, e * e);
  return {
    ...base,
    step: 'thump',
    face,
    press: 0,
    inPad: false,
    ink: 1,
    standX: stand(hover.x),
  };
}

export type PageWhere = 'stack' | 'fly' | 'tray';

/**
 * Where page i is at progress p: in the waiting stack until it is stamped,
 * then flying to the tray during the next trip (or the finale's first
 * beat), then in the tray. `finale` is seconds into the finale, or -1.
 */
export function pageAt(i: number, progress: number, n: number, finale = -1) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  if (stampedAt(p, n) <= i) return { where: 'stack' as PageWhere, k: 0 };
  if (i === n - 1) {
    if (finale < 0) return { where: 'fly' as PageWhere, k: 0 };
    const k = clamp01(finale / STAMP_FINALE.fly);
    return { where: (k >= 1 ? 'tray' : 'fly') as PageWhere, k };
  }
  const since = p * n - (i + 1);
  const k = clamp01((since - FLY.from) / (FLY.to - FLY.from));
  return { where: (k >= 1 ? 'tray' : 'fly') as PageWhere, k };
}

/** A point along a page's flight from the board to the tray, k from 0 to 1. */
export function flightAt(i: number, n: number, k: number): Pt3 {
  const a = onBoard(0, 0, stackOff(i, n));
  const b = onTray(0, 0, trayOff(i));
  return arc(a, b, k, 26);
}

/** The finale's beats at s seconds after the last thump. */
export function stampFinale(s: number) {
  const f = STAMP_FINALE;
  return {
    /** The stamp's trip back to the pad, 0 to 1; once 1 it stands on the pad. */
    park: smooth(s / f.park),
    /** The tray's pile squaring up. */
    square: smooth((s - f.fly) / (f.square - f.fly)),
    /** Blend into the cheer, and a little hop. */
    cheer: smooth((s - f.cheer) / 0.25),
    hop: Math.sin(clamp01((s - f.cheer) / 0.45) * Math.PI),
  };
}
