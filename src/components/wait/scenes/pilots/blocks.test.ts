import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { makeGrid } from '../../../../lib/qr/code';
import type { Track } from '../../../pip3d/fox';
import { blocksPilot } from './blocks3d';
import type { BlockCode } from './pilot';
import {
  BUILD_END,
  CELL,
  GAP,
  N,
  WALL,
  blockAt,
  blockState,
  blocksAct,
  blocksFinale,
  blocksPlan,
  laidAt,
  layOrder,
  pieces,
  slot,
  sweptAt,
  tossAt,
} from './blocksPlan';

describe('blocks plan', () => {
  it('splits the code between the blocks without losing or doubling any of it', () => {
    const grid = makeGrid('https://example.com/menu', 'M');
    if (!grid) throw new Error('no grid');
    let dark = 0;
    for (let r = 0; r < grid.size; r++)
      for (let c = 0; c < grid.size; c++) if (grid.dark(r, c)) dark++;
    let area = 0;
    for (let row = 0; row < N; row++)
      for (let col = 0; col < N; col++)
        for (const q of pieces(grid.size, grid.dark, row, col)) {
          expect(q.x).toBeGreaterThanOrEqual(0);
          expect(q.y).toBeGreaterThanOrEqual(0);
          expect(q.x + q.w).toBeLessThanOrEqual(1 + 1e-9);
          expect(q.y + q.h).toBeLessThanOrEqual(1 + 1e-9);
          area += q.w * q.h;
        }
    // Block units: the whole wall is N x N, one module is (N / size)^2.
    expect(area).toBeCloseTo(dark * (N / grid.size) ** 2, 6);
  });

  it('lays the bottom row first, left to right', () => {
    expect(layOrder(N - 1, 0)).toBe(0);
    expect(layOrder(0, N - 1)).toBe(N * N - 1);
    for (let i = 0; i < N * N; i++) {
      const { row, col } = blockAt(i);
      expect(layOrder(row, col)).toBe(i);
    }
  });

  it('lands each block exactly when the flat count includes it', () => {
    for (let s = 0; s <= 400; s++) {
      const p = (s / 400) * BUILD_END;
      const inWall = Array.from({ length: N * N }, (_, i) => blockState(i, p)).filter(
        (b) => b.where === 'wall',
      ).length;
      expect(inWall).toBe(laidAt(p));
    }
  });

  it('has one block in the paw at a time and keeps the rest in the basket', () => {
    for (let s = 0; s <= 200; s++) {
      const p = (s / 200) * BUILD_END * 0.999;
      const states = Array.from({ length: N * N }, (_, i) => blockState(i, p).where);
      expect(states.filter((w) => w === 'paw').length).toBeLessThanOrEqual(1);
      const plan = blocksPlan(p);
      // Later blocks than the one in hand are still in the basket.
      states.slice(plan.block + 1).forEach((w) => expect(w).toBe('basket'));
    }
  });

  it('steps through pick, wind and toss for each block', () => {
    // Block 3 is picked up as block 2 lands (u = 2.5).
    const per = BUILD_END / (N * N);
    expect(blocksPlan(per * 2.5 + per * 0.05).step).toBe('pick');
    expect(blocksPlan(per * 2.5 + per * 0.4).step).toBe('wind');
    expect(blocksPlan(per * 2.5 + per * 0.8).step).toBe('toss');
    expect(blocksPlan(0.8).step).toBe('scan');
    expect(blocksPlan(1).step).toBe('finale');
  });

  it('tosses from the paw into the slot, arcing over the higher end', () => {
    const from = { x: 150, y: -94, z: 24 };
    const to = slot(0, 2);
    expect(tossAt(from, to, 0)).toEqual(from);
    const end = tossAt(from, to, 1);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    expect(end.z).toBeCloseTo(to.z);
    const peak = Math.max(...Array.from({ length: 50 }, (_, i) => tossAt(from, to, i / 49).y));
    expect(peak).toBeGreaterThan(Math.max(from.y, to.y) + 10);
  });

  it('puts the slots inside the wall outline', () => {
    const a = slot(0, 0);
    const b = slot(N - 1, N - 1);
    expect(a.x).toBe(WALL.x + CELL / 2);
    expect(-b.y).toBe(WALL.y + (N - 0.5) * CELL);
  });

  it('scans after the build and ends in the finale', () => {
    expect(blocksAct(0.5)).toBe('build');
    expect(blocksAct(BUILD_END)).toBe('scan');
    expect(blocksAct(1)).toBe('finale');
    expect(sweptAt(BUILD_END)).toBe(0);
    expect(sweptAt(0.99)).toBe(1);
    expect(blocksAct(Number.NaN)).toBe('build');
  });

  it('closes the wall up before the cheer', () => {
    expect(blocksFinale(0).close).toBe(0);
    expect(blocksFinale(1).close).toBe(1);
    expect(blocksFinale(0.3).cheer).toBe(0);
    expect(blocksFinale(1).cheer).toBe(1);
    expect(blocksFinale(0).logo).toBe(0);
    expect(blocksFinale(3).logo).toBeCloseTo(1, 2);
  });
});

const track: Track = (thing) => thing;
const ctx = (code?: BlockCode) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#3ddc97'),
  thumbs: [] as string[],
  code,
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
  pilot: ReturnType<typeof blocksPilot>,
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

describe('blocks pilot', () => {
  it('builds the rug, table, basket, phone and 25 blocks', () => {
    const c = ctx();
    blocksPilot(c);
    ['pip', 'play-rug', 'toy-table', 'block-basket', 'scan-phone', 'scan-beam'].forEach((n) =>
      expect(find(c.scene, n)).toBeTruthy(),
    );
    for (let r = 0; r < N; r++)
      for (let col = 0; col < N; col++) expect(find(c.scene, `qr-block-${r}-${col}`)).toBeTruthy();
  });

  it('keeps unlaid blocks out of sight and lands the rest in their slots', () => {
    const c = ctx();
    const pilot = blocksPilot(c);
    run(pilot, 0, 0.37, 200);
    const laid = laidAt(0.37);
    for (let i = 0; i < N * N; i++) {
      const { row, col } = blockAt(i);
      const m = find(c.scene, `qr-block-${row}-${col}`);
      const state = blockState(i, 0.37).where;
      if (state === 'basket') expect(m.visible).toBe(false);
      if (i < laid - 1) {
        const s = slot(row, col);
        expect(m.position.distanceTo(new Vector3(s.x, s.y, s.z))).toBeLessThan(0.01);
      }
    }
  });

  it('holds the next block in the right paw before the toss', () => {
    const c = ctx();
    const pilot = blocksPilot(c);
    const per = BUILD_END / (N * N);
    // Block 6 is in the paw while winding up.
    run(pilot, 0, per * 5.5 + per * 0.45, 200);
    const { row, col } = blockAt(6);
    const block = find(c.scene, `qr-block-${row}-${col}`);
    expect(block.visible).toBe(true);
    expect(block.position.distanceTo(at(c.scene, 'pip-paw-R'))).toBeLessThan(8);
  });

  it('tosses from where the paw let go, without a jump', () => {
    const c = ctx();
    const pilot = blocksPilot(c);
    const per = BUILD_END / (N * N);
    const { row, col } = blockAt(8);
    const block = find(c.scene, `qr-block-${row}-${col}`);
    let last: Vector3 | null = null;
    let worst = 0;
    run(pilot, per * 7.5 + per * 0.4, per * 8.5, 120, 0, () => {
      if (!block.visible) return;
      if (last) worst = Math.max(worst, block.position.distanceTo(last));
      last = block.position.clone();
    });
    // 120 frames over the trip: no single frame moves the block far.
    expect(worst).toBeLessThan(9);
  });

  it('sets the basket down and lifts the phone for the scan', () => {
    const c = ctx();
    const pilot = blocksPilot(c);
    const t = run(pilot, 0, BUILD_END - 0.01, 300);
    expect(find(c.scene, 'scan-phone').visible).toBe(false);
    run(pilot, BUILD_END + 0.01, 0.85, 60, t);
    expect(find(c.scene, 'scan-phone').visible).toBe(true);
    expect(find(c.scene, 'scan-beam').visible).toBe(true);
    const basket = at(c.scene, 'block-basket');
    expect(basket.distanceTo(at(c.scene, 'pip-paw-L'))).toBeGreaterThan(10);
  });

  it('closes the wall into one code in the finale and presses the logo in', () => {
    const c = ctx({
      size: 21,
      bits: '10'.repeat(220).slice(0, 441),
      logo: 'data:image/png;base64,',
    });
    const pilot = blocksPilot(c);
    const t = run(pilot, 0, 0.99, 400);
    run(pilot, 1, 1, 90, t);
    expect(find(c.scene, 'scan-beam').visible).toBe(false);
    expect(find(c.scene, 'qr-logo').visible).toBe(true);
    // Neighbouring blocks now touch: no gap left between them.
    const a = find(c.scene, `qr-block-${N - 1}-0`);
    expect(a.scale.x * (CELL - GAP)).toBeCloseTo(CELL, 1);
  });

  it('puts blocks back in the basket when the story starts over', () => {
    const c = ctx();
    const pilot = blocksPilot(c);
    const t = run(pilot, 0, 0.6, 200);
    run(pilot, 0, 0, 5, t);
    expect(find(c.scene, `qr-block-${N - 1}-${N - 1}`).visible).toBe(false);
    expect(at(c.scene, 'block-basket').distanceTo(at(c.scene, 'pip-paw-L'))).toBeLessThan(1);
  });
});
