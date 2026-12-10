/*
 * The Color palette scene's story in plain numbers (scene units, y down),
 * shared by the flat scene and the tests (and the 3D layer once it has one):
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
