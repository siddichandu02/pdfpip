import { Color, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { lensPilot } from './lens3d';
import {
  CRATE,
  LENS_FLOOR,
  LENS_W,
  LINE_COUNT,
  NOTE_3D,
  PHOTO_3D,
  PIP_Z,
  READ_END,
  SHOULDER,
  WORDS,
  lensAct,
  lensFinale,
  lensPlan,
  letterCounts,
  letterSlot,
  letterStraight,
  lineDone,
  onNote,
} from './lensPlan';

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
const v = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof lensPilot>,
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

describe('image to text plan', () => {
  it('splits the story into the same acts and letters as the flat scene', () => {
    expect(lensAct(0)).toBe('read');
    expect(lensAct(READ_END)).toBe('tidy');
    expect(lensAct(1)).toBe('finale');
    expect(lensAct(Number.NaN)).toBe('read');
    expect(letterCounts(0)).toEqual([0, 0, 0]);
    expect(letterCounts(READ_END)).toEqual(WORDS.map((w) => w.length));
    // Each line is read in turn: the first is done before the second starts.
    const second = READ_END / LINE_COUNT;
    expect(lineDone(second, 0)).toBe(1);
    expect(lineDone(second, 1)).toBe(0);
  });

  it('reads, moves on, tidies and underlines in that order', () => {
    const order: string[] = [];
    for (let i = 0; i <= 600; i++) {
      const step = lensPlan(i / 600).step;
      if (order[order.length - 1] !== step) order.push(step);
    }
    expect(order).toEqual([
      'read',
      'move',
      'read',
      'move',
      'read',
      'down',
      'tidy',
      'underline',
      'finale',
    ]);
  });

  it('moves the glass without jumps between steps', () => {
    let last = v(lensPlan(0).lens);
    let worst = 0;
    for (let i = 1; i < 2000; i++) {
      const here = v(lensPlan(i / 2000).lens);
      worst = Math.max(worst, here.distanceTo(last));
      last = here;
    }
    expect(worst).toBeLessThan(3);
  });

  it('keeps the glass, Pip and the props inside the scene, Pip clear of the photo', () => {
    for (let i = 0; i <= 200; i++) {
      const plan = lensPlan(i / 200);
      expect(plan.lens.x).toBeGreaterThan(0);
      expect(plan.lens.x).toBeLessThan(LENS_W);
      expect(plan.standX).toBeGreaterThan(100);
      // Pip's head is about 19 wide either side; it stays left of the photo's border.
      expect(plan.standX + 19).toBeLessThan(PHOTO_3D.x - PHOTO_3D.w / 2);
    }
    expect(CRATE.x1).toBeLessThanOrEqual(LENS_W);
    expect(-NOTE_3D.bottom).toBeCloseTo(-CRATE.top);
    // Every letter fits on the notebook.
    WORDS.forEach((w, i) => {
      const end = letterSlot(i, w.length - 1);
      expect(Math.abs(end.u)).toBeLessThan(NOTE_3D.w / 2);
    });
  });

  it('straightens letters as the glass passes them, and times the finale', () => {
    expect(letterStraight(0, 0, 0)).toBe(0);
    expect(letterStraight(1, 2, 7)).toBe(1);
    // A letter early in the first line is straight before one late in the last.
    expect(letterStraight(0.3, 0, 1)).toBe(1);
    expect(letterStraight(0.3, 2, 6)).toBe(0);
    expect(lensFinale(0).cheer).toBe(0);
    expect(lensFinale(2).cheer).toBe(1);
  });
});

describe('image to text in 3D', () => {
  it('has the shoulder where the plan thinks it is', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    pilot.update(0, 0.01, 0.01);
    const pip = find(c.scene, 'pip');
    const shoulder = new Vector3();
    // The right arm's joint is the paw's grandparent chain; the arm group is named by the fox.
    const paw = find(c.scene, 'pip-paw-R');
    paw.parent?.parent?.getWorldPosition(shoulder);
    const rel = shoulder.sub(pip.position);
    expect(rel.x).toBeCloseTo(SHOULDER.x, 0);
    expect(rel.y).toBeCloseTo(SHOULDER.y, 0);
    expect(rel.z).toBeCloseTo(SHOULDER.z, 0);
    expect(pip.position.z).toBe(PIP_Z);
    expect(pip.position.y).toBeCloseTo(-LENS_FLOOR);
  });

  it('keeps the glass on its mark for the whole run, reading and tidying', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    let worst = 0;
    let read = 0;
    run(pilot, 0, 0.995, 700, 0, (p) => {
      const plan = lensPlan(p);
      if (plan.reading) read++;
      worst = Math.max(worst, at(c.scene, 'glass-tip').distanceTo(v(plan.lens)));
    });
    expect(read).toBeGreaterThan(300);
    expect(worst).toBeLessThan(1.5);
  }, 20000);

  it('holds the glass in the right paw, the torch in the left and wears the deerstalker', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    run(pilot, 0, 0.3, 60);
    expect(find(c.scene, 'magnifier').parent?.name).toBe('pip-paw-R');
    expect(find(c.scene, 'torch').parent?.name).toBe('pip-paw-L');
    const hat = find(c.scene, 'deerstalker').getWorldPosition(new Vector3());
    expect(hat.y).toBeGreaterThan(at(c.scene, 'pip-paw-R').y);
    // The beam runs from the torch toward the photo.
    const beam = at(c.scene, 'torch-beam');
    expect(beam.x).toBeGreaterThan(at(c.scene, 'torch-tip').x);
  });

  it('flies each letter out of the glass into its slot in the notebook', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    const t = run(pilot, 0, 0.1, 120);
    const first = find(c.scene, 'letter-0-0');
    expect(first.visible).toBe(true);
    // Let any flight finish, then the first letter sits in its slot.
    run(pilot, 0.1, 0.1, 60, t);
    const slot = letterSlot(0, 0);
    const want = onNote(slot.u, slot.v + 2.8, 1.3);
    expect(first.getWorldPosition(new Vector3()).distanceTo(v(want))).toBeLessThan(1);
    // Letters not read yet are hidden.
    expect(find(c.scene, 'letter-2-0').visible).toBe(false);
  });

  it('tidies, underlines, cheers and plays again', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    let t = run(pilot, 0, 0.999, 600);
    const crooked = find(c.scene, 'letter-1-2');
    expect(crooked.rotation.z).toBeCloseTo(0, 2);
    const line = find(c.scene, 'note-underline');
    expect(line.visible).toBe(true);
    t = run(pilot, 1, 1, 90, t);
    // The glass is held up, above the paw.
    expect(at(c.scene, 'glass-tip').y).toBeGreaterThan(at(c.scene, 'pip-paw-R').y + 30);
    const view = (find(c.scene, 'magnifier').getObjectByName('glass-view') as Mesh).material;
    expect((view as MeshBasicMaterial).map).toBeTruthy();
    run(pilot, 0, 0.02, 20, t);
    expect(line.visible).toBe(false);
    expect(find(c.scene, 'letter-0-0').visible).toBe(false);
    const plan = lensPlan(0.02);
    expect(at(c.scene, 'glass-tip').distanceTo(v(plan.lens))).toBeLessThan(1.5);
  }, 20000);

  it('copes with stalled and odd frames', () => {
    const c = ctx();
    const pilot = lensPilot(c);
    expect(() => {
      pilot.update(0.5, 0, 0);
      pilot.update(Number.NaN, 0.1, 0.1);
      pilot.update(2, 0.2, 0.1);
      pilot.update(-1, 0.3, 0.1);
    }).not.toThrow();
  });
});
