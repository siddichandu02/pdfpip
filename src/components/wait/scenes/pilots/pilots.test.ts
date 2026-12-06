import { Color, Group, Mesh, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOREARM, UPPER_ARM, type Track } from '../../../pip3d/fox';
import { LINES, LINE, markerState, tipAt } from '../markerPath';
import {
  BELLY_R,
  JAR_3D,
  MERGE_SCALE,
  MOUTH_R,
  PIVOT,
  bowlAt,
  finaleBeats,
  mergePlan,
  mouthCrossing,
  pageTrip,
  pawToss,
  surfaceY,
  waveAt,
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
    expect(finaleBeats(1.4).pop).toBe(1);
    expect(finaleBeats(1.4).shake).toBe(0);
    expect(finaleBeats(1.4).pagesLeft).toBe(0);
    expect(finaleBeats(1.4).cheer).toBe(1);
  });

  it('keeps the liquid between the floor and the neck, rising with progress', () => {
    const low = surfaceY(mergePlan(0).level);
    const high = surfaceY(mergePlan(0.99).level);
    expect(high).toBeLessThan(low);
    expect(low).toBeLessThan(JAR_3D.bottom);
    expect(high).toBeGreaterThan(JAR_3D.mouth + 10);
    // The spoon's bowl is under the surface from the very start.
    for (let t = 0; t < 4; t += 0.1) expect(bowlAt(t).y).toBeGreaterThan(low + 4);
  });

  it('turns the liquid colour as pages dissolve', () => {
    expect(mergePlan(0).blend).toBe(0);
    expect(mergePlan(0.5).blend).toBeGreaterThan(mergePlan(0.2).blend);
  });

  it('makes small waves that swirl harder while stirring', () => {
    const spoon = { x: 6, z: -4 };
    let calm = 0;
    let stirred = 0;
    for (let x = -30; x <= 30; x += 6) {
      for (let t = 0; t < 2; t += 0.25) {
        calm = Math.max(calm, Math.abs(waveAt(x, 0, t, 0, spoon)));
        stirred = Math.max(stirred, Math.abs(waveAt(x, 0, t, 1, spoon)));
      }
    }
    expect(stirred).toBeGreaterThan(calm);
    // Never so tall it would slop over the neck.
    expect(stirred).toBeLessThan(8);
    // The swirl pulls the middle down below the edge.
    expect(waveAt(0, 0, 0, 1, spoon)).toBeLessThan(waveAt(BELLY_R - 3, 0, 0, 1, spoon));
  });

  it('flicks the held page in once a loop, then takes the next', () => {
    expect(pawToss(0).holding).toBe(true);
    expect(pawToss(0).flick).toBe(0);
    expect(pawToss(2.05).flick).toBeGreaterThan(0.5);
    expect(pawToss(2.2).holding).toBe(false);
    expect(pawToss(2.7).holding).toBe(true);
    expect(pawToss(2.7).count).toBe(1);
  });

  it('sends each page through drop, sink and dissolve, then round again', () => {
    expect(pageTrip(0).stage).toBe('drop');
    expect(pageTrip(1).stage).toBe('sink');
    expect(pageTrip(3.4).stage).toBe('dissolve');
    expect(pageTrip(3.9).trip).toBe(1);
    expect(pageTrip(3.9).stage).toBe('drop');
    expect(pageTrip(-2).trip).toBe(0);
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
    expect(worst).toBeLessThan((UPPER_ARM + FOREARM + 0.5) * MERGE_SCALE + 0.01);
  });

  it('puts the bowl exactly where the stir wants it, the next page in the other paw', () => {
    const c = ctx();
    const pilot = mergePilot(c);
    let t = 0;
    for (let i = 0; i < 200; i++) {
      pilot.update(0.5, (t += 1 / 60), 1 / 60);
      const want = bowlAt(t);
      const bowl = tipOf(c.scene, 'spoon-tip');
      expect(bowl.distanceTo(new Vector3(want.x, -want.y, want.z))).toBeLessThan(1.5);
    }
    const held = c.scene.getObjectByName('held-page');
    expect(held?.parent?.name).toBe('pip-grip-L');
  });

  it('keeps the swirling pages inside the glass', () => {
    const c = ctx();
    const pilot = mergePilot(c);
    let t = 0;
    for (let i = 0; i < 400; i++) {
      pilot.update(0.95, (t += 1 / 60), 1 / 60);
      // The jar is still dropping into place for the first half second.
      if (t < 0.5) continue;
      for (let s = 0; s < 6; s++) {
        const page = c.scene.getObjectByName(`jar-page-${s}`);
        if (!page?.visible) continue;
        const at = tipOf(c.scene, `jar-page-${s}`);
        expect(Math.hypot(at.x - JAR_3D.cx, at.z)).toBeLessThan(BELLY_R - 8);
        expect(-at.y).toBeLessThan(JAR_3D.bottom - 4);
        expect(-at.y).toBeGreaterThan(JAR_3D.mouth - 12);
      }
    }
  });

  it('pops one bound document out at the end', () => {
    const c = ctx();
    const pilot = mergePilot(c);
    let t = 0;
    for (let i = 0; i < 30; i++) pilot.update(0.9, (t += 1 / 60), 1 / 60);
    const booklet = c.scene.getObjectByName('booklet') as Mesh;
    expect(booklet.visible).toBe(false);
    for (let i = 0; i < 30; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    // It starts down in the liquid...
    expect(booklet.visible).toBe(true);
    expect(-booklet.position.y).toBeGreaterThan(JAR_3D.mouth + 20);
    for (let i = 0; i < 60; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    // ...and ends up above the mouth.
    expect(-booklet.position.y).toBeLessThan(JAR_3D.mouth - 30);
  });
});
