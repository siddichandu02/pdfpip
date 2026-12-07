import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { tailorPilot } from './tailor3d';
import {
  ARM_REACH,
  BOARD_3D,
  CUT_GAP,
  PHOTO_3D,
  SHEARS_LONG,
  STEP_3D,
  TAILOR_HOME,
  cutAt,
  onBoard,
  pattern3D,
  shearsGrip,
  sidesCut,
  snipAt,
  standFor,
  tailorFinale,
} from './tailorPlan';

const track: Track = (thing) => thing;
const ctx = (aspect = 4 / 5, label: string | undefined = '1080 × 1350') => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs: [] as string[],
  label,
  aspect,
});

function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof tailorPilot>,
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

describe('resize plan', () => {
  it('chalks a pattern of the output shape inside the photo', () => {
    for (const aspect of [16 / 9, 1, 4 / 5, 9 / 16, Number.NaN]) {
      const b = pattern3D(aspect);
      expect(b.x).toBeGreaterThan(PHOTO_3D.x);
      expect(b.y).toBeGreaterThan(PHOTO_3D.y);
      expect(b.x + b.w).toBeLessThan(PHOTO_3D.x + PHOTO_3D.w);
      expect(b.y + b.h).toBeLessThan(PHOTO_3D.y + PHOTO_3D.h);
      if (Number.isFinite(aspect)) expect(b.w / b.h).toBeCloseTo(aspect, 5);
    }
  });

  it('cuts clockwise round the pattern with the progress, one side after another', () => {
    const b = pattern3D(1);
    expect(cutAt(0, 1)).toMatchObject({ x: b.x, y: b.y });
    expect(cutAt(0.25, 1)).toMatchObject({ x: b.x + b.w, y: b.y });
    expect(cutAt(0.5, 1).y).toBeCloseTo(b.y + b.h);
    expect(sidesCut(0, 1)).toEqual([0, 0, 0, 0]);
    sidesCut(0.375, 1).forEach((k, i) => expect(k).toBeCloseTo([1, 0.5, 0, 0][i] ?? 0));
    expect(sidesCut(1, 1)).toEqual([1, 1, 1, 1]);
    expect(sidesCut(Number.NaN, 1)).toEqual([0, 0, 0, 0]);
  });

  it('keeps Pip left of the cut and on the step', () => {
    for (let p = 0; p <= 1; p += 0.02) {
      const c = cutAt(p, 4 / 5);
      const x = standFor(c.x);
      expect(x).toBeLessThanOrEqual(c.x - CUT_GAP + 1e-9 + 20);
      expect(x).toBeGreaterThan(STEP_3D.x + 10);
      expect(x).toBeLessThan(STEP_3D.x + STEP_3D.w - 20);
    }
  });

  it('leans the board back from its bottom edge', () => {
    const bottom = onBoard(200, BOARD_3D.bottom);
    expect(bottom.y).toBeCloseTo(-BOARD_3D.bottom);
    expect(bottom.z).toBeCloseTo(BOARD_3D.z);
    const high = onBoard(200, BOARD_3D.bottom - 50);
    expect(high.z).toBeLessThan(bottom.z);
    expect(high.y).toBeGreaterThan(bottom.y);
    expect(onBoard(200, 100, 5).z).toBeGreaterThan(onBoard(200, 100).z);
  });

  it('holds the shears so their tips land on the cut, the paw within the arm', () => {
    for (const target of [onBoard(205, 72), onBoard(280, 125), onBoard(240, 100)]) {
      // Pip's right shoulder while it stands its usual gap left of the cut.
      const shoulder = new Vector3(standFor(target.x) + 5, -(STEP_3D.top - 45), 11);
      const { paw, aim } = shearsGrip(shoulder, target);
      expect(paw.distanceTo(shoulder)).toBeLessThanOrEqual(ARM_REACH);
      expect(paw.clone().addScaledVector(aim, SHEARS_LONG).distanceTo(target)).toBeLessThan(1.5);
      // Below the shoulder, the blades come down onto the cut from above.
      if (target.y < shoulder.y) expect(paw.y).toBeGreaterThan(target.y);
    }
  });

  it('snips open and shut, and plays the finale beats in order', () => {
    expect(snipAt(0)).toBeCloseTo(1);
    expect(snipAt(1 / 4.4)).toBeCloseTo(0);
    expect(tailorFinale(0)).toMatchObject({ close: 0, drop: 0, lift: 0, tag: 0, cheer: 0 });
    const mid = tailorFinale(0.5);
    expect(mid.close).toBe(1);
    expect(mid.drop).toBeGreaterThan(0);
    expect(mid.tag).toBe(0);
    expect(tailorFinale(2)).toMatchObject({ close: 1, drop: 1, lift: 1, tag: 1, cheer: 1 });
  });
});

describe('resize scene in 3D', () => {
  it('keeps the shear tips on the cut every frame, snipping as Pip shuffles along', () => {
    for (const aspect of [4 / 5, 16 / 9]) {
      const c = ctx(aspect);
      const pilot = tailorPilot(c);
      let worst = 0;
      run(pilot, 0, 0.999, 360, 0, (p) => {
        const want = cutAt(p, aspect);
        const tip = at(c.scene, 'shear-tips');
        worst = Math.max(worst, tip.distanceTo(onBoard(want.x, want.y, 0.8)));
      });
      expect(worst).toBeLessThan(1.5);
    }
  });

  it('curls each finished side and drops the offcuts in the finale', () => {
    const c = ctx();
    const pilot = tailorPilot(c);
    run(pilot, 0, 0.3, 60);
    expect(find(c.scene, 'offcut-0').rotation.x).toBeGreaterThan(0.15);
    expect(Math.abs(find(c.scene, 'offcut-2').rotation.x)).toBeLessThan(0.01);
    run(pilot, 0.3, 0.999, 120, 1);
    expect(find(c.scene, 'offcut-3').visible).toBe(true);
    run(pilot, 1, 1, 90, 3);
    for (let i = 0; i < 4; i++) expect(find(c.scene, `offcut-${i}`).visible).toBe(false);
  });

  it('floats the piece off the board to face the viewer, with its size tag', () => {
    const c = ctx();
    const pilot = tailorPilot(c);
    run(pilot, 0, 0.999, 120);
    const before = at(c.scene, 'cut-piece');
    expect(find(c.scene, 'size-tag').visible).toBe(false);
    run(pilot, 1, 1, 100, 2);
    const after = at(c.scene, 'cut-piece');
    expect(after.z).toBeGreaterThan(before.z + 20);
    const piece = find(c.scene, 'cut-piece');
    expect(piece.rotation.x).toBeCloseTo(BOARD_3D.lean, 2);
    expect(find(c.scene, 'size-tag').visible).toBe(true);
    // Pip walks home and hops.
    expect(Math.abs(at(c.scene, 'pip').x - TAILOR_HOME)).toBeLessThan(6);
  });

  it('shows no tag without a label', () => {
    const c = ctx(1, '');
    const pilot = tailorPilot(c);
    run(pilot, 1, 1, 100);
    expect(find(c.scene, 'size-tag').visible).toBe(false);
  });

  it('starts over on a replay', () => {
    const c = ctx();
    const pilot = tailorPilot(c);
    run(pilot, 0, 1, 60);
    run(pilot, 1, 1, 90, 1);
    run(pilot, 0, 0.05, 30, 3);
    for (let i = 0; i < 4; i++) expect(find(c.scene, `offcut-${i}`).visible).toBe(true);
    expect(find(c.scene, 'size-tag').visible).toBe(false);
    expect(at(c.scene, 'cut-piece').z).toBeLessThan(5);
  });

  it('survives a stalled frame and odd progress', () => {
    const c = ctx();
    const pilot = tailorPilot(c);
    pilot.update(0.4, 1, 0);
    pilot.update(Number.NaN, 1, 0);
    pilot.update(-3, 1.1, 0.1);
    pilot.update(7, 1.2, 0.1);
    const tip = at(c.scene, 'shear-tips');
    expect(Number.isFinite(tip.x + tip.y + tip.z)).toBe(true);
  });
});
