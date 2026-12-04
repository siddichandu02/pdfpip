import { Color, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOREARM, UPPER_ARM, buildFox, type Track } from './fox';
import { cheer, inking, proud, reachOut, rest, stir, stroke, throwArm } from './moves';
import { pawWorld, reach, reachWithTip } from './reach';
import { buildTool, type ToolKind } from './tools';

const track: Track = (thing) => thing;
const make = () => buildFox(new Color('#ff6b8b'), track);

describe('Pip rig', () => {
  it('has elbows and a grip in each paw, hanging where the old one-piece arm ended', () => {
    const fox = make();
    rest(fox);
    for (const side of ['L', 'R'] as const) {
      const paw = pawWorld(fox, side);
      // Shoulder at y 30 (hips 9 + 21); the hanging paw is an arm's length below.
      expect(paw.y).toBeGreaterThan(30 - UPPER_ARM - FOREARM - 1.5);
      expect(paw.y).toBeLessThan(30 - UPPER_ARM - FOREARM + 2);
      expect(Math.sign(paw.x)).toBe(side === 'L' ? -1 : 1);
    }
  });

  it('puts the paw on any target in reach', () => {
    const fox = make();
    const targets = [
      new Vector3(-14, 18, 8),
      new Vector3(-6, 28, 10),
      new Vector3(-12, 8, 4),
      new Vector3(-2, 20, 9),
    ];
    for (const t of targets) {
      const off = reach(fox, 'L', t);
      expect(off).toBe(0);
      const at = pawWorld(fox, 'L');
      // The body sits at y 9 in the root; targets are in body space.
      expect(at.distanceTo(t.clone().add(new Vector3(0, 9, 0)))).toBeLessThan(0.05);
    }
  });

  it('bends the elbow forward and gets as close as it can to far targets', () => {
    const fox = make();
    reach(fox, 'R', new Vector3(14, 14, 6));
    expect(fox.elbowR.rotation.x).toBeLessThanOrEqual(0);
    const off = reach(fox, 'R', new Vector3(60, 21, 0));
    expect(off).toBeGreaterThan(30);
    const at = pawWorld(fox, 'R');
    // Arm stretched straight out toward it.
    expect(at.x).toBeGreaterThan(8.2 + UPPER_ARM + FOREARM - 1);
  });

  it('can hold a tool so its tip lands on a point', () => {
    const fox = make();
    const marker = buildTool('marker', new Color('#7c5cff'), track);
    fox.gripR.add(marker.group);
    // Drawing a short line in front of Pip: the tip follows it, the marker keeps its angle.
    const aim = new Vector3(0.4, -0.6, 1);
    const angles: number[] = [];
    for (const x of [10, 13, 16, 19]) {
      expect(reachWithTip(fox, 'R', marker, new Vector3(x, 22, 20), aim)).toBeLessThan(0.05);
      const down = new Vector3(0, -1, 0).applyQuaternion(
        marker.group.getWorldQuaternion(new Quaternion()),
      );
      angles.push(down.angleTo(aim));
    }
    for (const a of angles) expect(a).toBeLessThan(1e-4);
  });

  it('builds every tool with its working end out of the paw', () => {
    for (const kind of ['marker', 'spoon', 'quill', 'knife', 'scissors'] as ToolKind[]) {
      const tool = buildTool(kind, new Color('#3ddc97'), track);
      expect(tool.tip.position.y, kind).toBeLessThan(-10);
      expect(tool.group.children.length, kind).toBeGreaterThan(1);
    }
  });
});

describe('Pip moves', () => {
  const a = new Vector3(0, 0, 0);
  const b = new Vector3(10, 0, 0);

  it('strokes: down onto the start, along the line, lifted off the end', () => {
    expect(stroke(0, a, b).z).toBeCloseTo(3);
    expect(stroke(1, a, b).z).toBeCloseTo(3);
    const mid = stroke(0.5, a, b);
    expect(mid.z).toBe(0);
    expect(mid.x).toBeCloseTo(5);
    expect(inking(0.05)).toBe(false);
    expect(inking(0.5)).toBe(true);
  });

  it('stirs round and comes back to the start each turn', () => {
    const c = new Vector3(0, 10, 0);
    const start = stir(0, c, 6, 3);
    expect(stir(1, c, 6, 3).distanceTo(start)).toBeLessThan(1e-6);
    expect(stir(0.25, c, 6, 3).z).toBeCloseTo(3);
  });

  it('reaches out, holds, and comes back', () => {
    expect(reachOut(0, a, b).x).toBe(0);
    expect(reachOut(0.5, a, b).x).toBe(10);
    expect(reachOut(1, a, b).x).toBe(0);
  });

  it('poses the arms for a throw, a cheer and a proud finish', () => {
    const fox = make();
    throwArm(fox, 'R', 0.45);
    expect(fox.armR.rotation.z).toBeGreaterThan(2);
    throwArm(fox, 'R', 1);
    expect(Math.abs(fox.armR.rotation.z)).toBeLessThan(0.5);
    cheer(fox, 0);
    expect(fox.armL.rotation.z).toBeLessThan(-2);
    expect(fox.armR.rotation.z).toBeGreaterThan(2);
    proud(fox, 'R');
    expect(fox.elbowL.rotation.x).toBeLessThan(-1.5);
  });

  it('lands a held tool on its target when Pip is drawn bigger', () => {
    const fox = make();
    fox.root.scale.setScalar(2);
    fox.root.position.set(100, -166, 14);
    const marker = buildTool('marker', new Color('#7c5cff'), track);
    fox.gripR.add(marker.group);
    const target = new Vector3(140, -120, 0);
    const shoulder = fox.armR.getWorldPosition(new Vector3());
    const aim = target.clone().sub(shoulder).normalize();
    expect(reachWithTip(fox, 'R', marker, target, aim)).toBeLessThan(0.05);
  });
});
