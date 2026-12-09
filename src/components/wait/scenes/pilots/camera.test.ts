import { Color, Mesh, PointLight, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { cameraPilot } from './camera3d';
import {
  CAMERA_W,
  GRAB,
  LINE_3D,
  PAW_REST,
  SHOT,
  cameraFinale,
  pegPoint,
  printCount,
  shotPlan,
  shotsAt,
  slotPoint,
} from './cameraPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 5) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#4cc9f0'),
  thumbs: [] as string[],
  slices,
});

function find(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found;
}
const at = (scene: Scene, name: string) => find(scene, name).getWorldPosition(new Vector3());
const v = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);
const flashLight = (scene: Scene) => {
  let light: PointLight | undefined;
  scene.traverse((o) => {
    if (o instanceof PointLight) light = o;
  });
  if (!light) throw new Error('no flash light');
  return light;
};

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof cameraPilot>,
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

describe('pdf to images plan', () => {
  it('pegs each print when the flat scene counts it', () => {
    const n = 6;
    expect(shotsAt(0, n)).toBe(0);
    expect(shotsAt(0.5, n)).toBe(3);
    expect(shotsAt(1, n)).toBe(6);
    expect(shotsAt(Number.NaN, n)).toBe(0);
    expect(printCount(0)).toBe(1);
    expect(printCount(20)).toBe(8);
    expect(printCount(Number.NaN)).toBe(5);
    // Just before each count the print is about to reach its peg.
    for (let i = 0; i < n; i++) {
      const before = shotPlan((i + 1) / n - 0.0005, n);
      expect(before.step).toBe('toss');
      expect(before.page).toBe(i);
      expect(v(before.print.at).distanceTo(v(pegPoint(i, n)))).toBeLessThan(0.5);
    }
  });

  it('aims, clicks, ejects, grabs, winds and flicks in that order', () => {
    const n = 4;
    const steps: string[] = [];
    for (let k = 0; k < 1; k += 0.01) {
      const s = shotPlan((1 + k) / n, n).step;
      if (steps[steps.length - 1] !== s) steps.push(s);
    }
    expect(steps).toEqual(['aim', 'click', 'eject', 'grab', 'wind', 'flick', 'toss']);
    // The flash and the squeeze only happen in the click.
    for (let k = 0; k < 1; k += 0.01) {
      const plan = shotPlan(k / n, n);
      if (plan.step !== 'click') {
        expect(plan.flash).toBe(0);
        expect(plan.squeeze).toBe(0);
      }
    }
    expect(Math.max(...[0.35, 0.36, 0.37].map((k) => shotPlan(k / n, n).flash))).toBeGreaterThan(
      0.5,
    );
  });

  it('slides the print up out of the slot, then the paw takes it at the top', () => {
    const n = 3;
    let last = -Infinity;
    for (let k = SHOT.click + 0.01; k < SHOT.eject; k += 0.02) {
      const plan = shotPlan(k / n, n);
      expect(plan.print.where).toBe('slot');
      expect(plan.print.at.y).toBeGreaterThanOrEqual(last);
      last = plan.print.at.y;
    }
    expect(v(slotPoint(1)).equals(v(GRAB))).toBe(true);
    const grabbed = shotPlan((SHOT.grab - 0.001) / n, n);
    expect(v(grabbed.paw).distanceTo(v(GRAB))).toBeLessThan(0.2);
    const held = shotPlan((SHOT.grab + SHOT.wind) / 2 / n, n);
    expect(held.print.where).toBe('paw');
    // Back on the camera by the time the next shot is lined up.
    expect(v(shotPlan(1 / n + 0.001, n).paw).distanceTo(v(PAW_REST))).toBeLessThan(0.01);
  });

  it('hangs the prints left to right along the line, inside the scene', () => {
    const n = 8;
    let lastX = -Infinity;
    for (let i = 0; i < n; i++) {
      const p = pegPoint(i, n);
      expect(p.x).toBeGreaterThan(lastX);
      expect(p.x + 8).toBeLessThan(CAMERA_W);
      expect(-p.y).toBeGreaterThanOrEqual(LINE_3D.y1);
      lastX = p.x;
    }
    expect(pegPoint(0, 1).x).toBeGreaterThan(LINE_3D.x1);
  });

  it('has finale beats that straighten the prints, then cheer', () => {
    expect(cameraFinale(0).straighten).toBe(0);
    expect(cameraFinale(0).cheer).toBe(0);
    expect(cameraFinale(2).straighten).toBe(1);
    expect(cameraFinale(2).cheer).toBe(1);
    expect(cameraFinale(0.55).hop).toBeGreaterThan(0.5);
  });
});

describe('pdf to images in 3D', () => {
  it('keeps the right paw on its plan for a whole run', { timeout: 20_000 }, () => {
    const c = ctx(5);
    const pilot = cameraPilot(c);
    let worst = 0;
    run(pilot, 0, 0.999, 600, 0, (p) => {
      const plan = shotPlan(p, 5);
      worst = Math.max(worst, at(c.scene, 'pip-paw-R').distanceTo(v(plan.paw)));
    });
    expect(worst).toBeLessThan(1.5);
  });

  it('moves the print with the paw, then pegs it on the line', () => {
    const c = ctx(4);
    const pilot = cameraPilot(c);
    const k = (SHOT.grab + SHOT.wind) / 2;
    run(pilot, 0, k / 4, 60);
    const paw = at(c.scene, 'pip-paw-R');
    const print = find(c.scene, 'print-0');
    expect(print.visible).toBe(true);
    expect(print.getWorldPosition(new Vector3()).distanceTo(paw)).toBeLessThan(2);
    expect(find(c.scene, 'print-1').visible).toBe(false);
    run(pilot, k / 4, 0.26, 30, 1);
    expect(print.getWorldPosition(new Vector3()).distanceTo(v(pegPoint(0, 4)))).toBeLessThan(0.01);
    expect(print.getObjectByName('peg')?.visible).toBe(true);
  });

  it('fires the flash and squashes the bulb on the click', () => {
    const c = ctx(4);
    const pilot = cameraPilot(c);
    run(pilot, 0, 0.2 / 4, 20);
    const light = flashLight(c.scene);
    expect(light.intensity).toBeLessThan(1);
    const bulb = find(c.scene, 'release-bulb').children[0] as Mesh;
    const rest = bulb.scale.y;
    run(pilot, 0.2 / 4, 0.345 / 4, 12, 1);
    expect(light.intensity).toBeGreaterThan(1000);
    expect(bulb.scale.y).toBeLessThan(rest);
  });

  it('ends with every print on the line hanging straight, then replays', () => {
    const c = ctx(5);
    const pilot = cameraPilot(c);
    const t = run(pilot, 0, 1, 300);
    run(pilot, 1, 1, 150, t);
    for (let i = 0; i < 5; i++) {
      const print = find(c.scene, `print-${i}`);
      expect(print.visible).toBe(true);
      expect(Math.abs(print.rotation.z)).toBeLessThan(1e-6);
    }
    // Both arms up in the cheer: paws above the shoulders.
    expect(at(c.scene, 'pip-paw-R').y).toBeGreaterThan(-178 + 30 * 2);
    run(pilot, 0, 0.02, 5, t + 3);
    for (let i = 0; i < 5; i++) expect(find(c.scene, `print-${i}`).visible).toBe(false);
  });

  it('copes with stalled frames and bad progress', () => {
    const c = ctx(Number.NaN);
    const pilot = cameraPilot(c);
    expect(() => {
      pilot.update(Number.NaN, 0, 0);
      pilot.update(0.5, 0, 0);
      pilot.update(Infinity, 1, 0);
      pilot.update(-1, 2, 0.5);
    }).not.toThrow();
  });
});
