import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { rayPilot } from './ray3d';
import {
  FAV,
  FAV_3D,
  FAV_SIDE,
  MUZZLE_3D,
  FIRST_ZAP,
  RACK_3D,
  RACK_Y,
  RAY_SIZES,
  SHELF,
  SHELF_SCALE,
  SHELF_Y,
  START,
  TAB_3D,
  ZAP_STEP,
  beamAt,
  chargeAt,
  copySide,
  hopArc,
  kickAt,
  raisedAt,
  rayAct,
  rayFinale,
  side3d,
  sideAfter,
  squashAt,
  zapTrip,
  zapsAt,
} from './rayPlan';

const N = RAY_SIZES.length;

describe('ray plan', () => {
  it('counts zaps the way the flat scene always has', () => {
    // The old rule, kept word for word.
    const old = (p: number) =>
      p >= 1 ? N : p < 0.1 ? 0 : Math.min(N, Math.floor((p - 0.1) / 0.14) + 1);
    for (let i = 0; i <= 1000; i++) expect(zapsAt(i / 1000)).toBe(old(i / 1000));
    expect(zapsAt(Number.NaN)).toBe(0);
  });

  it('shrinks one size per zap and goes intro, action, finale', () => {
    expect(sideAfter(0)).toBe(START);
    RAY_SIZES.forEach((s, i) => expect(sideAfter(i + 1)).toBe(s.side));
    expect(sideAfter(99)).toBe(RAY_SIZES[N - 1]?.side);
    expect(side3d(0)).toBeGreaterThan(side3d(1));
    expect(rayAct(0)).toBe('intro');
    expect(rayAct(FIRST_ZAP)).toBe('action');
    expect(rayAct(1)).toBe('finale');
  });

  it('stacks the flat and 3D racks big to tiny without overlaps', () => {
    for (let i = 1; i < N; i++) {
      const size = RAY_SIZES[i]?.side ?? 0;
      expect((SHELF_Y[i] ?? 0) - (SHELF_Y[i - 1] ?? 0)).toBeCloseTo(SHELF.gap + size * SHELF_SCALE);
      expect((RACK_Y[i] ?? 0) - (RACK_Y[i - 1] ?? 0)).toBeCloseTo(RACK_3D.gap + copySide(i));
      expect(copySide(i)).toBeLessThan(copySide(i - 1));
    }
    // The rack stays under the browser window and above the floor.
    expect((RACK_Y[0] ?? 0) - copySide(0)).toBeGreaterThan(TAB_3D.y + TAB_3D.h);
    expect(RACK_Y[N - 1]).toBeLessThan(160);
    expect(FAV.x).toBeGreaterThan(0);
  });

  it('charges, fires and settles for every zap in order, firing right up to the count', () => {
    const order = ['intro', 'charge', 'fire', 'settle', 'wait'];
    let last = { zap: 0, step: 'intro' };
    let fired = -1;
    for (let i = 0; i <= 4000; i++) {
      const p = (i / 4000) * 0.9999;
      const trip = zapTrip(p);
      expect(trip.k).toBeGreaterThanOrEqual(0);
      expect(trip.k).toBeLessThanOrEqual(1.0001);
      if (trip.step === 'fire') {
        // Firing toward the zap that has not landed yet.
        expect(trip.zap).toBe(zapsAt(p));
        fired = Math.max(fired, trip.zap);
      }
      if (trip.step === 'settle') expect(trip.zap).toBe(zapsAt(p) - 1);
      if (trip.step === 'charge') expect(trip.zap).toBe(zapsAt(p));
      if (trip.zap === last.zap && trip.step !== 'settle' && last.step !== 'settle')
        expect(order.indexOf(trip.step)).toBeGreaterThanOrEqual(order.indexOf(last.step));
      last = trip;
    }
    expect(fired).toBe(N - 1);
    expect(zapTrip(0).step).toBe('intro');
    expect(zapTrip(0.99).step).toBe('wait');
    expect(zapTrip(1).step).toBe('finale');
  });

  it('lands the beam exactly as a zap is counted', () => {
    for (let j = 0; j < N; j++) {
      const at = FIRST_ZAP + j * ZAP_STEP;
      const before = zapTrip(at - 1e-6);
      expect(before.step).toBe('fire');
      expect(beamAt(before)).toBeCloseTo(1, 3);
      expect(zapTrip(at + 1e-6).step).toBe('settle');
    }
    // Halfway through charging there is no beam yet.
    expect(beamAt({ step: 'charge', k: 0.5 })).toBe(0);
    expect(chargeAt({ step: 'charge', k: 0.5 })).toBe(0.5);
    expect(chargeAt({ step: 'settle', k: 0.5 })).toBe(0);
  });

  it('raises the gun, kicks after a zap and lowers it at the end without jumps', () => {
    let prev = raisedAt(zapTrip(0));
    let prevKick = 0;
    for (let i = 1; i <= 4000; i++) {
      const trip = zapTrip((i / 4000) * 0.9999);
      const now = raisedAt(trip);
      expect(Math.abs(now - prev)).toBeLessThan(0.05);
      prev = now;
      const kick = kickAt(trip);
      expect(Math.abs(kick - prevKick)).toBeLessThan(0.15);
      prevKick = kick;
    }
    expect(raisedAt({ step: 'charge', k: 0.2 })).toBe(1);
  });

  it('squashes the picture and springs back to square', () => {
    expect(squashAt(0).x).toBeGreaterThan(1.2);
    expect(squashAt(0).y).toBeLessThan(0.8);
    expect(squashAt(2)).toEqual({ x: 1, y: 1 });
    expect(Math.abs(squashAt(0.85).x - 1)).toBeLessThan(0.02);
  });

  it('hops a copy up and over', () => {
    const from = { x: 200, y: -90, z: 0 };
    const to = { x: 272, y: -60, z: -6 };
    expect(hopArc(from, to, 0, 20)).toEqual(from);
    const end = hopArc(from, to, 1, 20);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    expect(hopArc(from, to, 0.5, 20).y).toBeGreaterThan(Math.max(from.y, to.y));
  });

  it('flies the icon to the tab before Pip cheers and blows on the muzzle', () => {
    expect(rayFinale(0).fly).toBe(0);
    expect(rayFinale(0.9).fly).toBe(1);
    expect(rayFinale(0.6).cheer).toBe(0);
    expect(rayFinale(0.8).title).toBe(0);
    expect(rayFinale(1.4).title).toBe(1);
    expect(rayFinale(1.2).blow).toBe(0);
    expect(rayFinale(1.8).blow).toBe(1);
    expect(rayFinale(3).blow).toBe(0);
    expect(rayFinale(3).hop).toBe(0);
  });
});

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#4cc9f0'),
  thumbs: [],
});
function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(pilot: ReturnType<typeof rayPilot>, a: number, b: number, frames: number, t0 = 0) {
  let t = t0;
  for (let i = 0; i < frames; i++)
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  return t;
}

describe('ray pilot', () => {
  it('builds the pedestal picture, the rack, the browser tab, Pip with goggles and the gun', () => {
    const c = ctx();
    rayPilot(c);
    [
      'pip',
      'picture',
      'goggles',
      'ray-gun',
      'gun-muzzle',
      'browser',
      'icon-slot',
      'tab-title',
      'beam',
    ].forEach((n) => expect(find(c.scene, n)).toBeTruthy());
    for (let i = 0; i < RAY_SIZES.length; i++)
      expect(find(c.scene, `copy-${i}`).visible).toBe(false);
  });

  it('holds the muzzle on its mark while charging and firing, both paws on the gun', () => {
    const c = ctx();
    const pilot = rayPilot(c);
    let worst = 0;
    let worstR = 0;
    for (let j = 0; j < RAY_SIZES.length; j++) {
      const p = FIRST_ZAP + j * ZAP_STEP - ZAP_STEP * 0.15;
      run(pilot, p - 0.003, p, 10);
      const tip = at(c.scene, 'gun-muzzle');
      worst = Math.max(worst, tip.distanceTo(new Vector3(MUZZLE_3D.x, -MUZZLE_3D.y, MUZZLE_3D.z)));
      worstR = Math.max(worstR, at(c.scene, 'pip-paw-R').distanceTo(at(c.scene, 'gun-fore')));
    }
    expect(worst).toBeLessThan(1.5);
    expect(worstR).toBeLessThan(3);
  });

  it('shows the beam only while firing, and moves the muzzle without jumps', () => {
    const c = ctx();
    const pilot = rayPilot(c);
    let last: Vector3 | null = null;
    let worst = 0;
    let t = 0;
    for (let i = 1; i <= 3000; i++) {
      const p = (i / 3000) * 0.999;
      pilot.update(p, (t += 1 / 60), 1 / 60);
      const tip = at(c.scene, 'gun-muzzle');
      if (last) worst = Math.max(worst, tip.distanceTo(last));
      last = tip;
      const firing = beamAt(zapTrip(p)) > 0.01;
      expect(find(c.scene, 'beam').visible).toBe(firing);
    }
    expect(worst).toBeLessThan(3);
  });

  it('shrinks the picture and puts a copy of every size on its shelf', () => {
    const c = ctx();
    const pilot = rayPilot(c);
    let t = run(pilot, 0, 0.3, 200);
    t = run(pilot, 0.3, 0.3, 60, t);
    expect(find(c.scene, 'picture').scale.y).toBeCloseTo(side3d(2), 1);
    expect(find(c.scene, 'copy-1').visible).toBe(true);
    expect(find(c.scene, 'copy-2').visible).toBe(false);
    t = run(pilot, 0.3, 0.99, 300, t);
    run(pilot, 0.99, 0.99, 60, t);
    for (let i = 0; i < RAY_SIZES.length; i++) {
      const copy = find(c.scene, `copy-${i}`);
      expect(copy.visible).toBe(true);
      expect(copy.position.x).toBeCloseTo(RACK_3D.x, 0);
      expect(-copy.position.y).toBeCloseTo((RACK_Y[i] ?? 0) - copySide(i) / 2, 0);
    }
  });

  it('flies the tiniest icon into the tab and fills its title in the finale', () => {
    const c = ctx();
    const pilot = rayPilot(c);
    const t = run(pilot, 0, 1, 300);
    run(pilot, 1, 1, 120, t);
    const pic = at(c.scene, 'picture');
    expect(pic.distanceTo(new Vector3(FAV_3D.x, -FAV_3D.y, TAB_3D.z + 1.6))).toBeLessThan(0.5);
    expect(find(c.scene, 'picture').scale.x).toBeCloseTo(FAV_SIDE, 1);
    expect(find(c.scene, 'tab-title').scale.x).toBeCloseTo(44, 0);
    expect(find(c.scene, `copy-${RAY_SIZES.length - 1}`).visible).toBe(false);
  });

  it('starts over cleanly and survives a stalled frame', () => {
    const c = ctx();
    const pilot = rayPilot(c);
    let t = run(pilot, 0, 1, 200);
    t = run(pilot, 0, 0, 10, t);
    for (let i = 0; i < RAY_SIZES.length; i++)
      expect(find(c.scene, `copy-${i}`).visible).toBe(false);
    expect(find(c.scene, 'picture').scale.y).toBeCloseTo(side3d(0), 1);
    pilot.update(0.5, t + 5, 5);
    pilot.update(Number.NaN, t + 5.1, 0.1);
    expect(Number.isFinite(at(c.scene, 'gun-muzzle').x)).toBe(true);
  });
});
