/*
 * The sign scene's story in plain numbers (scene units, y down), shared by
 * the 3D layer and the tests: where the quill's nib is at a given progress
 * (in the ink well, writing the signature, carried back for a second dip,
 * underlining with a flourish), how much ink is on the page, how the sheet
 * leans on its writing slope, and the finale's beats (quill into the well,
 * wax seal pressed, proud pose).
 */

/** The flat scene's size. */
export const SIGN_W = 300;
export const SIGN_H = 180;

/** Pip in 3D: drawn this many times its model size, standing on the floor in front of the desk. */
export const SIGN_SCALE = 2;
export const SIGN_FLOOR = 178;
export const SIGN_Z = 22;
/** How far Pip turns toward the desk. */
export const SIGN_TURN = 0.4;
/**
 * Pip's feet stay this far left of the nib, so the arm and quill reach: less
 * at the well, where the quill points straight down into the ink.
 */
export const NIB_GAP = 54;
export const WELL_GAP = 30;
/** Where Pip stands before writing and in the finale. */
export const SIGN_HOME = 108;
const MIN_X = 96;
const MAX_X = 176;

/** The desk top, and the sheet on its writing slope (bottom edge, size, lean back in radians). */
export const DESK_TOP = 160;
export const SHEET_3D = { x: 168, w: 94, bottom: 156, h: 60, z: 4, lean: 0.3 };
/** The ink well on the desk's left end: middle, height of the glass, ink surface. */
export const WELL_3D = { x: 152, z: 8, r: 6.5, h: 13 };
export const WELL_MOUTH_Y = DESK_TOP - WELL_3D.h;
/** The candle at the back of the desk. */
export const CANDLE = { x: 280, z: -22, h: 26, r: 4.5 };
/** Where the wax seal is pressed, left of the signature. */
export const SEAL_SPOT = { x: 176, y: 146, r: 6 };

/** Progress marks: first dip, first half of the name, second dip, second half, flourish. */
export const DIP_END = 0.12;
export const REDIP = { from: 0.47, at: 0.5, back: 0.53, to: 0.56 };
export const NAME_END = 0.85;

/** Finale beats, seconds after the flourish ends. */
export const SIGN_FINALE = { park: 0.45, lift: 0.75, press: 0.95, up: 1.2, proud: 1.6 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Pt {
  x: number;
  y: number;
}

/**
 * A point along the signature, s from 0 to 1, on the sheet (scene units):
 * a looped cursive line (a stretched cycloid, so the pen loops back on
 * itself like joined letters) that rises a little toward the end.
 */
export function signatureAt(s: number): Pt {
  const k = clamp01(s);
  const loops = 6.5;
  const a = k * loops * Math.PI * 2;
  // Taller at the start, like a capital letter.
  const tall = 5 + 4 * Math.exp(-k * 9);
  return {
    x: 182 + 64 * k - 3.6 * Math.sin(a),
    y: 140 - tall * (0.5 - 0.5 * Math.cos(a)) - 3 * k,
  };
}

/** A point along the underline flourish, f from 0 to 1. */
export function flourishAt(f: number): Pt {
  const k = clamp01(f);
  return { x: 184 + 66 * k, y: 148 - 7 * k * k + 4 * k + Math.sin(k * Math.PI) * 1.2 };
}

/** How far the name is written at progress p, 0 to 1 (it waits during the second dip). */
export function nameDone(p: number) {
  if (p <= DIP_END) return 0;
  if (p < REDIP.from) return 0.5 * ((p - DIP_END) / (REDIP.from - DIP_END));
  if (p < REDIP.to) return 0.5;
  return Math.min(1, 0.5 + 0.5 * ((p - REDIP.to) / (NAME_END - REDIP.to)));
}

/** How far the flourish is drawn at progress p. */
export const flourishDone = (p: number) => clamp01((p - NAME_END) / (1 - NAME_END));

export type SignAct = 'dip' | 'write' | 'redip' | 'flourish' | 'finale';

export interface SignPlan {
  act: SignAct;
  /** The nib, in scene units; `lift` is how far it hovers off the paper (0 = writing). */
  nib: Pt;
  lift: number;
  /** True while the nib is in the ink. */
  inWell: boolean;
  /** Ink on the page: share of the name and of the flourish. */
  name: number;
  flourish: number;
  /** Where Pip's feet are heading. */
  standX: number;
}

/** The well's mouth, where the nib goes in for a dip (bobbing down into the ink). */
const wellNib = (bob: number): Pt => ({ x: WELL_3D.x, y: WELL_MOUTH_Y + 4 + bob * 3 });

/** Carries the nib from a to b along an arc, k from 0 to 1. */
function carry(a: Pt, b: Pt, k: number) {
  const e = smooth(k);
  return {
    nib: { x: mix(a.x, b.x, e), y: mix(a.y, b.y, e) - Math.sin(e * Math.PI) * 16 },
    lift: 4 + Math.sin(e * Math.PI) * 6,
  };
}

/** What the scene shows at a given real progress (0 to 1; 1 is the finale). */
export function signPlan(progress: number): SignPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const name = nameDone(p);
  const flourish = flourishDone(p);
  const stand = (x: number) => {
    const gap = mix(WELL_GAP, NIB_GAP, smooth((x - WELL_3D.x) / 30));
    return Math.min(MAX_X, Math.max(MIN_X, x - gap));
  };
  const base = { name, flourish };

  if (p >= 1) {
    const end = flourishAt(1);
    return { ...base, act: 'finale', nib: end, lift: 4, inWell: false, standX: SIGN_HOME };
  }
  if (p < DIP_END) {
    // Two dips, then up and over to the start of the name.
    const k = p / DIP_END;
    if (k < 0.7) {
      const bob = Math.abs(Math.sin((k / 0.7) * Math.PI * 2));
      return {
        ...base,
        act: 'dip',
        nib: wellNib(bob),
        lift: 0,
        inWell: bob > 0.2,
        standX: stand(WELL_3D.x),
      };
    }
    const c = carry(wellNib(0), signatureAt(0), (k - 0.7) / 0.3);
    return { ...base, act: 'dip', ...c, inWell: false, standX: stand(c.nib.x) };
  }
  if (p >= REDIP.from && p < REDIP.to) {
    const half = signatureAt(0.5);
    if (p < REDIP.at) {
      const c = carry(half, wellNib(0), (p - REDIP.from) / (REDIP.at - REDIP.from));
      return { ...base, act: 'redip', ...c, inWell: false, standX: stand(c.nib.x) };
    }
    if (p < REDIP.back) {
      const bob = Math.sin(((p - REDIP.at) / (REDIP.back - REDIP.at)) * Math.PI);
      return {
        ...base,
        act: 'redip',
        nib: wellNib(bob),
        lift: 0,
        inWell: true,
        standX: stand(WELL_3D.x),
      };
    }
    const c = carry(wellNib(0), half, (p - REDIP.back) / (REDIP.to - REDIP.back));
    return { ...base, act: 'redip', ...c, inWell: false, standX: stand(c.nib.x) };
  }
  if (p < NAME_END) {
    const nib = signatureAt(name);
    return { ...base, act: 'write', nib, lift: 0, inWell: false, standX: stand(nib.x) };
  }
  // From the end of the name down to the flourish's start, then along it.
  const lead = 0.12;
  if (flourish < lead) {
    const c = carry(signatureAt(1), flourishAt(0), flourish / lead);
    return {
      ...base,
      act: 'flourish',
      nib: c.nib,
      lift: c.lift * 0.5,
      inWell: false,
      standX: stand(c.nib.x),
    };
  }
  const nib = flourishAt((flourish - lead) / (1 - lead));
  return { ...base, act: 'flourish', nib, lift: 0, inWell: false, standX: stand(nib.x) };
}

/** The flourish ink actually on the page at progress p (it starts after the lead-in). */
export const flourishInk = (p: number) => clamp01((flourishDone(p) - 0.12) / 0.88);

/**
 * A point on the sheet (scene x, y as drawn flat) in the 3D world: the sheet
 * leans back on its slope from its bottom edge, so points higher up sit
 * further back. `off` lifts the point off the paper toward the viewer.
 */
export function onSheet(x: number, y: number, off = 0) {
  const d = SHEET_3D.bottom - y;
  const { lean } = SHEET_3D;
  return {
    x,
    y: -(SHEET_3D.bottom - d * Math.cos(lean)) + off * Math.sin(lean),
    z: SHEET_3D.z - d * Math.sin(lean) + off * Math.cos(lean),
  };
}

/** The finale's beats at s seconds after the flourish ends. */
export function signFinale(s: number) {
  const f = SIGN_FINALE;
  return {
    /** The quill's trip into the well, 0 to 1; once 1 it stands in the well. */
    park: smooth(s / f.park),
    /** The stamp lifted up before the press (0 to 1 and back). */
    raise:
      smooth((s - f.park) / (f.lift - f.park)) * (1 - smooth((s - f.lift) / (f.press - f.lift))),
    /** The stamp coming down onto the seal spot, 0 to 1, and back up. */
    press:
      smooth((s - f.lift) / (f.press - f.lift)) * (1 - smooth((s - f.press) / (f.up - f.press))),
    /** The wax seal is on the page. */
    sealed: s >= f.press - 0.05,
    /** Squash of the fresh wax, 0 to 1. */
    squash: clamp01((s - f.press + 0.05) / 0.3),
    /** Blend into the proud pose, and a little hop. */
    proud: smooth((s - f.up) / (f.proud - f.up)),
    hop: Math.sin(clamp01((s - f.up) / 0.45) * Math.PI),
  };
}
