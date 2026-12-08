import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { stampPilot } from './stamp3d';
import {
  PAD_3D,
  TRAY,
  flightAt,
  markSpot,
  onBoard,
  onTray,
  padPoint,
  pageAt,
  pageCount,
  stackOff,
  stampFinale,
  stampPlan,
  stampedAt,
  trayOff,
} from './stampPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 5, labels?: (string | null)[]) => ({
  scene: new Scene(),
  track,
  pip: new Color('#7c5cff'),
  accent: new Color('#ff6b8b'),
  thumbs: [] as string[],
  slices,
  labels,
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
  pilot: ReturnType<typeof stampPilot>,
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

describe('page numbers plan', () => {
  it('stamps each page when the flat scene counts it', () => {
    const n = 5;
    expect(stampedAt(0, n)).toBe(0);
    expect(stampedAt(0.4, n)).toBe(2);
    expect(stampedAt(1, n)).toBe(5);
    expect(stampedAt(Number.NaN, n)).toBe(0);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(30)).toBe(8);
    expect(pageCount(Number.NaN)).toBe(5);
    // Contact is right at the end of each page's slice.
    for (let i = 0; i < n; i++) {
      const before = stampPlan((i + 1) / n - 0.0005, n);
      expect(before.step).toBe('thump');
      expect(before.page).toBe(i);
    }
  });

  it('dabs the pad, then comes down on the corner the user picked', () => {
    const n = 4;
    for (const pos of ['top-left', 'bottom-center', 'bottom-right'] as const) {
      const dab = stampPlan((0 + 0.45) / n, n, pos);
      expect(dab.step).toBe('dab');
      expect(Math.abs(dab.face.x - PAD_3D.x)).toBeLessThan(0.01);
      const hit = stampPlan(1 / n - 1e-6, n, pos);
      const s = markSpot(pos);
      expect(v(hit.face).distanceTo(v(onBoard(s.x, s.y, stackOff(0, n) + 0.25)))).toBeLessThan(0.1);
    }
    // At the bottom of a dab the face sits in the felt.
    let deepest = 0;
    for (let k = 0.35; k < 0.55; k += 0.002) deepest = Math.max(deepest, stampPlan(k / n, n).press);
    expect(deepest).toBeGreaterThan(0.9);
    expect(stampPlan(0.5 / n, n).face.y).toBeLessThan(padPoint().y + 12.1);
  });

  it('only hovers over a page that keeps no number', () => {
    const n = 3;
    const bare = (i: number) => i !== 0;
    const hit = stampPlan(1 / n - 1e-6, n, 'bottom-center', bare);
    expect(hit.skip).toBe(true);
    const s = markSpot('bottom-center');
    expect(v(hit.face).distanceTo(v(onBoard(s.x, s.y, stackOff(0, n))))).toBeGreaterThan(5);
  });

  it('flies a stamped page to the tray during the next trip', () => {
    const n = 4;
    expect(pageAt(1, 0.2, n).where).toBe('stack');
    expect(pageAt(0, 0.26, n).where).toBe('fly');
    expect(pageAt(0, 0.4, n).where).toBe('tray');
    expect(pageAt(3, 1, n).where).toBe('fly');
    expect(pageAt(3, 1, n, 1).where).toBe('tray');
    expect(v(flightAt(1, n, 0)).distanceTo(v(onBoard(0, 0, stackOff(1, n))))).toBeLessThan(0.01);
    expect(v(flightAt(1, n, 1)).distanceTo(v(onTray(0, 0, trayOff(1))))).toBeLessThan(0.01);
    // Never more than one page in the air.
    for (let p = 0; p < 1; p += 0.003) {
      const flying = [0, 1, 2, 3].filter((i) => pageAt(i, p, n).where === 'fly' && i < 3);
      expect(flying.length).toBeLessThanOrEqual(1);
    }
  });

  it('runs the finale beats in order', () => {
    expect(stampFinale(0).park).toBe(0);
    expect(stampFinale(0.6).park).toBe(1);
    expect(stampFinale(0.8).square).toBe(1);
    expect(stampFinale(0.7).cheer).toBe(0);
    expect(stampFinale(1.1).cheer).toBe(1);
  });
});

describe('page numbers in 3D', () => {
  // Four corners of 600 frames each: slow when the whole suite runs at once.
  it('keeps the rubber face on its target every frame', { timeout: 20_000 }, () => {
    for (const pos of ['bottom-center', 'top-right', 'bottom-left', 'top-left'] as const) {
      const c = { ...ctx(5), position: pos };
      const pilot = stampPilot(c);
      let worst = 0;
      run(pilot, 0, 0.995, 600, 0, (p) => {
        const want = v(stampPlan(p, 5, pos).face);
        worst = Math.max(worst, at(c.scene, 'stamp-face').distanceTo(want));
      });
      expect(worst).toBeLessThan(1.5);
    }
  });

  it('keeps the tally counter in the left paw by the chest', () => {
    const c = ctx(4);
    const pilot = stampPilot(c);
    run(pilot, 0, 0.6, 120);
    const paw = at(c.scene, 'pip-paw-L');
    expect(at(c.scene, 'tally-counter').distanceTo(paw)).toBeLessThan(8);
    expect(paw.y).toBeGreaterThan(at(c.scene, 'pip').y + 20);
  });

  it('moves pages from the board to the tray and squares them in the finale', () => {
    const c = ctx(4);
    const pilot = stampPilot(c);
    pilot.update(0, 0, 1 / 60);
    const first = at(c.scene, 'stamp-page-0');
    expect(first.x).toBeCloseTo(onBoard(0, 0, 0).x, 0);
    let t = run(pilot, 0, 1, 240);
    t = run(pilot, 1, 1, 80, t);
    for (let i = 0; i < 4; i++) {
      expect(Math.abs(at(c.scene, `stamp-page-${i}`).x - TRAY.x)).toBeLessThan(0.2);
    }
    // The stamp stands on its pad and Pip has both paws up.
    expect(at(c.scene, 'stamp-face').distanceTo(v(padPoint()))).toBeLessThan(0.5);
    expect(at(c.scene, 'pip-paw-L').y).toBeGreaterThan(at(c.scene, 'pip').y + 40);
    // A replay picks the stamp back up and restacks the pages.
    run(pilot, 0, 0, 10, t);
    expect(Math.abs(at(c.scene, 'stamp-page-3').x - onBoard(0, 0, 0).x)).toBeLessThan(1);
    expect(at(c.scene, 'stamp-face').distanceTo(v(padPoint()))).toBeGreaterThan(5);
  });

  it('shows the ink ring only for pages that get a number', () => {
    const c = ctx(3, [null, 'Page 1', 'Page 2']);
    const pilot = stampPilot(c);
    const ring = () =>
      (find(c.scene, 'thump-ring') as unknown as { material: { opacity: number } }).material
        .opacity;
    // The bare first page: no ring as progress passes its mark.
    let t = run(pilot, 0, 1 / 3 - 0.01, 60);
    t = run(pilot, 1 / 3 - 0.01, 1 / 3 + 0.01, 4, t);
    expect(ring()).toBe(0);
    // The second page gets its number and the ring flashes.
    t = run(pilot, 1 / 3 + 0.01, 2 / 3 - 0.01, 60, t);
    run(pilot, 2 / 3 - 0.01, 2 / 3 + 0.01, 4, t);
    expect(ring()).toBeGreaterThan(0.3);
  });

  it('copes with stalled frames and jumps', () => {
    const c = ctx();
    const pilot = stampPilot(c);
    pilot.update(0.3, 0, 0);
    pilot.update(0.3, 0, 0);
    pilot.update(0.9, 0.1, 0.5);
    pilot.update(Number.NaN, 0.2, 1 / 60);
    const pos = at(c.scene, 'stamp-face');
    expect(Number.isFinite(pos.x + pos.y + pos.z)).toBe(true);
  });
});
