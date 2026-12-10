/*
 * The Color palette scene's story in plain numbers (scene units, y down),
 * shared by the flat scene, the 3D layer and the tests:
 * where the photo and the row of paint cans are, which colours go in them,
 * and how full each can is at a given progress. One can fills after another,
 * and the last is full a little before the work ends so the finale gets a
 * moment.
 */

/** The flat scene's size, and its floor. */
export const PAINT_W = 300;
export const PAINT_H = 180;
export const FLOOR_Y = 168;

/** The photo on the easel, by its top left corner. */
export const PIC = { x: 196, y: 30, w: 58, h: 42 };
/** A paint can, and the top of the row standing on the floor. */
export const CAN = { w: 15, h: 19, top: FLOOR_Y - 19 };
/** At most this many cans; a longer palette keeps its first colours. */
export const MAX_CANS = 6;
/** The row of cans runs from here to there (middles of the end cans). */
export const CANS_FROM = 172;
export const CANS_TO = 292;
/** Colours used when the palette is not known yet. */
export const FALLBACK = ['#7c5cff', '#ff6b8b', '#3ddc97', '#ffc857', '#4cc9f0'] as const;

/** Progress where the first can starts to fill. */
export const START = 0.08;
/** Progress where the last can is full. */
const END = 0.94;

/** Middle of can i in a row of n. */
export const canX = (i: number, n: number) =>
  n <= 1 ? (CANS_FROM + CANS_TO) / 2 : CANS_FROM + ((CANS_TO - CANS_FROM) * i) / (n - 1);

/** The colours that get a can: the palette, or the house colours while there is none. */
export const paletteOf = (colors?: readonly string[]) =>
  (colors?.length ? colors : FALLBACK).slice(0, MAX_CANS);

/** How full can i of n is at progress p, 0 to 1. */
export function canFill(p: number, i: number, n: number): number {
  if (p >= 1) return 1;
  const step = (END - START) / Math.max(1, n);
  const f = (p - START - i * step) / step;
  // Rounding must not leave the last can a hair short of full.
  return f > 0.999 ? 1 : Math.max(0, f);
}

/** The scene's act at progress p: empty cans, filling, or the chip fan of the finale. */
export const paintAct = (p: number) =>
  p >= 1 ? ('finale' as const) : p < START ? ('intro' as const) : ('action' as const);

/*
 * The 3D version. The photo stands on an easel at the left; Pip, in a folded
 * paper painter's hat, stands between it and the cans with a giant eyedropper.
 * For each can it dips the dropper to a spot on the photo and lets the bulb go
 * so the colour is drawn up the glass, swings round to the cans and squeezes,
 * and the paint arcs over into its can. The can is full exactly when the flat
 * scene counts it full.
 */

/** Pip's spot on the floor (x, z), its size, and how far it turns to the photo and to the cans. */
export const PAINT_PIP = { x: 146, z: 14 };
/** Pip stands on a paint-spattered stool this tall, so it can reach the photo higher up. */
export const STOOL_H = 12;
export const PAINT_SCALE = 1.55;
export const SIP_TURN = -0.2;
export const AIM_TURN = 0.6;

/** The photo on the 3D easel, by its middle. */
export const PHOTO_3D = { x: 88, y: 119, z: -10, w: 68, h: 50 };
/** The 3D cans are bigger than the flat ones, to stand up next to the bigger Pip. */
export const CAN_3D = { r: 8, h: 28 };
/** The 3D row of cans runs a little tighter than the flat one, clear of Pip's tail and the right edge. */
export const CANS_3D = { from: 192, to: 284 };

/** Middle of 3D can i in a row of n. */
export const can3dX = (i: number, n: number) =>
  n <= 1
    ? (CANS_3D.from + CANS_3D.to) / 2
    : CANS_3D.from + ((CANS_3D.to - CANS_3D.from) * i) / (n - 1);

/** Within one can's share of the work: reach the photo, draw the colour up, swing round, squeeze. */
const REACH_TO = 0.14;
const SIP_TO = 0.4;
export const SQUIRT_FROM = 0.52;

/** Where on the photo colour i is drawn from, as fractions of the photo (0,0 is top left). */
const SPOTS = [
  [0.72, 0.32],
  [0.52, 0.62],
  [0.86, 0.7],
  [0.62, 0.26],
  [0.76, 0.84],
  [0.9, 0.44],
] as const;

/** Scene point of colour i's spot on the 3D photo. */
export function spotOf(i: number) {
  const [u, v] = SPOTS[((i % SPOTS.length) + SPOTS.length) % SPOTS.length] ?? [0.5, 0.5];
  return {
    x: PHOTO_3D.x - PHOTO_3D.w / 2 + u * PHOTO_3D.w,
    y: PHOTO_3D.y - PHOTO_3D.h / 2 + v * PHOTO_3D.h,
    z: PHOTO_3D.z + 1,
  };
}

/** The paint's way in: the middle of can i's open top (scene units). */
export const mouthOf = (i: number, n: number) => ({ x: can3dX(i, n), y: FLOOR_Y - CAN_3D.h, z: 0 });

export type DropperStep = 'intro' | 'reach' | 'sip' | 'swing' | 'squirt' | 'wait' | 'finale';

/** What the dropper is doing at progress p with n cans: the step, the can, and how far through the step (0 to 1). */
export function dropperTrip(p: number, n: number): { step: DropperStep; can: number; k: number } {
  const cans = Math.max(1, n);
  const q = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  if (q >= 1) return { step: 'finale', can: cans - 1, k: 0 };
  if (q < START) return { step: 'intro', can: 0, k: q / START };
  const step = (END - START) / cans;
  const u = (q - START) / step;
  if (u >= cans) return { step: 'wait', can: cans - 1, k: (q - END) / (1 - END) };
  const can = Math.floor(u);
  const w = u - can;
  if (w < REACH_TO) return { step: 'reach', can, k: w / REACH_TO };
  if (w < SIP_TO) return { step: 'sip', can, k: (w - REACH_TO) / (SIP_TO - REACH_TO) };
  if (w < SQUIRT_FROM) return { step: 'swing', can, k: (w - SIP_TO) / (SQUIRT_FROM - SIP_TO) };
  return { step: 'squirt', can, k: (w - SQUIRT_FROM) / (1 - SQUIRT_FROM) };
}

/** How much colour is in the dropper's glass, 0 to 1: drawn up while sipping, squeezed out into the can. */
export function tubeAt(trip: { step: DropperStep; k: number }) {
  if (trip.step === 'sip') return trip.k;
  if (trip.step === 'swing') return 1;
  if (trip.step === 'squirt') return 1 - trip.k;
  return 0;
}

/**
 * How high the paint stands in can i of n in the 3D scene, 0 to 1. It only
 * rises while the dropper squeezes into it, and tops out exactly when the
 * flat scene's canFill reaches 1.
 */
export function levelOf(p: number, i: number, n: number) {
  if (p >= 1) return 1;
  const f = canFill(p, i, n);
  if (f >= 1) return 1;
  return Math.max(0, (f - SQUIRT_FROM) / (1 - SQUIRT_FROM));
}

const ease = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/** Which way Pip faces: toward the photo while it reaches and sips, toward the cans while it squeezes. */
export function turnAt(trip: { step: DropperStep; can: number; k: number }) {
  switch (trip.step) {
    case 'intro':
      return SIP_TURN * ease(trip.k);
    case 'reach': {
      // The first reach starts from the intro, already facing the photo.
      const from = trip.can === 0 ? SIP_TURN : AIM_TURN;
      return from + (SIP_TURN - from) * ease(trip.k / 0.8);
    }
    case 'sip':
      return SIP_TURN;
    case 'swing':
      return SIP_TURN + (AIM_TURN - SIP_TURN) * ease(trip.k);
    case 'squirt':
      return AIM_TURN;
    case 'wait':
      return AIM_TURN * (1 - 0.4 * ease(trip.k / 0.4));
    default:
      return AIM_TURN * 0.6;
  }
}

/** A point on the paint's arc from the dropper's tip to the can, e from 0 to 1 (y up, world space). */
export function squirtArc(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  e: number,
) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const lift = 10 + dist * 0.22;
  return {
    x: from.x + (to.x - from.x) * e,
    y: from.y + (to.y - from.y) * e + 4 * lift * e * (1 - e),
    z: from.z + (to.z - from.z) * e,
  };
}

/** The finale's beats, s seconds in: the chip fan opens, then Pip cheers and hops. */
export function paintFinale(s: number) {
  const t = Math.max(0, s);
  return {
    fan: ease(t / 0.7),
    cheer: ease((t - 0.55) / 0.4),
    hop: t > 0.7 && t < 1.25 ? Math.sin(((t - 0.7) / 0.55) * Math.PI) : 0,
  };
}
