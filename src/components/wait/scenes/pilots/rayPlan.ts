/*
 * The Favicon maker scene's story in plain numbers (scene units, y down),
 * shared by the flat scene, the 3D layer and the tests: the icon sizes the
 * ray shrinks the picture to, how many zaps have landed at a given progress,
 * where the picture, the rack of copies and the browser tab are, and (for the
 * 3D version) what the ray gun is doing between zaps.
 */

/** The flat scene's size, and its floor. */
export const RAY_W = 300;
export const RAY_H = 180;
export const FLOOR_Y = 168;

/** Each size the ray shrinks it to, with the icon it stands for. */
export const RAY_SIZES = [
  { side: 50, label: '512' },
  { side: 40, label: '192' },
  { side: 32, label: '180' },
  { side: 22, label: '48' },
  { side: 15, label: '32' },
  { side: 10, label: '16' },
] as const;

/** Progress of the first zap, and how much progress each zap after it takes. */
export const FIRST_ZAP = 0.1;
export const ZAP_STEP = 0.14;

/** How many zaps have landed at `p`. */
export function zapsAt(p: number) {
  if (p >= 1) return RAY_SIZES.length;
  if (!(p >= FIRST_ZAP)) return 0;
  return Math.min(RAY_SIZES.length, Math.floor((p - FIRST_ZAP) / ZAP_STEP) + 1);
}

/** The scene's act at progress p. */
export const rayAct = (p: number) =>
  p >= 1 ? ('finale' as const) : zapsAt(p) === 0 ? ('intro' as const) : ('action' as const);

/** The tip of the ray gun in the flat Pip's paw. */
export const MUZZLE = { x: 166, y: 92 };
/** The picture on its stand, by its middle. */
export const PIC = { x: 210, y: 86 };
/** Side of the picture before the first zap. */
export const START = 62;
/** Side of the picture once `zaps` zaps have landed. */
export const sideAfter = (zaps: number) =>
  zaps <= 0 ? START : (RAY_SIZES[Math.min(zaps, RAY_SIZES.length) - 1]?.side ?? START);

/** The rack of little shelves where a copy of each size goes, big at the top. */
export const SHELF = { x: 274, top: 46, gap: 7 };
export const SHELF_SCALE = 0.5;
/** Where the last, tiniest icon lands in the finale: the browser tab. */
export const TAB = { x: 178, y: 10, w: 84, h: 16 };
export const FAV = { x: TAB.x + 10, y: TAB.y + TAB.h / 2 };

/** Bottom of each copy on the flat rack. */
export const SHELF_Y: readonly number[] = RAY_SIZES.reduce<number[]>((out, size, i) => {
  const above = out[i - 1] ?? SHELF.top - SHELF.gap;
  out.push(above + SHELF.gap + size.side * SHELF_SCALE);
  return out;
}, []);

/*
 * The 3D version. Pip, goggles up on its brow, stands at the left with a
 * paper ray gun in both paws; the picture stands on a lab pedestal in the
 * middle, with a size gauge behind it, and the copies go to a rack of shelves
 * at the right. Between zaps the gun charges (its coils light one by one and
 * energy spirals into the muzzle), then it fires: the beam reaches the
 * picture exactly when the flat scene counts the zap, the picture squashes
 * down to its next size and a copy of that size hops off onto the rack.
 */

/** Pip's spot on the floor (x, z), its size, and how far it turns toward the picture. */
export const RAY_PIP = { x: 92, z: 16 };
export const RAY_SCALE = 1.6;
export const RAY_TURN = 0.95;

/** The 3D picture: its middle across, the pedestal top it stands on, depth, and the side at the start. */
export const PIC_3D = { x: 200, base: 118, z: 0, side: 56 };
/** Side of the 3D picture once `zaps` zaps have landed. */
export const side3d = (zaps: number) => (sideAfter(zaps) / START) * PIC_3D.side;
/** Where the 3D muzzle is held while aiming (scene units). */
export const MUZZLE_3D = { x: 140, y: 96, z: 22 };

/** The 3D rack: middle across, top shelf, gap, scale of the copies, depth. */
export const RACK_3D = { x: 272, top: 40, gap: 6.4, scale: 0.42, z: -6 };
/** Bottom of each copy on the 3D rack. */
export const RACK_Y: readonly number[] = RAY_SIZES.reduce<number[]>((out, size, i) => {
  const above = out[i - 1] ?? RACK_3D.top - RACK_3D.gap;
  out.push(above + RACK_3D.gap + (size.side / START) * PIC_3D.side * RACK_3D.scale);
  return out;
}, []);
/** Side of copy i on the 3D rack. */
export const copySide = (i: number) =>
  ((RAY_SIZES[i]?.side ?? 10) / START) * PIC_3D.side * RACK_3D.scale;

/** The 3D browser window along the top, its tab, and the icon spot in the tab. */
export const TAB_3D = { x: 150, y: 4, w: 146, h: 24, z: -30 };
export const FAV_3D = { x: 176, y: 14, z: -28 };
/** Side of the icon once it sits in the tab. */
export const FAV_SIDE = 7;

/** Within one zap's share of progress: settle after the last hit, charge, then fire. */
export const SETTLE_TO = 0.22;
export const FIRE_FROM = 0.78;
/** The intro holds the gun low before the first charge starts. */
const INTRO_TO = 0.45;

export type ZapStep = 'intro' | 'settle' | 'charge' | 'fire' | 'wait' | 'finale';

/**
 * What the gun is doing at progress p: the step, which zap it is working
 * toward (0-based; for 'settle', the one that just landed) and how far
 * through the step (0 to 1). 'fire' ends exactly when zapsAt counts the zap.
 */
export function zapTrip(p: number): { step: ZapStep; zap: number; k: number } {
  const q = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  const n = RAY_SIZES.length;
  if (q >= 1) return { step: 'finale', zap: n - 1, k: 0 };
  const landed = zapsAt(q);
  if (landed >= n) {
    const end = FIRST_ZAP + (n - 1) * ZAP_STEP;
    const w = (q - end) / ZAP_STEP;
    if (w < SETTLE_TO) return { step: 'settle', zap: n - 1, k: w / SETTLE_TO };
    return {
      step: 'wait',
      zap: n - 1,
      k: (q - end - SETTLE_TO * ZAP_STEP) / (1 - end - SETTLE_TO * ZAP_STEP),
    };
  }
  // How far into the next zap's share: the first share runs from the start to FIRST_ZAP.
  const w = landed === 0 ? q / FIRST_ZAP : (q - FIRST_ZAP) / ZAP_STEP + 1 - landed;
  if (landed === 0 && w < INTRO_TO) return { step: 'intro', zap: 0, k: Math.max(0, w) / INTRO_TO };
  if (landed > 0 && w < SETTLE_TO) return { step: 'settle', zap: landed - 1, k: w / SETTLE_TO };
  const from = landed === 0 ? INTRO_TO : SETTLE_TO;
  if (w < FIRE_FROM) return { step: 'charge', zap: landed, k: (w - from) / (FIRE_FROM - from) };
  return { step: 'fire', zap: landed, k: (w - FIRE_FROM) / (1 - FIRE_FROM) };
}

const ease = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/** How charged the gun is, 0 to 1: builds while charging, held while firing, gone once it lands. */
export function chargeAt(trip: { step: ZapStep; k: number }) {
  if (trip.step === 'charge') return trip.k;
  if (trip.step === 'fire') return 1 - trip.k * 0.3;
  return 0;
}

/** How far the beam has reached from the muzzle to the picture, 0 to 1 (it lands at 1). */
export const beamAt = (trip: { step: ZapStep; k: number }) =>
  trip.step === 'fire' ? ease(Math.min(1, trip.k / 0.55)) : 0;

/** How far the gun is raised from the low ready hold to the aim, 0 to 1. */
export function raisedAt(trip: { step: ZapStep; k: number }) {
  if (trip.step === 'intro') return ease((trip.k - 0.2) / 0.8);
  if (trip.step === 'wait') return 1 - ease(trip.k / 0.5);
  if (trip.step === 'finale') return 0;
  return 1;
}

/** The kick of the gun just after a zap lands: a sharp push back that eases off. */
export const kickAt = (trip: { step: ZapStep; k: number }) =>
  trip.step === 'settle' ? Math.sin(Math.min(1, trip.k * 1.6) * Math.PI) * (1 - trip.k) : 0;

/**
 * The picture's squash after a zap, s seconds since it landed: wide and flat
 * first, then a few springy wobbles back to square. Returns x and y scale.
 */
export function squashAt(s: number) {
  if (s < 0 || s > 0.9) return { x: 1, y: 1 };
  const w = Math.exp(-s * 6) * Math.cos(s * 22);
  return { x: 1 + w * 0.28, y: 1 - w * 0.24 };
}

/** Seconds a copy takes to hop from the pedestal onto its shelf. */
export const HOP = 0.7;

/** A point on a hop from `from` to `to`, e from 0 to 1, with a lift on the way. */
export function hopArc(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  e: number,
  lift: number,
) {
  return {
    x: from.x + (to.x - from.x) * e,
    y: from.y + (to.y - from.y) * e + 4 * lift * e * (1 - e),
    z: from.z + (to.z - from.z) * e,
  };
}

/** The finale's beats, s seconds in: the icon flies to the tab, the title fills, Pip cheers, then blows on the muzzle. */
export function rayFinale(s: number) {
  const t = Math.max(0, s);
  return {
    fly: ease(t / 0.9),
    title: ease((t - 0.85) / 0.45),
    cheer: ease((t - 0.7) / 0.4),
    blow: ease((t - 1.3) / 0.3) * (1 - ease((t - 2.4) / 0.4)),
    hop: t > 0.95 && t < 1.45 ? Math.sin(((t - 0.95) / 0.5) * Math.PI) : 0,
  };
}
