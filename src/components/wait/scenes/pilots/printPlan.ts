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

/*
 * The 3D press. The belt becomes a press bed tipped back toward the viewer;
 * the photos lie on it and run left under an inked drum that rolls on them.
 * Each finished print pops off the end of the bed and flies up to a drying
 * line, where a peg holds it. Pip stands at the left turning the flywheel.
 */

/** The press bed: its ends, the height of its middle line, how deep it is and how far it leans back. */
export const BED = { left: 150, right: 300, y: 128, depth: 40, tilt: 0.9 };
/** The 3D drum's radius and length (it lies across the bed at DRUM.x). */
export const DRUM_3D = { r: 12, len: 44 };
/** Belt travel over which a print flies from the end of the bed to its peg. */
export const FLY_LEN = 28;
/** The drying line: its ends, height and depth (behind Pip). */
export const LINE = { from: 24, to: 186, y: 18, z: -34 };
/** Prints hang at this size on the line. */
export const HANG_SCALE = 0.7;
/** The flywheel Pip turns: middle, depth and the handle's distance from the middle. */
export const WHEEL = { x: 142, y: 112, z: 6, r: 10 };
/** Where Pip stands, how big it is drawn and how far it turns toward the press. */
export const PRINT_PIP = { x: 116, z: 20 };
export const PRINT_SCALE = 1.55;
export const PRINT_TURN = 0.75;
/** Belt travel per flywheel radian. */
export const GEAR = 6;

/** Where photo i's left edge is on the belt once it has moved `shift`. */
export const photoLeft = (i: number, shift: number) => DRUM.x + 4 + i * PITCH - shift;

/** The x where print i's peg is on the drying line. */
export const hangX = (i: number) => LINE.from + 26 + i * 37;

/** How much of photo i has been under the drum at progress p, from its left edge, 0 to 1. */
export function printedShare(i: number, p: number) {
  const left = photoLeft(i, shiftAt(p));
  return Math.min(1, Math.max(0, (DRUM.x - left) / PHOTO.w));
}

/**
 * How far print i is on its way from the bed to the drying line, 0 to 1. It
 * goes once its left edge reaches the end of the bed; the last print never
 * gets there before the end, so it goes in the finale (`last`, 0 to 1).
 */
export function flightAt(i: number, p: number, last = 0) {
  if (i === COUNT - 1) return Math.min(1, Math.max(0, last));
  const left = photoLeft(i, shiftAt(p));
  return Math.min(1, Math.max(0, (BED.left - left) / FLY_LEN));
}

/** How many prints are hanging on the line (a print counts once its flight is over). */
export function hungAt(p: number, last = 0) {
  let n = 0;
  for (let i = 0; i < COUNT; i++) if (flightAt(i, p, last) >= 1) n++;
  return n;
}

/** The flywheel's turn in radians once the belt has moved `shift`. */
export const crankAngle = (shift: number) => shift / GEAR;

const ease = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/**
 * A print's flight: from its spot on the bed (0) to its peg (1), smooth at
 * both ends, with a lob over the top. `lift` is how far above the straight
 * line it is (scene units), `spin` how far it has turned to hang upright.
 */
export function flyArc(u: number) {
  const k = ease(u);
  return { k, lift: Math.sin(k * Math.PI) * 22, spin: k };
}

/** A hung print's swing after it lands, damped (radians), s seconds after landing. */
export const swingAt = (s: number) => (s < 0 ? 0 : Math.sin(s * 9) * 0.22 * Math.exp(-s * 3.2));

/** The finale's beats, s seconds in: the last print flies, Pip lets go of the wheel, cheers and hops. */
export function printFinale(s: number) {
  const t = Math.max(0, s);
  return {
    last: ease(t / 0.7),
    letGo: ease((t - 0.7) / 0.4),
    cheer: ease((t - 1.0) / 0.4),
    hop: t > 1.4 && t < 1.9 ? Math.sin(((t - 1.4) / 0.5) * Math.PI) : 0,
  };
}
