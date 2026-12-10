/*
 * The Screenshot beautifier scene's story in plain numbers (scene units,
 * y down), shared by the flat easel, the 3D layer and the tests: the size of
 * the picture and its frame, how many sides are on and how far the coloured
 * background has come at a given progress, and, for the 3D version, the
 * framer's turntable: it turns each bare side round to Pip, a stick hops onto
 * it, Pip knocks two nails in, and at the end the framed picture goes up on
 * the wall under a light.
 */

/** The flat scene's size, and its floor. */
export const FRAME_W = 300;
export const FRAME_H = 180;
export const FLOOR_Y = 168;

/** Where the flat Pip holds its hammer. */
export const PAW = { x: 146, y: 100 };
/** The screenshot on the flat easel, by its middle. */
export const PIC = { x: 230, y: 104, w: 50, h: 34 };
/** Room between the screenshot and the frame: the background it sits on. */
export const MAT = 9;
/** How thick a side of the frame is. */
export const BAR = 5;
/** The nail on the flat wall, and where the framed picture hangs from it (its middle). */
export const NAIL = { x: 230, y: 24 };
export const HUNG_Y = 66;
/** The pile of sticks still to go on, on the floor at the right. */
export const PILE_X = 286;

/** The whole framed picture's size. */
export const OUT = { w: PIC.w + MAT * 2 + BAR * 2, h: PIC.h + MAT * 2 + BAR * 2 };

/** The four sides, in the order they go on, relative to the picture's middle (y down). */
export const SIDES = [
  { id: 'top', x: -OUT.w / 2, y: -OUT.h / 2, w: OUT.w, h: BAR },
  { id: 'right', x: OUT.w / 2 - BAR, y: -OUT.h / 2, w: BAR, h: OUT.h },
  { id: 'bottom', x: -OUT.w / 2, y: OUT.h / 2 - BAR, w: OUT.w, h: BAR },
  { id: 'left', x: -OUT.w / 2, y: -OUT.h / 2, w: BAR, h: OUT.h },
] as const;
export const SIDE_COUNT = SIDES.length;

/** The first side goes on at FIRST, then one more every EVERY of progress. */
const FIRST = 0.12;
const EVERY = 0.17;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many sides of the frame are on at progress p (as the flat scene always counted). */
export function sidesAt(p: number) {
  const k = safe(p);
  if (k >= 1) return SIDE_COUNT;
  if (k < FIRST) return 0;
  return Math.min(SIDE_COUNT, Math.floor((k - FIRST) / EVERY) + 1);
}

/** How far the coloured background has faded in at progress p, 0 to 1. */
export const matAt = (p: number) => (safe(p) >= 1 ? 1 : clamp01((safe(p) - 0.05) / 0.7));

/** The flat scene's act: a bare picture, sides going on, or hung up. */
export function frameAct(p: number) {
  if (safe(p) >= 1) return 'finale' as const;
  return sidesAt(p) === 0 ? ('intro' as const) : ('action' as const);
}

/** The progress at which side k lands on the frame (and the flat count ticks up). */
export const sideAt = (k: number) => FIRST + EVERY * k;

/* ---------- 3D ---------- */

/** Pip in 3D: drawn this many times its model size, on a low step left of the turntable. */
export const FRAME_SCALE = 1.65;
export const FRAME_FLOOR = 178;
/** The step Pip stands on, and how far it turns toward the turntable. */
export const STEP_H = 10;
export const PIP_Z = 12;
export const FRAME_TURN = 1.0;
/** How far left of the nails Pip stands (so the hammer meets them with the arm half bent). */
export const REACH_X = 30;

/** The turntable: its middle, radius, and how far it leans back (radians). */
export const DISC = { x: 234, y: 120, z: 0, r: 42, lean: 0.1 };
/** How far the picture sits in front of the turntable's face. */
export const ON_DISC = 2.4;
/** The wall the finished picture goes up on: nail, and the picture's middle when hung. */
export const WALL_Z = -26;
export const NAIL_3D = { x: DISC.x, y: 8 };
export const HUNG_3D = { x: DISC.x, y: 46 };
/** Where the helper drops each stick for it to hop onto the frame. */
export const DROP = { x: 266, y: 150, z: 14 };
/** How far a fresh stick stands proud of the frame before its nails pull it down. */
export const PROUD = 3;

/** The windows of each side's trip, as shares of progress. */
const FLY = 0.05;
const KNOCK = 0.09;
const TURN = 0.03;
/** The very first turn, bringing the top side round, before any stick flies. */
const FIRST_TURN = { from: 0.03, to: 0.07 };
/** When the tap on each nail lands, as a share of that nail's time (one firm blow each). */
export const TAPS = [0.62] as const;
/** Nails per side, set this far each way along it from its middle (in reach of Pip's short arm). */
export const NAILS = 2;
const NAIL_SPREAD = 16;

/** How far side k's middle is from the picture's middle (it is what faces Pip once turned). */
export const sideDepth = (k: number) => (k % 2 === 0 ? OUT.h : OUT.w) / 2 - BAR / 2;

/** Side k's middle in the picture's own space (x right, y up, from its middle). */
export function sideMiddle(k: number) {
  const s = SIDES[Math.min(SIDE_COUNT - 1, Math.max(0, k))] ?? SIDES[0];
  return { u: s.x + s.w / 2, v: -(s.y + s.h / 2) };
}

/** Where nail j of side k goes, in the picture's own space. */
export function nailSpot(k: number, j: number) {
  const s = SIDES[Math.min(SIDE_COUNT - 1, Math.max(0, k))] ?? SIDES[0];
  const m = sideMiddle(k);
  const along = (j === 0 ? -1 : 1) * NAIL_SPREAD;
  return s.w > s.h ? { u: m.u + along, v: m.v } : { u: m.u, v: m.v + along };
}

/**
 * How far the turntable has turned at progress p (radians, counter-clockwise
 * as seen). A quarter turn brings the next bare side round to Pip on the
 * left: the top first, then right, bottom and left, and with the left side
 * round the picture is upright again.
 */
export function discAngle(p: number) {
  const k = safe(p);
  let turns = smooth((k - FIRST_TURN.from) / (FIRST_TURN.to - FIRST_TURN.from));
  // The last side is already on the left once the picture is upright again: no turn after it.
  for (let s = 0; s < SIDE_COUNT - 1; s++) {
    const a = sideAt(s) + KNOCK;
    turns += smooth((k - a) / TURN);
  }
  return (turns * Math.PI) / 2;
}

export type FrameStep = 'intro' | 'fly' | 'knock' | 'turn' | 'wait' | 'finale';

export interface FrameTrip {
  step: FrameStep;
  /** The side being worked on (for 'turn', the side coming round). */
  k: number;
  /** How far through this step, 0 to 1. */
  w: number;
}

/** What is happening at progress p. */
export function frameTrip(p: number): FrameTrip {
  const k = safe(p);
  if (k >= 1) return { step: 'finale', k: SIDE_COUNT - 1, w: 1 };
  if (k < FIRST_TURN.from) return { step: 'intro', k: 0, w: k / FIRST_TURN.from };
  if (k < FIRST_TURN.to)
    return {
      step: 'turn',
      k: 0,
      w: (k - FIRST_TURN.from) / (FIRST_TURN.to - FIRST_TURN.from),
    };
  for (let s = 0; s < SIDE_COUNT; s++) {
    const at = sideAt(s);
    if (k < at) return { step: 'fly', k: s, w: clamp01((k - (at - FLY)) / FLY) };
    if (k < at + KNOCK) return { step: 'knock', k: s, w: (k - at) / KNOCK };
    if (s < SIDE_COUNT - 1 && k < at + KNOCK + TURN)
      return { step: 'turn', k: s + 1, w: (k - at - KNOCK) / TURN };
  }
  const end = sideAt(SIDE_COUNT - 1) + KNOCK;
  return { step: 'wait', k: SIDE_COUNT - 1, w: clamp01((k - end) / (1 - end)) };
}

/** Which nail is being knocked in, and how far through it, at w through a side's knock. */
export function nailOf(w: number) {
  const k = clamp01(w);
  const j = Math.min(NAILS - 1, Math.floor(k * NAILS));
  return { j, w: Math.min(1, k * NAILS - j) };
}

/**
 * The hammer at w through one nail: how far it is wound back (0 resting on
 * the nail, 1 raised) and how far the nail has gone in. Each tap is a slow
 * lift and a quick strike.
 */
export function hammerSwing(w: number) {
  const k = clamp01(w);
  let lift = 0;
  let sunk = 0;
  for (const tap of TAPS) {
    if (k >= tap) {
      sunk += 1 / TAPS.length;
      continue;
    }
    if (k > tap - 0.42) {
      lift = k < tap - 0.1 ? smooth((k - (tap - 0.42)) / 0.32) : 1 - (k - (tap - 0.1)) / 0.1;
    }
    break;
  }
  return { lift: clamp01(lift), sunk };
}

/** How far nail j of side k has gone in at progress p, 0 (just set) to 1 (flush). */
export function nailSunk(k: number, j: number, p: number) {
  const trip = frameTrip(p);
  if (sidesAt(p) <= k) return 0;
  if (trip.step !== 'knock' || trip.k !== k) return 1;
  const n = nailOf(trip.w);
  if (n.j < j) return 0;
  if (n.j > j) return 1;
  return hammerSwing(n.w).sunk;
}

/** How far side k stands off the frame at progress p: proud when it lands, flush once nailed. */
export function proudOf(k: number, p: number) {
  let sunk = 0;
  for (let j = 0; j < NAILS; j++) sunk += nailSunk(k, j, p);
  return PROUD * (1 - sunk / NAILS);
}

/** Where Pip stands (scene x) to work on side k, which is turned round to the left. */
export const standFor = (k: number) => DISC.x - sideDepth(Math.min(SIDE_COUNT - 1, k)) - REACH_X;

/** Where Pip stands at progress p: it shuffles over while the turntable turns. */
export function standAt(p: number) {
  const trip = frameTrip(p);
  if (trip.step === 'turn' && trip.k > 0)
    return standFor(trip.k - 1) + (standFor(trip.k) - standFor(trip.k - 1)) * smooth(trip.w);
  return standFor(trip.k);
}

type P3 = { x: number; y: number; z: number };

/**
 * A point on the picture (its own space, x right, y up, from its middle) in
 * the 3D world, with the picture on the turntable turned by `angle`. The
 * turntable leans back, so higher points sit further back; `off` lifts the
 * point off the picture toward the viewer.
 */
export function onDisc(u: number, v: number, off = 0, angle = 0, out: P3 = { x: 0, y: 0, z: 0 }) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = u * c - v * s;
  const y = u * s + v * c;
  const { lean } = DISC;
  const face = ON_DISC + off;
  out.x = DISC.x + x;
  out.y = -DISC.y + y * Math.cos(lean) + face * Math.sin(lean);
  out.z = DISC.z - y * Math.sin(lean) + face * Math.cos(lean);
  return out;
}

/** A stick's path from the helper's drop to its side, e from 0 to 1: a line with a hop on top. */
export function stickArc(from: P3, to: P3, e: number, out: P3 = { x: 0, y: 0, z: 0 }) {
  const k = clamp01(e);
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const lift = 14 + d * 0.2;
  out.x = from.x + (to.x - from.x) * k;
  out.y = from.y + (to.y - from.y) * k + 4 * lift * k * (1 - k);
  out.z = from.z + (to.z - from.z) * k;
  return out;
}

/** Finale beats, seconds after the work ends. */
export const FRAME_FINALE = { lift: 1.0, light: 0.6, cheer: 1.3 };

/** The finale's beats at s seconds after the work ends. */
export function frameFinale(s: number) {
  const f = FRAME_FINALE;
  const hung = s - f.lift;
  return {
    /** How far the picture has gone from the turntable up to the wall, 0 to 1. */
    lift: smooth(s / f.lift),
    /** How it swings on its nail once up (radians, settling). */
    swing: hung < 0 ? 0 : Math.sin(hung * 7) * 0.16 * Math.exp(-hung * 2.2),
    /** The gallery light coming on. */
    light: smooth((s - f.light) / 0.5),
    /** A glint running across the glass, 0 to 1 (then gone). */
    glint: clamp01((s - f.lift - 0.2) / 0.7),
    cheer: smooth((s - f.lift * 0.8) / (f.cheer - f.lift * 0.8)),
    hop: Math.sin(clamp01((s - f.lift) / 0.45) * Math.PI),
  };
}
