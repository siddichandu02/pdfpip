/*
 * The Collage scene's story in plain numbers (scene units, y down), shared by
 * the flat cork board, the 3D layer and the tests: where the board and its
 * six photo slots are, how many photos are up and bulbs lit at a given
 * progress, what Pip is doing with the current photo (plucking a dart from the
 * cup on its wrist and spearing the top print of its fan, winding up, throwing)
 * and the path the dart flies with the photo hanging from it, plus the
 * finale's beats (the string of lights wakes bulb by bulb, then a cheer).
 */

/** The flat scene's size, and its floor. */
export const BOARD_W = 300;
export const BOARD_H = 180;
export const FLOOR_Y = 168;

/** The cork board, as drawn flat. */
export const BOARD = { x: 166, y: 44, w: 128, h: 92 };
/** Where the flat Pip holds the next photo. */
export const PAW = { x: 146, y: 100 };

/** Where each photo hangs, as a little collage (middle, size, tilt in degrees). */
export const SLOTS = [
  { x: 194, y: 73, w: 42, h: 32, r: -2 },
  { x: 234, y: 73, w: 28, h: 32, r: 2 },
  { x: 269, y: 73, w: 32, h: 32, r: -1.5 },
  { x: 188, y: 110, w: 30, h: 32, r: 1.5 },
  { x: 224, y: 110, w: 32, h: 32, r: -2 },
  { x: 265, y: 110, w: 42, h: 32, r: 2 },
] as const;
export const COUNT = SLOTS.length;

/** The string of lights: two swags of wire across the top of the board. */
export const BULBS = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  const sag = Math.abs(Math.sin(t * Math.PI * 2)) * 7;
  return { x: BOARD.x + 6 + t * (BOARD.w - 12), y: BOARD.y - 2 + sag };
});
export const BULB_COLORS = ['#ffc857', '#ff6b8b', '#3ddc97', '#4cc9f0'] as const;

/**
 * The photos go up a little ahead of the progress (the flat scene's 1.08), so
 * the last one is in before the work ends and the lights get a moment.
 */
const AHEAD = 1.08;

/** Pip in 3D: drawn this many times its model size, standing left of the board. */
export const BOARD_SCALE = 1.85;
export const BOARD_FLOOR = 178;
export const PIP_X = 112;
export const PIP_Z = 22;
/** How far Pip turns toward the board. */
export const BOARD_TURN = 1.05;
/** The board in 3D: it leans back this far (radians) from its bottom edge at this depth. */
export const BOARD_3D = { z: 0, lean: 0.07 };
/** How deep a dart's point sinks into the cork, world units. */
export const SINK = 2.2;

/** Each photo's share: take a dart and spear a print, wind up, throw (it lets go at RELEASE). */
export const TRIP = { load: 0.36, aim: 0.6 };
export const RELEASE = 0.66;

/** Finale beats, seconds after the work ends. */
export const BOARD_FINALE = { wave: 0.9, cheer: 1.2 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many photos are pinned up at progress p (as in the flat scene). */
export const pinnedAt = (p: number) => Math.min(COUNT, Math.floor(safe(p) * COUNT * AHEAD + 0.001));

/** How many bulbs are lit at progress p: some with each photo, all of them at the end. */
export const litAt = (p: number) =>
  safe(p) >= 1 ? BULBS.length : Math.floor((pinnedAt(p) / COUNT) * (BULBS.length - 1));

/** The progress at which photo i's dart lands (and the flat count ticks up). */
export const landAt = (i: number) => (i + 1 - 0.001) / (COUNT * AHEAD);

/** Where a slot's dart goes in: the top middle of its print. */
export const pinSpot = (i: number) => {
  const s = SLOTS[Math.min(COUNT - 1, Math.max(0, i))] ?? SLOTS[0];
  return { x: s.x, y: s.y - s.h / 2 + 1 };
};

export type DartAct = 'load' | 'aim' | 'throw' | 'admire' | 'finale';

export interface DartTrip {
  act: DartAct;
  /** The photo being worked on. */
  i: number;
  /** How far through its act, 0 to 1. */
  k: number;
  /** How far through the whole trip, 0 to 1. */
  w: number;
}

/** What Pip is doing at progress p. */
export function dartTrip(p: number): DartTrip {
  const k = safe(p);
  if (k >= 1) return { act: 'finale', i: COUNT - 1, k: 1, w: 1 };
  const i = pinnedAt(k);
  // All six are up: Pip looks the board over until the work is done.
  if (i >= COUNT) {
    const a = landAt(COUNT - 1);
    return { act: 'admire', i: COUNT - 1, k: (k - a) / (1 - a), w: 1 };
  }
  const start = i > 0 ? landAt(i - 1) : 0;
  const w = clamp01((k - start) / (landAt(i) - start));
  if (w < TRIP.load) return { act: 'load', i, k: w / TRIP.load, w };
  if (w < TRIP.aim) return { act: 'aim', i, k: (w - TRIP.load) / (TRIP.aim - TRIP.load), w };
  return { act: 'throw', i, k: (w - TRIP.aim) / (1 - TRIP.aim), w };
}

/** How far through its flight the dart is during the throw act (0 until it is let go). */
export const flightOf = (throwK: number) => {
  const r = (RELEASE - TRIP.aim) / (1 - TRIP.aim);
  return clamp01((throwK - r) / (1 - r));
};

/**
 * A point on the board (scene x, y as drawn flat) in the 3D world: the board
 * leans back from its bottom edge, so higher points sit further back. `off`
 * lifts the point off the cork toward the viewer.
 */
export function onBoard(x: number, y: number, off = 0) {
  const bottom = BOARD.y + BOARD.h;
  const d = bottom - y;
  const { lean, z } = BOARD_3D;
  return {
    x,
    y: -(bottom - d * Math.cos(lean)) + off * Math.sin(lean),
    z: z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

type P3 = { x: number; y: number; z: number };

/**
 * The dart's point along its flight, e from 0 (let go) to 1 (in the cork): a
 * straight line with a lob on top, higher for longer throws.
 */
export function dartArc(from: P3, to: P3, e: number, out: P3 = { x: 0, y: 0, z: 0 }) {
  const k = clamp01(e);
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const lift = 10 + d * 0.16;
  out.x = from.x + (to.x - from.x) * k;
  out.y = from.y + (to.y - from.y) * k + 4 * lift * k * (1 - k);
  out.z = from.z + (to.z - from.z) * k;
  return out;
}

/** How a landed photo swings on its dart, s seconds after landing (radians). */
export const swing = (s: number) => (s < 0 ? 0 : Math.sin(s * 11) * 0.22 * Math.exp(-s * 3.2));

/** The finale's beats at s seconds after the work ends. */
export function boardFinale(s: number) {
  const f = BOARD_FINALE;
  return {
    /** How far the wake-up runs along the string, 0 to 1 (bulb by bulb, left to right). */
    wave: clamp01(s / f.wave),
    /** Cheering with both paws, plus a hop. */
    cheer: smooth((s - f.wave * 0.6) / (f.cheer - f.wave * 0.6)),
    hop: Math.sin(clamp01((s - f.wave * 0.7) / 0.45) * Math.PI),
  };
}
