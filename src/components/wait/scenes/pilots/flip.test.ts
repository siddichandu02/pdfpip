import { describe, expect, it } from 'vitest';
import {
  FIRST_FLIP,
  FLIP_PAGES,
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
