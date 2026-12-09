import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { folderPilot } from './folder3d';
import {
  BIN_3D,
  BIN_LAND,
  CUP_TIP,
  DESK,
  FOLDER_W,
  MAX_TITLE,
  PEELED_AT,
  PEEL_END,
  WRITE_END,
  ballFlight,
  clipLabel,
  folderAct,
  folderFinale,
  folderPlan,
  labelText,
  peelCorner,
  shownText,
  tabLabel,
  writePoint,
  writtenAt,
} from './folderPlan';

const track: Track = (thing) => thing;
const ctx = (label = 'Board minutes', wiped = false) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs: [] as string[],
  label,
  wiped,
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
  pilot: ReturnType<typeof folderPilot>,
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

describe('edit details plan', () => {
  it('splits the story into the same acts as the flat scene', () => {
    expect(folderAct(0)).toBe('peel');
    expect(folderAct(PEEL_END)).toBe('write');
    expect(folderAct(WRITE_END)).toBe('stick');
    expect(folderAct(1)).toBe('finale');
    expect(folderAct(Number.NaN)).toBe('peel');
    expect(writtenAt(PEEL_END)).toBe(0);
    expect(writtenAt(WRITE_END)).toBe(1);
    expect(labelText('  A very long title for a label ')).toHaveLength(MAX_TITLE);
    expect(shownText('Summer trip', 0.5)).toBe('Summer');
    expect(shownText('Summer trip', 0)).toBe('');
  });

  it('peels, crumples, tosses, writes and sticks in that order', () => {
    const order: string[] = [];
    for (let i = 0; i <= 400; i++) {
      const step = folderPlan(i / 400).step;
      if (order[order.length - 1] !== step) order.push(step);
    }
    expect(order).toEqual([
      'reach',
      'peel',
      'crumple',
      'toss',
      'take',
      'write',
      'putBack',
      'lift',
      'carry',
      'press',
      'smooth',
      'finale',
    ]);
  });

  it('has the old label in the bin before the flat scene drops it, and the new one stuck as it sticks', () => {
    expect(folderPlan(PEELED_AT * 0.5).old).not.toBe('bin');
    expect(folderPlan(PEEL_END - 0.001).old).toBe('bin');
    expect(folderPlan(WRITE_END - 0.001).label).toBe('clip');
    expect(folderPlan(0.99).label).toBe('tab');
  });

  it('writes the whole title only while the marker is in the paw, felt on the label', () => {
    for (let i = 0; i <= 200; i++) {
      const p = PEEL_END + ((WRITE_END - PEEL_END) * i) / 200;
      const plan = folderPlan(p);
      if (plan.inking) {
        expect(plan.marker).toBe('paw');
        expect(plan.tip).toBe(true);
      }
    }
    expect(folderPlan(WRITE_END - 0.001).ink).toBe(1);
    expect(folderPlan(WRITE_END - 0.001).marker).toBe('cup');
    // A tick starts low on the left and ends up on the right.
    expect(writePoint(1, true).x).toBeGreaterThan(writePoint(0, true).x);
    expect(writePoint(1, true).y).toBeGreaterThan(writePoint(0.35, true).y);
  });

  it('keeps everything inside the scene and on the desk', () => {
    for (const p of [peelCorner(0), peelCorner(0.8), tabLabel(), clipLabel(), CUP_TIP, BIN_LAND]) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(FOLDER_W);
      expect(p.y).toBeGreaterThanOrEqual(-DESK.top);
    }
    // The ball's flight ends in the bin, and rises on the way.
    expect(ballFlight(1).x).toBeCloseTo(BIN_3D.x);
    expect(ballFlight(0.5).y).toBeGreaterThan(Math.max(ballFlight(0).y, ballFlight(1).y));
  });

  it('times the finale: a pat, then the cheer', () => {
    expect(folderFinale(0).cheer).toBe(0);
    expect(folderFinale(0.25).pat).toBeGreaterThan(0);
    expect(folderFinale(2).cheer).toBe(1);
  });
});

describe('edit details in 3D', () => {
  it('peels the label with the right paw on its corner', () => {
    const c = ctx();
    const pilot = folderPilot(c);
    let worst = 0;
    run(pilot, 0, PEEL_END * 0.5, 120, 0, (p) => {
      const plan = folderPlan(p);
      if (plan.step === 'peel')
        worst = Math.max(worst, at(c.scene, 'pip-paw-R').distanceTo(v(plan.paw)));
    });
    expect(worst).toBeLessThan(2);
  });

  it('crumples the label and lands the ball in the bin', () => {
    const c = ctx();
    const pilot = folderPilot(c);
    run(pilot, 0, PEEL_END - 0.001, 240);
    expect(find(c.scene, 'old-label').visible).toBe(false);
    const ball = find(c.scene, 'crumpled-label');
    expect(ball.visible).toBe(true);
    run(pilot, PEEL_END - 0.001, PEEL_END - 0.001, 60, 4);
    const b = at(c.scene, 'crumpled-label');
    expect(Math.hypot(b.x - BIN_3D.x, b.z - BIN_3D.z)).toBeLessThan(BIN_3D.r);
    expect(b.y).toBeLessThan(-DESK.top + BIN_3D.h);
  });

  it('writes with the felt tip on the label the whole time it inks', () => {
    const c = ctx();
    const pilot = folderPilot(c);
    let worst = 0;
    let inked = 0;
    const t = run(pilot, 0, PEEL_END, 120);
    run(pilot, PEEL_END, WRITE_END - 0.001, 360, t, (p, tt) => {
      const plan = folderPlan(p, false, tt);
      if (!plan.inking) return;
      inked++;
      worst = Math.max(worst, at(c.scene, 'marker-tip').distanceTo(v(plan.paw)));
    });
    expect(inked).toBeGreaterThan(100);
    expect(worst).toBeLessThan(1.5);
  });

  it('puts the marker back in the cup and sticks the label on the tab', () => {
    const c = ctx();
    const pilot = folderPilot(c);
    const t = run(pilot, 0, WRITE_END - 0.001, 400);
    expect(at(c.scene, 'marker-tip').distanceTo(v(CUP_TIP))).toBeLessThan(0.5);
    run(pilot, WRITE_END, 0.999, 200, t);
    expect(at(c.scene, 'new-label').distanceTo(v(tabLabel(0.25)))).toBeLessThan(0.5);
  });

  it('cheers in the finale and plays again from the start', () => {
    const c = ctx('', true);
    const pilot = folderPilot(c);
    let t = run(pilot, 0, 1, 400);
    t = run(pilot, 1, 1, 90, t);
    const fox = find(c.scene, 'pip');
    expect(fox.position.y).toBeGreaterThan(-180);
    run(pilot, 0, 0.05, 30, t);
    expect(find(c.scene, 'old-label').visible).toBe(true);
    expect(
      find(c.scene, 'marker-tip').getWorldPosition(new Vector3()).distanceTo(v(CUP_TIP)),
    ).toBeLessThan(0.5);
  });

  it('copes with stalled and odd frames', () => {
    const c = ctx();
    const pilot = folderPilot(c);
    expect(() => {
      pilot.update(0.5, 0, 0);
      pilot.update(Number.NaN, 0.1, 0.1);
      pilot.update(2, 0.2, 0.1);
      pilot.update(-1, 0.3, 0.1);
    }).not.toThrow();
  });
});
