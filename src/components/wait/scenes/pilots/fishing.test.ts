import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { fishingPilot } from './fishing3d';
import {
  BUCKET_3D,
  CATCH,
  FISH_FLOOR,
  FISH_W,
  FLOAT_AT,
  POND_3D,
  SHOW_IN_BUCKET,
  bucketSlot,
  catchCount,
  catchPlan,
  caughtAt,
  fishFinale,
  pondPoint,
} from './fishingPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 5) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#3ddc97'),
  thumbs: [] as string[],
  slices,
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
  pilot: ReturnType<typeof fishingPilot>,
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

describe('extract images plan', () => {
  it('counts catches exactly like the flat scene', () => {
    expect(catchCount(undefined)).toBe(5);
    expect(catchCount(0)).toBe(1);
    expect(catchCount(3.4)).toBe(3);
    expect(catchCount(Number.NaN)).toBe(5);
    expect(caughtAt(0, 4)).toBe(0);
    expect(caughtAt(0.5, 4)).toBe(2);
    expect(caughtAt(1, 4)).toBe(4);
    expect(caughtAt(Number.NaN, 4)).toBe(0);
  });

  it('casts, waits, bites, strikes, reels, swings and drops in that order', () => {
    const n = 4;
    const steps: string[] = [];
    for (let k = 0; k < 1; k += 0.005) {
      const s = catchPlan((1 + k) / n, n).step;
      if (steps[steps.length - 1] !== s) steps.push(s);
    }
    expect(steps).toEqual(['cast', 'wait', 'bite', 'strike', 'reel', 'swing', 'drop']);
    // The card only shows once Pip strikes; the reel only turns while winding in.
    expect(catchPlan((1 + CATCH.bite - 0.01) / n, n).card).toBe(false);
    expect(catchPlan((1 + CATCH.strike) / n, n).card).toBe(true);
    const a = catchPlan((1 + CATCH.strike + 0.01) / n, n).crank;
    const b = catchPlan((1 + CATCH.reel - 0.01) / n, n).crank;
    expect(b - a).toBeGreaterThan(Math.PI * 4);
  });

  it('lowers the card all the way into the bucket just as the catch is counted', () => {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const before = catchPlan((i + 1) / n - 0.0005, n);
      expect(before.step).toBe('drop');
      expect(before.index).toBe(i);
      expect(before.caught).toBe(i);
      expect(before.hook).toEqual({ mode: 'lower', k: 1 });
    }
  });

  it('pulls the float under on the bite and twitches it before', () => {
    const n = 3;
    const nibbles = [0.24, 0.27, 0.3].map((k) => catchPlan((1 + k) / n, n).nibble);
    expect(Math.max(...nibbles)).toBeGreaterThan(0.3);
    expect(catchPlan((1 + CATCH.bite - 0.001) / n, n).dip).toBe(1);
    expect(catchPlan((1 + 0.15) / n, n).dip).toBe(0);
  });

  it('keeps the pond, the float and the bucket inside the scene', () => {
    const corners = [pondPoint(-1, -1), pondPoint(1, -1), pondPoint(-1, 1), pondPoint(1, 1)];
    corners.forEach((c) => {
      expect(c.x).toBeGreaterThan(0);
      expect(c.x).toBeLessThan(FISH_W);
      // The front edge stays on the bank, not under the floor.
      expect(-c.y).toBeLessThanOrEqual(FISH_FLOOR);
    });
    expect(Math.abs(FLOAT_AT.x - POND_3D.x)).toBeLessThan(POND_3D.w / 2);
    for (let j = 0; j < SHOW_IN_BUCKET; j++) {
      const s = bucketSlot(j, SHOW_IN_BUCKET);
      expect(Math.abs(s.at.x - BUCKET_3D.x)).toBeLessThan(BUCKET_3D.r);
    }
  });

  it('parks the rod, then cheers', () => {
    expect(fishFinale(0).park).toBe(0);
    expect(fishFinale(0).cheer).toBe(0);
    expect(fishFinale(2).park).toBe(1);
    expect(fishFinale(2).cheer).toBe(1);
    expect(fishFinale(0.75).hop).toBeGreaterThan(0.5);
  });
});

describe('extract images in 3D', () => {
  it('keeps the rod in the right paw and the left paw on the crank', { timeout: 20_000 }, () => {
    const c = ctx(4);
    const pilot = fishingPilot(c);
    let rodWorst = 0;
    let crankWorst = 0;
    run(pilot, 0, 0.999, 480, 0, () => {
      rodWorst = Math.max(rodWorst, at(c.scene, 'rod').distanceTo(at(c.scene, 'pip-paw-R')));
      crankWorst = Math.max(
        crankWorst,
        at(c.scene, 'crank-knob').distanceTo(at(c.scene, 'pip-paw-L')),
      );
    });
    expect(rodWorst).toBeLessThan(0.01);
    expect(crankWorst).toBeLessThan(1.5);
  });

  it('hangs the card from the hook while it is reeled in and swung', () => {
    const c = ctx(4);
    const pilot = fishingPilot(c);
    const k = (CATCH.reel + CATCH.swing) / 2;
    run(pilot, 0, k / 4, 90);
    const card = find(c.scene, 'card-0');
    expect(card.visible).toBe(true);
    expect(card.getWorldPosition(new Vector3()).distanceTo(at(c.scene, 'hook'))).toBeLessThan(0.01);
    // The hook hangs below the tip of the rod.
    const tip = at(c.scene, 'rod-tip');
    expect(at(c.scene, 'hook').y).toBeLessThan(tip.y - 10);
    expect(find(c.scene, 'card-1').visible).toBe(false);
  });

  it('sinks the float on the bite and the hook waits under the water', () => {
    const c = ctx(4);
    const pilot = fishingPilot(c);
    run(pilot, 0, 0.2 / 4, 30);
    expect(find(c.scene, 'float').visible).toBe(true);
    expect(at(c.scene, 'float').distanceTo(v(FLOAT_AT))).toBeLessThan(3);
    expect(at(c.scene, 'hook').y).toBeLessThan(FLOAT_AT.y);
    run(pilot, 0.2 / 4, (CATCH.bite - 0.002) / 4, 20, 1);
    expect(find(c.scene, 'float').visible).toBe(false);
  });

  it('ends with the newest cards in the bucket, the rod parked and Pip cheering, then replays', () => {
    const c = ctx(6);
    const pilot = fishingPilot(c);
    const t = run(pilot, 0, 1, 360);
    run(pilot, 1, 1, 120, t);
    const shown: number[] = [];
    for (let i = 0; i < 6; i++) if (find(c.scene, `card-${i}`).visible) shown.push(i);
    expect(shown).toEqual([2, 3, 4, 5]);
    shown.forEach((i) => {
      const p = find(c.scene, `card-${i}`).getWorldPosition(new Vector3());
      expect(Math.abs(p.x - BUCKET_3D.x)).toBeLessThan(BUCKET_3D.r);
    });
    expect(find(c.scene, 'fishing-line').visible).toBe(false);
    // The rod's butt rests on the floor by the bucket.
    const rod = find(c.scene, 'rod');
    const butt = rod.localToWorld(new Vector3(0, -12, 0));
    expect(butt.y).toBeCloseTo(-FISH_FLOOR + 1, 1);
    expect(at(c.scene, 'pip-paw-R').y).toBeGreaterThan(-FISH_FLOOR + 25 * 1.8);
    run(pilot, 0, 0.02, 5, t + 3);
    for (let i = 0; i < 6; i++) expect(find(c.scene, `card-${i}`).visible).toBe(false);
  });

  it('copes with stalled frames and bad progress', () => {
    const c = ctx(Number.NaN);
    const pilot = fishingPilot(c);
    expect(() => {
      pilot.update(Number.NaN, 0, 0);
      pilot.update(0.5, 0, 0);
      pilot.update(Infinity, 1, 0);
      pilot.update(-1, 2, 0.5);
    }).not.toThrow();
  });
});
