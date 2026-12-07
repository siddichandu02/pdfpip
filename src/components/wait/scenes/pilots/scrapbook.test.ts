import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { scrapbookPilot } from './scrapbook3d';
import {
  BOOK,
  HOME_X,
  PIN_GAP,
  SLOTS,
  SPINE,
  bookFinale,
  bookTrip,
  onPage,
  pinSpot,
  pinnedAt,
  pressLift,
} from './scrapbookPlan';

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#3ddc97'),
  thumbs: [] as string[],
});

function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(
  pilot: ReturnType<typeof scrapbookPilot>,
  a: number,
  b: number,
  frames: number,
  t0 = 0,
) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  }
  return t;
}

describe('scrapbook plan', () => {
  it('pins one photo per share of the progress', () => {
    expect(pinnedAt(0)).toBe(0);
    expect(pinnedAt(0.26)).toBe(1);
    expect(pinnedAt(0.999)).toBe(SLOTS.length - 1);
    expect(pinnedAt(1)).toBe(SLOTS.length);
    expect(pinnedAt(Number.NaN)).toBe(0);
    expect(pinnedAt(4)).toBe(SLOTS.length);
  });

  it('fetches, carries and presses each photo in turn', () => {
    expect(bookTrip(0.01)).toMatchObject({ act: 'fetch', i: 0, standX: HOME_X });
    expect(bookTrip(0.12).act).toBe('carry');
    expect(bookTrip(0.2)).toMatchObject({ act: 'press', i: 0 });
    expect(bookTrip(0.2).standX).toBeCloseTo(pinSpot(0).x - PIN_GAP);
    expect(bookTrip(0.7)).toMatchObject({ act: 'press', i: 2 });
    expect(bookTrip(1).act).toBe('finale');
    // Walking over is smooth: never a jump in where Pip stands.
    for (let p = 0; p + 0.002 < 1; p += 0.002) {
      expect(Math.abs(bookTrip(p + 0.002).standX - bookTrip(p).standX)).toBeLessThan(15);
    }
  });

  it('pushes the pin home at the end of each press', () => {
    expect(pressLift(0)).toBeGreaterThan(10);
    expect(pressLift(0.5)).toBe(3);
    expect(pressLift(1)).toBe(0);
  });

  it('puts each pin on the top edge of its print, inside the pages', () => {
    SLOTS.forEach((s, i) => {
      const spot = pinSpot(i);
      expect(spot.y).toBeLessThan(s.y);
      expect(spot.x).toBeGreaterThan(SPINE - BOOK.page);
      expect(spot.x).toBeLessThan(SPINE + BOOK.page);
      expect(spot.y).toBeGreaterThan(BOOK.top);
    });
  });

  it('claps the book shut before the ribbon and the bow', () => {
    const shut = bookFinale(0.5);
    expect(shut.close).toBe(1);
    expect(shut.ribbon).toBe(0);
    expect(bookFinale(0.3).close).toBeLessThan(0.5);
    expect(bookFinale(0.9).ribbon).toBe(1);
    expect(bookFinale(2).bow).toBe(1);
    expect(bookFinale(2).cheer).toBe(1);
  });
});

describe('scrapbook in 3D', () => {
  it('presses each pin home exactly on its spot', () => {
    const c = ctx();
    const pilot = scrapbookPilot(c);
    // Settle at home, then stop in the middle of plucking the pin.
    run(pilot, 0, 0.04, 120);
    expect(at(c.scene, 'pip').x).toBeCloseTo(HOME_X, 0);
    // Every photo: the pin's point lands on its spot when pushed home.
    let t = 1;
    for (let i = 0; i < SLOTS.length; i++) {
      const done = (i + 0.97) / SLOTS.length;
      t = run(pilot, i / SLOTS.length, done, 150, t);
      const s = pinSpot(i);
      const w = onPage(s.x, s.y, -3);
      const tip = at(c.scene, 'pin-tip');
      expect(tip.distanceTo(new Vector3(w.x, w.y, w.z))).toBeLessThan(1.5);
    }
  });

  it('plucks the pin from the cushion on its wrist', () => {
    const c = ctx();
    const pilot = scrapbookPilot(c);
    // Halfway through the first fetch's plucking, the paw is down at the cushion.
    run(pilot, 0, 0.25 * 0.3 * 0.275, 60);
    const paw =
      find(c.scene, 'pin-tip').parent?.parent?.getWorldPosition(new Vector3()) ?? new Vector3();
    const cushion = at(c.scene, 'pin-cushion');
    expect(paw.distanceTo(cushion)).toBeLessThan(7);
  });

  it('leaves each print in its slot, then shuts the book over them', () => {
    const c = ctx();
    const pilot = scrapbookPilot(c);
    let t = run(pilot, 0, 0.99, 400);
    for (let i = 0; i < SLOTS.length - 1; i++) {
      expect(at(c.scene, `print-${i}`).distanceTo(at(c.scene, `slot-${i}`))).toBeLessThan(0.01);
      expect(find(c.scene, `print-pin-${i}`).visible).toBe(true);
    }
    const left = find(c.scene, 'book-left');
    expect(left.rotation.y).toBe(0);
    expect(find(c.scene, 'ribbon').visible).toBe(false);
    // The last pin goes in and the finale plays.
    t = run(pilot, 1, 1, 150, t);
    expect(left.rotation.y).toBeCloseTo(Math.PI);
    expect(find(c.scene, 'ribbon').visible).toBe(true);
    expect(find(c.scene, 'bow').visible).toBe(true);
    // The left page's prints rode over with it, still in their slots.
    expect(at(c.scene, 'print-0').distanceTo(at(c.scene, 'slot-0'))).toBeLessThan(0.01);
    expect(at(c.scene, 'slot-0').x).toBeGreaterThan(SPINE);
    // Play again: the book opens and the prints go back to Pip.
    run(pilot, 0, 0.01, 10, t);
    expect(left.rotation.y).toBe(0);
    expect(find(c.scene, 'print-pin-0').visible).toBe(false);
    expect(find(c.scene, 'ribbon').visible).toBe(false);
  });

  it('survives a stalled frame and odd progress', () => {
    const c = ctx();
    const pilot = scrapbookPilot(c);
    pilot.update(0.4, 1, 1 / 60);
    pilot.update(0.42, 4, 3);
    pilot.update(Number.NaN, 4.1, 0.1);
    pilot.update(7, 4.2, 0.1);
    const pip = at(c.scene, 'pip');
    expect(Number.isFinite(pip.x)).toBe(true);
    expect(Number.isFinite(at(c.scene, 'print-1').x)).toBe(true);
  });
});
