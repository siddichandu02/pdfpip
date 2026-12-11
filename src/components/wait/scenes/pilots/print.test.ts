import { describe, expect, it } from 'vitest';
import {
  BED,
  COUNT,
  DRUM,
  PHOTO,
  PITCH,
  TRAVEL,
  LINE,
  crankAngle,
  drumTurn,
  flightAt,
  flyArc,
  hangX,
  hungAt,
  printAct,
  printFinale,
  printedShare,
  printedAt,
  shiftAt,
  swingAt,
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

describe('print plan in 3D', () => {
  it('prints each photo left to right as it passes the drum, done when the flat scene counts it', () => {
    for (let i = 0; i <= 1000; i++) {
      const p = i / 1000;
      const full = Array.from({ length: COUNT }, (_, k) => printedShare(k, p)).filter(
        (v) => v >= 1,
      ).length;
      expect(full).toBe(printedAt(p));
    }
    expect(printedShare(0, 0)).toBe(0);
    expect(printedShare(COUNT - 1, 1)).toBe(1);
  });

  it('flies each print to the line only after it is printed, the last one in the finale', () => {
    for (let k = 0; k < COUNT - 1; k++) {
      for (let i = 0; i <= 1000; i++) {
        const p = i / 1000;
        if (flightAt(k, p) > 0) expect(printedShare(k, p)).toBe(1);
      }
      expect(flightAt(k, 1)).toBe(1);
    }
    expect(flightAt(COUNT - 1, 1)).toBe(0);
    expect(flightAt(COUNT - 1, 1, 1)).toBe(1);
    expect(hungAt(1)).toBe(COUNT - 1);
    expect(hungAt(1, 1)).toBe(COUNT);
    expect(hungAt(0)).toBe(0);
  });

  it('hangs the prints apart along the line, between its ends', () => {
    for (let i = 0; i < COUNT; i++) {
      expect(hangX(i)).toBeGreaterThan(LINE.from);
      expect(hangX(i)).toBeLessThan(LINE.to);
      if (i) expect(hangX(i) - hangX(i - 1)).toBeGreaterThan(PHOTO.w * 0.7);
    }
    expect(BED.left).toBeLessThan(DRUM.x);
  });

  it('turns the wheel with the belt and moves smoothly in flight and on the line', () => {
    expect(crankAngle(0)).toBe(0);
    expect(crankAngle(TRAVEL)).toBeGreaterThan(Math.PI * 4);
    let last = flyArc(0);
    expect(last.lift).toBeCloseTo(0);
    for (let i = 1; i <= 100; i++) {
      const f = flyArc(i / 100);
      expect(Math.abs(f.k - last.k)).toBeLessThan(0.03);
      expect(Math.abs(f.lift - last.lift)).toBeLessThan(1.2);
      last = f;
    }
    expect(last.k).toBe(1);
    expect(last.lift).toBeCloseTo(0);
    expect(swingAt(0)).toBeCloseTo(0);
    expect(Math.abs(swingAt(3))).toBeLessThan(0.01);
  });

  it('runs the finale in order: last print, let go, cheer, hop', () => {
    const at = (s: number) => printFinale(s);
    expect(at(0).last).toBe(0);
    expect(at(0.7).last).toBe(1);
    expect(at(0.7).letGo).toBe(0);
    expect(at(1.1).letGo).toBe(1);
    expect(at(1.0).cheer).toBe(0);
    expect(at(1.4).cheer).toBe(1);
    expect(at(1.3).hop).toBe(0);
    expect(at(1.65).hop).toBeGreaterThan(0.9);
    expect(at(2.5).hop).toBe(0);
  });
});
