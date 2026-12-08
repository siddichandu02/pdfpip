import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { shredderPilot } from './shredder3d';
import {
  HEAD,
  HOOKS_3D,
  MOUTH,
  REST,
  SHRED_HOME,
  TAG,
  TAGS,
  activeTrip,
  drawnIn,
  jawsAt,
  jawsTarget,
  shredFinale,
  shreddedAt,
  standAt,
  tripAt,
} from './shredderPlan';

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#7c5cff'),
  accent: new Color('#3ddc97'),
  thumbs: [] as string[],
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
  pilot: ReturnType<typeof shredderPilot>,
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

describe('remove exif plan', () => {
  it('shreds the tags in order, each at its mark', () => {
    expect(shreddedAt(0)).toBe(0);
    expect(shreddedAt(0.31)).toBe(1);
    expect(shreddedAt(0.6)).toBe(2);
    expect(shreddedAt(1)).toBe(3);
    expect(shreddedAt(Number.NaN)).toBe(0);
    TAGS.forEach((tag, i) => {
      expect(tripAt(tag.mark - 0.21, i).step).toBe('wait');
      expect(tripAt(tag.mark - 0.17, i).step).toBe('reach');
      expect(tripAt(tag.mark - 0.01, i).step).toBe('feed');
      expect(tripAt(tag.mark, i).step).toBe('gone');
    });
  });

  it('runs one trip at a time and rests between them', () => {
    for (let p = 0; p <= 1; p += 0.005) {
      const busy = TAGS.filter((_, i) => !['wait', 'gone'].includes(tripAt(p, i).step));
      expect(busy.length).toBeLessThanOrEqual(1);
    }
    expect(activeTrip(0.05)).toBeNull();
    expect(jawsTarget(0.05, { x: 0, y: 0 })).toMatchObject({ x: REST.x, y: REST.y });
  });

  it('moves the jaws without jumps, onto the hole, over the slot and down to the mouth', () => {
    const pick = HOOKS_3D.date;
    let last = jawsTarget(0, pick);
    for (let p = 0; p <= 0.36; p += 0.001) {
      const now = jawsTarget(p, pick);
      expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(4);
      last = now;
    }
    expect(jawsTarget(0.17, pick)).toMatchObject({ x: pick.x, y: pick.y + TAG.hole });
    expect(jawsTarget(0.264, pick)).toMatchObject({ x: MOUTH.x, y: MOUTH.y, z: 0 });
  });

  it('opens the jaws to reach, shuts them to carry and opens them to let go', () => {
    expect(jawsAt(0.15)).toBeGreaterThan(0.8);
    expect(jawsAt(0.2)).toBe(0);
    expect(jawsAt(0.299)).toBeGreaterThan(0.9);
  });

  it('pulls a fed tag down into the slot', () => {
    expect(drawnIn(0.25, 0)).toBe(0);
    expect(drawnIn(0.28, 0)).toBeGreaterThan(0);
    expect(drawnIn(0.3, 0)).toBe(1);
  });

  it('shuffles toward each tag and home again', () => {
    expect(standAt(0)).toBe(SHRED_HOME);
    expect(standAt(0.16)).toBeLessThan(SHRED_HOME - 10);
    expect(standAt(0.25)).toBe(SHRED_HOME);
  });

  it('plays the finale beats in order', () => {
    expect(shredFinale(0)).toMatchObject({ park: 0, fetch: 0, worn: false, cheer: 0 });
    const mid = shredFinale(0.7);
    expect(mid.worn).toBe(true);
    expect(mid.glint).toBeGreaterThan(0);
    expect(shredFinale(1.3)).toMatchObject({ park: 1, fetch: 1, worn: true, glint: 1, cheer: 1 });
  });
});

describe('remove exif in 3D', () => {
  it('keeps the grabber jaws on their target every frame', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    let worst = 0;
    let worstP = 0;
    run(pilot, 0, 0.999, 600, 0, (p) => {
      const jaws = at(c.scene, 'grabber-jaws');
      // Where the plan sends them: the photo tags' hooks, or the location tag in Pip's paw.
      const trip = activeTrip(p);
      const kind = trip ? TAGS[trip.i]?.kind : undefined;
      const paw = at(c.scene, 'pip-paw-L');
      const pick =
        kind === 'date' || kind === 'camera'
          ? { ...HOOKS_3D[kind], z: 2.6 }
          : { x: paw.x, y: -paw.y + 1.2, z: paw.z };
      const want = jawsTarget(p, pick);
      const d = jaws.distanceTo(new Vector3(want.x, -want.y, want.z));
      if (d > worst) {
        worst = d;
        worstP = p;
      }
    });
    expect(worst, `worst at progress ${worstP.toFixed(3)}`).toBeLessThan(1.5);
  });

  it('carries each tag in the jaws and feeds it into the slot', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    run(pilot, 0, 0.2, 120);
    const jaws = at(c.scene, 'grabber-jaws');
    const tag = at(c.scene, 'tag-date');
    expect(tag.distanceTo(jaws.clone().setY(jaws.y + TAG.hole))).toBeLessThan(0.01);
    run(pilot, 0.2, 0.29, 60, 2);
    expect(at(c.scene, 'tag-date').x).toBeCloseTo(MOUTH.x);
    expect(find(c.scene, 'tag-date').visible).toBe(true);
    run(pilot, 0.29, 0.31, 20, 3);
    expect(find(c.scene, 'tag-date').visible).toBe(false);
    // Strips in the date tag's colour fall into the bin below the head.
    run(pilot, 0.31, 0.32, 40, 4);
    const strip = at(c.scene, 'strip-date-0');
    expect(find(c.scene, 'strip-date-0').visible).toBe(true);
    expect(-strip.y).toBeGreaterThan(HEAD.y + HEAD.h + 10);
    expect(find(c.scene, 'strip-camera-0').visible).toBe(false);
  });

  it('holds the location tag in its paw until the grabber takes it', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    run(pilot, 0, 0.5, 200);
    const paw = at(c.scene, 'pip-paw-L');
    const tag = at(c.scene, 'tag-location');
    expect(tag.distanceTo(paw)).toBeLessThan(2.5);
    expect(find(c.scene, 'location-pings').visible).toBe(true);
    run(pilot, 0.5, 0.8, 150, 4);
    const jaws = at(c.scene, 'grabber-jaws');
    expect(at(c.scene, 'tag-location').distanceTo(jaws)).toBeLessThan(TAG.hole + 0.5);
    run(pilot, 0.8, 0.999, 80, 7);
    expect(find(c.scene, 'tag-location').visible).toBe(false);
  });

  it('puts on the sunglasses and cheers in the finale', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    run(pilot, 0, 0.999, 200);
    expect(find(c.scene, 'sunglasses').visible).toBe(false);
    run(pilot, 1, 1, 90, 4);
    const shades = find(c.scene, 'sunglasses');
    expect(shades.visible).toBe(true);
    expect(shades.position.y).toBeCloseTo(18.3, 1);
    expect(find(c.scene, 'pip').position.x).toBeCloseTo(SHRED_HOME, 0);
  });

  it('starts over on a replay', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    run(pilot, 0, 1, 120);
    run(pilot, 1, 1, 90, 2);
    run(pilot, 0, 0.05, 30, 4);
    expect(find(c.scene, 'sunglasses').visible).toBe(false);
    for (const kind of ['date', 'camera', 'location']) {
      expect(find(c.scene, `tag-${kind}`).visible).toBe(true);
      expect(find(c.scene, `strip-${kind}-0`).visible).toBe(false);
    }
  });

  it('survives a stalled frame and odd progress', () => {
    const c = ctx();
    const pilot = shredderPilot(c);
    pilot.update(0.4, 1, 0);
    pilot.update(Number.NaN, 1, 0);
    pilot.update(-3, 1.1, 0.1);
    pilot.update(7, 1.2, 0.1);
    const jaws = at(c.scene, 'grabber-jaws');
    expect(Number.isFinite(jaws.x + jaws.y + jaws.z)).toBe(true);
  });
});
