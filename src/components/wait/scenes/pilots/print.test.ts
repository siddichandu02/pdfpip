import { describe, expect, it } from 'vitest';
import {
  COUNT,
  DRUM,
  PHOTO,
  PITCH,
  TRAVEL,
  drumTurn,
  printAct,
  printedAt,
  shiftAt,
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
