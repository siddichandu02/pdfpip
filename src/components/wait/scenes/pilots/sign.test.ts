import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { signPilot } from './sign3d';
import {
  DIP_END,
  NAME_END,
  REDIP,
  SEAL_SPOT,
  WELL_3D,
  flourishAt,
  nameDone,
  onSheet,
  signFinale,
  signPlan,
  signatureAt,
} from './signPlan';

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#4cc9f0'),
  thumbs: [] as string[],
});

function at(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found.getWorldPosition(new Vector3());
}

const onPage = (x: number, y: number, off = 0) => {
  const s = onSheet(x, y, off);
  return new Vector3(s.x, s.y, s.z);
};

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(pilot: ReturnType<typeof signPilot>, a: number, b: number, frames: number, t0 = 0) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  }
  return t;
}

describe('sign plan', () => {
  it('dips first, writes the name, dips again halfway, then adds the flourish', () => {
    expect(signPlan(0).act).toBe('dip');
    expect(signPlan(DIP_END / 4).inWell).toBe(true);
    expect(signPlan(0.3).act).toBe('write');
    expect(signPlan(REDIP.at + 0.01).act).toBe('redip');
    expect(signPlan(REDIP.at + 0.01).inWell).toBe(true);
    expect(signPlan(0.7).act).toBe('write');
    expect(signPlan(0.95).act).toBe('flourish');
    expect(signPlan(1).act).toBe('finale');
    expect(signPlan(Number.NaN).act).toBe('dip');
  });

  it('writes the name in step with progress and waits during the second dip', () => {
    expect(nameDone(0)).toBe(0);
    expect(nameDone(REDIP.from)).toBeCloseTo(0.5, 5);
    expect(nameDone(REDIP.at)).toBe(0.5);
    expect(nameDone(REDIP.to - 0.001)).toBe(0.5);
    expect(nameDone(NAME_END)).toBeCloseTo(1, 5);
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      expect(nameDone(p)).toBeGreaterThanOrEqual(last);
      last = nameDone(p);
    }
  });

  it('keeps the nib on the ink while writing', () => {
    for (const p of [0.2, 0.35, 0.6, 0.8]) {
      const plan = signPlan(p);
      expect(plan.lift).toBe(0);
      expect(plan.nib).toEqual(signatureAt(plan.name));
    }
  });

  it('loops like handwriting and stays on the sheet', () => {
    let backs = 0;
    for (let s = 0.01; s <= 1; s += 0.01) {
      const p = signatureAt(s);
      if (p.x < signatureAt(s - 0.01).x) backs++;
      expect(p.x).toBeGreaterThan(170);
      expect(p.x).toBeLessThan(258);
    }
    // The pen runs backwards inside each loop.
    expect(backs).toBeGreaterThan(10);
    expect(flourishAt(1).x).toBeGreaterThan(signatureAt(1).x);
  });

  it('puts points higher up the sheet further back', () => {
    expect(onSheet(200, 100).z).toBeLessThan(onSheet(200, 150).z);
    expect(onSheet(200, 150, 2).z).toBeGreaterThan(onSheet(200, 150).z);
  });

  it('parks the quill, presses the seal, then poses', () => {
    expect(signFinale(0).park).toBe(0);
    expect(signFinale(0.5).park).toBe(1);
    expect(signFinale(0.5).sealed).toBe(false);
    expect(signFinale(0.95).sealed).toBe(true);
    expect(signFinale(0.95).press).toBeCloseTo(1, 5);
    expect(signFinale(2).press).toBe(0);
    expect(signFinale(2).proud).toBe(1);
  });
});

describe('sign scene in 3D', () => {
  it('writes with the nib exactly where the ink ends', () => {
    const c = ctx();
    const pilot = signPilot(c);
    // Settle into writing, then write slowly and check every frame.
    let t = run(pilot, 0, 0.2, 60);
    let worst = 0;
    // The whole name and flourish, slowly; the trips to the well are skipped.
    for (let i = 0; i < 480; i++) {
      const p = 0.2 + (0.79 * i) / 480;
      pilot.update(p, (t += 1 / 60), 1 / 60);
      const plan = signPlan(p);
      if (plan.lift > 0 || plan.act === 'redip') continue;
      const ink = onPage(plan.nib.x, plan.nib.y, 0.5);
      const d = at(c.scene, 'quill-nib').distanceTo(ink);
      worst = Math.max(worst, d);
    }
    expect(worst).toBeLessThan(1.5);
  });

  it('goes back to the well for a second dip', () => {
    const c = ctx();
    const pilot = signPilot(c);
    const t = run(pilot, 0, REDIP.from, 120);
    run(pilot, REDIP.from, REDIP.at + 0.015, 60, t);
    const nib = at(c.scene, 'quill-nib');
    expect(Math.abs(nib.x - WELL_3D.x)).toBeLessThan(3);
    expect(c.scene.getObjectByName('wax-seal')?.visible).toBe(false);
  });

  it('parks the quill in the well and leaves a wax seal by the name', () => {
    const c = ctx();
    const pilot = signPilot(c);
    let t = run(pilot, 0, 0.99, 240);
    t = run(pilot, 1, 1, 57, t);
    // At the press, the stamp's face is on the seal spot.
    const face = at(c.scene, 'stamp-face');
    expect(face.distanceTo(onPage(SEAL_SPOT.x, SEAL_SPOT.y, 1.6))).toBeLessThan(2.5);
    run(pilot, 1, 1, 90, t);
    expect(c.scene.getObjectByName('wax-seal')?.visible).toBe(true);
    const nib = at(c.scene, 'quill-nib');
    expect(Math.abs(nib.x - WELL_3D.x)).toBeLessThan(3);
    // The stamp is held up high in the proud pose.
    expect(at(c.scene, 'stamp-face').y).toBeGreaterThan(at(c.scene, 'pip-shoulder-L').y);
  });

  it('takes the quill back into the paw when the story starts over', () => {
    const c = ctx();
    const pilot = signPilot(c);
    let t = run(pilot, 0, 1, 200);
    t = run(pilot, 1, 1, 90, t);
    run(pilot, 0, 0.3, 60, t);
    const grip = c.scene.getObjectByName('quill-nib')?.parent?.parent;
    expect(grip?.parent?.parent?.name).not.toBe('');
    expect(c.scene.getObjectByName('wax-seal')?.visible).toBe(false);
    const plan = signPlan(0.3);
    expect(at(c.scene, 'quill-nib').distanceTo(onPage(plan.nib.x, plan.nib.y, 0.5))).toBeLessThan(
      2,
    );
  });

  it('copes with stalled frames', () => {
    const c = ctx();
    const pilot = signPilot(c);
    let t = 0;
    for (const progress of [0.1, 0.5, 0.9, 1]) {
      for (let i = 0; i < 5; i++) pilot.update(progress, (t += 0.5), 0.1);
      const p = at(c.scene, 'pip');
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
  });
});
