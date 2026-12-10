import { Color, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { paintPilot } from './paint3d';
import {
  CANS_FROM,
  CANS_TO,
  CAN_3D,
  FLOOR_Y,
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

const track: Track = (thing) => thing;
const ctx = (colors?: string[]) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs: [],
  colors,
});
function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(pilot: ReturnType<typeof paintPilot>, a: number, b: number, frames: number, t0 = 0) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  }
  return t;
}

/** Progress in the middle of a step for can i of n. */
function during(step: string, can: number, n: number) {
  let lo = -1;
  let hi = -1;
  for (let i = 0; i <= 4000; i++) {
    const trip = dropperTrip(i / 4000, n);
    if (trip.step === step && trip.can === can) {
      if (lo < 0) lo = i / 4000;
      hi = i / 4000;
    }
  }
  return (lo + hi) / 2;
}

describe('paint pilot', () => {
  it('builds the easel, photo, a can per colour, Pip with its hat, dropper and chip deck', () => {
    const c = ctx(['#112233', '#445566', '#778899']);
    paintPilot(c);
    ['pip', 'photo', 'painter-hat', 'eyedropper', 'dropper-tip', 'chip-deck'].forEach((n) =>
      expect(find(c.scene, n)).toBeTruthy(),
    );
    for (let i = 0; i < 3; i++) expect(find(c.scene, `can-${i}`)).toBeTruthy();
    expect(c.scene.getObjectByName('can-3')).toBeUndefined();
  });

  it('dips the dropper tip onto each colour spot while sipping', () => {
    const n = 5;
    const c = ctx();
    const pilot = paintPilot(c);
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const p = during('sip', i, n);
      run(pilot, p - 0.004, p, 20);
      const s = spotOf(i);
      worst = Math.max(worst, at(c.scene, 'dropper-tip').distanceTo(new Vector3(s.x, -s.y, s.z)));
    }
    expect(worst).toBeLessThan(2);
  });

  it('holds the tip out toward the cans while squeezing, and moves it without jumps', () => {
    const n = 5;
    const c = ctx();
    const pilot = paintPilot(c);
    let last: Vector3 | null = null;
    let worst = 0;
    let t = 0;
    // Fine steps: a quick swing moves a little each frame, a jump would not shrink.
    for (let i = 1; i <= 4000; i++) {
      const p = (i / 4000) * 0.99;
      pilot.update(p, (t += 1 / 60), 1 / 60);
      const tip = at(c.scene, 'dropper-tip');
      if (last) worst = Math.max(worst, tip.distanceTo(last));
      last = tip;
    }
    expect(worst).toBeLessThan(3);
    const p = during('squirt', 2, n);
    run(pilot, p - 0.004, p, 20);
    const tip = at(c.scene, 'dropper-tip');
    // Out in front of Pip, above the cans.
    expect(tip.x).toBeGreaterThan(160);
    expect(-tip.y).toBeLessThan(FLOOR_Y - CAN_3D.h - 10);
  });

  it('fills the cans with their colours, puts the lids on and colours the chips by the end', () => {
    const colors = ['#ff0000', '#00ff00', '#0000ff'];
    const c = ctx(colors);
    const pilot = paintPilot(c);
    const t = run(pilot, 0, 1, 360);
    run(pilot, 1, 1, 90, t);
    for (let i = 0; i < 3; i++) {
      const lid = find(c.scene, `can-${i}`).getObjectByName('lid');
      expect(lid?.visible).toBe(true);
      expect(lid?.position.y).toBeCloseTo(CAN_3D.h + 0.8, 0);
    }
    const deck = find(c.scene, 'chip-deck');
    const swatches: string[] = [];
    deck.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof MeshBasicMaterial)
        swatches.push(`#${o.material.color.getHexString()}`);
    });
    expect(swatches).toEqual(colors);
  });

  it('starts over cleanly and survives a stalled frame', () => {
    const c = ctx();
    const pilot = paintPilot(c);
    const t = run(pilot, 0, 1, 200);
    run(pilot, 0, 0.05, 30, t);
    const lid = find(c.scene, 'can-0').getObjectByName('lid');
    expect(lid?.visible).toBe(false);
    pilot.update(0.5, t + 5, 4);
    pilot.update(Number.NaN, t + 5.1, 0.1);
    const tip = at(c.scene, 'dropper-tip');
    expect(Number.isFinite(tip.x + tip.y + tip.z)).toBe(true);
  });
});
