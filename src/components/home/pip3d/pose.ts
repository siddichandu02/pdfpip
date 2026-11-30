import type { IdleScene, Mood, Reaction } from '../heroPip';

/** Every angle and offset of Pip's body for one frame. Radians and model units. */
export interface Pose {
  /** The whole fox off the ground (hops). */
  lift: number;
  /** Body lowered with legs forward (sitting). */
  sit: number;
  squash: number;
  yaw: number;
  spin: number;
  leanZ: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  /** Positive folds the ear outward and down; negative perks it up. */
  earL: number;
  earR: number;
  earTip: number;
  armLz: number;
  armLx: number;
  armRz: number;
  armRx: number;
  legLx: number;
  legRx: number;
  legRz: number;
  tail: number;
  /** 1 open, near 0 shut. */
  eyes: number;
}

export const restPose = (): Pose => ({
  lift: 0,
  sit: 0,
  squash: 1,
  yaw: -0.22,
  spin: 0,
  leanZ: 0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  earL: 0,
  earR: 0,
  earTip: 0,
  armLz: -0.16,
  armLx: -0.12,
  armRz: 0.16,
  armRx: -0.12,
  legLx: 0,
  legRx: 0,
  legRz: 0,
  tail: 0,
  eyes: 1,
});

/** Joints that ease toward their target; the rest (spins, hops) are set exactly. */
export const SMOOTHED: (keyof Pose)[] = [
  'sit',
  'yaw',
  'leanZ',
  'headYaw',
  'headPitch',
  'headRoll',
  'earL',
  'earR',
  'earTip',
  'armLz',
  'armLx',
  'armRz',
  'armRx',
  'legLx',
  'legRx',
  'legRz',
];

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Progress through [a, b], held at 0 before and 1 after. */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const easeOut = (v: number) => 1 - (1 - v) ** 3;
export const easeInOut = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
/** 0 → 1 → 0 across [a, b]. */
export const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b));

/** Where a held thing sits in front of the chest with both arms forward. */
export const HANDS = { x: 0, y: 27, z: 15 };
/** Both arms forward, as if holding something at HANDS. */
export function holdPose(p: Pose, spread = 0.3) {
  p.armLx = -1.25;
  p.armRx = -1.25;
  p.armLz = spread;
  p.armRz = -spread;
}

/** A quick blink every few seconds, from the clock alone. */
export const blinking = (t: number) => t % 3.7 < 0.12 || (t + 1.3) % 9.1 < 0.1;

export interface Look {
  yaw: number;
  pitch: number;
}

/**
 * The body pose for a mood. Props are placed separately (see stage.ts) from
 * the same clock, so a thrown plane leaves the paw at the moment the arm snaps.
 * `t` is seconds since the mood, game or reaction began; `clock` runs forever.
 */
export function poseFor(
  mood: Mood,
  scene: IdleScene,
  reaction: Reaction | null,
  t: number,
  clock: number,
  look: Look,
  still: boolean,
): Pose {
  const p = restPose();
  const follow = (k: number) => {
    p.headYaw = look.yaw * k;
    p.headPitch = look.pitch * k;
  };
  if (!blinking(clock)) p.eyes = 1;
  else p.eyes = 0.1;

  if (still) {
    // A calm sitting pose; Pip only turns its head and holds what it is given.
    follow(0.5);
    if (mood === 'drag' || mood === 'caught') holdPose(p);
    if (mood === 'hover') {
      p.earL = -0.12;
      p.earR = -0.12;
    }
    if (mood === 'react') {
      p.earL = 0.25 * Math.sin(t * 9) * (1 - seg(t, 0, 1));
      p.earR = -p.earL;
    }
    p.eyes = 1;
    return p;
  }

  p.tail = 0.12 * Math.sin(clock * 1.8);

  switch (mood) {
    case 'hover': {
      follow(1);
      p.earL = -0.18;
      p.earR = -0.18;
      p.earTip = 0.15;
      p.leanZ = -look.yaw * 0.12;
      p.armLz = -0.34;
      p.armRz = 0.34;
      p.lift = 1.2 * Math.abs(Math.sin(clock * 3.2)) * (1 - seg(t, 0.6, 1.4));
      p.tail = 0.28 * Math.sin(clock * 9);
      return p;
    }
    case 'drag': {
      follow(0.7);
      holdPose(p, 0.2);
      p.yaw = -0.45;
      p.earL = -0.22;
      p.earR = -0.22;
      p.earTip = 0.2;
      p.lift = 3 * Math.abs(Math.sin(clock * 7));
      p.squash = 1 + 0.04 * Math.sin(clock * 14);
      p.tail = 0.4 * Math.sin(clock * 16);
      p.eyes = 1;
      return p;
    }
    case 'caught': {
      holdPose(p);
      // The file drops into the paws: a little squash as it lands.
      p.squash = 1 - 0.08 * bump(t, 0.35, 0.6);
      const c = (t - 0.8) % 3.2;
      if (t > 0.8 && c > 1.4 && c < 2.9) {
        // Point at the suggested tools with the free paw.
        const k = easeOut(seg(c, 1.4, 1.7)) * (1 - seg(c, 2.6, 2.9));
        p.armLz = 0.3 + (-1.55 - 0.3) * k;
        p.armLx = -1.25 + 0.95 * k;
        p.headYaw = -0.55 * k + look.yaw * 0.3 * (1 - k);
        p.headPitch = 0.1 * k;
        p.yaw = -0.22 - 0.2 * k;
        p.earL = -0.15 * k;
        p.earR = -0.15 * k;
      } else {
        follow(0.6);
      }
      p.tail = 0.22 * Math.sin(clock * 6);
      return p;
    }
    case 'react':
      reactPose(p, reaction ?? 'hop', t);
      return p;
    case 'idle':
      idlePose(p, scene, t, clock, look);
      return p;
  }
}

function reactPose(p: Pose, reaction: Reaction, t: number) {
  p.eyes = 1;
  p.earL = -0.2;
  p.earR = -0.2;
  if (reaction === 'spin') {
    p.spin = Math.PI * 2 * easeInOut(seg(t, 0, 0.9));
    p.lift = 7 * bump(t, 0, 0.9);
    p.armLz = -1.2;
    p.armRz = 1.2;
    p.tail = 0.5 * Math.sin(t * 20);
  } else if (reaction === 'hop') {
    // Crouch, spring up with arms high, land with a squash.
    const up = bump(t, 0.15, 0.7);
    p.lift = 15 * up;
    p.squash =
      t < 0.15 ? 1 - 0.14 * seg(t, 0, 0.15) : t < 0.7 ? 1 + 0.1 * up : 1 - 0.1 * bump(t, 0.7, 0.9);
    p.armLz = -0.2 - 2.4 * up;
    p.armRz = 0.2 + 2.4 * up;
    p.legLx = -0.4 * up;
    p.legRx = 0.3 * up;
    p.tail = 0.6 * up;
  } else {
    // Confetti: both paws thrown up as the paper bursts out.
    const k = easeOut(seg(t, 0, 0.25)) * (1 - seg(t, 0.9, 1.2));
    p.armLz = -0.2 - 2.5 * k;
    p.armRz = 0.2 + 2.5 * k;
    p.lift = 4 * bump(t, 0, 0.4);
    p.headPitch = -0.3 * k;
  }
}

function idlePose(p: Pose, scene: IdleScene, t: number, clock: number, look: Look) {
  const glance = (k: number) => {
    p.headYaw += look.yaw * k;
    p.headPitch += look.pitch * k;
  };
  switch (scene) {
    case 'tower': {
      // Pages are placed on a stack to the right every 0.8 s; the sixth topples it.
      p.headYaw = 0.5;
      p.headPitch = 0.18;
      for (let i = 0; i < 6; i++) {
        const land = 0.6 + i * 0.8;
        const r = bump(t, land - 0.7, land + 0.05);
        if (r > 0) {
          p.armRz = 0.16 + 0.95 * r;
          p.armRx = -0.12 - 0.7 * r;
        }
      }
      if (t > 5.6) {
        const k = seg(t, 5.6, 6.6);
        p.earL = 0.55 * bump(t, 5.6, 6.9);
        p.earR = 0.55 * bump(t, 5.6, 6.9);
        p.headRoll = 0.12 * Math.sin(t * 22) * (1 - k);
        p.armLz = -0.16 - 1.6 * bump(t, 5.7, 6.9);
        p.armLx = -0.12 - 0.9 * bump(t, 5.7, 6.9);
      }
      return;
    }
    case 'airplane': {
      if (t < 2.0) {
        holdPose(p, 0.35);
        p.headPitch = 0.28;
      } else if (t < 2.6) {
        p.armRz = 2.6;
        p.armRx = 0;
        p.headYaw = -0.3;
        p.headPitch = -0.15;
        p.yaw = -0.5;
      } else {
        const k = seg(t, 2.6, 4.6);
        const snap = seg(t, 2.6, 2.8);
        p.armRz = 2.6 - 2.1 * snap;
        p.armRx = -0.9 * snap * (1 - seg(t, 3.2, 3.8));
        p.yaw = -0.5 + 0.2 * k;
        p.headYaw = -0.4 - 0.45 * k;
        p.headPitch = -0.2 + 0.1 * k;
        p.earL = -0.2;
        p.earR = -0.2;
        p.lift = 5 * bump(t, 4.6, 5.0);
      }
      return;
    }
    case 'booklet': {
      holdPose(p, -0.15);
      const closing = seg(t, 5.0, 5.6);
      p.headPitch = 0.32 * (1 - closing) - 0.1 * closing + 0.05 * Math.sin(t * Math.PI * 2);
      p.headRoll = 0.08 * Math.sin(t * 1.3);
      if (closing > 0.5) {
        p.earL = -0.2 * bump(t, 5.3, 6.0);
        p.earR = -0.2 * bump(t, 5.4, 6.0);
      }
      return;
    }
    case 'juggle': {
      const T = 1.5;
      const w = Math.sin((Math.PI * 2 * t * 3) / T);
      p.armLx = -1.0 - 0.35 * Math.max(0, w);
      p.armRx = -1.0 - 0.35 * Math.max(0, -w);
      p.armLz = 0.25;
      p.armRz = -0.25;
      p.headPitch = -0.32;
      p.headYaw = 0.12 * Math.sin((Math.PI * 2 * t) / T);
      p.lift = 0.6 * Math.abs(w);
      return;
    }
    case 'kick': {
      const ballIn = seg(t, 0, 1.4);
      p.headYaw = 0.55 * (1 - seg(t, 1.5, 2.0)) - 0.6 * seg(t, 1.6, 2.4);
      p.headPitch = 0.3 * (1 - seg(t, 1.5, 2.0)) * Math.max(0.4, ballIn);
      p.legRz = 0.6 * seg(t, 1.15, 1.45) - 1.1 * bump(t, 1.45, 1.95);
      p.legRx = -0.4 * bump(t, 1.4, 1.9);
      p.leanZ = 0.12 * bump(t, 1.2, 1.9);
      const cheer = bump(t, 2.4, 3.6);
      p.armLz = -0.16 - 2.4 * cheer;
      p.armRz = 0.16 + 2.4 * cheer;
      p.lift = 6 * Math.abs(Math.sin((t - 2.4) * 8)) * cheer;
      p.tail = 0.4 * Math.sin(clock * 10) * cheer;
      return;
    }
    case 'nap': {
      const asleep = seg(t, 0.4, 1.2) * (1 - seg(t, 6.6, 6.8));
      p.sit = 5 * (1 - seg(t, 7.1, 7.5));
      p.legLx = -1.35 * (1 - seg(t, 7.1, 7.5));
      p.legRx = -1.35 * (1 - seg(t, 7.1, 7.5));
      p.headRoll = 0.28 * asleep;
      p.headPitch = 0.28 * asleep;
      p.armLz = -0.05;
      p.armRz = 0.05;
      p.armLx = -0.5 * asleep;
      p.armRx = -0.5 * asleep;
      p.squash = 1 + 0.03 * Math.sin(t * 2.4) * asleep;
      p.earL = 0.35 * asleep;
      p.earR = 0.35 * asleep;
      p.eyes = asleep > 0.5 ? 0.08 : p.eyes;
      // Wakes with a start: ears up, a hop, a look around.
      if (t > 6.6) {
        p.earL = -0.25 * bump(t, 6.6, 7.6);
        p.earR = -0.25 * bump(t, 6.7, 7.6);
        p.lift = 6 * bump(t, 7.2, 7.6);
        p.headYaw = 0.35 * Math.sin((t - 6.6) * 5) * (1 - seg(t, 7.4, 8));
      }
      p.tail = 0.05 * Math.sin(clock);
      glance(asleep > 0.5 ? 0 : 0.2);
      return;
    }
  }
}
