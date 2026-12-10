import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { framePilot } from './frame3d';
import {
  DISC,
  FRAME_FLOOR,
  HUNG_3D,
  NAIL_3D,
  STEP_H,
  WALL_Z,
  NAILS,
  OUT,
  PROUD,
  SIDE_COUNT,
  TAPS,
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

  it('knocks each nail in with a firm tap, and the stick sits flush after', () => {
    expect(hammerSwing(0).sunk).toBe(0);
    expect(hammerSwing(0).lift).toBe(0);
    expect(hammerSwing(0.5).lift).toBeGreaterThan(0.9);
    expect(hammerSwing(0.6).sunk).toBe(0);
    expect(hammerSwing(0.63).sunk).toBe(1);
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

const track: Track = (thing) => thing;
const ctx = (thumbs: string[] = []) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#7c5cff'),
  thumbs,
});
function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());

/** Runs the pilot from progress a to b over `frames` frames at 60 fps. */
function run(
  pilot: ReturnType<typeof framePilot>,
  a: number,
  b: number,
  frames: number,
  t0 = 0,
  each?: (p: number, t: number) => void,
) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    const p = a + ((b - a) * (i + 1)) / frames;
    pilot.update(p, (t += 1 / 60), 1 / 60);
    each?.(p, t);
  }
  return t;
}

describe('frame pilot', () => {
  it('builds the stand, turntable, picture, sticks, nails, step and Pip with its hammer', () => {
    const c = ctx();
    framePilot(c);
    [
      'pip',
      'stand',
      'turntable',
      'turntable-top',
      'picture',
      'screenshot',
      'mat',
      'glass',
      'step',
      'hammer',
      'tool-belt',
      'wall-nail',
    ].forEach((n) => expect(find(c.scene, n)).toBeTruthy());
    for (let k = 0; k < SIDE_COUNT; k++) {
      expect(find(c.scene, `frame-side-${k}`)).toBeTruthy();
      for (let j = 0; j < NAILS; j++) expect(find(c.scene, `nail-${k}-${j}`)).toBeTruthy();
    }
  });

  it('meets every nail head with the hammer face at each strike', () => {
    const c = ctx();
    const pilot = framePilot(c);
    let worst = 0;
    let strikes = 0;
    for (let k = 0; k < SIDE_COUNT; k++)
      for (let j = 0; j < NAILS; j++) {
        // Just before the tap lands, the face is on the nail (which is about to go in).
        const p = sideAt(k) + 0.09 * ((j + TAPS[0] - 0.004) / NAILS);
        run(pilot, p - 0.01, p, 30);
        const face = at(c.scene, 'hammer-face');
        const nail = at(c.scene, `nail-${k}-${j}`);
        worst = Math.max(worst, face.distanceTo(nail));
        strikes++;
      }
    expect(strikes).toBe(SIDE_COUNT * NAILS);
    expect(worst).toBeLessThan(2.5);
  });

  it('hops each stick from the drop onto its side without a jump', () => {
    const c = ctx();
    const pilot = framePilot(c);
    for (let k = 0; k < SIDE_COUNT; k++) {
      const stick = find(c.scene, `frame-side-${k}`);
      let last: Vector3 | null = null;
      let worst = 0;
      run(pilot, sideAt(k) - 0.05, sideAt(k) + 0.004, 120, 0, () => {
        if (!stick.visible) return;
        const now = stick.getWorldPosition(new Vector3());
        if (last) worst = Math.max(worst, now.distanceTo(last));
        last = now;
      });
      expect(worst).toBeLessThan(5);
      // Landed: on its side, a little proud, the pile one shorter.
      expect(stick.position.z).toBeGreaterThan(1.7 + 2.5);
    }
  });

  it('knocks the sticks flush and turns the picture upright again', () => {
    const c = ctx();
    const pilot = framePilot(c);
    run(pilot, 0, 0.9, 600);
    for (let k = 0; k < SIDE_COUNT; k++) {
      expect(find(c.scene, `frame-side-${k}`).position.z).toBeCloseTo(1.7, 6);
      for (let j = 0; j < NAILS; j++) expect(find(c.scene, `nail-${k}-${j}`).visible).toBe(true);
    }
    expect(find(c.scene, 'turntable-top').rotation.z).toBeCloseTo(Math.PI * 2, 6);
  });

  it('hangs the picture on the wall nail, lights it and cheers in the finale', () => {
    const c = ctx();
    const pilot = framePilot(c);
    const t = run(pilot, 0, 0.99, 400);
    run(pilot, 1, 1, 300, t);
    const nail = at(c.scene, 'wall-nail');
    const pic = at(c.scene, 'picture');
    expect(pic.x).toBeCloseTo(nail.x, 0);
    expect(nail.y - pic.y).toBeCloseTo(HUNG_3D.y - NAIL_3D.y, 0);
    expect(pic.z).toBeLessThan(WALL_Z + 3);
    expect(find(c.scene, 'glass').visible).toBe(true);
    // Hammer still in paw, held up with the cheer.
    expect(at(c.scene, 'hammer').distanceTo(at(c.scene, 'pip-paw-L'))).toBeLessThan(0.5);
    expect(find(c.scene, 'pip').position.y).toBeCloseTo(-(FRAME_FLOOR - STEP_H), 1);
  });

  it('takes the sticks off again when the story starts over', () => {
    const c = ctx();
    const pilot = framePilot(c);
    const t = run(pilot, 0, 0.7, 200);
    run(pilot, 0, 0, 5, t);
    for (let k = 0; k < SIDE_COUNT; k++)
      expect(find(c.scene, `frame-side-${k}`).visible).toBe(false);
    expect(find(c.scene, 'turntable-top').rotation.z).toBe(0);
  });

  it('copes with stalled and repeated frames', () => {
    const c = ctx(['data:image/png;base64,iVBORw0KGgo=']);
    const pilot = framePilot(c);
    expect(() => {
      pilot.update(0.3, 1, 0);
      pilot.update(0.3, 1, 0);
      pilot.update(Number.NaN, 1.1, 0.1);
      pilot.update(1, 1.2, 0.1);
    }).not.toThrow();
  });
});
