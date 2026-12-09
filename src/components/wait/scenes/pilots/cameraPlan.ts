/*
 * The PDF to images scene's story in plain numbers (scene units, y down),
 * shared by the flat scene, the 3D layer and the tests. A page stands on a
 * copy stand on the right, an instant camera sits on a tripod in front of
 * Pip, and a clothesline runs across the top. For each page Pip lines up the
 * shot, squeezes the cable release bulb in its left paw (the camera flashes),
 * the print slides up out of the slot on top, Pip's right paw takes it,
 * winds back and flicks it up onto the line, where a peg catches it. The
 * print lands exactly when the flat scene counts the page (progress passes
 * (i + 1) / count), then develops from dark to the real page.
 *
 * Plan points are world points (x right, y up, z toward the viewer), so the
 * 3D layer can use them as they are.
 */

/** The flat scene's size. */
export const CAMERA_W = 300;
export const CAMERA_H = 180;
/** Where the flat scene's floor is. */
export const FLOOR_Y = 162;
/** The clothesline: its two ends, and how far it sags in the middle. */
export const LINE = { x1: 194, y1: 20, x2: 298, y2: 26, sag: 7 };
/** Most prints the story makes, like the flat scene. */
export const MAX_PRINTS = 8;

/** Pip in 3D: this many times its model size, standing behind the camera. */
export const CAMERA_SCALE = 2;
export const CAMERA_FLOOR = 178;
export const PIP_X = 124;
export const PIP_Z = 6;
/** How far Pip turns toward the camera. */
export const PIP_TURN = 0.5;

/** The camera body in 3D: middle, size (x along the lens), and the slot on top. */
export const CAM_3D = { x: 160, y: 132, z: 14, w: 30, h: 20, d: 18 };
export const SLOT = { x: 156, z: 14 };
/** A print in 3D, and how much of it stays in the slot when it has come out. */
export const PRINT_3D = { w: 16, h: 20, t: 0.35, inSlot: 4 };
/** The copy stand: where the page stands, its size, and how it turns toward the camera and the viewer. */
export const STAND_3D = {
  x: 228,
  bottom: 178,
  z: 0,
  w: 36,
  h: 48,
  up: 30,
  turn: -0.75,
  lean: 0.12,
};
/**
 * The line in 3D: longer than the flat one, tied off behind Pip on the left
 * so its post does not stand in front of the camera, and set back a little.
 * Prints hang along its right part (`HANG_FROM` to `HANG_TO` of its length).
 */
export const LINE_3D = { x1: 104, y1: 16, x2: 296, y2: 22, sag: 8 };
export const LINE_Z = -10;
export const HANG_FROM = 0.3;
export const HANG_TO = 0.95;

/** Steps of one page's trip, as shares of its slice of progress. */
export const SHOT = { aim: 0.3, click: 0.38, eject: 0.55, grab: 0.66, wind: 0.76, flick: 0.82 };
/** The moment of the flash inside the click. */
export const FLASH_AT = 0.34;

/** Finale beats, seconds after the last print is pegged. */
export const CAMERA_FINALE = { rest: 0.35, cheer: 0.35, straighten: 0.9 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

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

/** How many prints the story makes: 1 to MAX_PRINTS, 5 when unknown. */
export const printCount = (pages: number | undefined) =>
  Number.isFinite(pages) ? Math.max(1, Math.min(MAX_PRINTS, Math.floor(pages ?? 5))) : 5;

/** Prints pegged to the line at progress p: the same count the flat scene shows. */
export function shotsAt(progress: number, n: number) {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return Math.min(n, Math.floor(p * n + 1e-9));
}

/** Where print `i` of `n` hangs on the line (scene units, y down), and how much the line sags there. */
export function hangAt(i: number, n: number) {
  const t = n <= 1 ? 0.5 : 0.1 + (0.8 * i) / (n - 1);
  const x = LINE.x1 + (LINE.x2 - LINE.x1) * t;
  const y = LINE.y1 + (LINE.y2 - LINE.y1) * t + Math.sin(Math.PI * t) * LINE.sag;
  return { x, y };
}

/** A point on the 3D line, t from 0 (left post) to 1 (right post), in scene units. */
export function onLine3D(t: number) {
  const L = LINE_3D;
  return {
    x: L.x1 + (L.x2 - L.x1) * t,
    y: L.y1 + (L.y2 - L.y1) * t + Math.sin(Math.PI * t) * L.sag,
  };
}

/** The peg's spot for print i in the world: the print's top middle on the 3D line. */
export function pegPoint(i: number, n: number): Pt3 {
  const t = n <= 1 ? (HANG_FROM + HANG_TO) / 2 : HANG_FROM + ((HANG_TO - HANG_FROM) * i) / (n - 1);
  const h = onLine3D(t);
  return { x: h.x, y: -h.y, z: LINE_Z + 1 };
}

/** The top middle of a print that has come `e` (0..1) of the way out of the slot. */
export function slotPoint(e: number): Pt3 {
  const top = CAM_3D.y - CAM_3D.h / 2;
  const out = (PRINT_3D.h - PRINT_3D.inSlot) * smooth(e);
  return { x: SLOT.x, y: -(top - out), z: SLOT.z };
}

/** Where the right paw rests between shots: on the camera's back corner. */
export const PAW_REST: Pt3 = { x: 148, y: -124, z: 11 };
/** Where the paw takes the print: its top edge, fully out of the slot. */
export const GRAB = slotPoint(1);
/** Wound back before the flick, and where the print leaves the paw. */
export const WIND: Pt3 = { x: GRAB.x - 4, y: GRAB.y + 5, z: GRAB.z };
export const RELEASE: Pt3 = { x: GRAB.x + 2, y: GRAB.y + 3, z: GRAB.z - 3 };

export type ShotStep = 'aim' | 'click' | 'eject' | 'grab' | 'wind' | 'flick' | 'toss' | 'finale';
export type PrintWhere = 'slot' | 'paw' | 'fly' | 'line' | 'none';

export interface ShotPlan {
  step: ShotStep;
  /** The page being photographed (n in the finale). */
  page: number;
  /** Prints on the line. */
  shots: number;
  /** The right paw's target. */
  paw: Pt3;
  /** How hard the left paw squeezes the bulb, 0..1. */
  squeeze: number;
  /** Seconds-free flash strength, 1 at the flash, fading to 0 within the click. */
  flash: number;
  /** The print being made: where it is and its top middle in the world. */
  print: { where: PrintWhere; at: Pt3; spin: number };
  /** How far the lens's focus ring has turned while lining up, 0..1. */
  focus: number;
}

/** What the scene shows at a given real progress (0 to 1; 1 is the finale). */
export function shotPlan(progress: number, n: number): ShotPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const shots = shotsAt(p, n);
  if (p >= 1) {
    return {
      step: 'finale',
      page: n,
      shots: n,
      paw: PAW_REST,
      squeeze: 0,
      flash: 0,
      print: { where: 'none', at: pegPoint(n - 1, n), spin: 0 },
      focus: 1,
    };
  }
  const page = Math.min(n - 1, shots);
  const k = clamp01(p * n - page);
  const peg = pegPoint(page, n);
  const base = { page, shots, focus: smooth(k / SHOT.aim) };
  const none = { where: 'none' as PrintWhere, at: slotPoint(0), spin: 0 };

  if (k < SHOT.aim) {
    return { ...base, step: 'aim', paw: PAW_REST, squeeze: 0, flash: 0, print: none };
  }
  if (k < SHOT.click) {
    const c = (k - SHOT.aim) / (SHOT.click - SHOT.aim);
    const squeeze = Math.sin(c * Math.PI);
    const flash = k < FLASH_AT ? 0 : 1 - (k - FLASH_AT) / (SHOT.click - FLASH_AT);
    return { ...base, step: 'click', paw: PAW_REST, squeeze, flash, print: none };
  }
  if (k < SHOT.eject) {
    const e = (k - SHOT.click) / (SHOT.eject - SHOT.click);
    return {
      ...base,
      step: 'eject',
      paw: PAW_REST,
      squeeze: 0,
      flash: 0,
      print: { where: 'slot', at: slotPoint(e), spin: 0 },
    };
  }
  const out = { where: 'slot' as PrintWhere, at: GRAB, spin: 0 };
  if (k < SHOT.grab) {
    const e = smooth((k - SHOT.eject) / (SHOT.grab - SHOT.eject));
    return {
      ...base,
      step: 'grab',
      paw: lerp3(PAW_REST, GRAB, e),
      squeeze: 0,
      flash: 0,
      print: out,
    };
  }
  if (k < SHOT.wind) {
    const e = smooth((k - SHOT.grab) / (SHOT.wind - SHOT.grab));
    const paw = lerp3(GRAB, WIND, e);
    return {
      ...base,
      step: 'wind',
      paw,
      squeeze: 0,
      flash: 0,
      print: { where: 'paw', at: paw, spin: -0.3 * e },
    };
  }
  if (k < SHOT.flick) {
    const e = smooth((k - SHOT.wind) / (SHOT.flick - SHOT.wind));
    const paw = lerp3(WIND, RELEASE, e);
    return {
      ...base,
      step: 'flick',
      paw,
      squeeze: 0,
      flash: 0,
      print: { where: 'paw', at: paw, spin: mix(-0.3, 0.2, e) },
    };
  }
  // The toss: the print sails up to its peg while the paw settles back.
  const e = (k - SHOT.flick) / (1 - SHOT.flick);
  const back = smooth(e / 0.6);
  const s = smooth(e);
  const at = {
    x: mix(RELEASE.x, peg.x, s),
    y: mix(RELEASE.y, peg.y, s) + Math.sin(s * Math.PI) * 18,
    z: mix(RELEASE.z, peg.z, s),
  };
  return {
    ...base,
    step: 'toss',
    paw: lerp3(RELEASE, PAW_REST, back),
    squeeze: 0,
    flash: 0,
    print: { where: 'fly', at, spin: 0.2 + Math.sin(s * Math.PI) * 1.4 * (1 - s) },
  };
}

/** The finale's beats at s seconds after the last print is pegged. */
export function cameraFinale(s: number) {
  const f = CAMERA_FINALE;
  return {
    /** Prints stop swinging and hang straight. */
    straighten: smooth(s / f.straighten),
    /** Blend into the cheer, and a little hop. */
    cheer: smooth((s - f.cheer) / 0.25),
    hop: Math.sin(clamp01((s - f.cheer) / 0.45) * Math.PI),
  };
}
