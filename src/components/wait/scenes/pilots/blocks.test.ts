import { describe, expect, it } from 'vitest';
import { makeGrid } from '../../../../lib/qr/code';
import {
  BUILD_END,
  CELL,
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
