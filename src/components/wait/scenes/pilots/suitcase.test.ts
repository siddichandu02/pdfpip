import { Color, Mesh, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { suitcasePilot } from './suitcase3d';
import {
  BOUNCE_HZ,
  CASE,
  CASE_3D,
  GAPE,
  LID_H,
  SIT_MAX,
  SIT_MIN,
  ZIP,
  bounceAt,
  caseFinale,
  gapAlong,
  pullAt,
  sitAt,
} from './suitcasePlan';

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#7c5cff'),
  accent: new Color('#ff6b8b'),
  thumbs: [] as string[],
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
  pilot: ReturnType<typeof suitcasePilot>,
  a: number,
  b: number,
  frames: number,
  t0 = 0,
) {
  let t = t0;
  for (let i = 0; i < frames; i++) {
    pilot.update(a + ((b - a) * (i + 1)) / frames, (t += 1 / 60), 1 / 60);
  }
  return t;
}

/** A moment in a bounce when Pip is sitting on the lid, not in the air. */
const landed = (n: number) => (n + 0.86) / BOUNCE_HZ;

describe('suitcase plan', () => {
  it('keeps the lid shut behind the pull and open ahead of it', () => {
    const pull = pullAt(0.4);
    expect(gapAlong(pull - 5, 0.4)).toBe(0);
    expect(gapAlong(pull + 30, 0.4)).toBeGreaterThan(GAPE * 0.5);
    // The wedge opens gradually, never in a step.
    expect(gapAlong(pull + 6, 0.4)).toBeLessThan(gapAlong(pull + 12, 0.4));
    // A landing presses the gap down a little.
    expect(gapAlong(pull + 30, 0.4, 1)).toBeLessThan(gapAlong(pull + 30, 0.4));
    expect(gapAlong(CASE.x + CASE.w, 1)).toBe(0);
  });

  it('moves the pull along the seam and keeps Pip on the lid', () => {
    expect(pullAt(0)).toBe(ZIP.from);
    expect(pullAt(1)).toBe(ZIP.to);
    expect(pullAt(Number.NaN)).toBe(ZIP.from);
    expect(pullAt(7)).toBe(ZIP.to);
    for (let p = 0; p <= 1; p += 0.05) {
      expect(sitAt(p)).toBeGreaterThanOrEqual(SIT_MIN);
      expect(sitAt(p)).toBeLessThanOrEqual(SIT_MAX);
      // Ahead of the pull, so it tugs toward itself, until the lid's end stops it.
      if (p < 0.7) expect(sitAt(p)).toBeGreaterThan(pullAt(p));
    }
  });

  it('bounces between the air and a squash on the lid', () => {
    for (let t = 0; t < 2; t += 0.01) {
      const b = bounceAt(t);
      expect(b.hop).toBeGreaterThanOrEqual(0);
      expect(b.hop).toBeLessThanOrEqual(1);
      // Never in the air and squashing at once.
      expect(b.hop * b.squash).toBe(0);
    }
    expect(bounceAt(landed(0)).squash).toBeGreaterThan(0);
  });

  it('runs the finale in order: shut, sticker, stand, cheer', () => {
    expect(caseFinale(0).snap).toBe(0);
    expect(caseFinale(0.3).snap).toBe(1);
    expect(caseFinale(0.3).sticker).toBeLessThan(1);
    expect(caseFinale(0.6).sticker).toBe(1);
    expect(caseFinale(0.6).stand).toBeLessThan(1);
    expect(caseFinale(1).stand).toBe(1);
    expect(caseFinale(2).cheer).toBe(1);
  });
});

describe('suitcase pilot', () => {
  it('keeps the zip pull on the seam, in step with progress', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    for (const p of [0.1, 0.5, 0.9]) {
      pilot.update(p, landed(0), 1 / 60);
      const pull = at(c.scene, 'zip-pull');
      expect(pull.x).toBeCloseTo(pullAt(p), 0);
      expect(Math.abs(-pull.y - CASE.seam)).toBeLessThan(2);
      expect(pull.z).toBeGreaterThan(CASE_3D.front);
    }
  });

  it('holds the strap in its paw the whole time it zips', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    let t = 0;
    for (let i = 0; i < 300; i++) {
      pilot.update(i / 300, (t += 1 / 60), 1 / 60);
      const paw = at(c.scene, 'pip-paw-L');
      const end = at(c.scene, 'strap-end');
      expect(paw.distanceTo(end)).toBeLessThan(0.5);
      // A long leather pull strap: Pip's short arms only reach part way down.
      expect(end.distanceTo(at(c.scene, 'zip-pull'))).toBeLessThan(48);
    }
  });

  it('sits on the lid when it lands, right over the pull', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    run(pilot, 0.5, 0.5, 120);
    pilot.update(0.5, landed(3), 1 / 60);
    const pip = find(c.scene, 'pip');
    const hips = pip.position.y + 9 * pip.scale.y;
    const lidTop = -(CASE.seam - LID_H);
    // On top of the lid (which bulges up a little over the clothes), not floating.
    expect(hips).toBeGreaterThan(lidTop);
    expect(hips).toBeLessThan(lidTop + GAPE + 8);
    expect(pip.position.x).toBeCloseTo(sitAt(0.5), 0);
  });

  it('pushes the clothes back in behind the pull', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    pilot.update(0.6, landed(0), 1 / 60);
    const pull = pullAt(0.6);
    let behind = 0;
    let ahead = 0;
    for (let i = 0; i < 9; i++) {
      const cloth = find(c.scene, `cloth-${i}`);
      if (cloth.position.x < pull - 2) behind += cloth.visible ? 1 : 0;
      if (cloth.position.x > pull + 20) ahead += cloth.visible ? 1 : 0;
    }
    expect(behind).toBe(0);
    expect(ahead).toBeGreaterThan(0);
  });

  it('slaps the sticker on, then stands up and lets go of the strap', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    run(pilot, 0, 0.99, 240);
    const t = landed(5);
    pilot.update(0.99, t, 1 / 60);
    const sitting = find(c.scene, 'pip').position.y;
    run(pilot, 1, 1, 150, t);
    const sticker = find(c.scene, 'sticker');
    expect(sticker.visible).toBe(true);
    const spot = sticker.getWorldPosition(new Vector3());
    expect(spot.x).toBeCloseTo(CASE.x + CASE.w / 2, 0);
    expect(spot.z).toBeGreaterThan(CASE_3D.front);
    expect(find(c.scene, 'pip').position.y).toBeGreaterThan(sitting + 5);
    // The strap hangs from the pull, not from the paw.
    const paw = at(c.scene, 'pip-paw-L');
    expect(paw.distanceTo(at(c.scene, 'strap-end'))).toBeGreaterThan(3);
    // Every bit of the lid is shut.
    const lid = find(c.scene, 'case-lid') as Mesh;
    expect(lid.visible).toBe(true);
    for (let i = 0; i < 9; i++) expect(find(c.scene, `cloth-${i}`).visible).toBe(false);
  });

  it('copes with stalled frames, odd progress and playing again', () => {
    const c = ctx();
    const pilot = suitcasePilot(c);
    pilot.update(Number.NaN, 0, 0);
    pilot.update(0.4, 1, 0);
    pilot.update(1, 1.5, 0);
    pilot.update(1, 1.6, 0.1);
    const pip = find(c.scene, 'pip').position;
    expect(Number.isFinite(pip.x + pip.y + pip.z)).toBe(true);
    // Back to the start: sitting again, strap back in the paw, sticker gone.
    run(pilot, 0, 0.1, 60, 2);
    expect(find(c.scene, 'sticker').visible).toBe(false);
    expect(at(c.scene, 'pip-paw-L').distanceTo(at(c.scene, 'strap-end'))).toBeLessThan(0.5);
  });
});
