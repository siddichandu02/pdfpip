/*
 * The merge scene's story in plain numbers (scene units, y down), shared by
 * the 3D layer, the flat scene's helpers and the tests. Nothing here touches
 * three.js, so every rule (where the jar is, how high the liquid stands, where
 * a page is in its sink-and-dissolve cycle) can be unit tested on its own.
 */

/** The jar as the 3D scene draws it: a tall glass cylinder with a short neck, like the flat one. */
export const JAR_3D = { cx: 198, mouth: 60, left: 162, right: 234, bottom: 168 };
/** Radius of the jar's opening and of its straight sides. */
export const MOUTH_R = 25;
export const BELLY_R = 36;
/** Where the shoulder curves in toward the neck, below the mouth. */
export const NECK_DROP = 16;
/** How many pages are in the jar at most (they sink, dissolve and are replaced). */
export const SLOTS = 6;

/** Pip is drawn this many times its model size. */
export const MERGE_SCALE = 1.45;
/** Pip stands on a tall stool just left of the jar (feet here), turned toward it and leaning over the rim. */
export const PIP_SPOT = { x: JAR_3D.cx - 46, y: 88, z: -12 };
/** How far Pip turns toward the jar (radians about y) and leans in. */
export const PIP_TURN = 0.5;
export const LEAN = 0.45;
/** Pip's long wooden spoon: handle length in model units. */
export const SPOON_HANDLE = 62;
/** The spoon's handle passes through this point, just inside the left of the mouth, so it leans toward Pip. */
export const PIVOT = { x: JAR_3D.cx - 13, y: JAR_3D.mouth + 4, z: -6 };
/** The bowl circles here, low in the liquid. */
export const STIR = { x: JAR_3D.cx, y: JAR_3D.bottom - 34, z: 0, rx: 13, rz: 10 };
/** Turns a second while stirring. */
export const STIR_SPEED = 0.55;

/** Finale timing, seconds after the work ends. */
export const FINALE = {
  lift: 0.3,
  shake: 0.6,
  /** The booklet starts rising from inside the liquid. */
  pop: 0.4,
  popTime: 0.9,
  cheer: 0.7,
};

/** One page's trip through the jar, in seconds: drop to the surface, sink while swirling, dissolve. */
export const PAGE_TRIP = { drop: 0.45, sink: 2.6, dissolve: 0.7 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Pip's free paw holds up the next page, then flicks it into the jar, on this loop (seconds). */
export const PAW_TOSS = { cycle: 2.6, flickAt: 1.85, flickTime: 0.3, gone: 0.45 };

/**
 * Where Pip's free paw is in its hold-and-flick loop at time t. `flick` swings
 * 0 to 1 and back; `holding` is false for a moment after the page leaves the
 * paw; `count` goes up by one per page, to pick the next picture.
 */
export function pawToss(t: number) {
  const safe = Math.max(0, t);
  const count = Math.floor(safe / PAW_TOSS.cycle);
  const at = safe - count * PAW_TOSS.cycle;
  const into = (at - PAW_TOSS.flickAt) / PAW_TOSS.flickTime;
  const flick =
    into < 0 ? 0 : into < 1 ? Math.sin(into * Math.PI * 0.5) : Math.max(0, 1 - (into - 1) * 1.6);
  const holding = !(
    into >= 0.8 && at < PAW_TOSS.flickAt + PAW_TOSS.flickTime * 0.8 + PAW_TOSS.gone
  );
  return { flick, holding, count };
}

export interface MergePlan {
  act: 'action' | 'finale';
  /** Pages in the jar (at least one, so the jar is never empty). */
  inJar: number;
  /** How full the jar is, 0 to 1. Starts half full so the spoon is always under the surface. */
  level: number;
  /** How far the liquid's colour has turned, 0 to 1, as pages dissolve into it. */
  blend: number;
}

/** What the jar shows at a given real progress (0 to 1; 1 is the finale). */
export function mergePlan(progress: number): MergePlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return {
    act: p >= 1 ? 'finale' : 'action',
    inJar: Math.max(1, Math.min(SLOTS, Math.ceil(p * SLOTS))),
    level: 0.5 + 0.38 * p,
    blend: p,
  };
}

/** The scene y of the liquid's resting surface when the jar is `level` full. */
export function surfaceY(level: number) {
  const depth = JAR_3D.bottom - 6 - (JAR_3D.mouth + NECK_DROP);
  return JAR_3D.bottom - 6 - depth * clamp01(level);
}

/** Where the spoon's bowl is at time t while stirring (scene units, z toward the viewer). */
export function bowlAt(t: number) {
  const a = t * STIR_SPEED * Math.PI * 2;
  return {
    x: STIR.x + Math.cos(a) * STIR.rx,
    y: STIR.y + Math.sin(a * 2) * 1.2,
    z: STIR.z + Math.sin(a) * STIR.rz,
  };
}

/**
 * Where the spoon's handle crosses the plane of the jar's mouth when the bowl
 * is at `bowl` and the handle runs through PIVOT: it must stay inside the
 * opening, or the spoon would go through the glass.
 */
export function mouthCrossing(bowl: { x: number; y: number; z: number }) {
  const k = (JAR_3D.mouth - bowl.y) / (PIVOT.y - bowl.y);
  return {
    x: bowl.x + (PIVOT.x - bowl.x) * k,
    z: bowl.z + (PIVOT.z - bowl.z) * k,
  };
}

/**
 * Height of the liquid's surface above its resting level at a point (dx, dz
 * from the jar's middle), in scene units, y up. Three things add up: a slow
 * slosh across the jar, a dip in the middle where the spoon's swirl pulls the
 * liquid round (deeper while stirring), and a ring of ripples spreading out
 * from where the spoon's handle cuts the surface.
 */
export function waveAt(
  dx: number,
  dz: number,
  t: number,
  stir: number,
  spoon: { x: number; z: number },
) {
  const r = Math.hypot(dx, dz) / BELLY_R;
  const a = Math.atan2(dz, dx);
  const slosh = Math.sin(t * 1.7 + dx * 0.09) * 0.9 + Math.cos(t * 1.3 + dz * 0.11) * 0.6;
  // The vortex: lower in the middle, a little raised at the glass, turning.
  const vortex = stir * (r * r * 3.2 - 2.4 + Math.sin(a * 3 - t * 4) * 0.5 * r);
  const d = Math.hypot(dx - spoon.x, dz - spoon.z);
  const ripple = stir * Math.sin(d * 0.7 - t * 9) * Math.exp(-d * 0.09) * 1.1;
  return slosh + vortex + ripple;
}

export type PageStage = 'drop' | 'sink' | 'dissolve';

/**
 * Where one page is in its trip through the jar, `s` seconds after it was
 * tossed in: falling to the surface, sinking in a slow spiral, then
 * dissolving into the liquid. Trips repeat, so the helpers' next toss
 * replaces it; `trip` counts them (to pick the next thumbnail).
 */
export function pageTrip(s: number) {
  const total = PAGE_TRIP.drop + PAGE_TRIP.sink + PAGE_TRIP.dissolve;
  const safe = Math.max(0, s);
  const trip = Math.floor(safe / total);
  const at = safe - trip * total;
  if (at < PAGE_TRIP.drop) return { stage: 'drop' as PageStage, k: at / PAGE_TRIP.drop, trip };
  if (at < PAGE_TRIP.drop + PAGE_TRIP.sink) {
    return { stage: 'sink' as PageStage, k: (at - PAGE_TRIP.drop) / PAGE_TRIP.sink, trip };
  }
  return {
    stage: 'dissolve' as PageStage,
    k: (at - PAGE_TRIP.drop - PAGE_TRIP.sink) / PAGE_TRIP.dissolve,
    trip,
  };
}

/** The finale's beats at s seconds after the work ended. */
export function finaleBeats(s: number) {
  const pop = clamp01((s - FINALE.pop) / FINALE.popTime);
  return {
    /** Spoon coming up out of the jar, 0 to 1. */
    lift: clamp01(s / FINALE.lift),
    /** The jar's wobble, fading out. */
    shake: s < FINALE.shake ? Math.sin(s * 42) * (1 - s / FINALE.shake) : 0,
    /** The bound document rising up out of the liquid and the mouth, 0 to 1. */
    pop,
    /** Pages fading away as they become one document. */
    pagesLeft: 1 - clamp01(s / 0.35),
    /** Blend into the cheer, 0 to 1. */
    cheer: clamp01((s - FINALE.cheer) / 0.4),
  };
}
