/*
 * The Remove EXIF scene's story in plain numbers (scene units, y down),
 * shared by the flat scene, the 3D layer and the tests: where the shredder,
 * its bin, the easel and Pip's crate stand, which tag goes in when, and for
 * each tag the steps of its trip (Pip reaches out with the grabber, closes
 * the jaws on the tag, swings it over the slot, lowers it in and lets the
 * cutters pull it down). Also the finale's beats: grabber down, sunglasses
 * on, a glint, a cheer.
 */
import { Vector3 } from 'three';

/** The flat scene's size. */
export const SHRED_W = 300;
export const SHRED_H = 180;
export const FLOOR_Y = 162;

/** The shredder's head (the slot is in its top) and the see-through bin under it. */
export const HEAD = { x: 150, y: 100, w: 70, h: 18 };
export const SLOT = { x: HEAD.x + 10, w: HEAD.w - 20, cx: HEAD.x + HEAD.w / 2 };
export const BIN = {
  x: HEAD.x + 4,
  y: HEAD.y + HEAD.h,
  w: HEAD.w - 8,
  h: FLOOR_Y - HEAD.y - HEAD.h,
};
/** How deep the shredder is, front to back, in 3D. Its middle sits at z 0. */
export const HEAD_DEPTH = 26;

/** The tags, in the order they are shredded; Pip holds the location tag till last. */
export type TagKind = 'date' | 'camera' | 'location';
export const TAGS: readonly { kind: TagKind; mark: number }[] = [
  { kind: 'date', mark: 0.3 },
  { kind: 'camera', mark: 0.58 },
  { kind: 'location', mark: 0.86 },
];
/** A tag hangs from its hook: a string, then the card, this long in all. */
export const TAG = { w: 14, h: 25, string: 5, hole: 8 };

/** In 3D the easel stands left of Pip, so the grabber can reach the tags on the photo. */
export const PHOTO_3D = { x: 52, y: 70, w: 46, h: 34, z: 0 };
/** Where the two photo tags hang from, on the photo's lower edge. */
export const HOOKS_3D: Record<'date' | 'camera', { x: number; y: number }> = {
  date: { x: PHOTO_3D.x + 9, y: PHOTO_3D.y + PHOTO_3D.h },
  camera: { x: PHOTO_3D.x + PHOTO_3D.w - 9, y: PHOTO_3D.y + PHOTO_3D.h },
};

/** Pip in 3D: this many times its model size, on a crate left of the shredder. */
export const SHRED_SCALE = 1.4;
export const CRATE_3D = { x: 106, w: 40, top: 128, z: 14, d: 22 };
export const SHRED_Z = 14;
/** Where Pip stands when nothing needs fetching, and how far it shuffles. */
export const SHRED_HOME = 132;
const STAND = { date: 116, camera: 124, location: 130 };
/** Shoulder to paw at this size. */
export const ARM_REACH = 13.5 * SHRED_SCALE;
/**
 * The grabber telescopes: from the paw on its handle to the middle of its
 * jaws it runs from GRABBER_MIN to GRABBER_MAX world units.
 */
export const GRABBER_MIN = 26;
export const GRABBER_MAX = 60;

/** How long the grabber is drawn out to reach a target `dist` from the shoulder. */
export const grabberLength = (dist: number) =>
  Math.min(GRABBER_MAX, Math.max(GRABBER_MIN, Number.isFinite(dist) ? dist : GRABBER_MIN));

/** Where the jaws hold a tag over the slot, and the mouth they lower it to. */
export const ABOVE_SLOT = { x: SLOT.cx - 4, y: HEAD.y - TAG.h - 14 + TAG.hole };
export const MOUTH = { x: SLOT.cx - 4, y: HEAD.y - TAG.h + TAG.hole - 1 };
/** Where the jaws wait between tags: just above the slot. */
export const REST = { x: SLOT.cx - 2, y: MOUTH.y - 10 };

/** How high and how far toward the viewer the jaws swing on their way between the tags and the slot. */
const ARC = { up: 26, out: 40 };

/** Each tag's trip takes this share of the progress, ending as it is shredded at its mark. */
export const TRIP = 0.2;
/** The trip's steps, as shares of it. */
const STEP = { grab: 0.3, carry: 0.4, lower: 0.72, feed: 0.82 };

/** The finale's beats, seconds after the last tag (the story keeps about 1.2 s for it). */
export const SHRED_FINALE = { park: 0.3, fetch: 0.5, wear: 0.62, glint: 0.95, cheer: 1.15 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many tags are in the shredder at progress p. */
export const shreddedAt = (p: number) => TAGS.filter((t) => safe(p) >= t.mark).length;

export type TripStep = 'wait' | 'reach' | 'grab' | 'carry' | 'lower' | 'feed' | 'gone';

/** Where tag i is on its trip at progress p: the step and how far through that step (0..1). */
export function tripAt(p: number, i: number): { step: TripStep; k: number; all: number } {
  const mark = TAGS[i]?.mark ?? 1;
  const all = (safe(p) - (mark - TRIP)) / TRIP;
  if (all < 0) return { step: 'wait', k: 0, all: 0 };
  if (all >= 1) return { step: 'gone', k: 1, all: 1 };
  const span = (a: number, b: number) => (all - a) / (b - a);
  if (all < STEP.grab) return { step: 'reach', k: span(0, STEP.grab), all };
  if (all < STEP.carry) return { step: 'grab', k: span(STEP.grab, STEP.carry), all };
  if (all < STEP.lower) return { step: 'carry', k: span(STEP.carry, STEP.lower), all };
  if (all < STEP.feed) return { step: 'lower', k: span(STEP.lower, STEP.feed), all };
  return { step: 'feed', k: span(STEP.feed, 1), all };
}

/** The tag on its way at progress p (or the next one to go), and where it is on its trip. */
export function activeTrip(p: number) {
  for (let i = 0; i < TAGS.length; i++) {
    const trip = tripAt(p, i);
    if (trip.step !== 'gone' && trip.step !== 'wait') return { i, ...trip };
  }
  return null;
}

/** How far a fed tag has been drawn down into the slot, 0 to 1 (gone). */
export const drawnIn = (p: number, i: number) => {
  const trip = tripAt(p, i);
  return trip.step === 'gone' ? 1 : trip.step === 'feed' ? smooth(trip.k * 1.15) : 0;
};

/** How open the grabber's jaws are on tag i's trip: wide reaching, shut holding, open to let go. */
export function jawsAt(p: number) {
  const a = activeTrip(p);
  if (!a) return 0.15;
  if (a.step === 'reach') return 0.15 + 0.85 * smooth(a.k / 0.5);
  if (a.step === 'grab') return 1 - smooth(a.k * 1.4);
  if (a.step === 'carry' || a.step === 'lower') return 0;
  return smooth(a.k / 0.35);
}

/** Where Pip's feet head for at progress p: a shuffle toward each tag it fetches. */
export function standAt(p: number) {
  const a = activeTrip(p);
  if (!a) return SHRED_HOME;
  const kind = TAGS[a.i]?.kind ?? 'location';
  const near = STAND[kind];
  if (a.step === 'reach') return lerp(SHRED_HOME, near, smooth(a.k / 0.7));
  if (a.step === 'grab') return near;
  if (a.step === 'carry') return lerp(near, SHRED_HOME, smooth(a.k));
  return SHRED_HOME;
}

/**
 * Where the grabber's jaws go at progress p, given where the tag being
 * fetched hangs from right now (`pick`, scene units, z toward the viewer;
 * the location tag hangs from Pip's own paw, so the caller knows where).
 * The jaws close on the tag's hole, swing it up and over to the slot, lower
 * it to the mouth, then lift back to rest as the cutters take it. The slot
 * is at z 0, the shredder's middle.
 */
export function jawsTarget(p: number, pick: { x: number; y: number; z?: number }) {
  const a = activeTrip(p);
  const hole = { x: pick.x, y: pick.y + TAG.hole, z: pick.z ?? 0 };
  if (!a) return { ...REST, z: 0 };
  if (a.step === 'reach') {
    const k = smooth(a.k);
    // A big arc up and out toward the viewer: the pole is long, so the jaws must swing wide round Pip.
    return {
      x: lerp(REST.x, hole.x, k),
      y: lerp(REST.y, hole.y, k) - Math.sin(k * Math.PI) * ARC.up,
      z: lerp(0, hole.z, k) + Math.sin(k * Math.PI) * ARC.out,
    };
  }
  if (a.step === 'grab') return hole;
  if (a.step === 'carry') {
    const k = smooth(a.k);
    return {
      x: lerp(hole.x, ABOVE_SLOT.x, k),
      y: lerp(hole.y, ABOVE_SLOT.y, k) - Math.sin(k * Math.PI) * ARC.up,
      z: lerp(hole.z, 0, k) + Math.sin(k * Math.PI) * ARC.out,
    };
  }
  if (a.step === 'lower') {
    const k = smooth(a.k);
    return { x: ABOVE_SLOT.x, y: lerp(ABOVE_SLOT.y, MOUTH.y, k), z: 0 };
  }
  const k = smooth((a.k - 0.3) / 0.7);
  return { x: lerp(MOUTH.x, REST.x, k), y: lerp(MOUTH.y, REST.y, k), z: 0 };
}

/**
 * Where the paw holding the grabber goes so its jaws land on `target`
 * (world space), which way the pole points and how far it is drawn out. A
 * long pole and a short arm: the paw sits most of the way out to `arm` from
 * the shoulder, raised toward `hint`, and the pole runs from it to the jaws.
 */
export function grabberGrip(
  shoulder: Vector3,
  target: Vector3,
  long = grabberLength(shoulder.distanceTo(target)),
  arm = ARM_REACH,
  hint = new Vector3(0.2, 0.35, 1),
) {
  const d = target.clone().sub(shoulder);
  const dist = Math.max(1e-3, d.length());
  const dir = d.divideScalar(dist);
  const r = Math.min(arm * 0.95, Math.max(arm * 0.7, Math.abs(long - dist) + 4));
  const along = Math.max(-r, Math.min(r, (dist * dist + r * r - long * long) / (2 * dist)));
  const lift = Math.sqrt(Math.max(0, r * r - along * along));
  const up = hint.clone().addScaledVector(dir, -hint.dot(dir));
  if (up.lengthSq() < 1e-6) up.set(0, 0, 1);
  up.normalize();
  const paw = shoulder.clone().addScaledVector(dir, along).addScaledVector(up, lift);
  const aim = target.clone().sub(paw).normalize();
  return { paw, aim, long };
}

/** The finale's beats at s seconds after the last tag goes in. */
export function shredFinale(s: number) {
  const f = SHRED_FINALE;
  return {
    /** The grabber comes down to rest against the crate. */
    park: smooth(s / f.park),
    /** The left paw brings the sunglasses round from behind, up to the face. */
    fetch: smooth((s - 0.1) / (f.fetch - 0.1)),
    /** On they go. */
    worn: s >= f.wear,
    /** A glint runs across the lenses. */
    glint: clamp01((s - f.wear) / (f.glint - f.wear)),
    /** Both arms up, with a hop. */
    cheer: smooth((s - 0.8) / (f.cheer - 0.8)),
    hop: Math.sin(clamp01((s - 0.8) / 0.45) * Math.PI),
  };
}
