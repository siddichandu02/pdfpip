// Geometry and timing for the redact scene. The flat ink bars and the 3D
// Pip's marker tip both read from here, so they always agree.

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
export const W = 300;
export const H = 180;
export const FLOOR_Y = 166;
export const SHEET = { x: 188, y: 22, w: 92, h: 118 };
export const LINE = { x: SHEET.x + 9, h: 12 };
/** The lines to black out: how far down the sheet and how long. */
export const LINES = [
  { y: SHEET.y + 20, w: 70 },
  { y: SHEET.y + 46, w: 54 },
  { y: SHEET.y + 72, w: 66 },
  { y: SHEET.y + 96, w: 44 },
];
export const MARK_END = 0.78;
export const FRAME_END = 0.92;
/** Part of a line's time spent marking; the rest carries the marker on. */
export const MARKING = 0.78;
/** Where the flat marker rests once the marking is over. */
export const REST_TIP = { x: 174, y: 84 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type MarkerAct = 'mark' | 'frame' | 'finale';

export interface MarkerState {
  act: MarkerAct;
  /** Which line the marker is on (or heading to). */
  row: number;
  /** How much of line i is blacked out, 0 to 1. */
  done: (i: number) => number;
  /** Lines fully blacked out. */
  marked: number;
  /** The felt tip, in scene units. */
  tip: { x: number; y: number };
  /** True while the felt is on the paper. */
  inking: boolean;
}

/** Where a line's ink reaches when it is `t` done. */
export function tipAt(i: number, t: number) {
  const line = LINES[i] ?? { y: 0, w: 0 };
  return { x: LINE.x + line.w * t, y: line.y + LINE.h / 2 };
}

/** The whole redact story at progress p (0 to 1). */
export function markerState(progress: number): MarkerState {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act: MarkerAct = p >= 1 ? 'finale' : p >= MARK_END ? 'frame' : 'mark';
  const at = clamp01(p / MARK_END) * LINES.length;
  const row = Math.min(LINES.length - 1, Math.floor(at));
  const done = (i: number) => clamp01((at - i) / MARKING);
  const marked = LINES.filter((_, i) => done(i) >= 1).length;
  const share = at - row;
  const move = clamp01((share - MARKING) / (1 - MARKING));
  const here = tipAt(row, done(row));
  const next = row < LINES.length - 1 ? tipAt(row + 1, 0) : here;
  const tip =
    act === 'mark'
      ? {
          x: mix(here.x, next.x, move),
          y: mix(here.y, next.y, move) - Math.sin(move * Math.PI) * 8,
        }
      : REST_TIP;
  const inking = act === 'mark' && done(row) > 0 && done(row) < 1;
  return { act, row, done, marked, tip, inking };
}
