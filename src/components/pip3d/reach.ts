import { Matrix4, Quaternion, Vector3 } from 'three';
import { FOREARM, UPPER_ARM, type Fox } from './fox';
import type { Tool } from './tools';

export type Side = 'L' | 'R';

const DOWN = new Vector3(0, -1, 0);
const X = new Vector3(1, 0, 0);
const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const basis = new Matrix4();
const twist = new Quaternion();

/**
 * Bends one arm so the middle of its paw lands on `target`, given in the
 * body's space (the arm's parent). A two-bone solve: the shoulder aims along
 * the line to the target, the elbow folds by the law of cosines, and the elbow
 * bulges toward `pole` (by default down and back, like a relaxed arm).
 * Targets out of reach are met as closely as the arm allows. Returns how far
 * the paw ends up from the target.
 */
export function reach(
  fox: Fox,
  side: Side,
  target: Vector3,
  pole: Vector3 = new Vector3(side === 'L' ? -0.4 : 0.4, -1, -0.6),
): number {
  const arm = side === 'L' ? fox.armL : fox.armR;
  const elbow = side === 'L' ? fox.elbowL : fox.elbowR;
  const a = UPPER_ARM;
  const b = FOREARM + 0.5;

  const to = v1.copy(target).sub(arm.position);
  const want = to.length();
  const dist = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, want));
  const dir = want > 1e-6 ? to.divideScalar(want) : v1.copy(DOWN);

  // Elbow bend and the shoulder's lift away from the straight line.
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - dist * dist) / (2 * a * b)));
  const lift = Math.acos(clamp((a * a + dist * dist - b * b) / (2 * a * dist)));

  // A frame whose -y runs along the line to the target and whose x is the
  // elbow's hinge, chosen so the elbow sits on the pole's side of that line.
  let hinge = v2.crossVectors(dir, pole);
  if (hinge.lengthSq() < 1e-8) hinge = v2.crossVectors(dir, new Vector3(0, 0, 1));
  hinge.normalize();
  const along = v3.copy(dir).negate();
  const front = new Vector3().crossVectors(hinge, along);
  basis.makeBasis(hinge, along, front);
  arm.quaternion.setFromRotationMatrix(basis).multiply(twist.setFromAxisAngle(X, lift));
  elbow.rotation.set(-bend, 0, 0);

  return Math.abs(want - dist);
}

/**
 * Like `reach`, but for a tool held in that paw (added to its grip): the paw
 * turns the tool to point along `aim` (world space, from the paw to the
 * working end) whatever the arm does, the way a hand keeps a pen at one angle
 * while the arm moves, and the arm reaches so the tool's tip lands on
 * `target` (world space). Returns how far the tip is from the target.
 */
export function reachWithTip(
  fox: Fox,
  side: Side,
  tool: Tool,
  target: Vector3,
  aim: Vector3 = new Vector3(0.35, -1, 0.45),
  pole?: Vector3,
) {
  const grip = side === 'L' ? fox.gripL : fox.gripR;
  const turn = new Quaternion().setFromUnitVectors(DOWN, aim.clone().normalize());
  // Where the tip sits relative to the grip once the tool points along aim.
  tool.group.updateMatrix();
  fox.root.updateMatrixWorld(true);
  // In world units: the fox (and so the tool in its paw) may be drawn bigger.
  const size = grip.getWorldScale(new Vector3());
  const offset = tool.tip.position
    .clone()
    .applyMatrix4(tool.group.matrix)
    .multiply(size)
    .applyQuaternion(turn);

  const paw = target.clone().sub(offset);
  fox.body.worldToLocal(paw);
  reach(fox, side, paw, pole);
  fox.root.updateMatrixWorld(true);

  // Undo the arm's own turn, so the grip's turn in the world is exactly `turn`.
  const parent = grip.parent ?? grip;
  const parentTurn = parent.getWorldQuaternion(new Quaternion());
  grip.quaternion.copy(parentTurn.invert().multiply(turn));
  grip.updateMatrixWorld(true);
  return tool.tip.getWorldPosition(new Vector3()).distanceTo(target);
}

/** Where the middle of a paw is in world space right now. */
export function pawWorld(fox: Fox, side: Side, out = new Vector3()) {
  fox.root.updateMatrixWorld(true);
  return (side === 'L' ? fox.gripL : fox.gripR).getWorldPosition(out);
}

function clamp(v: number) {
  return Math.min(1, Math.max(-1, v));
}

/**
 * Puts a paw at `paw` (body space) and turns the tool in it to point along
 * `aim` (world space), e.g. a marker held upright in front of the chest.
 */
export function holdAt(fox: Fox, side: Side, paw: Vector3, aim: Vector3, pole?: Vector3) {
  const grip = side === 'L' ? fox.gripL : fox.gripR;
  fox.root.updateMatrixWorld(true);
  reach(fox, side, paw, pole);
  fox.root.updateMatrixWorld(true);
  const turn = new Quaternion().setFromUnitVectors(DOWN, aim.clone().normalize());
  const parentTurn = (grip.parent ?? grip).getWorldQuaternion(new Quaternion());
  grip.quaternion.copy(parentTurn.invert().multiply(turn));
  grip.updateMatrixWorld(true);
}
