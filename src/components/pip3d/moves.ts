import { Quaternion, Vector3 } from 'three';
import type { Fox } from './fox';
import type { Side } from './reach';

/*
 * Small, reusable motions for Pip's arms. Paths give where a paw or a held
 * tool's tip should be at time t (fed to reach / reachWithTip); poses set the
 * joint angles straight. All are pure functions of t, so scenes stay in step
 * with real progress and tests can check any moment.
 */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/**
 * A pen stroke from `from` to `to` (k from 0 to 1): the tip comes down onto
 * the start, travels the line at an even pace, then lifts off at the end.
 * `lift` is how far off the surface it hovers, along `up`.
 */
export function stroke(
  k: number,
  from: Vector3,
  to: Vector3,
  lift = 3,
  up = new Vector3(0, 0, 1),
  out = new Vector3(),
) {
  const down = 0.12;
  const off = 0.88;
  const along = smooth((k - down) / (off - down));
  const height = k < down ? 1 - smooth(k / down) : k > off ? smooth((k - off) / (1 - off)) : 0;
  return out.lerpVectors(from, to, along).addScaledVector(up, height * lift);
}

/** True while a stroke at k has the tip on the surface. */
export const inking = (k: number) => k > 0.12 && k < 0.88;

/**
 * Stirring: round and round an ellipse (flattened for a jar seen from the
 * front), `turns` times per unit of t, with a slight bob.
 */
export function stir(
  t: number,
  center: Vector3,
  rx: number,
  rz: number,
  turns = 1,
  out = new Vector3(),
) {
  const a = t * turns * Math.PI * 2;
  return out.set(
    center.x + Math.cos(a) * rx,
    center.y + Math.sin(a * 2) * 0.6,
    center.z + Math.sin(a) * rz,
  );
}

/**
 * Reaching out: from `rest` to `target` and back, k from 0 to 1, holding at
 * the target in the middle third.
 */
export function reachOut(k: number, rest: Vector3, target: Vector3, out = new Vector3()) {
  const there = k < 0.5 ? smooth(k / 0.33) : 1 - smooth((k - 0.67) / 0.33);
  return out.lerpVectors(rest, target, there);
}

/** One arm's shoulder angles for a throw: wind up behind, snap forward, follow through. */
export function throwArm(fox: Fox, side: Side, k: number) {
  const arm = side === 'L' ? fox.armL : fox.armR;
  const elbow = side === 'L' ? fox.elbowL : fox.elbowR;
  const s = side === 'L' ? -1 : 1;
  const wind = smooth(k / 0.45);
  const snap = smooth((k - 0.45) / 0.15);
  const settle = smooth((k - 0.7) / 0.3);
  const up = 2.6 * wind - 2.2 * snap;
  arm.rotation.set(-0.3 * wind - 0.9 * snap * (1 - settle), 0, s * (0.16 + up * (1 - settle)));
  elbow.rotation.set(-1.2 * wind * (1 - snap), 0, 0);
}

/** Both arms up, waving, for a cheer. */
export function cheer(fox: Fox, t: number) {
  const wave = Math.sin(t * 10) * 0.25;
  fox.armL.rotation.set(-0.2, 0, -2.5 - wave);
  fox.armR.rotation.set(-0.2, 0, 2.5 - wave);
  fox.elbowL.rotation.set(-0.35 - wave, 0, 0);
  fox.elbowR.rotation.set(-0.35 + wave, 0, 0);
}

/** A proud pose: one paw on the hip, the other holding its tool up. */
export function proud(fox: Fox, holding: Side = 'R') {
  const hip = holding === 'R' ? 'L' : 'R';
  const s = hip === 'L' ? -1 : 1;
  const hipArm = hip === 'L' ? fox.armL : fox.armR;
  const hipElbow = hip === 'L' ? fox.elbowL : fox.elbowR;
  hipArm.rotation.set(0.2, 0, s * 0.9);
  hipElbow.rotation.set(-1.9, 0, 0);
  const up = holding === 'L' ? fox.armL : fox.armR;
  const upElbow = holding === 'L' ? fox.elbowL : fox.elbowR;
  up.rotation.set(-0.4, 0, -s * 2.3);
  upElbow.rotation.set(-0.5, 0, 0);
}

/** Arms hanging relaxed, as in the drawing. */
export function rest(fox: Fox) {
  fox.armL.rotation.set(-0.12, 0, -0.16);
  fox.armR.rotation.set(-0.12, 0, 0.16);
  fox.elbowL.rotation.set(0, 0, 0);
  fox.elbowR.rotation.set(0, 0, 0);
}

/** The arm joints a pose sets, in a fixed order. */
const joints = (fox: Fox) => [fox.armL, fox.armR, fox.elbowL, fox.elbowR, fox.gripL, fox.gripR];

export type ArmPose = Quaternion[];

/** The arms' current pose, to blend from later. */
export function snapshot(fox: Fox): ArmPose {
  return joints(fox).map((j) => j.quaternion.clone());
}

/** Sets the arms partway (k from 0 to 1) from pose `a` to pose `b`. */
export function mixPose(fox: Fox, a: ArmPose, b: ArmPose, k: number) {
  const w = smooth(k);
  joints(fox).forEach((j, i) => {
    const from = a[i];
    const to = b[i];
    if (from && to) j.quaternion.slerpQuaternions(from, to, w);
  });
}
