/*
 * The Watermark photos scene's story in plain numbers (scene units, y down),
 * shared by the flat scene, the 3D layer and the tests: the belt, the
 * printing drum and the crank, where the photos sit, how far the belt has
 * moved at a given progress and how many photos have come out printed.
 */

/** The flat scene's size, its floor and the top of the belt. */
export const PRINT_W = 300;
export const PRINT_H = 180;
export const FLOOR_Y = 166;
export const BELT_Y = 122;
/** The printing drum the photos pass under. */
export const DRUM = { x: 226, y: 66, r: 17 };
/** Size of each photo on the belt, and the gap from one photo's left edge to the next. */
export const PHOTO = { w: 46, h: 34 };
export const PITCH = 54;
/** Photos the scene draws, whatever the number the user picked. */
export const COUNT = 4;
/** The crank Pip turns. */
export const CRANK = { x: 166, y: 100 };

/** Where the mark goes on a photo when it is tiled (photo units, from its top left). */
export const TILES = [
  [12, 9],
  [34, 9],
  [1, 18],
  [23, 18],
  [45, 18],
  [12, 27],
  [34, 27],
] as const;

/** How far the belt moves over the whole story: the first photo starts right of the drum, the last ends left of it. */
export const TRAVEL = (COUNT - 1) * PITCH + PHOTO.w + 8;

const clamp = (p: number) => (Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0);

/** How far the belt has moved at progress p. */
export const shiftAt = (p: number) => clamp(p) * TRAVEL;

/** How many photos have come all the way out from under the drum at progress p. */
export function printedAt(p: number) {
  const shift = shiftAt(p);
  let n = 0;
  for (let i = 0; i < COUNT; i++) if (4 + i * PITCH + PHOTO.w <= shift) n++;
  return n;
}

/** The drum's turn in degrees once the belt has moved `shift` (it rolls along the belt, so it turns back). */
export const drumTurn = (shift: number) => -(shift / DRUM.r) * (180 / Math.PI);

/** The scene's act at progress p: the belt runs from the start, so there is no separate intro. */
export const printAct = (p: number) => (clamp(p) >= 1 ? ('finale' as const) : ('action' as const));
