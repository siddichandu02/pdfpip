import { describe, expect, it } from 'vitest';
import {
  DISC,
  NAILS,
  OUT,
  PROUD,
  SIDE_COUNT,
  discAngle,
  frameFinale,
  frameTrip,
  hammerSwing,
  matAt,
  nailSpot,
  nailSunk,
  onDisc,
  proudOf,
  sideAt,
  sideDepth,
  sideMiddle,
  sidesAt,
  standAt,
  stickArc,
} from './framePlan';

describe('frame plan', () => {
  it('counts sides and fades the background like the flat scene always did', () => {
    for (let i = 0; i <= 200; i++) {
      const p = i / 200;
      const flat = p >= 1 ? 4 : p < 0.12 ? 0 : Math.min(4, Math.floor((p - 0.12) / 0.17) + 1);
      expect(sidesAt(p)).toBe(flat);
      const mat = p >= 1 ? 1 : Math.min(1, Math.max(0, (p - 0.05) / 0.7));
      expect(matAt(p)).toBeCloseTo(mat, 9);
    }
    expect(sidesAt(Number.NaN)).toBe(0);
    expect(sidesAt(3)).toBe(SIDE_COUNT);
  });

  it('lands each stick right as its side is counted', () => {
    for (let k = 0; k < SIDE_COUNT; k++) {
      expect(sidesAt(sideAt(k) + 1e-6)).toBe(k + 1);
      expect(sidesAt(sideAt(k) - 1e-3)).toBe(k);
      expect(frameTrip(sideAt(k) - 1e-3)).toMatchObject({ step: 'fly', k });
      expect(frameTrip(sideAt(k) + 1e-3)).toMatchObject({ step: 'knock', k });
    }
  });

  it('goes turn, fly, knock for every side, then waits and hangs it', () => {
    const seen: string[] = [];
    for (let i = 0; i <= 2000; i++) {
      const t = frameTrip(i / 2000);
      const key = `${t.step}${t.step === 'wait' || t.step === 'finale' ? '' : t.k}`;
      if (seen[seen.length - 1] !== key) seen.push(key);
    }
    expect(seen).toEqual([
      'intro0',
      'turn0',
      'fly0',
      'knock0',
      'turn1',
      'fly1',
      'knock1',
      'turn2',
      'fly2',
      'knock2',
      'turn3',
      'fly3',
      'knock3',
      'wait',
      'finale',
    ]);
  });

  it('turns each bare side round to the left before its stick flies, and ends upright', () => {
    for (let k = 0; k < SIDE_COUNT; k++) {
      const a = discAngle(sideAt(k) - 0.02);
      expect(a).toBeCloseTo(((k + 1) * Math.PI) / 2, 6);
      // The side's middle, turned, sits straight left of the turntable's middle.
      const m = sideMiddle(k);
      const w = onDisc(m.u, m.v, 0, a);
      expect(w.x).toBeCloseTo(DISC.x - sideDepth(k), 6);
      expect(-w.y).toBeCloseTo(DISC.y - 0.24, 0);
    }
    expect(discAngle(0)).toBe(0);
    expect(discAngle(0.9)).toBeCloseTo(Math.PI * 2, 9);
  });

  it('puts the nails on their side, inside the frame', () => {
    for (let k = 0; k < SIDE_COUNT; k++)
      for (let j = 0; j < NAILS; j++) {
        const n = nailSpot(k, j);
        expect(Math.abs(n.u)).toBeLessThan(OUT.w / 2);
        expect(Math.abs(n.v)).toBeLessThan(OUT.h / 2);
        const m = sideMiddle(k);
        expect(k % 2 === 0 ? n.v : n.u).toBeCloseTo(k % 2 === 0 ? m.v : m.u, 9);
      }
  });

  it('knocks each nail in with two taps, and the stick sits flush after', () => {
    expect(hammerSwing(0).sunk).toBe(0);
    expect(hammerSwing(0.3).lift).toBeGreaterThan(0.5);
    expect(hammerSwing(0.46).sunk).toBe(0.5);
    expect(hammerSwing(0.95).sunk).toBe(1);
    expect(hammerSwing(0.95).lift).toBe(0);
    // Lift never jumps: a strike takes a few hundredths, not one frame.
    let worst = 0;
    for (let i = 1; i <= 1000; i++)
      worst = Math.max(
        worst,
        Math.abs(hammerSwing(i / 1000).lift - hammerSwing((i - 1) / 1000).lift),
      );
    expect(worst).toBeLessThan(0.02);
    const k = 1;
    expect(proudOf(k, sideAt(k) + 1e-4)).toBeCloseTo(PROUD, 6);
    expect(proudOf(k, sideAt(k) + 0.1)).toBe(0);
    expect(nailSunk(k, 1, sideAt(k) + 0.02)).toBe(0);
    expect(nailSunk(k, 0, sideAt(k) + 0.05)).toBe(1);
    expect(nailSunk(k, 0, sideAt(k) - 0.01)).toBe(0);
  });

  it('shuffles Pip over without a jump', () => {
    let worst = 0;
    for (let i = 1; i <= 4000; i++)
      worst = Math.max(worst, Math.abs(standAt(i / 4000) - standAt((i - 1) / 4000)));
    expect(worst).toBeLessThan(0.5);
  });

  it('hops a stick from the drop to its side', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 40, y: 10, z: -4 };
    expect(stickArc(a, b, 0)).toEqual(a);
    expect(stickArc(a, b, 1)).toEqual({ x: 40, y: 10, z: -4 });
    expect(stickArc(a, b, 0.5).y).toBeGreaterThan(10);
  });

  it('lifts, hangs, lights and cheers in order in the finale', () => {
    expect(frameFinale(0).lift).toBe(0);
    expect(frameFinale(0.5).light).toBe(0);
    expect(frameFinale(1.2).lift).toBe(1);
    expect(frameFinale(1.2).light).toBe(1);
    expect(Math.abs(frameFinale(1.3).swing)).toBeGreaterThan(0.01);
    expect(Math.abs(frameFinale(5).swing)).toBeLessThan(0.001);
    expect(frameFinale(2).cheer).toBe(1);
  });
});
