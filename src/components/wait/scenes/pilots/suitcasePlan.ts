/*
 * The compress scene's story in plain numbers (scene units, y down), shared
 * by the flat scene, the 3D layer and the tests: where the case sits, how far
 * the overstuffed lid gapes at each point along the seam, where the zip pull
 * is, where Pip sits while it tugs the pull's strap, how Pip's bounces squash
 * the lid, and the finale's beats (lid snaps shut, sticker, Pip stands up and
 * cheers).
 */

/** The flat scene's size. */
export const CASE_W = 300;
export const CASE_H = 180;

/** The floor the case stands on. */
export const FLOOR_Y = 162;
/** Front face of the case. The seam is where the lid meets the body. */
export const CASE = { x: 92, w: 130, seam: 122, bottom: 158 };
export const LID_H = 16;
/** How far the overstuffed lid gapes open before anything is zipped. */
export const GAPE = 14;
/** The zip runs along the seam between these two points. */
export const ZIP = { from: CASE.x + 8, to: CASE.x + CASE.w - 8 };

/** The case in 3D: its front face and how deep it is (the lid hinges at the back). */
export const CASE_3D = { front: 14, depth: 40 };
/** Pip in 3D: drawn this many times its model size, sitting on the lid. */
export const CASE_SCALE = 1.35;
/** Pip sits this far in from the lid's front edge, so its legs dangle over it. */
export const SIT_IN = 6;
/** Pip sits this far right of the zip pull, so it tugs the strap toward itself. */
export const SIT_LEAD = 20;
export const SIT_MIN = CASE.x + 30;
export const SIT_MAX = CASE.x + CASE.w - 22;
/** How long the gap takes to open up again ahead of the pull, like a real zip. */
export const ZIP_WEDGE = 18;
/** Bounces a second while Pip squashes the lid. */
export const BOUNCE_HZ = 1.6;

/** Finale beats, seconds after the zip reaches the end. */
export const CASE_FINALE = { snap: 0.25, sticker: 0.55, stand: 0.9, cheer: 1.3 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** Where the zip pull is at progress p. */
export const pullAt = (p: number) => ZIP.from + (ZIP.to - ZIP.from) * safe(p);

/** How far the lid gapes overall at progress p (the flat scene's single gap). */
export const gapeAt = (p: number) => GAPE * (1 - safe(p));

/**
 * How far the lid gapes at a point x along the seam: shut behind the pull,
 * opening up over a short wedge ahead of it, and only slowly giving in
 * elsewhere as the clothes get pressed down. `squash` (0 to 1) is a bounce
 * landing on the lid, pressing the gap a bit smaller for a moment.
 */
export function gapAlong(x: number, p: number, squash = 0) {
  const k = safe(p);
  if (k >= 1) return 0;
  const pull = pullAt(k);
  const open = GAPE * (0.45 + 0.55 * (1 - k)) * (1 - 0.3 * clamp01(squash));
  return open * smooth((x - pull) / ZIP_WEDGE);
}

/**
 * One of Pip's bounces at time t: `hop` is how high it is (0 to 1), `squash`
 * how hard it is landing on the lid (0 to 1, just after touching down).
 */
export function bounceAt(t: number) {
  const phase = (((t * BOUNCE_HZ) % 1) + 1) % 1;
  const air = 0.72;
  return {
    hop: phase < air ? Math.sin((phase / air) * Math.PI) : 0,
    squash: phase >= air ? Math.sin(((phase - air) / (1 - air)) * Math.PI) : 0,
  };
}

/** Where Pip sits along the lid (scene x) at progress p. */
export const sitAt = (p: number) => Math.min(SIT_MAX, Math.max(SIT_MIN, pullAt(p) + SIT_LEAD));

export type CaseAct = 'packing' | 'finale';

/** The finale's beats at s seconds after the zip reaches the end. */
export function caseFinale(s: number) {
  const f = CASE_FINALE;
  return {
    /** The lid slapping shut, 0 to 1, with a little squash of the whole case. */
    snap: smooth(s / f.snap),
    squash: Math.sin(clamp01(s / (f.snap * 2)) * Math.PI),
    /** The sticker flying in and slapping onto the front. */
    sticker: smooth((s - f.snap) / (f.sticker - f.snap)),
    /** Pip lets go of the strap and stands up on the lid. */
    stand: smooth((s - f.sticker) / (f.stand - f.sticker)),
    /** Cheering with both paws, plus a hop. */
    cheer: smooth((s - f.stand) / (f.cheer - f.stand)),
    hop: Math.sin(clamp01((s - f.stand) / 0.45) * Math.PI),
  };
}
