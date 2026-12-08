import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { paintColor, rollerPilot } from './roller3d';
import {
  DRUM,
  EASEL,
  PAGE_3D,
  STAND,
  TRIP,
  flightAt,
  onPage,
  onStand,
  pageAt,
  pageCount,
  paintShare,
  paintedAt,
  rollFinale,
  rollPlan,
  stackOff,
  standOff,
  trayPoint,
} from './rollerPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 4) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#7c5cff'),
  thumbs: [] as string[],
  slices,
  mark: { text: 'CONFIDENTIAL', color: 'rgb(214 41 56)', angle: 45 },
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
  pilot: ReturnType<typeof rollerPilot>,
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

/** How far a point is in front of page i's paper on the easel. */
function offPage(p: Vector3, i: number, n: number) {
  const normal = new Vector3(0, Math.sin(EASEL.lean), Math.cos(EASEL.lean));
  return p
    .clone()
    .sub(v(onPage(0, 0, stackOff(i, n))))
    .dot(normal);
}

describe('watermark plan', () => {
  it('finishes each page when the flat scene counts it', () => {
    const n = 4;
    expect(paintedAt(0, n)).toBe(0);
    expect(paintedAt(0.5, n)).toBe(2);
    expect(paintedAt(1, n)).toBe(4);
    expect(paintedAt(Number.NaN, n)).toBe(0);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(30)).toBe(8);
    expect(pageCount(undefined)).toBe(4);
    for (let i = 0; i < n; i++) {
      expect(rollPlan((i + 1) / n - 0.001, n).page).toBe(i);
      expect(paintShare(i, (i + 1) / n - 0.001, n)).toBe(1);
      expect(paintShare(i, (i + 1) / n + 0.001, n)).toBe(1);
    }
  });

  it('dips in the tray, then rolls down the page in strokes', () => {
    const n = 4;
    const steps = new Set<string>();
    let lowest = Infinity;
    let wet = Infinity;
    for (let k = 0; k < 1; k += 0.005) {
      const plan = rollPlan((1 + k) / n, n);
      steps.add(plan.step);
      if (plan.step === 'dip') {
        expect(plan.drum.z).toBeGreaterThan(trayPoint(-1).z - 0.01);
        expect(plan.drum.z).toBeLessThan(trayPoint(1).z + 0.01);
      }
      if (plan.step === 'roll') {
        // On the paper, never below where the paint has got to, and the paint only moves down.
        expect(Math.abs(offPage(v(plan.drum), 1, n) - DRUM.r)).toBeLessThan(0.01);
        expect(plan.wet).toBeLessThanOrEqual(wet + 1e-9);
        wet = plan.wet;
        const y = (plan.drum.y + EASEL.ledge) / Math.cos(EASEL.lean) - (1 + PAGE_3D.h / 2);
        expect(y).toBeGreaterThan(plan.wet - 0.05);
        lowest = Math.min(lowest, y);
      }
    }
    expect([...steps]).toEqual(['toTray', 'dip', 'toPage', 'roll', 'lift']);
    expect(lowest).toBeLessThan(-PAGE_3D.h / 2 + DRUM.r + 2);
    // Loaded at the top, nearly dry by the bottom.
    expect(rollPlan((1 + TRIP.toPage + 0.01) / n, n).load).toBeGreaterThan(0.9);
    expect(rollPlan((1 + TRIP.roll - 0.01) / n, n).load).toBeLessThan(0.4);
  });

  it('flies each finished page from the easel to the stand, one at a time', () => {
    const n = 4;
    expect(pageAt(0, 0.1, n).where).toBe('stack');
    expect(pageAt(0, 0.26, n).where).toBe('fly');
    expect(pageAt(0, 0.4, n).where).toBe('stand');
    expect(pageAt(3, 1, n, -1).where).toBe('fly');
    expect(pageAt(3, 1, n, 2).where).toBe('stand');
    expect(v(flightAt(1, n, 0)).distanceTo(v(onPage(0, 0, stackOff(1, n))))).toBeLessThan(1e-6);
    expect(v(flightAt(1, n, 1)).distanceTo(v(onStand(0, 0, standOff(1))))).toBeLessThan(1e-6);
    expect(standOff(2)).toBeGreaterThan(standOff(1));
    expect(STAND.x).toBeGreaterThan(EASEL.x + PAGE_3D.w);
  });

  it('parks the roller, then cheers', () => {
    expect(rollFinale(0).park).toBe(0);
    expect(rollFinale(0.6).park).toBe(1);
    expect(rollFinale(0.5).cheer).toBe(0);
    expect(rollFinale(1.2).cheer).toBe(1);
  });

  it('reads the mark colours the tool sends', () => {
    const fallback = new Color('#7c5cff');
    expect(paintColor('rgb(214 41 56)', fallback).getHexString()).toBe('d62938');
    expect(paintColor('rgb(10, 20, 30)', fallback).getHexString()).toBe('0a141e');
    expect(paintColor('#3ddc97', fallback).getHexString()).toBe('3ddc97');
    expect(paintColor('var(--violet)', fallback).getHexString()).toBe('7c5cff');
    expect(paintColor(undefined, fallback).getHexString()).toBe('d6293a');
  });
});

describe('watermark in 3D', () => {
  it('keeps the drum on the page and the pole in the paw through a whole run', () => {
    const n = 4;
    const c = ctx(n);
    const pilot = rollerPilot(c);
    let worst = 0;
    let checked = 0;
    run(pilot, 0, 0.999, 600, 0, (p) => {
      const plan = rollPlan(p, n);
      const drum = at(c.scene, 'roller-drum');
      expect(drum.distanceTo(v(plan.drum))).toBeLessThan(1e-6);
      // The sleeve's middle sits on the line from the paw toward the drum.
      const paw = at(c.scene, 'pip-paw-R');
      const sleeve = at(c.scene, 'roller-sleeve');
      const toDrum = drum.clone().sub(paw).normalize();
      const rel = sleeve.clone().sub(paw);
      worst = Math.max(
        worst,
        rel
          .clone()
          .sub(toDrum.multiplyScalar(rel.dot(toDrum)))
          .length(),
      );
      if (plan.step === 'roll') {
        checked++;
        expect(Math.abs(offPage(drum, plan.page, n) - DRUM.r)).toBeLessThan(0.01);
      }
    });
    expect(checked).toBeGreaterThan(200);
    // The pole bends at the frame, so allow a little.
    expect(worst).toBeLessThan(6);
  }, 20000);

  it('paints the pages, sends them to the stand, parks the roller and cheers; replays from the start', () => {
    const n = 3;
    const c = ctx(n);
    const pilot = rollerPilot(c);
    let t = run(pilot, 0, 0.999, 240);
    t = run(pilot, 1, 1, 120, t);
    for (let i = 0; i < n; i++) {
      const page = at(c.scene, `roller-page-${i}`);
      expect(page.distanceTo(v(onStand(0, 0, standOff(i))))).toBeLessThan(3);
    }
    const drum = at(c.scene, 'roller-drum');
    expect(drum.distanceTo(v(trayPoint(1)))).toBeLessThan(10);
    // Both paws up in the cheer.
    expect(at(c.scene, 'pip-paw-L').y).toBeGreaterThan(at(c.scene, 'pip').y + 40);
    expect(at(c.scene, 'pip-paw-R').y).toBeGreaterThan(at(c.scene, 'pip').y + 40);
    // A replay puts every page back on the easel.
    run(pilot, 0, 0.05, 10, t);
    for (let i = 0; i < n; i++) {
      const page = at(c.scene, `roller-page-${i}`);
      expect(page.distanceTo(v(onPage(0, 0, stackOff(i, n))))).toBeLessThan(1.5);
    }
  });

  it('wears the painter hat and holds the paint can', () => {
    const c = ctx();
    const pilot = rollerPilot(c);
    run(pilot, 0, 0.3, 30);
    const head = at(c.scene, 'painter-hat');
    expect(head.y).toBeGreaterThan(at(c.scene, 'pip').y + 70);
    expect(at(c.scene, 'paint-can').distanceTo(at(c.scene, 'pip-paw-L'))).toBeLessThan(1);
  });

  it('copes with stalled frames', () => {
    const c = ctx(2);
    const pilot = rollerPilot(c);
    pilot.update(0.3, 1, 0);
    pilot.update(0.3, 1, 0);
    pilot.update(Number.NaN, 1.1, 0.1);
    expect(Number.isFinite(at(c.scene, 'roller-drum').x)).toBe(true);
  });
});
