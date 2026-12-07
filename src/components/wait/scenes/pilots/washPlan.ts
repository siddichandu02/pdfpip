/*
 * The Convert scene's story in plain numbers (scene units, y down), shared
 * by the flat washing machine, the 3D layer and the tests: where the machine,
 * its door and the washing line are, what Pip is doing at a given progress
 * (tossing the photo in, catching the door and pulling it shut, holding it
 * shut through the wash), how far the water and the new colours have got,
 * and the finale's beats (drain, door pulled open, photo flies onto the line,
 * a peg thrown after it, cheer).
 */

/** The flat scene's size and its floor. */
export const WASH_W = 300;
export const WASH_H = 180;
export const FLOOR_Y = 162;

/** Front-loading machine. */
export const BOX = { x: 112, y: 70, w: 86, h: 90 };
export const PANEL_H = 17;
export const DOOR = { cx: BOX.x + BOX.w / 2, cy: 124, r: 27, glass: 20 };
/** The door swings open on a hinge on the right; the handle is on the left. */
export const HINGE_X = DOOR.cx + DOOR.r + 2;
/** The handle's middle, on the door's left edge. */
export const HANDLE_X = DOOR.cx - DOOR.glass - 5;
/** Progress lights round the door. */
export const LIGHTS = 12;
/** Washing line on two posts, right of the machine. */
export const LINE = { x1: 214, x2: 288, y: 52, sag: 7 };
export const PEG_X = (LINE.x1 + LINE.x2) / 2;
/** Where the clean photo hangs, relative to the door's centre. */
export const HANG = { dx: PEG_X - DOOR.cx, dy: LINE.y + LINE.sag - 2 - DOOR.cy };
export const PHOTO = { w: 24, h: 18 };
/** Helper sitting on the lid, riding the spin. */
export const HELPER = { x: BOX.x + BOX.w - 18, y: BOX.y - 19 };

/** The machine in 3D: its front face sits this far toward the viewer, and it is this deep. */
export const FRONT = 6;
export const DEPTH = 60;
/** Pip in 3D: this many times its model size, on the floor left of the door, turned toward it. */
export const WASH_SCALE = 1.5;
export const WASH_X = 106;
export const WASH_Z = 22;
export const WASH_TURN = 0.75;
/** How far open the door stands while the photo goes in (radians): wide, so the toss shows. */
export const DOOR_AJAR = 1.4;
/** The door swings back on its own to here, where Pip's paw can catch the handle. */
export const DOOR_CATCH = 0.5;
/** Where Pip lets go of the door in the finale, and how far it swings on by itself. */
export const DOOR_PULLED = 0.42;
export const DOOR_OPEN = 1.85;
/** One turn of the drum, in seconds (as in the flat scene). */
export const DRUM_TURN = 1.6;
/** The machine's shimmy while it spins: one shake, in seconds, and how far. */
export const SHAKE = { period: 0.32, x: 0.9 };

/** Where Pip steps to so its short arms reach the handle of the open door (x, z). */
export const NEAR = { x: WASH_X + 10, z: WASH_Z + 14 };
/** Share of the shut act before Pip has the handle: it steps over while the door swings back. */
export const REACHED = 0.6;

/** The intro's share of the progress: toss the photo in, then catch the door and pull it shut. */
export const INTRO = { toss: 0.12, shut: 0.24 };

/** Finale beats, seconds after the wash ends (the story keeps about 1.2 s for them). */
export const WASH_FINALE = {
  drain: 0.25,
  pull: [0.05, 0.35],
  fly: [0.3, 0.85],
  throw: [0.5, 0.85],
  peg: [0.69, 1.05],
  cheer: [1.0, 1.25],
} as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const span = (s: number, [a, b]: readonly [number, number]) => clamp01((s - a) / (b - a));

/** Progress made safe: anything outside 0..1 or not a number is pulled in. */
export const safe = (p: number) => (Number.isFinite(p) ? clamp01(p) : 0);

/** How many lights round the door are on at progress p. */
export const litAt = (p: number) => Math.round(safe(p) * LIGHTS);

export type WashAct = 'toss' | 'shut' | 'wash' | 'finale';

/** What Pip is doing at progress p, and how far through it (0 to 1). */
export function washAct(p: number): { act: WashAct; k: number } {
  const v = safe(p);
  if (v >= 1) return { act: 'finale', k: 1 };
  if (v < INTRO.toss) return { act: 'toss', k: v / INTRO.toss };
  if (v < INTRO.shut) return { act: 'shut', k: (v - INTRO.toss) / (INTRO.shut - INTRO.toss) };
  return { act: 'wash', k: (v - INTRO.shut) / (1 - INTRO.shut) };
}

/** The door's swing (radians, 0 = shut) at progress p, and s seconds into the finale. */
export function doorAngle(p: number, s = 0) {
  const { act, k } = washAct(p);
  if (act === 'toss') return DOOR_AJAR;
  if (act === 'shut') {
    // It hangs open a moment, swings back by itself (easing in, like a heavy door), then Pip pushes it home.
    if (k < REACHED) {
      const swing = clamp01((k - 0.2) / (REACHED - 0.2)) ** 2;
      return DOOR_AJAR + (DOOR_CATCH - DOOR_AJAR) * swing;
    }
    return DOOR_CATCH * (1 - smooth((k - REACHED) / (1 - REACHED)));
  }
  if (act === 'wash') return 0;
  const f = washFinale(s);
  // Pulled open by the handle, then it swings on by itself with a little bounce.
  const free = clamp01((s - WASH_FINALE.pull[1]) / 0.35);
  const bounce = Math.sin(free * Math.PI * 1.5) * (1 - free) * 0.18;
  return DOOR_PULLED * f.pull + (DOOR_OPEN - DOOR_PULLED) * smooth(free) + bounce;
}

/**
 * Where Pip stands (x, z) at progress p and s seconds into the finale. It
 * walks with the door: out to the open door's handle, back as it pulls the
 * door shut, out again as it pulls it open, then a step back to cheer.
 */
export function pipSpot(p: number, s = 0) {
  const { act, k } = washAct(p);
  const along = (w: number) => ({
    x: WASH_X + (NEAR.x - WASH_X) * w,
    z: WASH_Z + (NEAR.z - WASH_Z) * w,
  });
  if (act === 'toss' || act === 'wash') return along(0);
  if (act === 'shut') {
    if (k < REACHED) return along(smooth(k / REACHED));
    return along(doorAngle(p) / DOOR_CATCH);
  }
  if (s < WASH_FINALE.pull[1]) return along(doorAngle(p, s) / DOOR_CATCH);
  const back = along(0);
  return { x: back.x - 6, z: back.z };
}

/** How full the drum is, 0 to 1: it fills as the wash starts and drains in the finale. */
export function waterAt(p: number, s = 0) {
  const { act, k } = washAct(p);
  if (act === 'toss' || act === 'shut') return 0;
  if (act === 'wash') return smooth(k / 0.12);
  return 1 - smooth(s / WASH_FINALE.drain);
}

/** How far the suds have turned from soapy blue to the tool colour (as the flat scene's mix). */
export const tintAt = (p: number) => 0.25 + 0.55 * safe(p);

/** How far the photo has taken on its new colours, 0 to 1. */
export const recolourAt = (p: number) => {
  const { act, k } = washAct(p);
  if (act === 'finale') return 1;
  return act === 'wash' ? smooth((k - 0.1) / 0.8) : 0;
};

/** The drum's turn (radians) at t seconds; it stops once the wash is over. */
export const drumAngle = (t: number) => (t / DRUM_TURN) * Math.PI * 2;

/** The machine's sideways shimmy at t seconds while it spins. */
export const shakeAt = (t: number, spinning: boolean) =>
  spinning ? Math.sin((t / SHAKE.period) * Math.PI * 2) * SHAKE.x : 0;

/**
 * Where the tumbling photo is in the drum, relative to its middle (y down):
 * carried up by the paddles, then dropping back, never leaving the glass.
 */
export function tumbleAt(t: number) {
  const a = drumAngle(t);
  const r = 8 + Math.sin(a * 0.5) * 3;
  return {
    x: Math.cos(a * 0.85 + 1) * r,
    y: Math.abs(Math.sin(a * 0.85 + 1)) * r * 0.9 - 2,
    turn: a * 1.3,
  };
}

/** The surface of the water in the drum (y down, from the drum's middle) at x across it. */
export function surfaceAt(x: number, level: number, t: number, spinning: boolean) {
  // Full water sits a little below the middle; empty water sits on the drum's floor.
  const base = DOOR.glass - level * (DOOR.glass + 3);
  const tilt = spinning ? -0.22 * level : 0;
  const slosh = spinning
    ? Math.sin(t * 4.2 + x * 0.35) * 1.4 + Math.sin(t * 7.1 - x * 0.6) * 0.6
    : 0;
  return base + x * tilt + slosh * level;
}

/** The finale's beats at s seconds after the wash ends. */
export function washFinale(s: number) {
  const f = WASH_FINALE;
  return {
    /** Pip's paw on the handle pulling the door partway open, 0 to 1. */
    pull: smooth(span(s, f.pull)),
    holding: s < f.pull[1],
    /** The clean photo's flight from the drum to the line, 0 to 1. */
    fly: span(s, f.fly),
    landed: s >= f.fly[1],
    /** The line bounces once the photo lands, fading out. */
    bounce: s >= f.fly[1] ? Math.sin((s - f.fly[1]) * 18) * Math.exp(-(s - f.fly[1]) * 5) : 0,
    /** Pip's throw of the peg, and the peg's own flight onto the photo. */
    throw: span(s, f.throw),
    peg: span(s, f.peg),
    clipped: s >= f.peg[1],
    /** Cheering with both paws, plus a hop. */
    cheer: smooth(span(s, f.cheer)),
    hop: Math.sin(clamp01((s - f.cheer[0]) / 0.45) * Math.PI),
  };
}

/**
 * The photo's flight out of the door onto the line (k from 0 to 1), relative
 * to the door's middle: a high arc with a full turn, growing as it comes out,
 * like the flat scene's keyframes.
 */
export function flightAt(k: number) {
  const e = 1 - (1 - clamp01(k)) ** 2;
  const lift = Math.sin(e * Math.PI) * 34;
  return {
    x: HANG.dx * e,
    y: HANG.dy * e - lift,
    turn: -0.52 + e * (Math.PI * 2 + 0.52),
    scale: 0.6 + 0.4 * e + Math.sin(e * Math.PI) * 0.15,
  };
}

/** The line's dip in the middle (y down), with the bounce after the photo lands. */
export const lineDip = (bounce: number) => LINE.sag + bounce * 3;
