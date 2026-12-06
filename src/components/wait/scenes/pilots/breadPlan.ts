/*
 * The split scene's story in plain numbers (scene units, y down), shared by
 * the flat BreadScene, the 3D layer and the tests: where the board and loaf
 * are, how many slices are cut at a given progress, how deep the knife is in
 * the current slice, and the finale's beats.
 */

/** The flat scene's size. */
export const BREAD_W = 300;
export const BREAD_H = 180;
/** Top of the cutting board. */
export const BOARD_Y = 156;
/** One slice: width along the loaf, height, and (3D only) depth front to back. */
export const SLICE = { w: 14, h: 30, d: 30 };
/** Where the knife meets the loaf; the uncut loaf always starts here. */
export const CUT_X = 201;
/** Where the newest cut slice comes to rest, leaning on the ones before. */
export const REST_X = 181;
/** How far apart the cut slices lean in their row. */
export const ROW_STEP = 6;
/** How far a cut slice leans over, in degrees (the 3D scene converts it). */
export const LEAN_DEG = 18;

/** Pip in 3D: drawn this many times its model size, standing behind the board like a baker at a counter. */
export const BREAD_SCALE = 2;
export const BREAD_PIP = { x: 160, y: 175, z: -30 };
/** How far Pip turns toward the loaf. */
export const BREAD_TURN = 0.45;
/** Saw strokes a second, and how far the tip travels along the blade each way. */
export const SAW = { rate: 2.4, reach: 4.5 };

/** Finale timing, seconds after the work ends. */
export const BREAD_FINALE = { lift: 0.35, twirl: 0.6, proud: 0.5 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface BreadPlan {
  act: 'action' | 'finale';
  /** Slices already cut off. */
  cut: number;
  /** Slices still on the loaf. */
  left: number;
  /** How far through the current slice the knife is, 0 (top) to 1 (board). */
  depth: number;
}

/** What the board shows at a given real progress (0 to 1; 1 is the finale). */
export function breadPlan(progress: number, slices = 6): BreadPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const n = Math.max(1, Math.round(slices));
  const cut = Math.min(n, Math.floor(p * n + 1e-9));
  const finished = p >= 1;
  return {
    act: finished ? 'finale' : 'action',
    cut,
    left: n - cut,
    // Eased so the knife bites quickly, then works down through the crust.
    depth: finished ? 0 : Math.sqrt(clamp01(p * n - cut)),
  };
}

/** Where the cut slice `i` (0 = first cut) rests when `cut` slices are off: x of its bottom-left corner. */
export function restX(i: number, cut: number) {
  return REST_X - (cut - 1 - i) * ROW_STEP;
}

/** Where loaf slice `j` (0 = the one at the knife) stands: x of its left side. */
export function loafX(j: number) {
  return CUT_X + j * SLICE.w;
}

/** Where the helper leans on the loaf's far end to keep it pushed up to the knife. */
export function helperX(left: number) {
  return CUT_X + left * SLICE.w + 9;
}

/**
 * The knife's tip at time t while sawing: on the cut line at the current
 * depth, sliding back and forth along the blade. Scene units, z toward the viewer.
 */
export function knifeTip(depth: number, t: number) {
  const top = BOARD_Y - SLICE.h - 2;
  const saw = Math.sin(t * SAW.rate * Math.PI * 2) * SAW.reach;
  return {
    x: CUT_X + saw * 0.5,
    y: top + (BOARD_Y - 1 - top) * clamp01(depth),
    z: 4 + saw * 0.85,
  };
}

/** The finale's beats at s seconds after the work ended. */
export function breadFinale(s: number) {
  return {
    /** Knife up out of the loaf, 0 to 1. */
    lift: clamp01(s / BREAD_FINALE.lift),
    /** One full spin of the knife in the paw, 0 to 1. */
    twirl: clamp01((s - BREAD_FINALE.lift) / BREAD_FINALE.twirl),
    /** Blend into the proud pose, 0 to 1. */
    proud: clamp01((s - BREAD_FINALE.lift - BREAD_FINALE.twirl * 0.6) / BREAD_FINALE.proud),
  };
}
