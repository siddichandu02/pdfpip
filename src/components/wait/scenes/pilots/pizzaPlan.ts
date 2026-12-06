/*
 * The rotate scene's story in plain numbers (scene units, y down), shared by
 * the flat PizzaScene, the 3D layer and the tests: how many pages have been
 * turned at a given progress, where the page spins, when Pip tosses it, how a
 * crumpled page is handed up and spun flat, where turned pages rest on the
 * pizza peel, and the finale's beats.
 */

/** The flat scene's size. */
export const PIZZA_W = 300;
export const PIZZA_H = 180;
/** Pip's raised paw in the flat drawing; the page spins on a cushion of air above it. */
export const PAW = { x: 142, y: 117 };
export const SPIN = { x: 150, y: 66 };
/** A page in the flat scene (the 3D one is drawn a little bigger). */
export const PAGE = { w: 34, h: 44 };
export const COUNTER_Y = 156;
/** Middle of the stack of turned pages on the counter (flat scene). */
export const STACK_X = 246;
/** Where the paper helper sweeps flour on the counter. */
export const HELPER_X = 214;

/** Pip in 3D: drawn this many times its model size, standing left of the counter. */
export const PIZZA_SCALE = 2.2;
export const PIZZA_PIP = { x: 110, y: 178, z: 0 };
/** How far Pip turns toward the counter. */
export const PIZZA_TURN = 0.3;
/** The raised paw in 3D, and the middle of the spinning page above it. */
export const PAW_3D = { x: 146, y: 97, z: 6 };
export const SPIN_3D = { x: 158, y: 60, z: 8 };
/** The 3D page: a little bigger than the flat one, tipped back so it reads like dough on a fingertip. */
export const PAGE_3D = { w: 42, h: 54, tilt: 0.6 };
/** Turns a second while spinning. */
export const SPIN_RATE = 1.4;

/** The wooden pizza peel the turned pages land on: middle of the paddle, radius, lean back (radians). */
export const PEEL = { x: 240, y: 132, z: 6, r: 24, lean: 0.38 };

/** Tosses: the first comes this long after a page is spun flat, then one every `every` seconds. */
export const TOSS = { first: 1.5, every: 2.8, length: 0.9, height: 26 };

/** Handing up the next crumpled page, seconds after the page before it landed. */
export const HANDOFF = { up: 0.35, flat: 0.75, home: 0.9 };

/** A landed page's flight from the paw to the peel, seconds. */
export const FLIGHT = 0.6;

/** Finale timing, seconds after the last page lands. */
export const PIZZA_FINALE = { swap: 0.35, poof: 0.8, hop: 0.5 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

export interface PizzaPlan {
  act: 'action' | 'finale';
  /** Pages already turned and on the peel. */
  landed: number;
  /** The page Pip is spinning now, or -1 in the finale. */
  current: number;
}

/** What the scene shows at a given real progress (0 to 1; 1 is the finale). */
export function pizzaPlan(progress: number, pages = 5): PizzaPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const n = Math.max(1, Math.round(pages));
  const landed = Math.min(n, Math.floor(p * n + 1e-9));
  const finished = landed >= n;
  return { act: finished ? 'finale' : 'action', landed, current: finished ? -1 : landed };
}

/**
 * A toss at s seconds after the page was handed up: `lift` is 0 on the paw
 * and 1 at the top of the throw (a parabola), `flip` runs 0 to 1 for one
 * somersault in the air. Both are 0 between tosses.
 */
export function tossAt(s: number) {
  const since = s - TOSS.first;
  if (since < 0) return { lift: 0, flip: 0, tossing: false };
  const k = (since % TOSS.every) / TOSS.length;
  if (k >= 1) return { lift: 0, flip: 0, tossing: false };
  return { lift: 4 * k * (1 - k), flip: smooth(k), tossing: true };
}

/** The page's spin angle (radians) at time t. */
export const spinAngle = (t: number) => t * SPIN_RATE * Math.PI * 2;

/**
 * Handing up the next crumpled page, s seconds after it became the current one:
 * `reach` (0 to 1 and back) carries the free paw up to the raised one, `form`
 * spreads the crumpled ball into a flat page, and `ball` says whether the
 * crumpled ball is still in the free paw.
 */
export function handoff(s: number) {
  const up = smooth(s / HANDOFF.up);
  const back = smooth((s - HANDOFF.up) / (HANDOFF.home - HANDOFF.up));
  return {
    reach: up * (1 - back),
    form: smooth((s - HANDOFF.up) / HANDOFF.flat),
    ball: s < HANDOFF.up,
  };
}

/**
 * Where turned page i rests on the peel, in the paddle's own plane (x right,
 * y up, z out of the paddle): each sits a little off the last and a hair
 * above it, turned on its side.
 */
export function peelSlot(i: number) {
  const jitter = Math.sin(i * 2.7 + 1.3);
  return {
    x: jitter * 2.5,
    y: Math.cos(i * 1.9) * 1.8,
    z: 1.2 + i * 0.35,
    turn: Math.PI / 2 + jitter * 0.1,
  };
}

/** The finale's beats at s seconds after the last page landed. */
export function pizzaFinale(s: number) {
  return {
    /** Blend from spinning into the cheer, 0 to 1. */
    swap: smooth(s / PIZZA_FINALE.swap),
    /** The flour poof spreading out and fading, 0 to 1. */
    poof: clamp01(s / PIZZA_FINALE.poof),
    /** Height of a little hop, 0 to 1 and back. */
    hop: Math.sin(clamp01((s - PIZZA_FINALE.swap * 0.5) / PIZZA_FINALE.hop) * Math.PI),
  };
}
