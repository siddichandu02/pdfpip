/*
 * The Organize scene's story in plain numbers (scene units, y down), shared
 * by the 3D layer and the tests. Pip deals at a card table whose felt top
 * leans toward the viewer: the user's pages lie face down in a messy spread
 * on the right, and a neat pile grows on the left. For each page, as real
 * progress gets there, Pip's right paw rakes it in with a croupier's rake,
 * the left paw picks it up, turns it over to show the page, and flicks it
 * spinning across the felt onto the pile. A card lands exactly when the flat
 * scene counts it (progress passes (i + 1) / count).
 *
 * Felt coordinates: x along the table (0 is its middle), z front to back on
 * the felt (+z toward the viewer), lift straight up off the felt. Points on
 * the felt become scene points through `onFelt`.
 */

/** The flat scene's size. */
export const CARDS_W = 300;
export const CARDS_H = 180;

/** The felt top: its middle in scene units, its size, and how far it leans toward the viewer (radians). */
export const FELT = { cx: 170, y: 138, w: 240, d: 32, tilt: 0.42 };
/** A card's size on the felt. */
export const CARD_3D = { w: 15, h: 20, t: 0.4 };
/** Where a paw pinches a card: this far from its middle, along its height. */
export const PINCH = CARD_3D.h / 2 - 2;

/** Pip in 3D: this many times its model size, standing behind the table. */
export const DEAL_SCALE = 1.6;
export const DEAL_PIP = { x: 176, y: 176, z: -27 };
/** Shoulder to paw at this size (model arm 13.5 units). */
export const ARM_REACH = 13.5 * DEAL_SCALE;

/** Where the rake drops each card for the left paw to pick up (felt coordinates). */
export const PICK = { x: -7, z: -4 };
/** Where the neat pile sits, and how much each card raises it. */
export const PILE = { x: -80, z: 0, step: 0.5 };
/** The placard that shows how many are on the pile, and the chip stack that counts with it. */
export const PLACARD = { x: -54, z: 9 };
export const CHIPS = { x: -102, z: 5, h: 1.3 };
/** Where the rake head waits between cards, and where it is laid down in the finale. */
export const RAKE_REST = { x: 14, z: -9, lift: 5 };
export const RAKE_PARK = { x: 40, z: -6, lift: 0.6 };
/**
 * The rake telescopes: from the paw on its handle to the middle of its head
 * it runs from RAKE_MIN to RAKE_MAX scene units.
 */
export const RAKE_MIN = 22;
export const RAKE_MAX = 70;

/** The messy spread: where each face-down card lies before it is raked in, and its twist. */
export const MESS: readonly { x: number; z: number; yaw: number }[] = [
  { x: 30, z: -5, yaw: -0.3 },
  { x: 54, z: 5, yaw: 0.25 },
  { x: 40, z: 9, yaw: 0.55 },
  { x: 72, z: -4, yaw: -0.15 },
  { x: 88, z: 6, yaw: 0.35 },
  { x: 62, z: 10, yaw: -0.4 },
  { x: 80, z: -9, yaw: 0.2 },
  { x: 46, z: -8, yaw: 0.6 },
];
export const MAX_CARDS = MESS.length;
const FIRST = { x: 30, z: -5, yaw: -0.3 };

/**
 * The left paw's stops (scene units): showing the card under Pip's chin, the
 * wind-up across the body and the release, from where the card flies.
 */
export const SHOW = { x: 168, y: 116, z: -12 };
export const WIND = { x: 180, y: 119, z: -14 };
export const RELEASE = { x: 154, y: 121, z: -8 };

/** How high the flicked card arcs over the felt, and how many turns it spins. */
const ARC = 22;
const SPINS = 1.5;

/** The trip's steps, as shares of it. */
const STEP = { pull: 0.15, pick: 0.35, lift: 0.45, show: 0.52, wind: 0.64, fly: 0.7 };

/** The finale's beats, seconds after the last card lands (the story keeps about 1.2 s for it). */
export const DEAL_FINALE = { park: 0.3, square: 0.3, band: 0.6, cheer: 1.15 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many cards the story deals: the flat scene's count, kept within the spread. */
export const dealCount = (cards = 6) =>
  Math.max(1, Math.min(MAX_CARDS, Number.isFinite(cards) ? Math.round(cards) : 6));

/** How many cards are on the pile at progress p (the same count the flat scene shows). */
export const landedAt = (p: number, n: number) => Math.min(n, Math.floor(safe(p) * n + 1e-9));

/** Card i lands when progress reaches this. */
export const markOf = (i: number, n: number) => (i + 1) / n;
/** Each card's trip takes this share of progress, ending as it lands. */
export const tripShare = (n: number) => 0.92 / n;

export type DealStep =
  'wait' | 'rake' | 'pull' | 'pick' | 'lift' | 'show' | 'wind' | 'fly' | 'pile';

/** Where card i is on its trip at progress p: the step and how far through it (0..1). */
export function dealAt(
  p: number,
  i: number,
  n: number,
): { step: DealStep; k: number; all: number } {
  const mark = markOf(i, n);
  const share = tripShare(n);
  const all = (safe(p) - (mark - share)) / share;
  if (safe(p) >= mark - 1e-9) return { step: 'pile', k: 1, all: 1 };
  if (all < 0) return { step: 'wait', k: 0, all: 0 };
  const span = (a: number, b: number) => clamp01((all - a) / (b - a));
  if (all < STEP.pull) return { step: 'rake', k: span(0, STEP.pull), all };
  if (all < STEP.pick) return { step: 'pull', k: span(STEP.pull, STEP.pick), all };
  if (all < STEP.lift) return { step: 'pick', k: span(STEP.pick, STEP.lift), all };
  if (all < STEP.show) return { step: 'lift', k: span(STEP.lift, STEP.show), all };
  if (all < STEP.wind) return { step: 'show', k: span(STEP.show, STEP.wind), all };
  if (all < STEP.fly) return { step: 'wind', k: span(STEP.wind, STEP.fly), all };
  return { step: 'fly', k: span(STEP.fly, 1), all };
}

/** The card on its way at progress p, if any. */
export function activeDeal(p: number, n: number) {
  for (let i = 0; i < n; i++) {
    const d = dealAt(p, i, n);
    if (d.step !== 'wait' && d.step !== 'pile') return { i, ...d };
  }
  return null;
}

/** A point on the felt (felt coordinates) as a scene point. */
export function onFelt(x: number, z: number, lift = 0) {
  const s = Math.sin(FELT.tilt);
  const c = Math.cos(FELT.tilt);
  return { x: FELT.cx + x, y: FELT.y - lift * c + z * s, z: lift * s + z * c };
}

/** A scene point as felt coordinates (the inverse of onFelt). */
export function toFelt(x: number, y: number, z: number) {
  const s = Math.sin(FELT.tilt);
  const c = Math.cos(FELT.tilt);
  const up = FELT.y - y;
  return { x: x - FELT.cx, z: z * c - up * s, lift: up * c + z * s };
}

/** Where card i's top sits on the pile once it lands, with a slight twist till the finale squares it. */
export function pileSpot(i: number) {
  return { x: PILE.x + (i % 2 ? 0.8 : -0.8), z: PILE.z, lift: CARD_3D.t + i * PILE.step };
}
export const pileTwist = (i: number) => (i % 2 ? 0.07 : -0.06) * (1 + (i % 3) * 0.3);

/** Where the rake's head pushes from, just past the card's far side. */
const behind = (x: number, z: number) => ({
  x: x + CARD_3D.w / 2 + 1.5,
  z: z + 2,
});

/**
 * Where the rake's head goes at progress p (felt coordinates): out over the
 * spread to the far side of the next card, then dragging it in to the pick
 * spot, then back to rest while the left paw takes the card.
 */
export function rakeAt(p: number, n: number) {
  const a = activeDeal(p, n);
  const rest = RAKE_REST;
  if (!a) return { ...rest };
  const m = MESS[a.i] ?? FIRST;
  const start = behind(m.x, m.z);
  const end = behind(PICK.x, PICK.z);
  if (a.step === 'rake') {
    const k = smooth(a.k);
    return {
      x: lerp(rest.x, start.x, k),
      z: lerp(rest.z, start.z, k),
      lift: lerp(rest.lift, 0.8, k) + Math.sin(k * Math.PI) * 9,
    };
  }
  if (a.step === 'pull') {
    const k = smooth(a.k);
    return { x: lerp(start.x, end.x, k), z: lerp(start.z, end.z, k), lift: 0.8 };
  }
  if (a.step === 'pick' || a.step === 'lift') {
    const k = smooth(((a.step === 'pick' ? 0 : 1) + a.k) / 2);
    return {
      x: lerp(end.x, rest.x, k),
      z: lerp(end.z, rest.z, k),
      lift: lerp(0.8, rest.lift, k) + Math.sin(k * Math.PI) * 3,
    };
  }
  return { ...rest };
}

/** How long the rake is drawn out to reach a target `dist` from the shoulder. */
export const rakeLength = (dist: number) =>
  Math.min(RAKE_MAX, Math.max(RAKE_MIN, Number.isFinite(dist) ? dist : RAKE_MIN));

/** Where card i lies while it is still in the spread or being raked (felt coordinates). */
export function messCard(p: number, i: number, n: number) {
  const m = MESS[i] ?? FIRST;
  const d = dealAt(p, i, n);
  const lift = CARD_3D.t / 2 + 0.05 + (n - i) * 0.12;
  if (d.step !== 'pull') return { x: m.x, z: m.z, lift, yaw: m.yaw };
  const k = smooth(d.k);
  return {
    x: lerp(m.x, PICK.x, k),
    z: lerp(m.z, PICK.z, k),
    lift: CARD_3D.t / 2 + 0.6,
    yaw: lerp(m.yaw, 0, k),
  };
}

/**
 * The left paw's target at progress p (scene units): resting by the pick
 * spot, down onto the card, up to show it, the wind-up and the flick.
 */
export function pawAt(p: number, n: number) {
  const a = activeDeal(p, n);
  // The paw comes down on the card's near edge, where it pinches it.
  const pick = onFelt(PICK.x, PICK.z - PINCH, CARD_3D.t / 2 + 0.8);
  const hover = onFelt(PICK.x - 4, PICK.z - PINCH, 9);
  if (!a) return hover;
  const mix = (from: typeof pick, to: typeof pick, k: number) => ({
    x: lerp(from.x, to.x, k),
    y: lerp(from.y, to.y, k),
    z: lerp(from.z, to.z, k),
  });
  if (a.step === 'rake' || a.step === 'pull') return hover;
  if (a.step === 'pick') return mix(hover, pick, smooth(a.k / 0.8));
  if (a.step === 'lift') return mix(pick, SHOW, smooth(a.k));
  if (a.step === 'show') return SHOW;
  if (a.step === 'wind') {
    // Back across the body, then a quick snap out toward the pile.
    const k = a.k;
    return k < 0.55
      ? mix(SHOW, WIND, smooth(k / 0.55))
      : mix(WIND, RELEASE, smooth((k - 0.55) / 0.45));
  }
  // Follow through toward the pile, then drift back to hover.
  return mix(RELEASE, hover, smooth((a.k - 0.2) / 0.8));
}

/**
 * A card's tilt about its width: PI/2 lies face down, 0 stands up facing the
 * viewer, -PI/2 lies face up. `over` runs 0 (face down) to 1 (face up).
 */
export const tiltOf = (over: number) => Math.PI / 2 - over * Math.PI;

/**
 * Where a card held in a paw at `paw` (scene units) sits, in felt
 * coordinates: the paw pinches its near edge and the card reaches out from it.
 */
export function heldCard(paw: { x: number; y: number; z: number }, over: number) {
  const at = toFelt(paw.x, paw.y, paw.z);
  const tilt = tiltOf(over);
  return {
    x: at.x,
    z: at.z + Math.sin(tilt) * PINCH,
    lift: at.lift + Math.cos(tilt) * PINCH,
    tilt,
  };
}

/** How far card i is turned over, 0 face down to 1 face up, and how upright it is held. */
export function flipAt(p: number, i: number, n: number) {
  const d = dealAt(p, i, n);
  if (d.step === 'pile') return { over: 1, upright: 0 };
  if (d.step === 'lift') return { over: 0.5 * smooth(d.k), upright: smooth(d.k) };
  if (d.step === 'show') return { over: 0.5, upright: 1 };
  if (d.step === 'wind') return { over: 0.5 + 0.5 * smooth(d.k), upright: 1 - smooth(d.k) };
  if (d.step === 'fly') return { over: 1, upright: 0 };
  return { over: 0, upright: 0 };
}

/**
 * Card i in flight at share k (0 at the release, 1 landed): an arc over the
 * felt from the release point to its spot on the pile, spinning flat and
 * sliding the last bit along the felt. Felt coordinates.
 */
export function flightAt(k: number, i: number) {
  const from = heldCard(RELEASE, 1);
  const to = pileSpot(i);
  const air = 0.82;
  const along = k < air ? 0.9 * smooth(k / air) : 0.9 + 0.1 * smooth((k - air) / (1 - air));
  const hop = k < air ? Math.sin((k / air) * Math.PI) * ARC : 0;
  const spin = (1 - (1 - smooth(k)) ** 2) * SPINS * Math.PI * 2;
  return {
    x: lerp(from.x, to.x, along),
    z: lerp(from.z, to.z, along),
    lift: lerp(from.lift, to.lift, Math.min(1, along / 0.9)) + hop,
    yaw: spin + pileTwist(i) * smooth(k),
    landed: k >= air,
  };
}

/** The finale's beats at s seconds after the last card lands. */
export function dealFinale(s: number) {
  const f = DEAL_FINALE;
  return {
    /** The rake is laid down on the felt. */
    park: smooth(s / f.park),
    /** The pile's cards straighten up. */
    square: smooth((s - 0.1) / (f.square - 0.1)),
    /** A paper band wraps round the pile. */
    band: smooth((s - f.square) / (f.band - f.square)),
    /** Both arms up, with a hop. */
    cheer: smooth((s - 0.8) / (f.cheer - 0.8)),
    hop: Math.sin(clamp01((s - 0.8) / 0.45) * Math.PI),
  };
}
