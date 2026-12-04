/*
 * The merge pilot's story in plain numbers (scene units, y down), shared by
 * the 3D layer, the flat scene's helpers and the tests.
 */

/** The jar as the 3D scene draws it: lower and wider than the flat one, so Pip can reach in. */
export const JAR_3D = { cx: 214, mouth: 98, left: 172, right: 256, bottom: 168 };
/** Radius of the jar's opening and of its belly. */
export const MOUTH_R = 22;
export const BELLY_R = 42;
/** How many pages end up swirling in the jar. */
export const SLOTS = 6;

/** Pip stands on a crate behind the jar, leaning over it. */
export const MERGE_SCALE = 1.95;
export const PIP_SPOT = { x: JAR_3D.cx - 30, y: 142, z: -50 };
export const LEAN = 0.55;
/** The spoon's handle passes through this point, just inside the back of the mouth, so it leans toward Pip. */
export const PIVOT = { x: JAR_3D.cx - 8, y: JAR_3D.mouth + 4, z: -13 };
/** The bowl circles here, in the middle of the swirl. */
export const STIR = { x: JAR_3D.cx, y: JAR_3D.bottom - 28, z: 0, rx: 15, rz: 11 };
/** Turns a second while stirring. */
export const STIR_SPEED = 0.55;

/** Finale timing, seconds after the work ends. */
export const FINALE = { lift: 0.3, shake: 0.6, pop: 0.45, popTime: 0.55, cheer: 0.5 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface MergePlan {
  act: 'action' | 'finale';
  /** Pages in the jar (at least one, so the jar is never empty). */
  inJar: number;
  /** How full the jar is, 0 to 1. */
  level: number;
}

export function mergePlan(progress: number): MergePlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return {
    act: p >= 1 ? 'finale' : 'action',
    inJar: Math.max(1, Math.min(SLOTS, Math.ceil(p * SLOTS))),
    level: 0.15 + 0.7 * p,
  };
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

/** The finale's beats at s seconds after the work ended. */
export function finaleBeats(s: number) {
  const pop = clamp01((s - FINALE.pop) / FINALE.popTime);
  return {
    /** Spoon coming up out of the jar, 0 to 1. */
    lift: clamp01(s / FINALE.lift),
    /** The jar's wobble, fading out. */
    shake: s < FINALE.shake ? Math.sin(s * 42) * (1 - s / FINALE.shake) : 0,
    /** The bound document's rise out of the mouth, 0 to 1. */
    pop,
    /** Pages fading away as they become one document. */
    pagesLeft: 1 - clamp01((s - FINALE.pop) / 0.25),
    /** Blend into the cheer, 0 to 1. */
    cheer: clamp01((s - FINALE.cheer) / 0.4),
  };
}
