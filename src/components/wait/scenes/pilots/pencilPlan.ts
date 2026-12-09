/*
 * The Fill form scene's story in plain numbers, shared by the flat scene,
 * the 3D layer and the tests. A clipboard with the user's form leans on a
 * little easel on a table; Pip stands to its left in a green paperwork
 * eyeshade and works down the form with a pencil longer than Pip is tall,
 * gripped in the right paw with the left paw steadying its back end.
 *
 * Three acts, the same split as the flat scene:
 * - write (progress 0 to WRITE_END): one line of handwriting per answer
 *   row, the pencil lifting and travelling to the next row between them;
 *   the last row gets its box ticked.
 * - press (WRITE_END to 1): Pip runs the pencil back down the answers,
 *   hovering just off the paper to check them over, then stands the pencil
 *   up. When the answers are being locked in, each field box melts into the
 *   paper as the pencil passes it.
 * The finale (progress 1) is timed in seconds: the pencil goes up in a
 * cheer, sparkles round the board and a hop.
 *
 * Scene numbers use the flat scene's units (y down). 3D points are world
 * points (x right, y up, z toward the viewer), so the 3D layer can use them
 * as they are.
 */

/** The flat scene's size and where its acts change. */
export const PENCIL_W = 300;
export const PENCIL_H = 180;
export const WRITE_END = 0.86;
/** Part of a row's time spent writing; the rest carries the pencil on. */
export const WRITING = 0.82;
/** Answer rows on the form; the last one is a pair of tick boxes. */
export const ROW_COUNT = 4;

/** Pip in 3D: this many times its model size, on the floor left of the table. */
export const PENCIL_SCALE = 1.8;
export const PENCIL_FLOOR = 178;
export const PIP_X = 124;
export const PIP_Z = 14;
/** How far Pip turns toward the board. */
export const PENCIL_TURN = 0.75;

/** The table the easel stands on: its top and how far it runs, front and back. */
export const TABLE = { top: 152, x0: 168, x1: 316, front: 18, back: -30 };

/** The clipboard on its easel: middle of its bottom edge, size, and lean back from upright. */
export const BOARD_3D = { x: 222, bottom: 150, z: 2, w: 60, h: 86, lean: 0.2 };
/** The form sheet on the board: inset from the board's sides and bottom, and its height. */
export const SHEET_3D = { inset: 3.5, bottom: 3, h: 72 };
/** Up the board (from its bottom) to the middle of each row; the last is the tick row. */
export const ROW_V = [62, 48, 34, 19];
/** The field boxes: left edge across from the board's middle, width and height. */
export const FIELD_3D = { u: -23, w: 46, h: 8.5 };
/** How long each answer's handwriting runs, and how many loops it has. */
export const LINE_LEN = [40, 30, 36];
export const LINE_WAVES = [7, 5, 6];
/** Heights of the handwriting's loops, taken in turn. */
const LOOP_HEIGHT = [3.6, 2.2, 3.1, 1.7, 3.4, 2.4, 2.8];
/** The two tick boxes on the last row: left edges and size. */
export const TICK_BOX = { u: [-23, 0], size: 7 };

/** Model units from the paw to the pencil's point, and to its eraser end. */
export const PENCIL_TIP = 40;
export const PENCIL_BUTT = 14;
/** How far back along the pencil the left paw holds it, model units from the right paw. */
export const LEFT_HOLD = 9;

/** Steps of the press act, as shares of it. */
export const PRESS = { check: 0.72 };
/** Finale beats, seconds after progress reaches 1. */
export const PENCIL_FINALE = { cheer: 0.25 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const span = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/**
 * A point on the board, in the world: u across from its middle, v up its
 * face from the bottom edge, `off` out of its face toward the viewer.
 */
export function onBoard(u: number, v: number, off = 0): Pt3 {
  const { x, bottom, z, lean } = BOARD_3D;
  return {
    x: x + u,
    y: -bottom + v * Math.cos(lean) + off * Math.sin(lean),
    z: z - v * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** How far into the writing act progress p is, in rows (0 to ROW_COUNT). */
export const rowsAt = (progress: number) =>
  clamp01((Number.isFinite(progress) ? progress : 0) / WRITE_END) * ROW_COUNT;

/** How much of row i is written at progress p (0..1), the same rule as the flat scene. */
export const rowDone = (progress: number, i: number) => clamp01((rowsAt(progress) - i) / WRITING);

/** Rows fully written at progress p. */
export const writtenCount = (progress: number) =>
  Array.from({ length: ROW_COUNT }, (_, i) => rowDone(progress, i)).filter((d) => d >= 1).length;

/** The flat scene's act at progress p. */
export function pencilAct(progress: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return p >= 1 ? 'finale' : p >= WRITE_END ? 'press' : 'write';
}

/** The tick in the first box: down to the low point, then up and away (k 0..1), as (u, v). */
export function tickAt(k: number) {
  const [left = 0] = TICK_BOX.u;
  const s = TICK_BOX.size;
  const v0 = ROW_V[3] ?? 0;
  const a = { u: left + 1.2, v: v0 + 0.5 };
  const b = { u: left + 3, v: v0 - 2.5 };
  const c = { u: left + 7.5, v: v0 + s * 0.65 };
  const e = clamp01(k);
  return e < 0.35
    ? { u: mix(a.u, b.u, e / 0.35), v: mix(a.v, b.v, e / 0.35) }
    : { u: mix(b.u, c.u, (e - 0.35) / 0.65), v: mix(b.v, c.v, (e - 0.35) / 0.65) };
}

/**
 * Where the pencil's point is on row i's handwriting after share k (0..1),
 * as (u, v) on the board. Text rows loop up and back along a baseline the
 * way joined-up writing does; the last row is the tick.
 */
export function linePoint(i: number, k: number) {
  if (i >= 3) return tickAt(k);
  const e = clamp01(k);
  const len = LINE_LEN[i] ?? 36;
  const waves = LINE_WAVES[i] ?? 6;
  const base = (ROW_V[i] ?? 0) - FIELD_3D.h / 2 + 2;
  // Each loop goes up and curls back on itself a little; loops vary in
  // height so the line reads like words rather than a zigzag.
  const phase = e * waves * Math.PI * 2;
  const loop = Math.min(waves - 1, Math.floor(e * waves));
  const tall = LOOP_HEIGHT[(loop + i * 3) % LOOP_HEIGHT.length] ?? 3;
  return {
    u: FIELD_3D.u + 2.5 + e * len - Math.sin(phase) * 0.9,
    v: base + ((1 - Math.cos(phase)) / 2) * tall,
  };
}

/** Out of the paper while the point is on it, and while it is lifted between rows. */
const ON = 0.5;
const LIFT = 4.5;
/** While checking the answers over, the point hovers this far off the paper. */
const HOVER = 3;

/**
 * Where Pip stands for the pencil's point at u across the board. The pencil
 * is long but Pip's arms are short, so Pip shuffles right as a line grows
 * and back for the next one.
 */
export const standFor = (u: number) => PIP_X + (u - FIELD_3D.u - 20) * SHUFFLE;
/** How far Pip shuffles per unit the point moves across. */
export const SHUFFLE = 0.65;

export type PencilStep = 'write' | 'move' | 'check' | 'stand' | 'finale';

export interface PencilPlan {
  step: PencilStep;
  /** Which row the pencil is on (0..ROW_COUNT - 1). */
  row: number;
  /** Where the pencil's point goes (world). */
  tip: Pt3;
  /** Where Pip's feet are: it shuffles right along each line as it writes. */
  standX: number;
  /** True while the point is on the paper laying down graphite. */
  writing: boolean;
  /** How much of each row the 3D form shows written (0..1). */
  done: number[];
  /** How far the press act's check has got down the answers (0..1, rows top to bottom). */
  checked: number;
  /** 0 while working, 1 once the pencil stands upright in the paw. */
  stand: number;
  /** Where Pip looks (world). */
  look: Pt3;
}

/** Where the pencil's point waits upright above Pip's paw once the work is done (world). */
export const STAND_TIP: Pt3 = { x: PIP_X + 30, y: -150, z: PIP_Z + 8 };

/**
 * What the 3D scene shows at a given real progress (0 to 1; 1 is the
 * finale).
 */
export function pencilPlan(progress: number): PencilPlan {
  const plan = workPlan(progress);
  const along = standFor(plan.tip.x - BOARD_3D.x);
  const last = standFor(FIELD_3D.u + 4 + (LINE_LEN[2] ?? 36));
  const standX =
    plan.step === 'finale' ? PIP_X : plan.step === 'stand' ? mix(last, PIP_X, plan.stand) : along;
  return { ...plan, standX };
}

function workPlan(progress: number): Omit<PencilPlan, 'standX'> {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const done = Array.from({ length: ROW_COUNT }, (_, i) => rowDone(p, i));

  if (p >= 1) {
    const end = linePoint(3, 1);
    return {
      step: 'finale',
      row: ROW_COUNT - 1,
      tip: STAND_TIP,
      writing: false,
      done,
      checked: 1,
      stand: 1,
      look: onBoard(end.u, end.v),
    };
  }

  if (p < WRITE_END) {
    const at = rowsAt(p);
    const row = Math.min(ROW_COUNT - 1, Math.floor(at));
    const share = at - row;
    const here = linePoint(row, done[row] ?? 0);
    if (share <= WRITING || row === ROW_COUNT - 1) {
      const tip = onBoard(here.u, here.v, ON);
      const writing = (done[row] ?? 0) > 0 && (done[row] ?? 0) < 1;
      return {
        step: 'write',
        row,
        tip: writing ? tip : onBoard(here.u, here.v, ON + (share > WRITING ? LIFT : 0)),
        writing,
        done,
        checked: 0,
        stand: 0,
        look: tip,
      };
    }
    // Lift off the end of this row and carry the point to the start of the next.
    const k = smooth(span(share, WRITING, 1));
    const next = linePoint(row + 1, 0);
    const u = mix(here.u, next.u, k);
    const v = mix(here.v, next.v, k);
    const off = ON + Math.sin(k * Math.PI) * LIFT;
    const tip = onBoard(u, v, off);
    return { step: 'move', row, tip, writing: false, done, checked: 0, stand: 0, look: tip };
  }

  const k = (p - WRITE_END) / (1 - WRITE_END);
  const end = linePoint(3, 1);
  const first = onBoard(FIELD_3D.u + 2, ROW_V[0] ?? 0, HOVER);
  if (k < PRESS.check) {
    const kk = k / PRESS.check;
    // Up from the tick to the first answer, then down the three answers left to right.
    if (kk < 0.2) {
      const e = smooth(kk / 0.2);
      const from = onBoard(end.u, end.v, ON);
      const tip = {
        x: mix(from.x, first.x, e),
        y: mix(from.y, first.y, e),
        z: mix(from.z, first.z, e) + Math.sin(e * Math.PI) * 3,
      };
      return { step: 'check', row: 0, tip, writing: false, done, checked: 0, stand: 0, look: tip };
    }
    const c = (kk - 0.2) / 0.8;
    const r = Math.min(2, Math.floor(c * 3));
    const rk = c * 3 - r;
    const u = FIELD_3D.u + 2 + Math.min(1, rk / 0.8) * ((LINE_LEN[r] ?? 36) + 2);
    const back = rk > 0.8 ? smooth((rk - 0.8) / 0.2) : 0;
    const v = mix(ROW_V[r] ?? 0, ROW_V[r + 1] ?? 0, r < 2 ? back : 0);
    const tip = onBoard(r < 2 ? mix(u, FIELD_3D.u + 2, back) : u, v, HOVER);
    return {
      step: 'check',
      row: r,
      tip,
      writing: false,
      done,
      checked: clamp01(c),
      stand: 0,
      look: tip,
    };
  }
  const kk = smooth(span(k, PRESS.check, 1));
  const from = onBoard(FIELD_3D.u + 4 + (LINE_LEN[2] ?? 36), ROW_V[2] ?? 0, HOVER);
  const tip = {
    x: mix(from.x, STAND_TIP.x, kk),
    y: mix(from.y, STAND_TIP.y, kk) + Math.sin(kk * Math.PI) * 12,
    z: mix(from.z, STAND_TIP.z, kk),
  };
  return {
    step: 'stand',
    row: 2,
    tip,
    writing: false,
    done,
    checked: 1,
    stand: kk,
    look: onBoard(0, 40),
  };
}

/** How far the check has passed field i (0 untouched, 1 passed), from the plan's `checked`. */
export const fieldChecked = (checked: number, i: number) => clamp01(checked * 3 - i);

/** Finale beats at `s` seconds after progress reached 1: the cheer (0..1) and the hop. */
export function pencilFinale(s: number) {
  const cheer = smooth((s - PENCIL_FINALE.cheer) / 0.3);
  return {
    cheer,
    hop: s > PENCIL_FINALE.cheer ? Math.max(0, Math.sin((s - PENCIL_FINALE.cheer) * 6)) : 0,
  };
}
