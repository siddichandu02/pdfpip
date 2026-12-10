import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { boardPilot } from './board3d';
import {
  BOARD,
  BOARD_FLOOR,
  BULBS,
  COUNT,
  SINK,
  dartArc,
  dartTrip,
  flightOf,
  landAt,
  litAt,
  onBoard,
  pinSpot,
  pinnedAt,
  swing,
  boardFinale,
} from './boardPlan';

describe('board plan', () => {
  it('pins photos and lights bulbs like the flat scene always did', () => {
    for (let i = 0; i <= 200; i++) {
      const p = i / 200;
      const flat = Math.min(COUNT, Math.floor(p * COUNT * 1.08 + 0.001));
      expect(pinnedAt(p)).toBe(flat);
      const lit = p >= 1 ? BULBS.length : Math.floor((flat / COUNT) * (BULBS.length - 1));
      expect(litAt(p)).toBe(lit);
    }
    expect(pinnedAt(Number.NaN)).toBe(0);
    expect(pinnedAt(4)).toBe(COUNT);
  });

  it('lands each dart right as its photo is counted', () => {
    for (let i = 0; i < COUNT; i++) {
      expect(pinnedAt(landAt(i) + 1e-6)).toBe(i + 1);
      expect(pinnedAt(landAt(i) - 1e-3)).toBe(i);
      // Just before it lands, the dart is still in the air, nearly there.
      const trip = dartTrip(landAt(i) - 1e-4);
      expect(trip.act).toBe('throw');
      expect(trip.i).toBe(i);
      expect(flightOf(trip.k)).toBeGreaterThan(0.95);
    }
  });

  it('loads, aims and throws in order for every photo, then admires and cheers', () => {
    const order = { load: 0, aim: 1, throw: 2 } as const;
    let last = { i: 0, step: 0 };
    for (let n = 0; n < 2000; n++) {
      const trip = dartTrip(n / 2000);
      if (trip.act === 'admire' || trip.act === 'finale') continue;
      const step = order[trip.act];
      if (trip.i === last.i) expect(step).toBeGreaterThanOrEqual(last.step);
      else expect(trip.i).toBe(last.i + 1);
      last = { i: trip.i, step };
    }
    expect(dartTrip(0.97).act).toBe('admire');
    expect(dartTrip(1).act).toBe('finale');
  });

  it('only lets the dart go late in the throw', () => {
    expect(flightOf(0)).toBe(0);
    expect(flightOf(0.1)).toBe(0);
    expect(flightOf(1)).toBe(1);
  });

  it('lobs the dart between the paw and the board', () => {
    const a = { x: 120, y: -80, z: 30 };
    const b = { x: 230, y: -60, z: 0 };
    expect(dartArc(a, b, 0)).toEqual(a);
    expect(dartArc(a, b, 1)).toEqual(b);
    // Higher than the straight line in the middle.
    expect(dartArc(a, b, 0.5).y).toBeGreaterThan((a.y + b.y) / 2 + 10);
  });

  it('keeps the slots on the board and the board in the scene', () => {
    for (let i = 0; i < COUNT; i++) {
      const s = pinSpot(i);
      expect(s.x).toBeGreaterThan(BOARD.x);
      expect(s.x).toBeLessThan(BOARD.x + BOARD.w);
      expect(s.y).toBeGreaterThan(BOARD.y);
      expect(s.y).toBeLessThan(BOARD.y + BOARD.h);
    }
    const top = onBoard(BOARD.x, BOARD.y);
    expect(-top.y).toBeGreaterThan(30);
    expect(top.z).toBeLessThan(0);
  });

  it('swings a landed photo and lets it settle', () => {
    expect(swing(-1)).toBe(0);
    expect(Math.abs(swing(0.12))).toBeGreaterThan(0.05);
    expect(Math.abs(swing(2))).toBeLessThan(0.01);
  });

  it('runs the wave of light before the cheer', () => {
    expect(boardFinale(0).wave).toBe(0);
    expect(boardFinale(0.4).cheer).toBe(0);
    expect(boardFinale(2).wave).toBe(1);
    expect(boardFinale(2).cheer).toBe(1);
  });
});

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#4cc9f0'),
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
  pilot: ReturnType<typeof boardPilot>,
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

/** Where photo i's dart point should end up: just behind the cork at its pin spot. */
const pinPoint = (i: number) => {
  const s = pinSpot(i);
  const w = onBoard(s.x, s.y, 0.35 - SINK);
  return new Vector3(w.x, w.y, w.z);
};

describe('board pilot', () => {
  it('builds the rug, easel, board, lights, cup and a dart and photo per slot', () => {
    const c = ctx();
    boardPilot(c);
    ['pip', 'rag-rug', 'easel', 'cork-board', 'light-string', 'dart-cup', 'held-dart'].forEach(
      (n) => expect(find(c.scene, n)).toBeTruthy(),
    );
    expect(find(c.scene, 'sweatband').parent?.parent).toBeTruthy();
    for (let i = 0; i < COUNT; i++) {
      expect(find(c.scene, `dart-${i}`)).toBeTruthy();
      expect(find(c.scene, `photo-${i}`)).toBeTruthy();
    }
    for (let i = 0; i < BULBS.length; i++) expect(find(c.scene, `bulb-${i}`)).toBeTruthy();
  });

  it('holds the dart in the throwing paw and the photo speared on it while aiming', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    // Photo 2 is up by the ear, mid aim.
    const p = landAt(1) + (landAt(2) - landAt(1)) * 0.45;
    expect(dartTrip(p).act).toBe('aim');
    run(pilot, 0, p, 200);
    expect(find(c.scene, 'held-dart').visible).toBe(true);
    const tip = at(c.scene, 'held-dart');
    expect(tip.distanceTo(at(c.scene, 'pip-paw-L'))).toBeLessThan(0.5);
    expect(at(c.scene, 'photo-2').distanceTo(tip)).toBeLessThan(16);
    expect(find(c.scene, 'dart-2').visible).toBe(false);
  });

  it('sinks every dart into its spot and hangs each photo under it', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    const t = run(pilot, 0, landAt(COUNT - 1) + 0.01, 500);
    // A second for the last dart to stop quivering.
    run(pilot, landAt(COUNT - 1) + 0.01, landAt(COUNT - 1) + 0.02, 60, t);
    for (let i = 0; i < COUNT; i++) {
      const dart = find(c.scene, `dart-${i}`);
      expect(dart.visible).toBe(true);
      const tip = dart.getObjectByName('dart-tip');
      expect(tip?.getWorldPosition(new Vector3()).distanceTo(pinPoint(i))).toBeLessThan(0.6);
      expect(at(c.scene, `photo-${i}`).distanceTo(pinPoint(i))).toBeLessThan(3.5);
    }
    expect(find(c.scene, 'held-dart').visible).toBe(false);
  });

  it('flies the dart from the paw to the board without a jump', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    const dart = find(c.scene, 'dart-3');
    let last: Vector3 | null = null;
    let worst = 0;
    let first: Vector3 | null = null;
    run(pilot, landAt(2) + 1e-4, landAt(3) + 1e-4, 240, 0, () => {
      if (!dart.visible) return;
      const tip = dart.getObjectByName('dart-tip')?.getWorldPosition(new Vector3());
      if (!tip) return;
      if (!first) first = tip.clone();
      if (last) worst = Math.max(worst, tip.distanceTo(last));
      last = tip;
    });
    expect(first).not.toBeNull();
    expect(worst).toBeLessThan(6);
  });

  it('wakes bulbs as photos go up and lights them all in the finale', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    const t = run(pilot, 0, 0.5, 200);
    const glowing = () =>
      Array.from({ length: BULBS.length }, (_, i) => find(c.scene, `bulb-${i}`)).filter(
        (b) =>
          ((b as unknown as { material: { emissiveIntensity: number } }).material
            .emissiveIntensity ?? 0) > 0,
      ).length;
    expect(glowing()).toBe(litAt(0.5));
    run(pilot, 1, 1, 120, t);
    expect(glowing()).toBe(BULBS.length);
    // Pip has hopped back down and turned toward the viewer to cheer.
    expect(find(c.scene, 'pip').position.y).toBeCloseTo(-BOARD_FLOOR, 1);
  });

  it('takes everything down when the story starts over', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    const t = run(pilot, 0, 0.7, 200);
    run(pilot, 0, 0, 5, t);
    for (let i = 0; i < COUNT; i++) expect(find(c.scene, `dart-${i}`).visible).toBe(false);
  });

  it('copes with stalled and repeated frames', () => {
    const c = ctx();
    const pilot = boardPilot(c);
    expect(() => {
      pilot.update(0.3, 1, 0);
      pilot.update(0.3, 1, 0);
      pilot.update(Number.NaN, 1.1, 0.1);
    }).not.toThrow();
  });
});
