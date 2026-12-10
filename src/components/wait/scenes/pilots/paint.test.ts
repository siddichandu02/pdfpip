import { describe, expect, it } from 'vitest';
import {
  CANS_FROM,
  CANS_TO,
  FALLBACK,
  MAX_CANS,
  START,
  PHOTO_3D,
  canFill,
  canX,
  dropperTrip,
  levelOf,
  paintAct,
  paintFinale,
  paletteOf,
  spotOf,
  squirtArc,
  tubeAt,
  turnAt,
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

  it('reaches, sips, swings and squeezes for every can, in order', () => {
    for (let n = 1; n <= MAX_CANS; n++) {
      const order = ['reach', 'sip', 'swing', 'squirt'];
      let last = { can: 0, at: -1 };
      for (let i = 0; i <= 2000; i++) {
        const trip = dropperTrip(i / 2000, n);
        const at = order.indexOf(trip.step);
        if (at < 0) continue;
        // Steps never go backwards within a can, and cans go up one at a time.
        if (trip.can === last.can) expect(at).toBeGreaterThanOrEqual(last.at);
        else expect(trip.can).toBe(last.can + 1);
        expect(trip.k).toBeGreaterThanOrEqual(0);
        expect(trip.k).toBeLessThanOrEqual(1);
        last = { can: trip.can, at };
      }
      expect(last.can).toBe(n - 1);
    }
    expect(dropperTrip(0, 5).step).toBe('intro');
    expect(dropperTrip(0.97, 5).step).toBe('wait');
    expect(dropperTrip(1, 5).step).toBe('finale');
  });

  it('fills the 3D cans only while squeezing, full exactly when the flat can is', () => {
    for (let n = 1; n <= MAX_CANS; n++) {
      for (let i = 0; i <= 1000; i++) {
        const p = i / 1000;
        const trip = dropperTrip(p, n);
        for (let c = 0; c < n; c++) {
          const level = levelOf(p, c, n);
          expect(level === 1).toBe(canFill(p, c, n) >= 1);
          if (
            c === trip.can &&
            trip.step !== 'squirt' &&
            trip.step !== 'wait' &&
            trip.step !== 'finale'
          )
            expect(level).toBe(0);
          if (c === trip.can && trip.step === 'squirt') expect(level).toBeCloseTo(trip.k, 6);
        }
      }
    }
  });

  it('draws the colour up and squeezes it out', () => {
    expect(tubeAt({ step: 'reach', k: 0.5 })).toBe(0);
    expect(tubeAt({ step: 'sip', k: 0.5 })).toBe(0.5);
    expect(tubeAt({ step: 'swing', k: 0.2 })).toBe(1);
    expect(tubeAt({ step: 'squirt', k: 0.25 })).toBe(0.75);
  });

  it('turns without jumps', () => {
    for (const n of [1, 3, 6]) {
      let prev = turnAt(dropperTrip(0, n));
      for (let i = 1; i <= 4000; i++) {
        const now = turnAt(dropperTrip((i / 4000) * 0.999, n));
        expect(Math.abs(now - prev)).toBeLessThan(0.08);
        prev = now;
      }
    }
  });

  it('keeps every spot on the photo', () => {
    for (let i = 0; i < MAX_CANS; i++) {
      const s = spotOf(i);
      expect(Math.abs(s.x - PHOTO_3D.x)).toBeLessThan(PHOTO_3D.w / 2);
      expect(Math.abs(s.y - PHOTO_3D.y)).toBeLessThan(PHOTO_3D.h / 2);
    }
  });

  it('arcs the paint up and over into the can', () => {
    const from = { x: 180, y: -110, z: 18 };
    const to = { x: 260, y: -149, z: 0 };
    expect(squirtArc(from, to, 0)).toEqual(from);
    const end = squirtArc(from, to, 1);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    expect(squirtArc(from, to, 0.3).y).toBeGreaterThan(from.y);
  });

  it('opens the fan before Pip cheers', () => {
    expect(paintFinale(0).fan).toBe(0);
    expect(paintFinale(0.4).cheer).toBe(0);
    expect(paintFinale(0.8).fan).toBe(1);
    expect(paintFinale(1.2).cheer).toBe(1);
    expect(paintFinale(3).hop).toBe(0);
  });
});
