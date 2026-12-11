/*
 * The Make GIF scene's story in plain numbers (scene units, y down), shared
 * by the flat scene, the 3D layer and the tests: how many pages of the
 * flipbook have been flipped at a given progress, where the book and the
 * photo pile are, and (for the 3D version) what Pip's clapperboard and
 * flipping paw are doing between flips.
 */

/** The flat scene's size, and its floor. */
export const FLIP_W = 300;
export const FLIP_H = 180;
export const FLOOR_Y = 168;
/** The flat flipbook, bound along its top edge by a paper spiral. */
export const BOOK = { x: 150, y: 60, w: 78, h: 56 };
/** Pile of photos the helper brings over, one per page. */
export const PILE = { x: 278, y: FLOOR_Y - 6 };

/** Pages in the flipbook the scene draws, whatever the number of photos. */
export const FLIP_PAGES = 6;
/** Progress of the first flip, and how much progress each flip after it takes. */
export const FIRST_FLIP = 0.1;
export const FLIP_STEP = 0.85 / FLIP_PAGES;

/** How many pages have been flipped at `p`: none in the intro, all at the end. */
export function flipsAt(p: number) {
  if (!(p >= FIRST_FLIP)) return 0;
  if (p >= 1) return FLIP_PAGES;
  return Math.min(FLIP_PAGES - 1, Math.floor(((p - FIRST_FLIP) / 0.85) * FLIP_PAGES) + 1);
}

/** The scene's act at progress p. */
export const flipAct = (p: number) =>
  p >= 1 ? ('finale' as const) : flipsAt(p) === 0 ? ('intro' as const) : ('action' as const);

/** Height of the ball on each drawn page (0 = floor), so the stand-in pages bounce. */
export const BALL_HEIGHTS = [1, 0.55, 0.12, 0, 0.3, 0.75];

/** Photos left on the floor pile once `flips` pages are done (the helper takes them one by one). */
export const pileLeft = (flips: number) => Math.max(0, 3 - Math.floor((flips / FLIP_PAGES) * 3));

/** Progress at which flip n (1-based) lands; the last one lands with the finale. */
export const landAt = (n: number) =>
  n >= FLIP_PAGES ? 1 : FIRST_FLIP + Math.max(0, n - 1) * FLIP_STEP;

/*
 * The 3D version. The flipbook stands on a little easel, bound at the top,
 * with a film strip hanging above it. Pip, in a director's beret, stands to
 * its left with a clapperboard in its back paw. For each page: the board
 * claps, the front paw reaches for the page's bottom corner, lifts it up and
 * lets go, and the page swings on over the spiral to hang behind the book,
 * landing exactly when the flat scene counts the flip. The new photo
 * underneath also drops into its frame on the film strip.
 */

/** Pip's spot on the floor (x, z), its size, and how far it turns toward the book. */
export const FLIP_PIP = { x: 126, z: 20 };
export const FLIP_SCALE = 1.55;
export const FLIP_TURN = 0.7;

/** The 3D book: middle across, top (the binding), size, depth, and how far it leans back. */
export const BOOK_3D = { x: 186, top: 58, w: 84, h: 60, z: 0, lean: 0.2 };
/** Where Pip pinches a page: in from its left edge, up from its bottom edge. */
export const PINCH = { x: 7, y: 4 };
/** The film strip along the top, one frame per page. */
export const STRIP = { x: 150, y: 12, w: 140, h: 24, z: -24 };
/** The middle of frame i on the strip. */
export const frameX = (i: number) => STRIP.x + (STRIP.w / FLIP_PAGES) * (i + 0.5);

/**
 * Angle (radians, up toward the viewer) where Pip lets go, and where a
 * flipped page rests: all the way round the spiral, hanging behind the book.
 */
export const LET_GO = 0.3;
export const REST = Math.PI * 2 - 0.12;

/** Within one flip's share of progress: settle after the last flip, clap, reach, then flip. */
export const SETTLE_TO = 0.15;
export const CLAP_TO = 0.4;
export const REACH_TO = 0.55;
/** The first share runs from the start: the intro holds, then the same moves, quicker. */
const FIRST = { intro: 0.4, clap: 0.6, reach: 0.7 };
/** Part of the flip with the paw still on the page; after that it swings over on its own. */
export const GRAB = 0.3;

export type FlipStep = 'intro' | 'clap' | 'reach' | 'flip' | 'settle' | 'wait' | 'finale';

/**
 * What Pip is doing at progress p: the step, which sheet it is working on
 * (0 is the cover; for 'settle', the one that just landed) and how far
 * through the step (0 to 1). 'flip' ends exactly when flipsAt counts it.
 */
export function flipTrip(p: number): { step: FlipStep; sheet: number; k: number } {
  const q = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  if (q >= 1) return { step: 'finale', sheet: FLIP_PAGES - 1, k: 0 };
  const landed = flipsAt(q);
  if (landed >= FLIP_PAGES - 1) {
    const end = landAt(landed);
    const w = (q - end) / FLIP_STEP;
    if (w < SETTLE_TO) return { step: 'settle', sheet: landed - 1, k: w / SETTLE_TO };
    const from = end + SETTLE_TO * FLIP_STEP;
    return { step: 'wait', sheet: landed - 1, k: Math.min(1, (q - from) / (1 - from)) };
  }
  const start = landed === 0 ? 0 : landAt(landed);
  const w = (q - start) / (landAt(landed + 1) - start);
  const at = (step: FlipStep, from: number, to: number) => ({
    step,
    sheet: landed,
    k: Math.min(1, Math.max(0, (w - from) / (to - from))),
  });
  if (landed === 0) {
    if (w < FIRST.intro) return at('intro', 0, FIRST.intro);
    if (w < FIRST.clap) return at('clap', FIRST.intro, FIRST.clap);
    if (w < FIRST.reach) return at('reach', FIRST.clap, FIRST.reach);
    return at('flip', FIRST.reach, 1);
  }
  if (w < SETTLE_TO) return { step: 'settle', sheet: landed - 1, k: w / SETTLE_TO };
  if (w < CLAP_TO) return at('clap', SETTLE_TO, CLAP_TO);
  if (w < REACH_TO) return at('reach', CLAP_TO, REACH_TO);
  return at('flip', REACH_TO, 1);
}

const ease = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/**
 * How far over the top a page being flipped is, in radians: 0 lying on the
 * book, LET_GO where the paw lets go, REST hanging behind it. Pip lifts it
 * gently, then it swings on faster (no jump in speed at the hand-off).
 */
export function pageAngle(k: number) {
  const v = Math.min(1, Math.max(0, k));
  if (v <= GRAB) {
    const u = v / GRAB;
    // Slow start, constant speed at the hand-off.
    return LET_GO * (u * u * (2 - u));
  }
  const u = (v - GRAB) / (1 - GRAB);
  // Same speed as the lift at the hand-off, then gravity takes over.
  const speed = (LET_GO / GRAB) * (1 - GRAB);
  return LET_GO + speed * u + (REST - LET_GO - speed) * u * u;
}

/** How open the clapper's stick is, 0 (shut) to 1: opens wide, then snaps shut at the end of the clap. */
export function clapAt(trip: { step: FlipStep; k: number }) {
  if (trip.step !== 'clap') return 0;
  if (trip.k < 0.6) return ease(trip.k / 0.6);
  if (trip.k < 0.78) return 1;
  return 1 - ease((trip.k - 0.78) / 0.08);
}

/** How raised the clapper is: held up while clapping, lowered while Pip flips, down while waiting. */
export function boardUpAt(trip: { step: FlipStep; k: number }) {
  switch (trip.step) {
    case 'intro':
      return ease((trip.k - 0.4) / 0.6);
    case 'clap':
      return 1;
    case 'reach':
      return 1 - ease(trip.k) * 0.6;
    case 'flip':
      return 0.4;
    case 'settle':
      return 0.4 + ease(trip.k) * 0.6;
    case 'wait':
      return 1 - ease(trip.k / 0.4);
    default:
      return 0;
  }
}

/** How far the front paw has gone from its rest to the page corner, 0 to 1 (1 while it holds the page). */
export function pinchAt(trip: { step: FlipStep; k: number }) {
  if (trip.step === 'reach') return ease(trip.k);
  if (trip.step === 'flip') return trip.k <= GRAB ? 1 : 1 - ease((trip.k - GRAB) / 0.35);
  return 0;
}

/** Seconds per picture while Pip thumbs through the finished book (same as the flat flick). */
export const FLICK = 0.12;

/** The finale's beats, s seconds in: the last page flips, a wrap clap, Pip thumbs through, cheers and hops. */
export function flipFinale(s: number) {
  const t = Math.max(0, s);
  return {
    last: ease(t / 0.45),
    wrap: t < 0.45 ? ease((t - 0.05) / 0.3) : 1 - ease((t - 0.55) / 0.08),
    thumb: ease((t - 0.6) / 0.3) * (1 - ease((t - 2.6) / 0.3)),
    cheer: ease((t - 2.7) / 0.4),
    hop: t > 2.9 && t < 3.4 ? Math.sin(((t - 2.9) / 0.5) * Math.PI) : 0,
  };
}
