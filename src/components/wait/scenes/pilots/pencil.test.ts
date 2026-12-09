import { Color, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { pencilPilot } from './pencil3d';
import {
  BOARD_3D,
  FIELD_3D,
  PENCIL_W,
  ROW_COUNT,
  ROW_V,
  TABLE,
  WRITE_END,
  fieldChecked,
  linePoint,
  onBoard,
  pencilAct,
  pencilFinale,
  pencilPlan,
  rowDone,
  writtenCount,
} from './pencilPlan';

const track: Track = (thing) => thing;
const ctx = (flatten = false) => ({
  scene: new Scene(),
  track,
  pip: new Color('#7c5cff'),
  accent: new Color('#ff6b8b'),
  thumbs: [] as string[],
  flatten,
});

function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());
const v = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof pencilPilot>,
  a: number,
  b: number,
  frames: number,
  t0 = 0,
  each?: (p: number, t: number) => void,
) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    const p = a + ((b - a) * (i + 1)) / frames;
    pilot.update(p, (t += 1 / 60), 1 / 60);
    each?.(p, t);
  }
  return t;
}

describe('fill form plan', () => {
  it('splits the story into the same acts and rows as the flat scene', () => {
    expect(pencilAct(0)).toBe('write');
    expect(pencilAct(WRITE_END)).toBe('press');
    expect(pencilAct(1)).toBe('finale');
    expect(pencilAct(Number.NaN)).toBe('write');
    expect(writtenCount(0)).toBe(0);
    expect(writtenCount(WRITE_END)).toBe(ROW_COUNT);
    // Each row is written in turn: the first is done before the second starts.
    const second = WRITE_END / ROW_COUNT;
    expect(rowDone(second, 0)).toBe(1);
    expect(rowDone(second, 1)).toBe(0);
  });

  it('writes, moves on and checks the answers in that order', () => {
    const order: string[] = [];
    for (let i = 0; i <= 600; i++) {
      const step = pencilPlan(i / 600).step;
      if (order[order.length - 1] !== step) order.push(step);
    }
    expect(order).toEqual([
      'write',
      'move',
      'write',
      'move',
      'write',
      'move',
      'write',
      'check',
      'stand',
      'finale',
    ]);
  });

  it('lays graphite only on the paper, inside each answer box', () => {
    for (let i = 0; i <= 400; i++) {
      const plan = pencilPlan((WRITE_END * i) / 400);
      if (!plan.writing) continue;
      const row = plan.row;
      const k = plan.done[row] ?? 0;
      const q = linePoint(row, k);
      expect(v(plan.tip).distanceTo(v(onBoard(q.u, q.v, 0.5)))).toBeLessThan(1e-6);
    }
    for (let r = 0; r < 3; r++) {
      for (const k of [0, 0.3, 0.7, 1]) {
        const q = linePoint(r, k);
        expect(q.u).toBeGreaterThan(FIELD_3D.u);
        expect(q.u).toBeLessThan(FIELD_3D.u + FIELD_3D.w);
        expect(Math.abs(q.v - (ROW_V[r] ?? 0))).toBeLessThan(FIELD_3D.h / 2);
      }
    }
    // The tick goes down, then up and to the right.
    expect(linePoint(3, 0.35).v).toBeLessThan(linePoint(3, 0).v);
    expect(linePoint(3, 1).u).toBeGreaterThan(linePoint(3, 0.35).u);
  });

  it('keeps the board and the pencil inside the scene', () => {
    for (let i = 0; i <= 200; i++) {
      const plan = pencilPlan(i / 200);
      expect(plan.tip.x).toBeGreaterThan(0);
      expect(plan.tip.x).toBeLessThan(PENCIL_W);
      expect(plan.standX).toBeGreaterThan(90);
      expect(plan.standX).toBeLessThan(BOARD_3D.x - BOARD_3D.w / 2);
    }
    expect(onBoard(0, 0).y).toBeCloseTo(-BOARD_3D.bottom);
    expect(-BOARD_3D.bottom).toBeGreaterThanOrEqual(-TABLE.top);
  });

  it('checks the fields top to bottom, and times the finale', () => {
    expect(fieldChecked(0, 0)).toBe(0);
    expect(fieldChecked(0.5, 0)).toBe(1);
    expect(fieldChecked(0.5, 2)).toBe(0);
    expect(pencilFinale(0).cheer).toBe(0);
    expect(pencilFinale(2).cheer).toBe(1);
  });
});

describe('fill form in 3D', () => {
  it('keeps the pencil point on its mark for the whole run, writing and checking', () => {
    const c = ctx();
    const pilot = pencilPilot(c);
    let worst = 0;
    let wrote = 0;
    run(pilot, 0, 0.98, 600, 0, (p) => {
      const plan = pencilPlan(p);
      if (plan.step === 'stand') return;
      if (plan.writing) wrote++;
      worst = Math.max(worst, at(c.scene, 'pencil-tip').distanceTo(v(plan.tip)));
    });
    expect(wrote).toBeGreaterThan(300);
    expect(worst).toBeLessThan(1.5);
  }, 20000);

  it('holds the pencil in the right paw and the eraser in the left, glasses on', () => {
    const c = ctx();
    const pilot = pencilPilot(c);
    run(pilot, 0, 0.3, 60);
    const pencil = find(c.scene, 'giant-pencil');
    expect(pencil.parent?.name).toBe('pip-paw-R');
    expect(find(c.scene, 'eraser').parent?.name).toBe('pip-paw-L');
    const glasses = find(c.scene, 'reading-glasses');
    // Worn on the face: up by Pip's eyes, well above the paws.
    expect(glasses.getWorldPosition(new Vector3()).y).toBeGreaterThan(at(c.scene, 'pip-paw-R').y);
  });

  it('stands the pencil up once checked, then cheers and plays again', () => {
    const c = ctx();
    const pilot = pencilPilot(c);
    let t = run(pilot, 0, 0.999, 500);
    // Pencil upright: its point well above the paw.
    expect(at(c.scene, 'pencil-tip').y).toBeGreaterThan(at(c.scene, 'pip-paw-R').y + 30);
    t = run(pilot, 1, 1, 90, t);
    expect(find(c.scene, 'pip').position.y).toBeGreaterThan(-180);
    run(pilot, 0, 0.02, 20, t);
    const plan = pencilPlan(0.02);
    expect(at(c.scene, 'pencil-tip').distanceTo(v(plan.tip))).toBeLessThan(1.5);
  }, 20000);

  it('only shimmers the fields when the answers are locked in', () => {
    const shimmerAt = (flatten: boolean) => {
      const c = ctx(flatten);
      const pilot = pencilPilot(c);
      let most = 0;
      run(pilot, WRITE_END, 0.93, 120, 0, () => {
        const mat = (find(c.scene, 'field-shimmer') as Mesh).material as MeshBasicMaterial;
        most = Math.max(most, mat.opacity);
      });
      return most;
    };
    expect(shimmerAt(true)).toBeGreaterThan(0.3);
    expect(shimmerAt(false)).toBe(0);
  });

  it('copes with stalled and odd frames', () => {
    const c = ctx();
    const pilot = pencilPilot(c);
    expect(() => {
      pilot.update(0.5, 0, 0);
      pilot.update(Number.NaN, 0.1, 0.1);
      pilot.update(2, 0.2, 0.1);
      pilot.update(-1, 0.3, 0.1);
    }).not.toThrow();
  });
});
