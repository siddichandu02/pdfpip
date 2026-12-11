import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { flipPilot } from './flip3d';
import {
  FIRST_FLIP,
  FLIP_PAGES,
  FLIP_STEP,
  GRAB,
  LET_GO,
  REST,
  boardUpAt,
  clapAt,
  flipAct,
  flipFinale,
  flipTrip,
  flipsAt,
  landAt,
  pageAngle,
  pileLeft,
  pinchAt,
} from './flipPlan';

const N = FLIP_PAGES;

describe('flip plan', () => {
  it('counts flips the way the flat scene always has', () => {
    // The old rule, kept word for word.
    const old = (p: number) =>
      p < 0.1 ? 0 : p >= 1 ? N : Math.min(N - 1, Math.floor(((p - 0.1) / 0.85) * N) + 1);
    for (let i = 0; i <= 1000; i++) expect(flipsAt(i / 1000)).toBe(old(i / 1000));
    expect(flipsAt(Number.NaN)).toBe(0);
    expect(flipAct(0)).toBe('intro');
    expect(flipAct(FIRST_FLIP)).toBe('action');
    expect(flipAct(1)).toBe('finale');
  });

  it('empties the pile as the pages fill, like the flat helper does', () => {
    expect(pileLeft(0)).toBe(3);
    expect(pileLeft(N)).toBe(0);
    for (let f = 1; f <= N; f++) expect(pileLeft(f)).toBeLessThanOrEqual(pileLeft(f - 1));
  });

  it('claps, reaches and flips for every page in order, landing right at the count', () => {
    const order = ['intro', 'clap', 'reach', 'flip', 'settle', 'wait'];
    let last = { sheet: 0, step: 'intro' };
    let flipped = -1;
    for (let i = 0; i <= 4000; i++) {
      const p = (i / 4000) * 0.9999;
      const trip = flipTrip(p);
      expect(trip.k).toBeGreaterThanOrEqual(0);
      expect(trip.k).toBeLessThanOrEqual(1.0001);
      if (trip.step === 'flip' || trip.step === 'clap' || trip.step === 'reach')
        expect(trip.sheet).toBe(flipsAt(p));
      if (trip.step === 'flip') flipped = Math.max(flipped, trip.sheet);
      if (trip.step === 'settle') expect(trip.sheet).toBe(flipsAt(p) - 1);
      if (trip.sheet === last.sheet && trip.step !== 'settle' && last.step !== 'settle')
        expect(order.indexOf(trip.step)).toBeGreaterThanOrEqual(order.indexOf(last.step));
      last = trip;
    }
    // Sheets 0..N-2 flip during the work; the last one flips in the finale.
    expect(flipped).toBe(N - 2);
    for (let n = 1; n < N; n++) {
      const before = flipTrip(landAt(n) - 1e-6);
      expect(before.step).toBe('flip');
      expect(before.k).toBeCloseTo(1, 3);
      expect(flipTrip(landAt(n) + 1e-6).step).toBe('settle');
    }
    expect(flipTrip(0.99).step).toBe('wait');
    expect(flipTrip(1).step).toBe('finale');
  });

  it('lifts the page gently, hands it off without a jolt and hangs it behind', () => {
    expect(pageAngle(0)).toBe(0);
    expect(pageAngle(GRAB)).toBeCloseTo(LET_GO);
    expect(pageAngle(1)).toBeCloseTo(REST);
    let prev = 0;
    let prevStep = 0;
    for (let i = 1; i <= 1000; i++) {
      const a = pageAngle(i / 1000);
      expect(a).toBeGreaterThanOrEqual(prev - 1e-9);
      const step = a - prev;
      if (i > 1) expect(Math.abs(step - prevStep)).toBeLessThan(0.0005);
      prevStep = step;
      prev = a;
    }
  });

  it('snaps the clapper shut and moves the board and paw without jumps', () => {
    expect(clapAt({ step: 'clap', k: 0.7 })).toBe(1);
    expect(clapAt({ step: 'clap', k: 1 })).toBe(0);
    expect(clapAt({ step: 'flip', k: 0.5 })).toBe(0);
    let up = boardUpAt(flipTrip(0));
    let pinch = 0;
    for (let i = 1; i <= 4000; i++) {
      const trip = flipTrip((i / 4000) * 0.9999);
      const u = boardUpAt(trip);
      expect(Math.abs(u - up)).toBeLessThan(0.05);
      up = u;
      const pi = pinchAt(trip);
      expect(Math.abs(pi - pinch)).toBeLessThan(0.08);
      pinch = pi;
    }
    expect(pinchAt({ step: 'flip', k: GRAB })).toBe(1);
    expect(pinchAt({ step: 'flip', k: 1 })).toBe(0);
  });

  it('flips the last page, claps a wrap, thumbs through, then cheers', () => {
    expect(flipFinale(0).last).toBe(0);
    expect(flipFinale(0.45).last).toBe(1);
    expect(flipFinale(0.4).wrap).toBe(1);
    expect(flipFinale(0.7).wrap).toBe(0);
    expect(flipFinale(0.5).thumb).toBe(0);
    expect(flipFinale(1.5).thumb).toBe(1);
    expect(flipFinale(3).thumb).toBe(0);
    expect(flipFinale(2.6).cheer).toBe(0);
    expect(flipFinale(3.2).cheer).toBe(1);
    expect(flipFinale(5).hop).toBe(0);
  });
});

const track: Track = (thing) => thing;
const ctx = (thumbs: string[] = []) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs,
  slices: 6,
});
function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(pilot: ReturnType<typeof flipPilot>, a: number, b: number, frames: number, t0 = 0) {
  let t = t0;
  for (let i = 0; i < frames; i++)
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  return t;
}

describe('flip pilot', () => {
  it('builds the book, the film strip, Pip in a beret and the clapperboard', () => {
    const c = ctx();
    flipPilot(c);
    ['pip', 'book', 'film-strip', 'beret', 'clapper', 'clapper-stick', 'play-head'].forEach((n) =>
      expect(find(c.scene, n)).toBeTruthy(),
    );
    for (let j = 0; j <= N; j++) expect(find(c.scene, `sheet-${j}`)).toBeTruthy();
    for (let i = 0; i < N; i++) expect(find(c.scene, `frame-${i}`).visible).toBe(false);
  });

  it('keeps the paw on the page corner from the pinch until it lets go', () => {
    const c = ctx();
    const pilot = flipPilot(c);
    let worst = 0;
    let t = 0;
    for (let n = 1; n < N; n++) {
      const start = n === 1 ? 0 : landAt(n - 1);
      for (let s = 0; s <= 40; s++) {
        const p = start + (landAt(n) - start) * (s / 40) - 1e-6;
        pilot.update(p, (t += 1 / 60), 1 / 60);
        const trip = flipTrip(p);
        const holding =
          (trip.step === 'reach' && trip.k >= 0.999) || (trip.step === 'flip' && trip.k <= GRAB);
        if (!holding) continue;
        const d = at(c.scene, 'pip-paw-R').distanceTo(at(c.scene, `corner-${trip.sheet}`));
        worst = Math.max(worst, d);
      }
    }
    expect(worst).toBeLessThan(1.5);
  });

  it('swings each page round the spiral and hangs it behind the book as it is counted', () => {
    const c = ctx();
    const pilot = flipPilot(c);
    let t = run(pilot, 0, landAt(2) + FLIP_STEP * 0.1, 300);
    t = run(pilot, landAt(2) + FLIP_STEP * 0.1, landAt(2) + FLIP_STEP * 0.1, 40, t);
    // Cover and page 1 are over, page 2 is on top.
    expect(-find(c.scene, 'sheet-0').rotation.x).toBeCloseTo(REST - (N + 1) * 0.02, 2);
    expect(-find(c.scene, 'sheet-1').rotation.x).toBeGreaterThan(Math.PI * 1.8);
    expect(find(c.scene, 'sheet-2').rotation.x).toBe(0);
    // Hung behind the back cover, so below the binding and behind the book.
    const hung = at(c.scene, 'corner-0');
    expect(hung.z).toBeLessThan(0);
    expect(-hung.y).toBeGreaterThan(100);
    expect(find(c.scene, 'frame-0').visible).toBe(true);
    expect(find(c.scene, 'frame-1').visible).toBe(true);
    expect(find(c.scene, 'frame-2').visible).toBe(false);
    // Mid-flip the page is up toward the viewer, not through the book.
    run(pilot, landAt(3) - FLIP_STEP * 0.12, landAt(3) - FLIP_STEP * 0.12, 2, t);
    const mid = -find(c.scene, 'sheet-2').rotation.x;
    expect(mid).toBeGreaterThan(LET_GO);
    expect(mid).toBeLessThan(REST);
  });

  it('claps the board before each flip and snaps it shut', () => {
    const c = ctx();
    const pilot = flipPilot(c);
    let t = run(pilot, 0, landAt(1), 120);
    const open = landAt(1) + FLIP_STEP * (0.15 + 0.25 * 0.7);
    t = run(pilot, landAt(1), open, 20, t);
    expect(find(c.scene, 'clapper-stick').rotation.z).toBeGreaterThan(0.5);
    run(pilot, open, landAt(1) + FLIP_STEP * 0.45, 20, t);
    expect(find(c.scene, 'clapper-stick').rotation.z).toBe(0);
  });

  it('flips the last page, thumbs through the pictures and fills the strip in the finale', () => {
    const c = ctx(['blob:a', 'blob:b', 'blob:c']);
    const pilot = flipPilot(c);
    let t = run(pilot, 0, 1, 300);
    t = run(pilot, 1, 1, 60, t);
    expect(-find(c.scene, `sheet-${N - 1}`).rotation.x).toBeCloseTo(REST, 0);
    for (let i = 0; i < N; i++) expect(find(c.scene, `frame-${i}`).visible).toBe(true);
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      t = run(pilot, 1, 1, 1, t);
      const front = find(c.scene, `sheet-${N}`).children[0];
      if (front) seen.add(front.name);
    }
    expect(seen.size).toBeGreaterThanOrEqual(N - 1);
    expect(find(c.scene, 'flutter-0').visible).toBe(true);
    run(pilot, 1, 1, 120, t);
    expect(find(c.scene, 'flutter-0').visible).toBe(false);
  });

  it('starts over cleanly and survives a stalled frame', () => {
    const c = ctx();
    const pilot = flipPilot(c);
    let t = run(pilot, 0, 1, 200);
    t = run(pilot, 0, 0, 10, t);
    for (let i = 0; i < N; i++) expect(find(c.scene, `frame-${i}`).visible).toBe(false);
    for (let j = 0; j <= N; j++) expect(find(c.scene, `sheet-${j}`).rotation.x).toBe(0);
    pilot.update(0.5, t + 5, 5);
    pilot.update(Number.NaN, t + 5.1, 0.1);
    expect(Number.isFinite(at(c.scene, 'pip-paw-R').x)).toBe(true);
  });
});
