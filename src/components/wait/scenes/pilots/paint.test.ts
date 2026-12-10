import { describe, expect, it } from 'vitest';
import {
  CANS_FROM,
  CANS_TO,
  FALLBACK,
  MAX_CANS,
  START,
  canFill,
  canX,
  paintAct,
  paletteOf,
} from './paintPlan';

describe('paint plan', () => {
  it('fills one can after another and has them all full by the end', () => {
    for (let n = 1; n <= MAX_CANS; n++) {
      for (let i = 0; i <= 100; i++) {
        const p = i / 100;
        for (let c = 1; c < n; c++)
          // A can only starts once the one before it is full.
          if (canFill(p, c, n) > 0) expect(canFill(p, c - 1, n)).toBe(1);
      }
      for (let c = 0; c < n; c++) {
        expect(canFill(START, c, n)).toBe(0);
        expect(canFill(0.94, c, n)).toBe(1);
        expect(canFill(1, c, n)).toBe(1);
      }
    }
  });

  it('spreads the cans along the floor', () => {
    expect(canX(0, 1)).toBe((CANS_FROM + CANS_TO) / 2);
    expect(canX(0, 4)).toBe(CANS_FROM);
    expect(canX(3, 4)).toBe(CANS_TO);
  });

  it('keeps the first six colours, or the house colours while there are none', () => {
    expect(paletteOf(undefined)).toEqual([...FALLBACK]);
    expect(paletteOf([])).toEqual([...FALLBACK]);
    expect(paletteOf(['#1', '#2', '#3', '#4', '#5', '#6', '#7'])).toHaveLength(MAX_CANS);
  });

  it('goes intro, action, finale', () => {
    expect(paintAct(0)).toBe('intro');
    expect(paintAct(START)).toBe('action');
    expect(paintAct(0.99)).toBe('action');
    expect(paintAct(1)).toBe('finale');
  });
});
