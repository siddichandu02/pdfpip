/*
 * The resize scene's story in plain numbers (scene units, y down), shared by
 * the 3D layer and the tests: where the cutting board leans on the tailor's
 * table, where the photo and its chalked pattern sit on it, where the shears
 * are cutting at a given progress, where Pip stands on its step to reach,
 * how hard the blades snip, and the finale's beats (offcuts drop away, the
 * piece floats off the board with its size tag, Pip cheers).
 */
import { Vector3 } from 'three';
import { alongPattern, patternBox, type Box } from '../tailorPath';

/** The flat scene's size. */
export const TAILOR_W = 300;
export const TAILOR_H = 180;

export const FLOOR_Y = 178;
/** The tailor's table: left edge, width, top, and its front and back (z). */
export const TABLE_3D = { x: 150, w: 146, top: 150, front: 10, back: -36 };
/**
 * The cutting board leaning back on the table: bottom edge (y, z), size and
 * lean back from upright in radians. Its face is the green cutting mat.
 */
export const BOARD_3D = { x: 186, w: 110, bottom: 148, h: 92, z: 4, lean: 0.25 };
/** The photo pinned on the board, as drawn flat on it. */
export const PHOTO_3D: Box = { x: 196, y: 62, w: 90, h: 72 };

/** Pip in 3D: drawn this many times its model size, on a low step in front of the table. */
export const TAILOR_SCALE = 1.5;
export const STEP_3D = { x: 150, w: 142, top: 160, z: 21, d: 14 };
export const TAILOR_Z = 20;
/** How far Pip turns toward the board (side-on, so it hides less of the photo). */
export const TAILOR_TURN = 0.55;
/** Pip's feet stay this far left of the cut, so the arm and shears reach it. */
export const CUT_GAP = 34;
/** Where Pip stands before the cut and in the finale. */
export const TAILOR_HOME = 166;
const MIN_X = 160;
const MAX_X = 250;
/** How far Pip's paw reaches from the shoulder at this size (upper arm and forearm). */
export const ARM_REACH = 13.5 * TAILOR_SCALE;
/** Snips a second while cutting. */
export const SNIP_HZ = 2.2;
/** The shears from the finger rings' middle (held in the paw) to the blade tips, in world units. */
export const SHEARS_LONG = 42;

/** Finale beats, seconds after the cut closes. */
export const TAILOR_FINALE = { close: 0.2, drop: 0.8, lift: 0.85, tag: 1.1, cheer: 1.25 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** The chalked pattern on the 3D photo for an output shape (width / height). */
export const pattern3D = (aspect: number) => patternBox(aspect, PHOTO_3D);

/** Where the shears are cutting at progress p, as drawn flat on the board, and which way they travel. */
export const cutAt = (p: number, aspect: number) => alongPattern(pattern3D(aspect), safe(p));

/**
 * How far each side of the pattern is cut at progress p, 0 to 1, clockwise
 * from the top: top, right, bottom, left.
 */
export function sidesCut(p: number, aspect: number) {
  const b = pattern3D(aspect);
  const lens = [b.w, b.h, b.w, b.h];
  let d = safe(p) * 2 * (b.w + b.h);
  return lens.map((len) => {
    const k = clamp01(d / len);
    d = Math.max(0, d - len);
    return k;
  });
}

/** Where Pip's feet head for while the cut is at scene x. */
export const standFor = (cutX: number) => Math.min(MAX_X, Math.max(MIN_X, cutX - CUT_GAP));

/** How open the blades are at time t while snipping: 0 shut, 1 wide. */
export const snipAt = (t: number) => 0.5 + 0.5 * Math.cos(t * SNIP_HZ * Math.PI * 2);

/**
 * A point on the board (scene x, y as drawn flat) in the 3D world: the board
 * leans back from its bottom edge, so points higher up sit further back.
 * `off` lifts the point off the mat toward the viewer.
 */
export function onBoard(x: number, y: number, off = 0, out = new Vector3()) {
  const d = BOARD_3D.bottom - y;
  const { lean } = BOARD_3D;
  return out.set(
    x,
    -(BOARD_3D.bottom - d * Math.cos(lean)) + off * Math.sin(lean),
    BOARD_3D.z - d * Math.sin(lean) + off * Math.cos(lean),
  );
}

/**
 * Where the paw holding the shears goes so their tips land on `target`
 * (world space), and which way they point. Long shears and a short arm: the
 * paw sits most of the way out to `arm` from the shoulder, raised toward `hint`, and the
 * blades run from it down to the cut, like a tailor's wrist over the cloth.
 */
export function shearsGrip(
  shoulder: Vector3,
  target: Vector3,
  long = SHEARS_LONG,
  arm = ARM_REACH,
  hint = new Vector3(0, 1, 0.5),
) {
  const d = target.clone().sub(shoulder);
  const dist = Math.max(1e-3, d.length());
  const dir = d.divideScalar(dist);
  // Far enough out that the blades still reach the cut, never past the arm's length.
  const r = Math.min(arm * 0.95, Math.max(arm * 0.72, long - dist + 6));
  const along = Math.min(r, (dist * dist + r * r - long * long) / (2 * dist));
  const lift = Math.sqrt(Math.max(0, r * r - along * along));
  const up = hint.clone().addScaledVector(dir, -hint.dot(dir)).normalize();
  const paw = shoulder.clone().addScaledVector(dir, along).addScaledVector(up, lift);
  const aim = target.clone().sub(paw).normalize();
  return { paw, aim };
}

/** The finale's beats at s seconds after the cut closes. */
export function tailorFinale(s: number) {
  const f = TAILOR_FINALE;
  return {
    /** The shears snap shut and come away from the board. */
    close: smooth(s / f.close),
    /** The offcuts dropping off the board, 0 to 1 (gone at 1). */
    drop: clamp01((s - 0.1) / (f.drop - 0.1)),
    /** The piece floating off the board and turning to face the viewer. */
    lift: smooth((s - 0.3) / (f.lift - 0.3)),
    /** The size tag swinging in on its string. */
    tag: smooth((s - 0.6) / (f.tag - 0.6)),
    /** Two proud snips in the air, then cheering, with a hop. */
    snips: clamp01((s - 0.7) / 0.35),
    cheer: smooth((s - 0.95) / (f.cheer - 0.95)),
    hop: Math.sin(clamp01((s - 0.95) / 0.45) * Math.PI),
  };
}
