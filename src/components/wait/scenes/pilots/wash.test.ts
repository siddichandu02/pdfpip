import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { washPilot } from './wash3d';
import {
  DOOR,
  DOOR_AJAR,
  REACHED,
  DOOR_OPEN,
  HANG,
  LIGHTS,
  LINE,
  PEG_X,
  doorAngle,
  flightAt,
  litAt,
  pipSpot,
  recolourAt,
  surfaceAt,
  tumbleAt,
  washAct,
  washFinale,
  waterAt,
} from './washPlan';

const track: Track = (thing) => thing;
const ctx = (thumbs: string[] = []) => ({
  scene: new Scene(),
  track,
  pip: new Color('#7c5cff'),
  accent: new Color('#4cc9f0'),
  thumbs,
  label: 'PNG',
});

function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof washPilot>,
  a: number,
  b: number,
  frames: number,
  t0 = 0,
  each?: (p: number) => void,
) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    const p = a + ((b - a) * (i + 1)) / frames;
    pilot.update(p, (t += 1 / 60), 1 / 60);
    each?.(p);
  }
  return t;
}

describe('wash plan', () => {
  it('tosses, shuts, washes, then plays the finale', () => {
    expect(washAct(0).act).toBe('toss');
    expect(washAct(0.15).act).toBe('shut');
    expect(washAct(0.5).act).toBe('wash');
    expect(washAct(1).act).toBe('finale');
    expect(washAct(Number.NaN).act).toBe('toss');
    expect(washAct(9).act).toBe('finale');
  });

  it('keeps the door ajar for the toss, shut through the wash, then flings it open', () => {
    expect(doorAngle(0.05)).toBe(DOOR_AJAR);
    expect(doorAngle(0.5)).toBe(0);
    expect(doorAngle(0.99)).toBe(0);
    expect(doorAngle(1, 0)).toBe(0);
    expect(doorAngle(1, 2)).toBeCloseTo(DOOR_OPEN);
    // The door never jumps while it closes.
    for (let p = 0; p < 0.25; p += 0.001) {
      expect(Math.abs(doorAngle(p + 0.001) - doorAngle(p))).toBeLessThan(0.1);
    }
  });

  it('walks Pip with the door, never jumping', () => {
    for (let p = 0; p + 0.002 <= 1; p += 0.002) {
      const a = pipSpot(p);
      const b = pipSpot(p + 0.002);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(3);
    }
    for (let s = 0; s < 1.5; s += 0.01) {
      const a = pipSpot(1, s);
      const b = pipSpot(1, s + 0.01);
      // The step back after letting go is eased in the 3D layer; while holding it follows the door.
      if (s + 0.01 < 0.35) expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(3);
    }
  });

  it('fills the drum as the wash starts and drains it in the finale', () => {
    expect(waterAt(0.1)).toBe(0);
    expect(waterAt(0.6)).toBe(1);
    expect(waterAt(1, 0)).toBe(1);
    expect(waterAt(1, 0.5)).toBe(0);
    // Full water stays inside the drum, however it sloshes.
    for (let t = 0; t < 4; t += 0.1) {
      for (let x = -18; x <= 18; x += 3) {
        const y = surfaceAt(x, 1, t, true);
        expect(y).toBeGreaterThan(-DOOR.glass);
        expect(y).toBeLessThan(DOOR.glass);
      }
    }
  });

  it('fills the lights and the new colours with the progress', () => {
    expect(litAt(0)).toBe(0);
    expect(litAt(0.5)).toBe(LIGHTS / 2);
    expect(litAt(1)).toBe(LIGHTS);
    expect(recolourAt(0.1)).toBe(0);
    let last = 0;
    for (let p = 0.2; p < 1; p += 0.01) {
      expect(recolourAt(p)).toBeGreaterThanOrEqual(last);
      last = recolourAt(p);
    }
    expect(recolourAt(1)).toBe(1);
  });

  it('tumbles the photo inside the glass', () => {
    for (let t = 0; t < 6; t += 0.05) {
      const p = tumbleAt(t);
      expect(Math.hypot(p.x, p.y)).toBeLessThan(DOOR.glass - 6);
    }
  });

  it('flies the photo onto the line, then the peg after it', () => {
    expect(flightAt(0).x).toBeCloseTo(0);
    expect(flightAt(0).y).toBeCloseTo(0);
    expect(flightAt(1).x).toBeCloseTo(HANG.dx);
    expect(flightAt(1).y).toBeCloseTo(HANG.dy);
    const early = washFinale(0.5);
    expect(early.landed).toBe(false);
    expect(early.clipped).toBe(false);
    const late = washFinale(1.3);
    expect(late.landed).toBe(true);
    expect(late.clipped).toBe(true);
    expect(late.cheer).toBe(1);
  });
});

describe('wash in 3D', () => {
  it('keeps its paw on the handle while the machine shakes', () => {
    const c = ctx();
    const pilot = washPilot(c);
    let t = run(pilot, 0, 0.2, 120);
    let worst = 0;
    t = run(pilot, 0.22, 0.98, 300, t, () => {
      worst = Math.max(worst, at(c.scene, 'paw-r').distanceTo(at(c.scene, 'handle')));
    });
    expect(worst).toBeLessThan(1.5);
    // The door is shut and the photo tumbles inside the drum.
    expect(find(c.scene, 'door').rotation.y).toBe(0);
    const photo = at(c.scene, 'photo');
    expect(Math.hypot(photo.x - DOOR.cx, -photo.y - DOOR.cy)).toBeLessThan(DOOR.glass);
    expect(t).toBeGreaterThan(0);
  });

  it('pulls the door shut by its handle', () => {
    const c = ctx();
    const pilot = washPilot(c);
    let worst = 0;
    // From the moment it has the handle until the door shuts.
    run(pilot, 0.15, 0.2, 120, 0, (p) => {
      if (washAct(p).k > REACHED + 0.02) {
        worst = Math.max(worst, at(c.scene, 'paw-r').distanceTo(at(c.scene, 'handle')));
      }
    });
    expect(worst).toBeLessThan(2.5);
  });

  it('hangs the clean photo on the line and clips it with the thrown peg', () => {
    const c = ctx(['data:image/png;base64,iVBORw0KGgo=']);
    const pilot = washPilot(c);
    let t = run(pilot, 0, 0.99, 300);
    expect(find(c.scene, 'hung').visible).toBe(false);
    expect(find(c.scene, 'thrown-peg').visible).toBe(false);
    t = run(pilot, 1, 1, 120, t);
    expect(find(c.scene, 'door').rotation.y).toBeCloseTo(DOOR_OPEN, 1);
    expect(find(c.scene, 'hung').visible).toBe(true);
    expect(find(c.scene, 'photo').visible).toBe(false);
    const hung = at(c.scene, 'hung');
    expect(hung.x).toBeCloseTo(PEG_X, 0);
    expect(-hung.y).toBeCloseTo(LINE.y + LINE.sag - 2, 0);
    const peg = at(c.scene, 'thrown-peg');
    expect(peg.distanceTo(hung)).toBeLessThan(10);
    expect(find(c.scene, 'line-peg').visible).toBe(true);
    // Play again: the photo is back in Pip's paw and the line is empty.
    run(pilot, 0, 0.01, 10, t);
    expect(find(c.scene, 'hung').visible).toBe(false);
    expect(find(c.scene, 'thrown-peg').visible).toBe(false);
    expect(find(c.scene, 'photo').visible).toBe(true);
  });

  it('survives a stalled frame and odd progress', () => {
    const c = ctx();
    const pilot = washPilot(c);
    pilot.update(0.4, 1, 1 / 60);
    pilot.update(0.42, 4, 3);
    pilot.update(Number.NaN, 4.1, 0.1);
    pilot.update(7, 4.2, 0.1);
    pilot.update(1, 4.3, 5);
    expect(Number.isFinite(at(c.scene, 'pip').x)).toBe(true);
    expect(Number.isFinite(at(c.scene, 'hung').x)).toBe(true);
  });
});
