import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOREARM, UPPER_ARM, type Track } from '../../../pip3d/fox';
import { breadPilot } from './bread3d';
import {
  BOARD_Y,
  BREAD_SCALE,
  CUT_X,
  REST_X,
  SLICE,
  breadFinale,
  breadPlan,
  helperX,
  knifeTip,
  loafX,
  restX,
} from './breadPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 6) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ffc857'),
  accent: new Color('#ff6b8b'),
  thumbs: [] as string[],
  slices,
});

function at(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found.getWorldPosition(new Vector3());
}

describe('split plan', () => {
  it('cuts one slice per share of real progress', () => {
    expect(breadPlan(0).cut).toBe(0);
    expect(breadPlan(0.5).cut).toBe(3);
    expect(breadPlan(0.5).left).toBe(3);
    expect(breadPlan(1).act).toBe('finale');
    expect(breadPlan(1).cut).toBe(6);
    expect(breadPlan(Number.NaN).cut).toBe(0);
    expect(breadPlan(0.25, 4).cut).toBe(1);
  });

  it('pushes the knife deeper through each slice, then starts again at the top', () => {
    expect(breadPlan(0.05).depth).toBeLessThan(breadPlan(0.15).depth);
    expect(breadPlan(1 / 6 + 0.01).depth).toBeLessThan(breadPlan(0.15).depth);
    expect(breadPlan(1).depth).toBe(0);
  });

  it('keeps the knife tip on the cut, between the loaf top and the board', () => {
    for (let t = 0; t < 2; t += 0.05) {
      const top = knifeTip(0, t);
      const bottom = knifeTip(1, t);
      expect(Math.abs(top.x - CUT_X)).toBeLessThan(3);
      expect(top.y).toBeLessThan(BOARD_Y - SLICE.h + 1);
      expect(bottom.y).toBeLessThan(BOARD_Y);
      expect(bottom.y).toBeGreaterThan(BOARD_Y - 3);
    }
  });

  it('lines the cut slices up left of the knife and the loaf right of it', () => {
    expect(restX(5, 6)).toBe(REST_X);
    expect(restX(0, 6)).toBeLessThan(REST_X);
    expect(loafX(0)).toBe(CUT_X);
    expect(helperX(2)).toBeGreaterThan(loafX(1) + SLICE.w);
  });

  it('lifts, twirls, then turns proud', () => {
    expect(breadFinale(0).lift).toBe(0);
    expect(breadFinale(0.4).lift).toBe(1);
    expect(breadFinale(0.4).twirl).toBeGreaterThan(0);
    expect(breadFinale(0.6).proud).toBe(0);
    expect(breadFinale(2).twirl).toBe(1);
    expect(breadFinale(2).proud).toBe(1);
  });
});

describe('split scene in 3D', () => {
  it('saws with the knife tip on the cut and the arm in reach', () => {
    const c = ctx();
    const pilot = breadPilot(c);
    let t = 0;
    let worst = 0;
    let miss = 0;
    for (let i = 0; i < 240; i++) {
      pilot.update(0.3, (t += 1 / 60), 1 / 60);
      if (i < 40) continue;
      const tip = at(c.scene, 'knife-tip');
      const want = knifeTip(breadPlan(0.3).depth, t);
      miss = Math.max(miss, tip.distanceTo(new Vector3(want.x, -want.y, want.z)));
      worst = Math.max(worst, at(c.scene, 'pip-grip-R').distanceTo(at(c.scene, 'pip-shoulder-R')));
    }
    // Eased depth catches up within the first frames; after that the tip sits on the cut.
    expect(miss).toBeLessThan(3);
    expect(worst).toBeLessThan((UPPER_ARM + FOREARM + 0.5) * BREAD_SCALE + 0.01);
  });

  it('tips cut slices into the row and keeps the rest on the loaf', () => {
    const c = ctx();
    const pilot = breadPilot(c);
    let t = 0;
    for (let i = 0; i < 180; i++) pilot.update(0.5, (t += 1 / 60), 1 / 60);
    const first = c.scene.getObjectByName('slice-0');
    const last = c.scene.getObjectByName('slice-5');
    expect(first?.rotation.z).toBeGreaterThan(0.25);
    expect(Math.abs(last?.rotation.z ?? 1)).toBeLessThan(0.02);
    expect(first?.position.x).toBeLessThan(CUT_X);
    expect(last?.position.x).toBeCloseTo(loafX(2), 0);
  });

  it('keeps every slice on the board even when frames stall', () => {
    const c = ctx();
    const pilot = breadPilot(c);
    let t = 0;
    for (const progress of [0.2, 0.5, 0.8, 1]) {
      for (let i = 0; i < 6; i++) pilot.update(progress, (t += 0.4), 0.4);
      for (let s = 0; s < 6; s++) {
        const lean = c.scene.getObjectByName(`slice-${s}`)?.rotation.z ?? 0;
        expect(lean).toBeGreaterThan(-0.2);
        expect(lean).toBeLessThan(0.6);
      }
    }
  });

  it('wears a chef hat and ends with the knife up', () => {
    const c = ctx(3);
    const pilot = breadPilot(c);
    expect(c.scene.getObjectByName('chef-hat')).toBeTruthy();
    expect(c.scene.getObjectByName('slice-3')).toBeUndefined();
    let t = 0;
    for (let i = 0; i < 30; i++) pilot.update(0.9, (t += 1 / 60), 1 / 60);
    const sawing = at(c.scene, 'knife-tip').y;
    for (let i = 0; i < 150; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    expect(at(c.scene, 'knife-tip').y).toBeGreaterThan(sawing + 10);
  });
});
