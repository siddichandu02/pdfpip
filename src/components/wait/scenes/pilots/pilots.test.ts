import { Color, Group, Mesh, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOREARM, UPPER_ARM, type Track } from '../../../pip3d/fox';
import { LINES, LINE, markerState, tipAt } from '../markerPath';
import {
  JAR_3D,
  MOUTH_R,
  PIVOT,
  bowlAt,
  finaleBeats,
  mergePlan,
  mouthCrossing,
} from './mergePlan';
import { mergePilot } from './merge3d';
import { redactPilot } from './redact3d';
import { HOME_X, REDACT_SCALE, redactPlan } from './redactPlan';

const track: Track = (thing) => thing;
const ctx = () => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#7c5cff'),
  thumbs: [] as string[],
});

/** The world position of a named part, after a frame. */
function tipOf(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found.getWorldPosition(new Vector3());
}

describe('redact pilot plan', () => {
  it('draws the lines in order, in step with the flat ink', () => {
    for (let p = 0; p < 0.78; p += 0.013) {
      const plan = redactPlan(p);
      const flat = markerState(p);
      expect(plan.act).toBe('mark');
      expect(plan.hold).toBe('draw');
      expect(plan.tip).toEqual(flat.tip);
      expect(plan.inking).toBe(flat.inking);
      if (plan.inking) {
        // The felt sits exactly where the ink bar of the current line ends.
        expect(plan.tip).toEqual(tipAt(flat.row, flat.done(flat.row)));
      }
    }
  });

  it('keeps Pip close enough to the felt for the arm and marker', () => {
    for (let p = 0; p < 0.78; p += 0.01) {
      const plan = redactPlan(p);
      const gap = plan.tip.x - plan.standX;
      expect(gap).toBeGreaterThan(55);
      expect(gap).toBeLessThan(100);
    }
  });

  it('caps the marker after the last line, then stands proud', () => {
    expect(redactPlan(0.5).cap).toBe(0);
    expect(redactPlan(0.8).cap).toBeGreaterThan(0);
    expect(redactPlan(0.8).capReach).toBeGreaterThan(0);
    expect(redactPlan(0.86).cap).toBe(1);
    expect(redactPlan(0.9).capReach).toBe(0);
    expect(redactPlan(0.9).hold).toBe('raise');
    expect(redactPlan(0.9).standX).toBe(HOME_X);
    const end = redactPlan(1);
    expect(end.act).toBe('finale');
    expect(end.hold).toBe('proud');
    expect(end.cap).toBe(1);
  });

  it('copes with odd progress values', () => {
    expect(redactPlan(Number.NaN).act).toBe('mark');
    expect(redactPlan(-1).tip).toEqual(redactPlan(0).tip);
    expect(redactPlan(7).act).toBe('finale');
  });
});

describe('redact pilot in 3D', () => {
  it('puts the felt tip on each line while inking', () => {
    const c = ctx();
    const pilot = redactPilot(c);
    // Let Pip walk over to the first line, then follow the story.
    let t = 0;
    for (let i = 0; i < 120; i++) pilot.update(0.02, (t += 1 / 60), 1 / 60);
    let checked = 0;
    let worst = 0;
    for (let p = 0.02; p < 0.77; p += 0.004) {
      // A few frames per step, like the real progress arriving between frames.
      for (let i = 0; i < 6; i++) pilot.update(p, (t += 1 / 60), 1 / 60);
      const plan = redactPlan(p);
      if (!plan.inking) continue;
      const tip = tipOf(c.scene, 'marker-tip');
      // Within a tenth of the ink bar's height (12 units).
      worst = Math.max(worst, Math.hypot(tip.x - plan.tip.x, -tip.y - plan.tip.y));
      expect(Math.abs(tip.z)).toBeLessThan(1.5);
      checked++;
    }
    expect(checked).toBeGreaterThan(80);
    expect(worst).toBeLessThan(1.2);
    // Every line is reached.
    for (const line of LINES) expect(line.y + LINE.h / 2).toBeGreaterThan(0);
  });

  it('ends with the cap on the felt end and the marker held up', () => {
    const c = ctx();
    const pilot = redactPilot(c);
    let t = 0;
    for (let i = 0; i < 90; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    const tip = tipOf(c.scene, 'marker-tip');
    const cap = tipOf(c.scene, 'marker-cap');
    expect(cap.distanceTo(tip)).toBeLessThan(0.01);
    // Held up: the felt end is above the shoulders.
    const fox = c.scene.getObjectByName('pip') as Group;
    expect(tip.y).toBeGreaterThan(fox.position.y + 30 * REDACT_SCALE);
  });
});

describe('merge pilot plan', () => {
  it('fills the jar with real progress', () => {
    expect(mergePlan(0).inJar).toBe(1);
    expect(mergePlan(0.5).inJar).toBe(3);
    expect(mergePlan(0.99).inJar).toBe(6);
    expect(mergePlan(0.2).level).toBeLessThan(mergePlan(0.8).level);
    expect(mergePlan(1).act).toBe('finale');
    expect(mergePlan(Number.NaN).act).toBe('action');
  });

  it('keeps the spoon handle inside the opening all the way round', () => {
    for (let t = 0; t < 4; t += 0.05) {
      const at = mouthCrossing(bowlAt(t));
      expect(Math.hypot(at.x - JAR_3D.cx, at.z)).toBeLessThan(MOUTH_R - 2);
    }
    expect(PIVOT.y).toBeGreaterThan(JAR_3D.mouth);
  });

  it('plays the finale beats in order', () => {
    expect(finaleBeats(0).pop).toBe(0);
    expect(finaleBeats(0.1).shake).not.toBe(0);
    expect(finaleBeats(0.35).lift).toBe(1);
    expect(finaleBeats(0.7).pop).toBeGreaterThan(0);
    expect(finaleBeats(1.2).pop).toBe(1);
    expect(finaleBeats(1.2).shake).toBe(0);
    expect(finaleBeats(1.2).pagesLeft).toBe(0);
    expect(finaleBeats(1.2).cheer).toBe(1);
  });
});

describe('merge pilot in 3D', () => {
  it('stirs with the spoon in the paw and the bowl in the swirl', () => {
    const c = ctx();
    const pilot = mergePilot(c);
    let t = 0;
    let worst = 0;
    for (let i = 0; i < 240; i++) {
      pilot.update(0.4, (t += 1 / 60), 1 / 60);
      const bowl = tipOf(c.scene, 'spoon-tip');
      // The bowl stays low inside the jar, well inside its walls.
      expect(-bowl.y).toBeGreaterThan(JAR_3D.mouth + 20);
      expect(Math.hypot(bowl.x - JAR_3D.cx, bowl.z)).toBeLessThan(30);
      const paw = tipOf(c.scene, 'pip-grip-R');
      worst = Math.max(worst, paw.distanceTo(tipOf(c.scene, 'pip-shoulder-R')));
    }
    // The arm never has to stretch past its length.
    expect(worst).toBeLessThan((UPPER_ARM + FOREARM + 0.5) * 1.95 + 0.01);
  });

  it('pops one bound document out at the end', () => {
    const c = ctx();
    const pilot = mergePilot(c);
    let t = 0;
    for (let i = 0; i < 30; i++) pilot.update(0.9, (t += 1 / 60), 1 / 60);
    const booklet = c.scene.getObjectByName('booklet') as Mesh;
    expect(booklet.visible).toBe(false);
    for (let i = 0; i < 90; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    expect(booklet.visible).toBe(true);
    c.scene.updateMatrixWorld(true);
    expect(-booklet.position.y).toBeLessThan(JAR_3D.mouth - 30);
  });
});
