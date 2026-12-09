/*
 * The Extract images scene's story in plain numbers, shared by the flat
 * scene, the 3D layer and the tests. The PDF page lies on the ground like a
 * little pond, tipped toward the viewer. Pip sits on an upturned crate on the
 * bank with a fishing rod, a tin bucket at its feet. For each picture the
 * line is cast, the float bobs until a bite pulls it under, Pip strikes, the
 * left paw winds the reel while a card with the real picture rises out of
 * the water, then the rod swings over the bucket and the line pays out until
 * the card drops in. The card lands exactly when the flat scene counts the
 * catch (progress passes (i + 1) / count).
 *
 * Flat numbers use scene units (y down). 3D plan points are world points
 * (x right, y up, z toward the viewer), so the 3D layer can use them as they
 * are; paw targets are in Pip's body space (model units), like the other
 * scenes.
 */

/** The flat scene's size and floor. */
export const FISH_W = 300;
export const FISH_H = 180;
export const FLOOR_Y = 162;
/** Pictures shown in the bucket at once, in both versions. */
export const SHOW_IN_BUCKET = 4;

/** The 3D floor, and Pip sitting on its crate. */
export const FISH_FLOOR = 168;
export const FISH_SCALE = 1.8;
export const PIP_X = 102;
export const PIP_Z = 2;
/** How far Pip turns toward the pond. */
export const PIP_TURN = 0.6;
/** The upturned crate Pip sits on; its top meets Pip's hips. */
export const CRATE = { w: 24, h: 16, d: 18 };

/**
 * The pond: the page lying on the ground, tipped `tilt` radians up toward the
 * viewer so it reads from the front (the camera looks almost level). Its
 * middle, and its size across (w) and front to back (d).
 */
export const POND_3D = { x: 226, y: 146, z: 0, w: 84, d: 62, tilt: 0.78 };

/** The tin bucket by Pip's feet: bottom middle on the floor, radius at the rim, height. */
export const BUCKET_3D = { x: 154, z: 14, r: 10, h: 18 };

/** A caught card in 3D (the real picture in a white border). */
export const CARD_3D = { w: 16, h: 13, t: 0.4 };

/** The rod's length from the paw to the tip, in world units. */
export const ROD_LEN = 100;
/** How far a card hangs under the tip while it dangles. */
export const DANGLE = 20;

/** Steps of one catch, as shares of its slice of progress. The card lands at 1. */
export const CATCH = {
  cast: 0.1,
  wait: 0.32,
  bite: 0.38,
  strike: 0.46,
  reel: 0.7,
  swing: 0.86,
};
/** How many turns the reel makes while winding a card in. */
export const REEL_TURNS = 4;

/** Finale beats, seconds after the last card lands. */
export const FISH_FINALE = { park: 0.45, cheer: 0.55 };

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

const lerp3 = (a: Pt3, b: Pt3, k: number): Pt3 => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  z: mix(a.z, b.z, k),
});
const unit = (x: number, y: number, z: number): Pt3 => {
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
};
const nlerp = (a: Pt3, b: Pt3, k: number) => {
  const m = lerp3(a, b, k);
  return unit(m.x, m.y, m.z);
};

/** How many pictures the story fishes out: the flat scene's own count, 5 when unknown. */
export const catchCount = (count: number | undefined) =>
  Math.max(1, Math.round(Number.isFinite(count) ? (count ?? 5) : 5));

/** Pictures in the bucket at progress p: the same count the flat scene shows. */
export function caughtAt(progress: number, n: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return Math.min(n, Math.floor(p * n + 1e-9));
}

/** A point on the pond's surface: u from -1 (left) to 1 (right), v from -1 (front) to 1 (back). */
export function pondPoint(u: number, v: number): Pt3 {
  const { x, y, z, w, d, tilt } = POND_3D;
  return {
    x: x + (u * w) / 2,
    y: -y + ((v * d) / 2) * Math.sin(tilt),
    z: z - ((v * d) / 2) * Math.cos(tilt),
  };
}

/** Where the float sits on the water while Pip waits for a bite. */
export const FLOAT_AT = pondPoint(0.12, 0.05);
/** The hook under the water, a little below the float. */
export const HOOK_DOWN: Pt3 = { x: FLOAT_AT.x, y: FLOAT_AT.y - 5, z: FLOAT_AT.z };

/** Where card slot j (0 = oldest shown) stands in the bucket: its top middle and lean. */
export function bucketSlot(j: number, shown: number) {
  const rim = -(FISH_FLOOR - BUCKET_3D.h);
  const off = j - (shown - 1) / 2;
  return {
    at: { x: BUCKET_3D.x + off * 4.2, y: rim + 6 - (j % 2) * 1.4, z: BUCKET_3D.z - 1 + j * 0.5 },
    lean: off * -0.14,
  };
}

/** The right paw (holding the rod) in body space for each pose. */
export const PAW = {
  wait: { x: 0.5, y: 15, z: 8.5 },
  strike: { x: 1.5, y: 18, z: 9.5 },
  swing: { x: -1.5, y: 16.5, z: 10 },
  lower: { x: -1.5, y: 14.5, z: 10 },
} satisfies Record<string, Pt3>;

/** Which way the rod points (world, butt to tip) for each pose. */
export const AIM = {
  wait: unit(0.84, 0.54, -0.06),
  strike: unit(0.6, 0.8, -0.04),
  reel: unit(0.74, 0.67, 0),
  swing: unit(0.37, 0.92, 0.09),
};

/** Where the rod lies in the finale: its butt on the floor, leaning on the bucket's rim. */
export const ROD_PARK = {
  butt: { x: BUCKET_3D.x - 22, y: -FISH_FLOOR + 1, z: BUCKET_3D.z + 2 },
  aim: unit(0.5, 1, 0),
};

export type CatchStep = 'cast' | 'wait' | 'bite' | 'strike' | 'reel' | 'swing' | 'drop' | 'finale';

/**
 * Where the hook is: flying out to the pond, under the water, rising toward
 * the tip (`rise`, 0..1 of the way), dangling under the tip, or lowered
 * `lower` (0..1) of the way from under the tip into its bucket slot.
 */
export type HookMode = 'cast' | 'water' | 'rise' | 'dangle' | 'lower';

export interface CatchPlan {
  step: CatchStep;
  /** The catch being made (n in the finale). */
  index: number;
  /** Cards in the bucket (the flat scene's count). */
  caught: number;
  /** The right paw's target in body space, and where the rod points. */
  paw: Pt3;
  aim: Pt3;
  /** The reel's crank angle in radians. */
  crank: number;
  hook: { mode: HookMode; k: number };
  /** Whether the card is on the hook and showing. */
  card: boolean;
  /** How far the float is pulled under (0..1); 0 is floating, 1 is gone under. */
  dip: number;
  /** A twitch of the float before the bite, 0..1. */
  nibble: number;
}

/** What the scene shows at a given real progress (0 to 1; 1 is the finale). */
export function catchPlan(progress: number, n: number): CatchPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const caught = caughtAt(p, n);
  if (p >= 1) {
    return {
      step: 'finale',
      index: n,
      caught: n,
      paw: PAW.wait,
      aim: AIM.wait,
      crank: 0,
      hook: { mode: 'lower', k: 1 },
      card: false,
      dip: 0,
      nibble: 0,
    };
  }
  const index = Math.min(n - 1, caught);
  const k = clamp01(p * n - index);
  const C = CATCH;
  const base = { index, caught, crank: 0, card: false, dip: 0, nibble: 0 };
  const share = (a: number, b: number) => clamp01((k - a) / (b - a));

  if (k < C.cast) {
    // Cast out: the rod comes back from the bucket and the hook flies to the pond.
    const e = smooth(share(0, C.cast));
    return {
      ...base,
      step: 'cast',
      paw: lerp3(PAW.lower, PAW.wait, e),
      aim: nlerp(index === 0 ? AIM.wait : AIM.swing, AIM.wait, e),
      hook: { mode: 'cast', k: e },
    };
  }
  if (k < C.wait) {
    const e = share(C.cast, C.wait);
    // A couple of nibbles in the last part of the wait.
    const nibble = e > 0.6 ? Math.max(0, Math.sin(((e - 0.6) / 0.4) * Math.PI * 3)) : 0;
    return {
      ...base,
      step: 'wait',
      paw: PAW.wait,
      aim: AIM.wait,
      hook: { mode: 'water', k: 0 },
      nibble,
    };
  }
  if (k < C.bite) {
    const e = share(C.wait, C.bite);
    return {
      ...base,
      step: 'bite',
      paw: PAW.wait,
      aim: nlerp(AIM.wait, unit(0.86, 0.48, -0.06), e),
      hook: { mode: 'water', k: 0 },
      dip: smooth(e / 0.5),
    };
  }
  if (k < C.strike) {
    const e = smooth(share(C.bite, C.strike));
    return {
      ...base,
      step: 'strike',
      paw: lerp3(PAW.wait, PAW.strike, e),
      aim: nlerp(AIM.wait, AIM.strike, e),
      hook: { mode: 'rise', k: 0.15 * e },
      card: true,
      dip: 1,
    };
  }
  if (k < C.reel) {
    const e = share(C.strike, C.reel);
    const s = smooth(e);
    return {
      ...base,
      step: 'reel',
      paw: lerp3(PAW.strike, PAW.wait, s * 0.7),
      aim: nlerp(AIM.strike, AIM.reel, s),
      crank: e * REEL_TURNS * Math.PI * 2,
      hook: { mode: 'rise', k: 0.15 + 0.85 * s },
      card: true,
      dip: 1,
    };
  }
  if (k < C.swing) {
    const e = smooth(share(C.reel, C.swing));
    return {
      ...base,
      step: 'swing',
      paw: lerp3(lerp3(PAW.strike, PAW.wait, 0.7), PAW.swing, e),
      aim: nlerp(AIM.reel, AIM.swing, e),
      crank: REEL_TURNS * Math.PI * 2,
      hook: { mode: 'dangle', k: e },
      card: true,
      dip: 1,
    };
  }
  // Drop: the line pays out (the crank turns back) and the card goes down into the bucket.
  const e = share(C.swing, 1);
  return {
    ...base,
    step: 'drop',
    paw: lerp3(PAW.swing, PAW.lower, smooth(e)),
    aim: AIM.swing,
    crank: REEL_TURNS * Math.PI * 2 * (1 - 0.5 * smooth(e)),
    hook: { mode: 'lower', k: smooth(e / 0.92) },
    card: true,
    dip: 1,
  };
}

/** The finale's beats at s seconds after the last card lands. */
export function fishFinale(s: number) {
  const f = FISH_FINALE;
  return {
    /** The rod goes from the paw to lean on the bucket. */
    park: smooth(s / f.park),
    /** Blend into the cheer, and a little hop off the crate. */
    cheer: smooth((s - f.cheer) / 0.25),
    hop: Math.sin(clamp01((s - f.cheer) / 0.45) * Math.PI),
  };
}
