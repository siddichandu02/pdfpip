/*
 * The Image to text scene's story in plain numbers, shared by the flat
 * scene, the 3D layer and the tests. The user's photo is clipped to an easel
 * with three lines of writing across it; an open notebook lies propped on a
 * crate in front. Pip, in a deerstalker, sweeps a big magnifying glass along
 * the writing with a torch in its other paw lighting the spot.
 *
 * Two acts, the same split as the flat scene:
 * - read (progress 0 to READ_END): the glass slides along each line in step
 *   with the work; every letter it passes hops out of the glass and lands in
 *   the notebook, a little crooked. Between lines the glass lifts and swings
 *   back to the start of the next.
 * - tidy (READ_END to 1): the glass comes down to the notebook and passes
 *   along its lines; each letter straightens up as the glass goes over it,
 *   then the glass draws an underline under the last line.
 * The finale (progress 1) is timed in seconds: the glass goes up in a cheer,
 * sparkles round the notebook and a hop.
 *
 * Scene numbers use the flat scene's units (y down). 3D points are world
 * points (x right, y up, z toward the viewer), so the 3D layer can use them
 * as they are.
 */

/** The flat scene's size and where its acts change. */
export const LENS_W = 300;
export const LENS_H = 180;
export const READ_END = 0.82;
/** Part of a line's time spent reading; the rest swings the glass to the next line. */
export const READING = 0.82;
/** Words each line of the photo turns into, all invented. */
export const WORDS = ['Dear fox,', 'bring paper', 'and tape'] as const;
export const LINE_COUNT = WORDS.length;

/** Pip in 3D: this many times its model size, on the floor left of the easel. */
export const LENS_SCALE = 1.9;
export const LENS_FLOOR = 178;
export const PIP_Z = 18;
/** How far Pip turns toward the easel. */
export const LENS_TURN = 0.55;
/**
 * Pip's right shoulder from its feet in world units, at LENS_SCALE and
 * LENS_TURN (the 3D tests check this against the real model).
 */
export const SHOULDER = { x: 14.3, y: 57.2, z: -4.2 };
/**
 * How far the middle of the glass stays from the shoulder, world units. The
 * glass is on a long handle and Pip's arms are short, so Pip shuffles along
 * to keep the glass at this distance rather than stretching for it.
 */
export const GLASS_REACH = 76;
/** Model units from the paw to the middle of the glass, and the glass's radius. */
export const GLASS_TIP = 26;
export const GLASS_R = 7.5;

/** The photo on its easel: middle of its bottom edge, size, and lean back from upright. */
export const PHOTO_3D = { x: 232, bottom: 126, z: 0, w: 66, h: 54, lean: 0.08 };
/** Up the photo (from its bottom) to the middle of each line of writing. */
export const LINE_V = [40, 28, 16];
/** Where each line starts across the photo (from its middle) and how long it runs. */
export const LINE_U = -26;
export const LINE_LEN = [44, 48, 36];
/** The glass hovers this far in front of the photo while reading, and lifts this much between lines. */
export const HOVER = 7;
const LIFT = 7;

/** The crate in front of the easel the notebook rests on: its top and how far it runs. */
export const CRATE = { top: 150, x0: 212, x1: 292, front: 34, back: 8 };
/** The open notebook, propped on the crate and tipped back toward the light. */
export const NOTE_3D = { x: 242, bottom: 150, z: 26, w: 58, h: 32, lean: 0.72 };
/** Up the notebook (from its bottom edge) to each line's baseline. */
export const NOTE_V = [24, 15, 6];
/** Where the first letter of each line sits across the notebook, and the gap between letters. */
export const NOTE_U = -21;
export const LETTER_GAP = 4.2;
/** The glass passes this far above the notebook while tidying. */
const NOTE_HOVER = 6;

/** Share of each notebook line spent passing along it; the rest swings back for the next. */
const BACK_AT = 0.65;
/** Steps of the tidy act, as shares of it. */
export const TIDY = { down: 0.15, line: 0.85 };
/** Finale beats, seconds after progress reaches 1. */
export const LENS_FINALE = { cheer: 0.25 };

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

/** A point on a leaning sheet: u across from its middle, v up its face, `off` out toward the viewer. */
function onSheet(
  s: { x: number; bottom: number; z: number; lean: number },
  u: number,
  v: number,
  off: number,
): Pt3 {
  return {
    x: s.x + u,
    y: -s.bottom + v * Math.cos(s.lean) + off * Math.sin(s.lean),
    z: s.z - v * Math.sin(s.lean) + off * Math.cos(s.lean),
  };
}

/** A point on the photo, in the world. */
export const onPhoto = (u: number, v: number, off = 0) => onSheet(PHOTO_3D, u, v, off);
/** A point on the notebook, in the world. */
export const onNote = (u: number, v: number, off = 0) => onSheet(NOTE_3D, u, v, off);

const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How far into the read act progress p is, in lines (0 to LINE_COUNT). */
export const linesAt = (progress: number) => clamp01(safe(progress) / READ_END) * LINE_COUNT;

/** How much of line i is read at progress p (0..1), the same rule as the flat scene. */
export const lineDone = (progress: number, i: number) => clamp01((linesAt(progress) - i) / READING);

/** Letters lifted off each line at progress p (spaces count, as in the flat scene). */
export const letterCounts = (progress: number) =>
  WORDS.map((text, i) => Math.floor(lineDone(progress, i) * text.length + 1e-6));

/** The flat scene's act at progress p. */
export function lensAct(progress: number) {
  const p = safe(progress);
  return p >= 1 ? 'finale' : p >= READ_END ? 'tidy' : 'read';
}

/** Where letter k of line i lands in the notebook, as (u, v). */
export const letterSlot = (i: number, k: number) => ({
  u: NOTE_U + k * LETTER_GAP,
  v: NOTE_V[i] ?? 0,
});

/** How crooked letter k of line i lands, radians (the flat scene's tilt). */
export const letterTilt = (i: number, k: number) =>
  ((((k * 37 + i * 53) % 50) - 25) * Math.PI) / 180;

/** Across the notebook from the first letter to the end of the longest line. */
const NOTE_END = NOTE_U + (WORDS[1].length - 1) * LETTER_GAP;

/**
 * Where Pip stands for the glass at `lens`: far enough left that the glass
 * stays GLASS_REACH from the shoulder.
 */
export function standFor(lens: Pt3) {
  const dy = lens.y - (-LENS_FLOOR + SHOULDER.y);
  const dz = lens.z - (PIP_Z + SHOULDER.z);
  const flat = Math.sqrt(Math.max(0, GLASS_REACH ** 2 - dy * dy - dz * dz));
  return lens.x - SHOULDER.x - flat;
}

export type LensStep = 'read' | 'move' | 'down' | 'tidy' | 'underline' | 'finale';

export interface LensPlan {
  step: LensStep;
  /** Which line the glass is on (photo lines while reading, notebook lines while tidying). */
  line: number;
  /** Where the middle of the glass goes (world). */
  lens: Pt3;
  /** Where Pip's feet are. */
  standX: number;
  /** True while the glass is passing over writing on the photo. */
  reading: boolean;
  /** Letters lifted off each line. */
  letters: number[];
  /** How far the tidy pass has got through the notebook (0..1, lines top to bottom). */
  tidied: number;
  /** How much of the underline is drawn (0..1). */
  underline: number;
  /** Where Pip looks (world). */
  look: Pt3;
}

/** Where the glass waits held up by Pip's chest in the finale (world). */
export const UP_LENS: Pt3 = { x: 160, y: -64, z: PIP_Z + 10 };

/** What the 3D scene shows at a given real progress (0 to 1; 1 is the finale). */
export function lensPlan(progress: number): LensPlan {
  const plan = workPlan(progress);
  return { ...plan, standX: plan.step === 'finale' ? 136 : standFor(plan.lens) };
}

/** Where the glass is over line i of the photo after share k of it. */
const photoPoint = (i: number, k: number, off = HOVER) =>
  onPhoto(LINE_U + clamp01(k) * (LINE_LEN[i] ?? 40), LINE_V[i] ?? 0, off);

/** Where the glass is over line i of the notebook after share k of it. */
const notePoint = (i: number, k: number, off = NOTE_HOVER) =>
  onNote(mix(NOTE_U - 2, NOTE_END + 2, clamp01(k)), (NOTE_V[i] ?? 0) + 2, off);

function workPlan(progress: number): Omit<LensPlan, 'standX'> {
  const p = safe(progress);
  const letters = letterCounts(p);
  const base = { letters, tidied: 0, underline: 0, reading: false };

  if (p >= 1) {
    return {
      ...base,
      step: 'finale',
      line: LINE_COUNT - 1,
      lens: UP_LENS,
      tidied: 1,
      underline: 1,
      look: onNote(0, 15),
    };
  }

  if (p < READ_END) {
    const at = linesAt(p);
    const line = Math.min(LINE_COUNT - 1, Math.floor(at));
    const share = at - line;
    const done = lineDone(p, line);
    if (share <= READING || line === LINE_COUNT - 1) {
      const lens = photoPoint(line, done);
      return { ...base, step: 'read', line, lens, reading: done > 0 && done < 1, look: lens };
    }
    // Lift off the end of this line and swing back to the start of the next.
    const k = smooth(span(share, READING, 1));
    const a = photoPoint(line, 1);
    const b = photoPoint(line + 1, 0);
    const lens = {
      x: mix(a.x, b.x, k),
      y: mix(a.y, b.y, k) + Math.sin(k * Math.PI) * LIFT * 0.4,
      z: mix(a.z, b.z, k) + Math.sin(k * Math.PI) * LIFT,
    };
    return { ...base, step: 'move', line, lens, look: lens };
  }

  const k = (p - READ_END) / (1 - READ_END);
  if (k < TIDY.down) {
    // From the end of the last line on the photo down to the notebook's first line.
    const e = smooth(k / TIDY.down);
    const a = photoPoint(LINE_COUNT - 1, 1);
    const b = notePoint(0, 0);
    const lens = {
      x: mix(a.x, b.x, e),
      y: mix(a.y, b.y, e),
      z: mix(a.z, b.z, e) + Math.sin(e * Math.PI) * 6,
    };
    return { ...base, step: 'down', line: 0, lens, look: lens };
  }
  if (k < TIDY.line) {
    // Along each notebook line, then back to the start of the next.
    const c = (k - TIDY.down) / (TIDY.line - TIDY.down);
    const r = Math.min(LINE_COUNT - 1, Math.floor(c * LINE_COUNT));
    const rk = c * LINE_COUNT - r;
    const along = Math.min(1, rk / BACK_AT);
    const back = rk > BACK_AT && r < LINE_COUNT - 1 ? smooth((rk - BACK_AT) / (1 - BACK_AT)) : 0;
    const a = notePoint(r, along);
    const b = notePoint(r + 1, 0);
    const lens = {
      x: mix(a.x, b.x, back),
      y: mix(a.y, b.y, back),
      z: mix(a.z, b.z, back) + Math.sin(back * Math.PI) * 4,
    };
    return { ...base, step: 'tidy', line: r, lens, tidied: clamp01(c), look: lens };
  }
  // The underline under the last line, drawn right to left as the glass
  // drops a little from where the tidy pass ended and slides back across.
  const kk = span(k, TIDY.line, 1);
  const drop = smooth(kk / 0.15);
  const u = smooth(span(kk, 0.15, 1));
  const last = LINE_COUNT - 1;
  const lens = onNote(
    mix(NOTE_END + 2, NOTE_U - 2, u),
    (NOTE_V[last] ?? 0) + 2 - 4.5 * drop,
    NOTE_HOVER - drop,
  );
  return {
    ...base,
    step: 'underline',
    line: last,
    lens,
    tidied: 1,
    underline: u,
    look: lens,
  };
}

/**
 * How straight letter k of line i stands after the tidy pass has got to
 * `tidied` (0 crooked, 1 straight): it straightens as the glass goes over it.
 */
export function letterStraight(tidied: number, i: number, k: number) {
  const len = WORDS[1].length;
  const passAt = (i + ((k + 0.5) / len) * BACK_AT) / LINE_COUNT;
  return smooth(span(tidied, passAt, passAt + 0.06));
}

/** Where the underline runs on the notebook, (u, v): it is drawn from `from` (right) to `to` (left). */
export const UNDERLINE = {
  from: { u: NOTE_END + 2, v: (NOTE_V[LINE_COUNT - 1] ?? 0) - 2.5 },
  to: { u: NOTE_U - 2, v: (NOTE_V[LINE_COUNT - 1] ?? 0) - 2.5 },
};

/** Finale beats at `s` seconds after progress reached 1: the cheer (0..1) and the hop. */
export function lensFinale(s: number) {
  const cheer = smooth((s - LENS_FINALE.cheer) / 0.3);
  return {
    cheer,
    hop: s > LENS_FINALE.cheer ? Math.max(0, Math.sin((s - LENS_FINALE.cheer) * 6)) : 0,
  };
}
