import { describe, expect, it, vi } from 'vitest';
import { adaptiveDpr, startDpr, startStep } from './quality';

const frames = (q: { frame: (ms: number) => void }, ms: number, total: number) => {
  for (let t = 0; t < total; t += ms) q.frame(ms);
};

describe('3d canvas density', () => {
  it('starts at full density up to 2, and 1 on software webgl', () => {
    expect(startDpr(1, false)).toBe(1);
    expect(startDpr(1.5, false)).toBe(1.5);
    expect(startDpr(2, false)).toBe(2);
    expect(startDpr(3, false)).toBe(2);
    expect(startDpr(2, true)).toBe(1);
    expect(startDpr(0, false)).toBe(1);
  });

  it('picks the sharpest step the screen has', () => {
    expect(startStep(3)).toBe(0);
    expect(startStep(2)).toBe(0);
    expect(startStep(1.75)).toBe(1);
    expect(startStep(1)).toBe(3);
  });

  it('applies the first ratio at once', () => {
    const apply = vi.fn();
    adaptiveDpr(2, false, apply);
    expect(apply).toHaveBeenCalledWith(2);
  });

  it('steps down one notch per slow second, never below 1', () => {
    const apply = vi.fn();
    const q = adaptiveDpr(2, false, apply);
    frames(q, 30, 1000);
    expect(q.dpr).toBe(1.5);
    frames(q, 30, 1000);
    expect(q.dpr).toBe(1.25);
    frames(q, 30, 3000);
    expect(q.dpr).toBe(1);
    expect(apply).toHaveBeenLastCalledWith(1);
  });

  it('climbs back after a few smooth seconds, up to where it started', () => {
    const q = adaptiveDpr(2, false, () => {});
    frames(q, 30, 2100);
    expect(q.dpr).toBe(1.25);
    frames(q, 1000 / 60, 2000);
    expect(q.dpr).toBe(1.25);
    frames(q, 1000 / 60, 1100);
    expect(q.dpr).toBe(1.5);
    frames(q, 1000 / 60, 10_000);
    expect(q.dpr).toBe(2);
  });

  it('stays put at 60 fps and ignores pauses', () => {
    const apply = vi.fn();
    const q = adaptiveDpr(2, false, apply);
    frames(q, 1000 / 60, 5000);
    q.frame(5000);
    q.frame(800);
    expect(q.dpr).toBe(2);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('never changes on software webgl', () => {
    const apply = vi.fn();
    const q = adaptiveDpr(2, true, apply);
    frames(q, 41, 5000);
    expect(q.dpr).toBe(1);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('returns to an in-between screen density, not past it', () => {
    const q = adaptiveDpr(1.75, false, () => {});
    expect(q.dpr).toBe(1.75);
    frames(q, 30, 1000);
    expect(q.dpr).toBe(1.25);
    frames(q, 1000 / 60, 4000);
    expect(q.dpr).toBe(1.75);
  });
});
