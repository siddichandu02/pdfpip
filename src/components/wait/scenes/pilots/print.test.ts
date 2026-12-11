import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { printPilot } from './print3d';
import {
  BED,
  COUNT,
  DRUM_3D,
  DRUM,
  PHOTO,
  PITCH,
  TRAVEL,
  LINE,
  PRINT_SCALE,
  crankAngle,
  drumTurn,
  flightAt,
  flyArc,
  hangX,
  hungAt,
  printAct,
  printFinale,
  printedShare,
  printedAt,
  shiftAt,
  swingAt,
} from './printPlan';

describe('print plan', () => {
  it('moves the belt and counts prints the way the flat scene always has', () => {
    // The old rules, kept word for word.
    const travel = (COUNT - 1) * PITCH + PHOTO.w + 8;
    const old = (p: number) =>
      Array.from({ length: COUNT }, (_, i) => i).filter(
        (i) => 4 + i * PITCH + PHOTO.w <= p * travel,
      ).length;
    expect(TRAVEL).toBe(travel);
    for (let i = 0; i <= 1000; i++) {
      const p = i / 1000;
      expect(shiftAt(p)).toBeCloseTo(p * travel);
      expect(printedAt(p)).toBe(old(p));
    }
    expect(printedAt(0)).toBe(0);
    expect(printedAt(1)).toBe(COUNT);
    expect(shiftAt(Number.NaN)).toBe(0);
  });

  it('never counts backwards, turns the drum back as the belt runs and ends in the finale', () => {
    let last = 0;
    for (let i = 0; i <= 1000; i++) {
      const n = printedAt(i / 1000);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(drumTurn(0)).toBe(-0);
    expect(drumTurn(DRUM.r * Math.PI)).toBeCloseTo(-180);
    expect(printAct(0)).toBe('action');
    expect(printAct(0.99)).toBe('action');
    expect(printAct(1)).toBe('finale');
  });
});

describe('print plan in 3D', () => {
  it('prints each photo left to right as it passes the drum, done when the flat scene counts it', () => {
    for (let i = 0; i <= 1000; i++) {
      const p = i / 1000;
      const full = Array.from({ length: COUNT }, (_, k) => printedShare(k, p)).filter(
        (v) => v >= 1,
      ).length;
      expect(full).toBe(printedAt(p));
    }
    expect(printedShare(0, 0)).toBe(0);
    expect(printedShare(COUNT - 1, 1)).toBe(1);
  });

  it('flies each print to the line only after it is printed, the last one in the finale', () => {
    for (let k = 0; k < COUNT - 1; k++) {
      for (let i = 0; i <= 1000; i++) {
        const p = i / 1000;
        if (flightAt(k, p) > 0) expect(printedShare(k, p)).toBe(1);
      }
      expect(flightAt(k, 1)).toBe(1);
    }
    expect(flightAt(COUNT - 1, 1)).toBe(0);
    expect(flightAt(COUNT - 1, 1, 1)).toBe(1);
    expect(hungAt(1)).toBe(COUNT - 1);
    expect(hungAt(1, 1)).toBe(COUNT);
    expect(hungAt(0)).toBe(0);
  });

  it('hangs the prints apart along the line, between its ends', () => {
    for (let i = 0; i < COUNT; i++) {
      expect(hangX(i)).toBeGreaterThan(LINE.from);
      expect(hangX(i)).toBeLessThan(LINE.to);
      if (i) expect(hangX(i) - hangX(i - 1)).toBeGreaterThan(PHOTO.w * 0.7);
    }
    expect(BED.left).toBeLessThan(DRUM.x);
  });

  it('turns the wheel with the belt and moves smoothly in flight and on the line', () => {
    expect(crankAngle(0)).toBe(0);
    expect(crankAngle(TRAVEL)).toBeGreaterThan(Math.PI * 4);
    let last = flyArc(0);
    expect(last.lift).toBeCloseTo(0);
    for (let i = 1; i <= 100; i++) {
      const f = flyArc(i / 100);
      expect(Math.abs(f.k - last.k)).toBeLessThan(0.03);
      expect(Math.abs(f.lift - last.lift)).toBeLessThan(1.2);
      last = f;
    }
    expect(last.k).toBe(1);
    expect(last.lift).toBeCloseTo(0);
    expect(swingAt(0)).toBeCloseTo(0);
    expect(Math.abs(swingAt(3))).toBeLessThan(0.01);
  });

  it('runs the finale in order: last print, let go, cheer, hop', () => {
    const at = (s: number) => printFinale(s);
    expect(at(0).last).toBe(0);
    expect(at(0.7).last).toBe(1);
    expect(at(0.7).letGo).toBe(0);
    expect(at(1.1).letGo).toBe(1);
    expect(at(1.0).cheer).toBe(0);
    expect(at(1.4).cheer).toBe(1);
    expect(at(1.3).hop).toBe(0);
    expect(at(1.65).hop).toBeGreaterThan(0.9);
    expect(at(2.5).hop).toBe(0);
  });
});

const track: Track = (thing) => thing;
const ctx = (thumbs: string[] = []) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs,
  mark: { tiled: true },
});
function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

describe('print pilot', () => {
  it('builds the press, the flywheel, the drying line, the prints and Pip in a newspaper hat', () => {
    const c = ctx();
    printPilot(c);
    ['pip', 'press-bed', 'print-drum', 'ink-roller', 'flywheel', 'knob-near', 'news-hat'].forEach(
      (n) => expect(find(c.scene, n)).toBeTruthy(),
    );
    for (let i = 0; i < COUNT; i++) {
      expect(find(c.scene, `print-${i}`)).toBeTruthy();
      expect(find(c.scene, `peg-${i}`)).toBeTruthy();
    }
  });

  it('keeps the paw on the flywheel knob all the way round while the belt runs', () => {
    const c = ctx();
    const pilot = printPilot(c);
    let worst = 0;
    let t = 0;
    for (let i = 0; i <= 300; i++) {
      pilot.update(i / 301, (t += 1 / 60), 1 / 60);
      worst = Math.max(worst, at(c.scene, 'pip-paw-R').distanceTo(at(c.scene, 'knob-near')));
    }
    expect(worst).toBeLessThan(1.5);
  });

  it('turns the drum with the belt so it rolls on the photos without sliding', () => {
    const c = ctx();
    const pilot = printPilot(c);
    pilot.update(0.5, 1, 1 / 60);
    const drum = find(c.scene, 'print-drum');
    expect(drum.rotation.y * DRUM_3D.r).toBeCloseTo(shiftAt(0.5));
    expect(find(c.scene, 'flywheel').children[0]?.rotation.z).toBeCloseTo(
      -crankAngle(shiftAt(0.5)),
    );
  });

  it('flies the prints to the line without jumps and hangs them at their pegs', () => {
    const c = ctx();
    const pilot = printPilot(c);
    let t = 0;
    const last = Array.from({ length: COUNT }, (_, i) => at(c.scene, `print-${i}`));
    pilot.update(0, (t += 1 / 60), 1 / 60);
    last.forEach((v, i) => v.copy(at(c.scene, `print-${i}`)));
    let worst = 0;
    for (let k = 1; k <= 600; k++) {
      pilot.update(k / 600, (t += 1 / 60), 1 / 60);
      for (let i = 0; i < COUNT - 1; i++) {
        const v = at(c.scene, `print-${i}`);
        worst = Math.max(worst, v.distanceTo(last[i] as Vector3));
        last[i]?.copy(v);
      }
    }
    // The belt moves about 0.4 units a frame here; a flight covers more, but never leaps.
    expect(worst).toBeLessThan(4);
    for (let i = 0; i < COUNT - 1; i++) {
      const v = at(c.scene, `print-${i}`);
      expect(Math.abs(v.x - hangX(i))).toBeLessThan(3);
      expect(v.z).toBeCloseTo(LINE.z, 0);
    }
    // The last print is still on the bed until the finale sends it up.
    expect(at(c.scene, `print-${COUNT - 1}`).z).toBeGreaterThan(LINE.z + 5);
    for (let k = 0; k < 90; k++) pilot.update(1, (t += 1 / 60), 1 / 60);
    expect(Math.abs(at(c.scene, `print-${COUNT - 1}`).x - hangX(COUNT - 1))).toBeLessThan(3);
  });

  it('lets go of the wheel and cheers with both paws up in the finale', () => {
    const c = ctx();
    const pilot = printPilot(c);
    let t = 0;
    for (let k = 0; k <= 60; k++) pilot.update(k / 60, (t += 1 / 60), 1 / 60);
    for (let k = 0; k < 100; k++) pilot.update(1, (t += 1 / 60), 1 / 60);
    const pawL = at(c.scene, 'pip-paw-L');
    const pawR = at(c.scene, 'pip-paw-R');
    expect(pawR.distanceTo(at(c.scene, 'knob-near'))).toBeGreaterThan(5);
    // Shoulders sit about 30 model units up; both paws end above them.
    const shoulders = at(c.scene, 'pip').y + 30 * PRINT_SCALE;
    expect(pawR.y).toBeGreaterThan(shoulders);
    expect(pawL.y).toBeGreaterThan(shoulders);
  });

  it('starts over cleanly and survives stalled or odd frames', () => {
    const c = ctx(['data:image/png;base64,iVBORw0KGgo=']);
    const pilot = printPilot(c);
    let t = 0;
    for (let k = 0; k < 120; k++) pilot.update(1, (t += 1 / 60), 1 / 60);
    pilot.update(0, (t += 1 / 60), 1 / 60);
    for (let i = 0; i < COUNT; i++) expect(at(c.scene, `print-${i}`).z).toBeGreaterThan(LINE.z + 5);
    expect(() => {
      pilot.update(Number.NaN, t, 0);
      pilot.update(0.4, t, 0);
      pilot.update(2, (t += 0.5), 0.5);
    }).not.toThrow();
    find(c.scene, 'pip').traverse((o) => {
      expect(Number.isFinite(o.position.x)).toBe(true);
      expect(Number.isFinite(o.quaternion.w)).toBe(true);
    });
  });
});
