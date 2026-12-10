import { describe, expect, it } from 'vitest';
import {
  BOARD,
  BULBS,
  COUNT,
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
