/*
 * The Edit details scene's story in plain numbers, shared by the flat scene,
 * the 3D layer and the tests. Pip works at a low office desk: a manila
 * folder (the user's first page peeking out) stands in a wooden file holder
 * on the right, a clipboard with a fresh blank label leans on the desk in
 * front of Pip, a marker waits in a pencil cup and a wire bin sits at the
 * far end.
 *
 * Three acts, the same split as the flat scene:
 * - peel (progress 0 to PEEL_END): Pip pinches the old label's corner on the
 *   folder's tab, peels it off, crumples it into a ball and lobs it into the
 *   bin.
 * - write (PEEL_END to WRITE_END): Pip takes the marker from the cup and
 *   writes the new title on the fresh label letter by letter (or draws a
 *   tick when everything was removed), then puts the marker back.
 * - stick (WRITE_END to 1): Pip lifts the label off its backing, carries it
 *   over to the tab, presses it on and smooths it flat.
 * The finale (progress 1) is timed in seconds: a pat on the folder, sparkles
 * round the tab and a cheer.
 *
 * Scene numbers use the flat scene's units (y down). 3D points are world
 * points (x right, y up, z toward the viewer), so the 3D layer can use them
 * as they are.
 */

/** The flat scene's size and where its acts change. */
export const FOLDER_W = 300;
export const FOLDER_H = 180;
export const PEEL_END = 0.34;
export const WRITE_END = 0.8;
/** The flat scene's old label is gone once progress passes this. */
export const PEELED_AT = PEEL_END * 0.6;
/** Longest title the label shows, in both versions. */
export const MAX_TITLE = 18;

/** Pip in 3D: this many times its model size, on the floor in front of the desk. */
export const DETAILS_SCALE = 1.8;
export const DETAILS_FLOOR = 178;
export const DETAILS_Z = 20;
/** How far Pip turns toward the desk. */
export const DETAILS_TURN = 0.55;
/**
 * Where Pip stands: to start writing (it shuffles right along the label as
 * the words grow, up to WRITE_TO), to peel the old label, and to press the
 * new one on. Pip's arms are short, so it has to stand close.
 */
export const WRITE_X = 100;
export const WRITE_TO = 118;
export const FOLDER_X = 156;
export const PRESS_X = 164;

/** The desk's top and how far it runs, front and back. */
export const DESK = { top: 150, x0: 84, x1: 316, front: 10, back: -38 };

/**
 * A thing leaning back on the desk (the clipboard, the folder): the middle
 * of its bottom edge, its size, and how far it leans back from upright.
 */
export interface Lean {
  x: number;
  bottom: number;
  z: number;
  w: number;
  h: number;
  lean: number;
}

/** The clipboard with the fresh label on it. */
export const CLIP: Lean = { x: 140, bottom: 150, z: 13, w: 30, h: 26, lean: 0.85 };
/** The manila folder standing in its holder; its tab rises above the top on the left. */
export const FOLDER_3D: Lean = { x: 202, bottom: 148, z: 14, w: 50, h: 30, lean: 0.24 };
/** The tab on the folder: middle across (from the folder's middle) and size. */
export const TAB_3D = { u: -12, w: 28, h: 9 };
/** A label, on the clipboard or the tab. */
export const LABEL_3D = { w: 22, h: 6.5 };
/** Where the label's middle is on the clipboard (up the board from its bottom). */
export const CLIP_LABEL_V = 16;
/** The pencil cup the marker waits in, on the desk. */
export const CUP = { x: 116, z: -4, r: 4.4, h: 11 };
/** The wire bin at the far end: bottom middle on the desk, radius, height. */
export const BIN_3D = { x: 250, z: -6, r: 8, h: 15 };

/** Steps of each act, as shares of that act. */
export const PEEL = { reach: 0.15, peel: 0.55, crumple: 0.68, wind: 0.78, fly: 0.95 };
export const WRITE = { take: 0.14, start: 0.2, done: 0.88 };
export const STICK = { lift: 0.25, carry: 0.68, press: 0.82 };
/** Finale beats, seconds after progress reaches 1. */
export const DETAILS_FINALE = { pat: 0.5, cheer: 0.6 };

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

const lerp3 = (a: Pt3, b: Pt3, k: number): Pt3 => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  z: mix(a.z, b.z, k),
});

/** Carries a point from a to b along an arc that rises `up` in the middle. */
function arc(a: Pt3, b: Pt3, k: number, up: number): Pt3 {
  const e = smooth(k);
  const p = lerp3(a, b, e);
  p.y += Math.sin(e * Math.PI) * up;
  return p;
}

/**
 * A point on a leaning thing, in the world: u across from its middle, v up
 * its face from the bottom edge, `off` out of its face toward the viewer.
 */
export function onLean(l: Lean, u: number, v: number, off = 0): Pt3 {
  return {
    x: l.x + u,
    y: -l.bottom + v * Math.cos(l.lean) + off * Math.sin(l.lean),
    z: l.z - v * Math.sin(l.lean) + off * Math.cos(l.lean),
  };
}

/** The middle of the label spot on the folder's tab. */
export const tabLabel = (off = 0.3) => onLean(FOLDER_3D, TAB_3D.u, FOLDER_3D.h + TAB_3D.h / 2, off);
/** The middle of the fresh label on the clipboard. */
export const clipLabel = (off = 0.3) => onLean(CLIP, 0, CLIP_LABEL_V, off);
/** The marker is drawn this much bigger than its model, so it fits the label. */
export const MARKER_SIZE = 0.8;
/** From the middle of the paw to the felt tip, in world units. */
export const MARKER_LEN = 12.9 * MARKER_SIZE * DETAILS_SCALE;
/** The marker's felt tip while it stands felt down in the cup. */
export const CUP_TIP: Pt3 = { x: CUP.x, y: -DESK.top + 1.5, z: CUP.z };
/** Where the paw holds the marker standing in the cup. */
export const CUP_GRIP: Pt3 = { ...CUP_TIP, y: CUP_TIP.y + MARKER_LEN };

/** The title as the label shows it. */
export const labelText = (title: string | undefined) => (title ?? '').trim().slice(0, MAX_TITLE);

/** The flat scene's act at progress p. */
export function folderAct(progress: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return p >= 1 ? 'finale' : p >= WRITE_END ? 'stick' : p >= PEEL_END ? 'write' : 'peel';
}

/** How much of the title the flat scene has written at progress p (0..1). */
export const writtenAt = (progress: number) =>
  clamp01(((Number.isFinite(progress) ? progress : 0) - PEEL_END) / (WRITE_END - PEEL_END));

/** The first `share` of a title, as the label shows it (whole letters, rounded up). */
export const shownText = (text: string, share: number) =>
  text.slice(0, Math.ceil(text.length * clamp01(share)));

export type OldLabel = 'tab' | 'peeling' | 'crumpled' | 'flying' | 'bin';
export type NewLabel = 'clip' | 'lifted' | 'tab';
export type FolderStep =
  | 'reach'
  | 'peel'
  | 'crumple'
  | 'toss'
  | 'take'
  | 'write'
  | 'putBack'
  | 'lift'
  | 'carry'
  | 'press'
  | 'smooth'
  | 'finale';

export interface FolderPlan {
  step: FolderStep;
  /** Where Pip's feet are heading. */
  standX: number;
  /** The right paw's target (world), and whether it holds the marker. */
  paw: Pt3;
  marker: 'cup' | 'paw';
  /** True when `paw` is where the marker's felt tip goes, not the paw itself. */
  tip: boolean;
  /** True while the felt is on the label. */
  inking: boolean;
  /** How far the old label has peeled (0 flat on the tab, 1 off), and where it is. */
  peel: number;
  old: OldLabel;
  /** The crumpled ball's place while it flies (world). */
  ball: Pt3;
  /** How much of the title the 3D label shows (0..1). */
  ink: number;
  /** The fresh label: on the clipboard, in the paw, or stuck on the tab. */
  label: NewLabel;
  /** How far the backing strip has peeled off the fresh label (0..1). */
  backing: number;
  /** The paw pressing the label on (0..1), then smoothing it across (0..1). */
  press: number;
  smooth: number;
  /** Where Pip looks (world). */
  look: Pt3;
}

/**
 * The old label's right edge on the tab. Pip pinches the near (left) corner,
 * so the label peels about this edge until it lets go.
 */
export const peelHinge = () =>
  onLean(FOLDER_3D, TAB_3D.u + LABEL_3D.w / 2, FOLDER_3D.h + TAB_3D.h / 2, 0.3);

/**
 * The old label's free corner while it peels: it swings out of the tab
 * about its right edge, `a` radians (0 flat), toward the viewer.
 */
export function peelCorner(a: number): Pt3 {
  const h = peelHinge();
  const { lean } = FOLDER_3D;
  const w = LABEL_3D.w;
  const out = Math.sin(a) * w;
  return {
    x: h.x - Math.cos(a) * w,
    y: h.y + out * Math.sin(lean),
    z: h.z + out * Math.cos(lean),
  };
}
/** How far the old label swings out before it lets go of the tab. */
export const PEEL_ANGLE = 0.8;

/** Where the right paw holds the crumpled ball by its chest, wound back to throw, and lets go. */
export const BALL_HOLD: Pt3 = { x: FOLDER_X + 14, y: -122, z: DETAILS_Z + 6 };
export const BALL_WIND: Pt3 = { x: FOLDER_X + 6, y: -112, z: DETAILS_Z + 2 };
export const BALL_LET_GO: Pt3 = { x: FOLDER_X + 22, y: -118, z: DETAILS_Z + 4 };
/** Where the ball ends up, on the scraps in the bin. */
export const BIN_LAND: Pt3 = { x: BIN_3D.x, y: -DESK.top + BIN_3D.h - 4, z: BIN_3D.z };

/** The ball's flight from the paw to the bin, k from 0 to 1. */
export function ballFlight(k: number): Pt3 {
  const e = clamp01(k);
  const p = lerp3(BALL_LET_GO, BIN_LAND, e);
  p.y += Math.sin(e * Math.PI) * 34;
  return p;
}

/** The marker's felt on the label: across the label as the title is written, with a small scribble. */
export function writePoint(ink: number, wiped: boolean, t = 0): Pt3 {
  const half = LABEL_3D.w / 2 - 2.5;
  if (wiped) {
    // A tick: down to the low point, then up and away to the right.
    const a = { u: -3, v: 0 };
    const b = { u: -0.5, v: -1.8 };
    const c = { u: 4, v: 2.2 };
    const k = clamp01(ink);
    const q =
      k < 0.35
        ? { u: mix(a.u, b.u, k / 0.35), v: mix(a.v, b.v, k / 0.35) }
        : {
            u: mix(b.u, c.u, (k - 0.35) / 0.65),
            v: mix(b.v, c.v, (k - 0.35) / 0.65),
          };
    return onLean(CLIP, q.u, CLIP_LABEL_V + q.v, 0.4);
  }
  const u = mix(-half, half, clamp01(ink));
  const v = Math.sin(t * 22) * 1.1;
  return onLean(CLIP, u, CLIP_LABEL_V + v, 0.4);
}

/** The paw that pressed the label on, smoothing across it (k 0..1, out and back). */
function smoothPoint(k: number): Pt3 {
  const half = LABEL_3D.w / 2 - 3;
  const u = TAB_3D.u + Math.sin(k * Math.PI * 2) * half;
  return onLean(FOLDER_3D, u, FOLDER_3D.h + TAB_3D.h / 2, 1.6);
}

/**
 * What the 3D scene shows at a given real progress (0 to 1; 1 is the
 * finale). `wiped` draws a tick instead of words; `t` (seconds) only adds
 * the marker's scribble.
 */
export function folderPlan(progress: number, wiped = false, t = 0): FolderPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const base = {
    marker: 'cup' as const,
    tip: false,
    inking: false,
    peel: 1,
    old: 'bin' as OldLabel,
    ball: BIN_LAND,
    ink: 1,
    label: 'tab' as NewLabel,
    backing: 1,
    press: 1,
    smooth: 1,
  };

  if (p >= 1) {
    return {
      ...base,
      step: 'finale',
      standX: PRESS_X,
      paw: tabLabel(2),
      look: tabLabel(),
    };
  }

  if (p < PEEL_END) {
    const k = p / PEEL_END;
    const a = smooth(span(k, PEEL.reach, PEEL.peel)) * PEEL_ANGLE;
    const corner = peelCorner(a);
    const rest: Pt3 = { x: FOLDER_X + 12, y: -126, z: DETAILS_Z + 4 };
    if (k < PEEL.reach) {
      return {
        ...base,
        step: 'reach',
        standX: FOLDER_X,
        paw: arc(rest, peelCorner(0), smooth(k / PEEL.reach), 4),
        peel: 0,
        old: 'tab',
        ink: 0,
        label: 'clip',
        backing: 0,
        press: 0,
        smooth: 0,
        look: peelCorner(0),
      };
    }
    if (k < PEEL.peel) {
      return {
        ...base,
        step: 'peel',
        standX: FOLDER_X,
        paw: corner,
        peel: a / PEEL_ANGLE,
        old: 'peeling',
        ink: 0,
        label: 'clip',
        backing: 0,
        press: 0,
        smooth: 0,
        look: corner,
      };
    }
    const crumpleK = span(k, PEEL.peel, PEEL.crumple);
    const windK = span(k, PEEL.crumple, PEEL.wind);
    const throwK = span(k, PEEL.wind, PEEL.fly);
    let paw: Pt3;
    if (k < PEEL.crumple) paw = lerp3(corner, BALL_HOLD, smooth(crumpleK));
    else if (k < PEEL.wind) paw = lerp3(BALL_HOLD, BALL_WIND, smooth(windK));
    else paw = lerp3(BALL_WIND, BALL_LET_GO, smooth(throwK / 0.25));
    // After the throw the paw drops back to rest.
    if (k >= PEEL.wind) paw = lerp3(paw, rest, smooth((throwK - 0.4) / 0.6));
    const flying = k >= PEEL.wind && throwK >= 0.25;
    const old: OldLabel =
      k < PEEL.crumple ? 'crumpled' : !flying ? 'crumpled' : throwK < 1 ? 'flying' : 'bin';
    return {
      ...base,
      step: k < PEEL.crumple ? 'crumple' : 'toss',
      standX: FOLDER_X,
      paw,
      peel: 1,
      old: k >= PEEL.fly ? 'bin' : old,
      ball: flying ? ballFlight((throwK - 0.25) / 0.75) : paw,
      ink: 0,
      label: 'clip',
      backing: 0,
      press: 0,
      smooth: 0,
      look: flying ? ballFlight((throwK - 0.25) / 0.75) : tabLabel(),
    };
  }

  if (p < WRITE_END) {
    const k = (p - PEEL_END) / (WRITE_END - PEEL_END);
    const ink = smooth(span(k, WRITE.start, WRITE.done));
    const start = writePoint(0, wiped);
    const end = writePoint(1, wiped);
    const lifted = (q: Pt3): Pt3 => ({ ...q, y: q.y + 3, z: q.z + 3 });
    const common = {
      ...base,
      standX: mix(WRITE_X, WRITE_TO, ink),
      label: 'clip' as NewLabel,
      backing: 0,
      press: 0,
      smooth: 0,
      ink,
      look: clipLabel(),
    };
    if (k < WRITE.take) {
      // Over to the cup and pull the marker out.
      const kk = k / WRITE.take;
      const above = { ...CUP_GRIP, y: CUP_GRIP.y + 8 };
      const from: Pt3 = { x: FOLDER_X + 12, y: -126, z: DETAILS_Z + 4 };
      return {
        ...common,
        step: 'take',
        paw:
          kk < 0.6
            ? arc(from, CUP_GRIP, kk / 0.6, 6)
            : lerp3(CUP_GRIP, above, smooth((kk - 0.6) / 0.4)),
        marker: kk < 0.6 ? 'cup' : 'paw',
        look: CUP_TIP,
      };
    }
    if (k < WRITE.start) {
      const above = { ...CUP_TIP, y: CUP_TIP.y + 8 };
      return {
        ...common,
        step: 'write',
        paw: arc(above, lifted(start), span(k, WRITE.take, WRITE.start), 4),
        marker: 'paw',
        tip: true,
      };
    }
    if (k < WRITE.done) {
      return {
        ...common,
        step: 'write',
        paw: writePoint(ink, wiped, t),
        marker: 'paw',
        tip: true,
        inking: true,
      };
    }
    const kk = span(k, WRITE.done, 1);
    return {
      ...common,
      step: 'putBack',
      paw: kk < 0.7 ? arc(lifted(end), CUP_TIP, kk / 0.7, 8) : CUP_TIP,
      marker: kk < 0.85 ? 'paw' : 'cup',
      tip: true,
      look: CUP_TIP,
    };
  }

  const k = (p - WRITE_END) / (1 - WRITE_END);
  const on = tabLabel(0.8);
  const common = { ...base, standX: PRESS_X, look: on };
  if (k < STICK.lift) {
    const kk = k / STICK.lift;
    const from = clipLabel(0.8);
    return {
      ...common,
      step: 'lift',
      standX: WRITE_TO,
      paw:
        kk < 0.5
          ? arc(CUP_GRIP, from, kk / 0.5, 6)
          : { ...from, z: from.z + smooth((kk - 0.5) / 0.5) * 4 },
      label: kk < 0.5 ? 'clip' : 'lifted',
      backing: smooth((kk - 0.5) / 0.5),
      press: 0,
      smooth: 0,
      look: clipLabel(),
    };
  }
  if (k < STICK.carry) {
    const from = clipLabel(0.8);
    const lifted = { ...from, z: from.z + 4 };
    const before = { ...on, z: on.z + 5 };
    return {
      ...common,
      step: 'carry',
      paw: arc(lifted, before, span(k, STICK.lift, STICK.carry), 12),
      label: 'lifted',
      press: 0,
      smooth: 0,
    };
  }
  if (k < STICK.press) {
    const kk = span(k, STICK.carry, STICK.press);
    const before = { ...on, z: on.z + 5 };
    return {
      ...common,
      step: 'press',
      paw: lerp3(before, on, smooth(kk / 0.7)),
      label: kk < 0.7 ? 'lifted' : 'tab',
      press: smooth(kk),
      smooth: 0,
    };
  }
  const kk = span(k, STICK.press, 1);
  return {
    ...common,
    step: 'smooth',
    paw: smoothPoint(kk),
    label: 'tab',
    press: 1,
    smooth: kk,
  };
}

/** Finale beats at `s` seconds after progress reached 1: the pat (0..1) and the cheer (0..1). */
export function folderFinale(s: number) {
  const pat = clamp01(s / DETAILS_FINALE.pat);
  const cheer = smooth((s - DETAILS_FINALE.cheer) / 0.3);
  return {
    pat,
    cheer,
    hop: s > DETAILS_FINALE.cheer ? Math.max(0, Math.sin((s - DETAILS_FINALE.cheer) * 6)) : 0,
  };
}
