/*
 * The Watermark scene's story in plain numbers (scene units, y down), shared
 * by the 3D layer and the tests. The user's pages stand in a stack on an
 * easel; a paint tray sits on a crate in front of it and a drying stand
 * waits on the right. For each page Pip dips a paint roller in the tray,
 * rolls it back and forth to load it, carries it up to the top of the page
 * and rolls its way down in overlapping strokes: the watermark appears above
 * the roller's lowest point. The page is done exactly when the flat scene
 * counts it (progress passes (i + 1) / count); it then flies over to the
 * drying stand while Pip goes back to the tray for the next one.
 *
 * Page coordinates: x from the page's middle, y up from its middle, like a
 * flat drawing of the page. `onPage` turns them into world points.
 */

/** The flat scene's size. */
export const ROLL_W = 300;
export const ROLL_H = 180;

/** Pip in 3D: this many times its model size, standing left of the easel. */
export const ROLL_SCALE = 1.7;
export const ROLL_FLOOR = 174;
export const ROLL_Z = 24;
/** How far Pip turns toward the easel. */
export const ROLL_TURN = 0.7;
/** Where Pip stands, and how far it leans toward the tray on a dip. */
export const ROLL_HOME = 158;
export const DIP_STEP = 6;

/**
 * The easel's ledge (the bottom edge the pages stand on): its middle, its
 * height, how far forward it is and how far the pages lean back.
 */
export const EASEL = { x: 216, ledge: 134, z: 0, lean: 0.16 };
/** A page, and how thick each page in a stack is. */
export const PAGE_3D = { w: 46, h: 60, t: 0.4 };
/** The page's middle sits this far up from the ledge. */
export const PAGE_UP = 1 + PAGE_3D.h / 2;
/** The roller's drum: radius and width (a touch wider than the page). */
export const DRUM = { r: 3.2, w: 50 };
/** The paint tray on its crate: middle, the paint's surface height, depth along z. */
export const TRAY = { x: 204, top: 152, z: 34, w: 56, d: 22 };
/** The drying stand on the right: where a page's bottom stands, and how far pages lean back. */
export const STAND = { x: 272, bottom: ROLL_FLOOR - 2, z: -16, lean: 0.24, gap: 1.6 };
/** Most pages the story paints, like the flat scene. */
export const MAX_PAGES = 8;

/** Steps of one page's trip, as shares of its slice of progress. */
export const TRIP = { toTray: 0.07, dip: 0.18, toPage: 0.28, roll: 0.95 };
/** Up-and-back strokes while rolling down a page, and how far each goes back up. */
export const STROKES = 3;
export const STROKE = 14;
/** The finished page flies to the stand during this part of the next trip. */
export const FLY = { from: 0, to: 0.2 };
/** The paint reaches this far past the roller's lowest point (and so covers the whole page). */
export const BLEED = 2;

/** Finale beats, seconds after the last page is done. */
export const ROLL_FINALE = { fly: 0.45, park: 0.6, cheer: 0.8 };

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

/** How many pages the story paints: 1 to MAX_PAGES, 4 when unknown (the flat scene's default). */
export const pageCount = (pages: number | undefined) =>
  Number.isFinite(pages) ? Math.max(1, Math.min(MAX_PAGES, Math.floor(pages ?? 4))) : 4;

/** Pages finished at progress p: the same count the flat scene shows. */
export function paintedAt(progress: number, n: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return Math.min(n, Math.floor(p * n + 1e-9));
}

/** A point on a page on the easel, in the world (y up). `off` lifts it off the paper toward the viewer. */
export function onPage(x: number, y: number, off = 0): Pt3 {
  const d = PAGE_UP + y;
  const { lean } = EASEL;
  return {
    x: EASEL.x + x,
    y: -EASEL.ledge + d * Math.cos(lean) + off * Math.sin(lean),
    z: EASEL.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** A point on a page on the drying stand, like `onPage`. */
export function onStand(x: number, y: number, off = 0): Pt3 {
  const d = PAGE_UP + y;
  const { lean } = STAND;
  return {
    x: STAND.x + x,
    y: -STAND.bottom + d * Math.cos(lean) + off * Math.sin(lean),
    z: STAND.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** How far page i sits off the easel in the waiting stack (the first page on top). */
export const stackOff = (i: number, n: number) => 0.6 + (n - 1 - i) * PAGE_3D.t;
/** How far forward page i leans on the stand once it has landed (each one in front of the last). */
export const standOff = (i: number) => 0.6 + i * STAND.gap;

/** The drum's centre in the tray's paint, `along` from -1 (back) to 1 (front). */
export const trayPoint = (along = 0): Pt3 => ({
  x: TRAY.x,
  y: -TRAY.top + DRUM.r - 1.4 - (along + 1) * 1.2,
  z: TRAY.z + along * (TRAY.d / 2 - DRUM.r - 2),
});

/** The roller's lowest point on the page at a share e of the way down (page y). */
const edgeAt = (e: number) => {
  const top = PAGE_3D.h / 2 - DRUM.r;
  const bottom = -PAGE_3D.h / 2 + DRUM.r;
  return mix(top, bottom, e);
};

export type RollStep = 'toTray' | 'dip' | 'toPage' | 'roll' | 'lift' | 'finale';

export interface RollPlan {
  step: RollStep;
  /** The page being worked on (n in the finale). */
  page: number;
  /** Pages finished. */
  painted: number;
  /** The drum's centre in the world. */
  drum: Pt3;
  /** True while the drum is down on the page or in the paint. */
  touching: boolean;
  /** Page y above which the current page is painted; above the page's top before the roller gets there. */
  wet: number;
  /** How much paint the roller carries, 0 to 1. */
  load: number;
  /** Where Pip's feet are heading. */
  standX: number;
}

/** Carries a point from a to b along an arc that rises `up` in the middle. */
function arc(a: Pt3, b: Pt3, k: number, up = 14): Pt3 {
  const e = smooth(k);
  return {
    x: mix(a.x, b.x, e),
    y: mix(a.y, b.y, e) + Math.sin(e * Math.PI) * up,
    z: mix(a.z, b.z, e) + Math.sin(e * Math.PI) * 6,
  };
}

/** Nothing painted yet: the wet line sits above the page. */
const DRY = PAGE_3D.h;

/** What the scene shows at a given real progress (0 to 1; 1 is the finale). */
export function rollPlan(progress: number, n: number): RollPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const painted = paintedAt(p, n);
  if (p >= 1) {
    return {
      step: 'finale',
      page: n,
      painted: n,
      drum: trayPoint(),
      touching: false,
      wet: -DRY,
      load: 0.35,
      standX: ROLL_HOME,
    };
  }
  const page = Math.min(n - 1, painted);
  const k = clamp01(p * n - page);
  const off = stackOff(page, n) + DRUM.r;
  const top = onPage(0, edgeAt(0), off);
  const base = { page, painted };

  if (k < TRIP.toTray) {
    // From the bottom of the last page back down to the tray (the first page starts in it).
    const from =
      page > 0 ? onPage(0, edgeAt(1), stackOff(page - 1, n) + DRUM.r + 8) : trayPoint(-1);
    const drum = arc(from, trayPoint(-1), k / TRIP.toTray, 6);
    return {
      ...base,
      step: 'toTray',
      drum,
      touching: false,
      wet: DRY,
      load: 0.35,
      standX: ROLL_HOME,
    };
  }
  if (k < TRIP.dip) {
    // Back and forth in the paint twice, loading up.
    const d = (k - TRIP.toTray) / (TRIP.dip - TRIP.toTray);
    const along = -Math.cos(d * Math.PI * 4);
    return {
      ...base,
      step: 'dip',
      drum: trayPoint(along),
      touching: true,
      wet: DRY,
      load: mix(0.35, 1, smooth(d * 1.4)),
      standX: ROLL_HOME + DIP_STEP * Math.sin(Math.min(1, d * 1.2) * Math.PI),
    };
  }
  if (k < TRIP.toPage) {
    const lift = { ...top, z: top.z + 8 };
    const e = (k - TRIP.dip) / (TRIP.toPage - TRIP.dip);
    const drum =
      e < 0.8 ? arc(trayPoint(0), lift, e / 0.8, 18) : lerp3(lift, top, smooth((e - 0.8) / 0.2));
    return {
      ...base,
      step: 'toPage',
      drum,
      touching: e >= 1,
      wet: DRY,
      load: 1,
      standX: ROLL_HOME,
    };
  }
  if (k < TRIP.roll) {
    // Down the page in strokes: each one rolls back up over the paint and returns to the edge.
    const e = (k - TRIP.toPage) / (TRIP.roll - TRIP.toPage);
    const edge = edgeAt(e);
    const bob = (1 - Math.cos(e * Math.PI * 2 * STROKES)) / 2;
    const back = Math.min(STROKE, edgeAt(0) - edge) * bob;
    return {
      ...base,
      step: 'roll',
      drum: onPage(0, edge + back, off),
      touching: true,
      wet: edge - BLEED,
      load: mix(1, 0.35, e),
      standX: ROLL_HOME,
    };
  }
  // Lift off at the bottom.
  const e = smooth((k - TRIP.roll) / (1 - TRIP.roll));
  const low = edgeAt(1);
  return {
    ...base,
    step: 'lift',
    drum: onPage(0, low, off + e * 8),
    touching: e === 0,
    wet: -DRY,
    load: 0.35,
    standX: ROLL_HOME,
  };
}

const lerp3 = (a: Pt3, b: Pt3, k: number): Pt3 => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  z: mix(a.z, b.z, k),
});

export type PageWhere = 'stack' | 'fly' | 'stand';

/**
 * Where page i is at progress p: on the easel until it is finished, then
 * flying to the drying stand during the next trip (or the finale's first
 * beat), then on the stand. `finale` is seconds into the finale, or -1.
 */
export function pageAt(i: number, progress: number, n: number, finale = -1) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  if (paintedAt(p, n) <= i) return { where: 'stack' as PageWhere, k: 0 };
  if (i === n - 1) {
    if (finale < 0) return { where: 'fly' as PageWhere, k: 0 };
    const k = clamp01(finale / ROLL_FINALE.fly);
    return { where: (k >= 1 ? 'stand' : 'fly') as PageWhere, k };
  }
  const since = p * n - (i + 1);
  const k = clamp01((since - FLY.from) / (FLY.to - FLY.from));
  return { where: (k >= 1 ? 'stand' : 'fly') as PageWhere, k };
}

/** A point along page i's flight from the easel to the stand, k from 0 to 1. */
export function flightAt(i: number, n: number, k: number): Pt3 {
  return arc(onPage(0, 0, stackOff(i, n)), onStand(0, 0, standOff(i)), k, 30);
}

/** How much of page i is painted at progress p (1 once it is done, 0 before Pip gets to it). */
export function paintShare(i: number, progress: number, n: number) {
  const plan = rollPlan(progress, n);
  if (i < plan.painted) return 1;
  if (i > plan.page || (plan.step !== 'roll' && plan.step !== 'lift')) return 0;
  return clamp01((PAGE_3D.h / 2 - plan.wet) / PAGE_3D.h);
}

/** The finale's beats at s seconds after the last page is done. */
export function rollFinale(s: number) {
  const f = ROLL_FINALE;
  return {
    /** The roller's trip down to lean against the crate, 0 to 1. */
    park: smooth(s / f.park),
    /** Blend into the cheer, and a little hop. */
    cheer: smooth((s - f.cheer) / 0.25),
    hop: Math.sin(clamp01((s - f.cheer) / 0.45) * Math.PI),
  };
}

/**
 * Where Pip's paw holds the pole: in front of the chest, drawn a little
 * toward the drum, never further from the shoulder than `reach`. All world.
 */
export function gripPoint(shoulder: Pt3, rest: Pt3, drum: Pt3, reach: number): Pt3 {
  const p = lerp3(rest, drum, 0.3);
  const dx = p.x - shoulder.x;
  const dy = p.y - shoulder.y;
  const dz = p.z - shoulder.z;
  const d = Math.hypot(dx, dy, dz);
  if (d <= reach) return p;
  const s = reach / d;
  return { x: shoulder.x + dx * s, y: shoulder.y + dy * s, z: shoulder.z + dz * s };
}
