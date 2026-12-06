import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOREARM, UPPER_ARM, type Track } from '../../../pip3d/fox';
import { pizzaPilot } from './pizza3d';
import {
  HANDOFF,
  PAW_3D,
  PEEL,
  PIZZA_SCALE,
  SPIN_3D,
  TOSS,
  handoff,
  peelSlot,
  pizzaFinale,
  pizzaPlan,
  tossAt,
} from './pizzaPlan';

const track: Track = (thing) => thing;
const ctx = (pages = 5) => ({
  scene: new Scene(),
  track,
  pip: new Color('#ff6b8b'),
  accent: new Color('#ffc857'),
  thumbs: [] as string[],
  slices: pages,
});

function at(scene: Scene, name: string) {
  scene.updateMatrixWorld(true);
  const found = scene.getObjectByName(name);
  if (!found) throw new Error(`no ${name}`);
  return found.getWorldPosition(new Vector3());
}

describe('rotate plan', () => {
  it('turns one page per share of real progress', () => {
    expect(pizzaPlan(0)).toEqual({ act: 'action', landed: 0, current: 0 });
    expect(pizzaPlan(0.5).landed).toBe(2);
    expect(pizzaPlan(0.5).current).toBe(2);
    expect(pizzaPlan(1)).toEqual({ act: 'finale', landed: 5, current: -1 });
    expect(pizzaPlan(Number.NaN).landed).toBe(0);
    expect(pizzaPlan(0.5, 2).landed).toBe(1);
  });

  it('tosses only after the page is spun flat, and lands it back on the paw', () => {
    expect(tossAt(0).tossing).toBe(false);
    expect(tossAt(TOSS.first - 0.01).tossing).toBe(false);
    const top = tossAt(TOSS.first + TOSS.length / 2);
    expect(top.lift).toBeCloseTo(1, 5);
    expect(top.flip).toBeCloseTo(0.5, 5);
    expect(tossAt(TOSS.first + TOSS.length + 0.01).lift).toBe(0);
    expect(tossAt(TOSS.first + TOSS.every + 0.2).tossing).toBe(true);
  });

  it('hands the crumpled page up, then spreads it out', () => {
    expect(handoff(0)).toEqual({ reach: 0, form: 0, ball: true });
    expect(handoff(HANDOFF.up).reach).toBeCloseTo(1, 5);
    expect(handoff(HANDOFF.up + 0.01).ball).toBe(false);
    expect(handoff(HANDOFF.home).reach).toBe(0);
    expect(handoff(HANDOFF.up + HANDOFF.flat).form).toBe(1);
  });

  it('stacks turned pages on their side within the paddle', () => {
    for (let i = 0; i < 8; i++) {
      const slot = peelSlot(i);
      expect(Math.hypot(slot.x, slot.y)).toBeLessThan(5);
      expect(Math.abs(slot.turn - Math.PI / 2)).toBeLessThan(0.15);
      if (i > 0) expect(slot.z).toBeGreaterThan(peelSlot(i - 1).z);
    }
  });

  it('cheers, poofs and hops in the finale', () => {
    expect(pizzaFinale(0).swap).toBe(0);
    expect(pizzaFinale(1).swap).toBe(1);
    expect(pizzaFinale(1).poof).toBe(1);
    expect(pizzaFinale(0.4).hop).toBeGreaterThan(0.3);
    expect(pizzaFinale(3).hop).toBeCloseTo(0, 5);
  });
});

describe('rotate scene in 3D', () => {
  it('keeps the raised paw under the page and in reach while spinning', () => {
    const c = ctx();
    const pilot = pizzaPilot(c);
    let t = 0;
    let worst = 0;
    let miss = 0;
    for (let i = 0; i < 300; i++) {
      pilot.update(0.1, (t += 1 / 60), 1 / 60);
      worst = Math.max(worst, at(c.scene, 'pip-grip-R').distanceTo(at(c.scene, 'pip-shoulder-R')));
      // The first second is the hand-over, when the paw comes down to take the page.
      if (i < 60) continue;
      const paw = at(c.scene, 'pip-grip-R');
      miss = Math.max(miss, paw.distanceTo(new Vector3(PAW_3D.x, -PAW_3D.y, PAW_3D.z)));
    }
    expect(worst).toBeLessThan((UPPER_ARM + FOREARM + 0.5) * PIZZA_SCALE + 0.01);
    // The paw circles and pushes up on a toss, but stays near its spot.
    expect(miss).toBeLessThan(7);
    const page = at(c.scene, 'dough-page-0');
    expect(page.x).toBeCloseTo(SPIN_3D.x, -1);
  });

  it('flies turned pages onto the peel and hides the ones still to come', () => {
    const c = ctx();
    const pilot = pizzaPilot(c);
    let t = 0;
    for (let i = 0; i < 60; i++) pilot.update(0.1, (t += 1 / 60), 1 / 60);
    for (let i = 0; i < 90; i++) pilot.update(0.45, (t += 1 / 60), 1 / 60);
    const first = at(c.scene, 'dough-page-0');
    expect(Math.abs(first.x - PEEL.x)).toBeLessThan(8);
    expect(c.scene.getObjectByName('dough-page-2')?.visible).toBe(true);
    expect(c.scene.getObjectByName('dough-page-3')?.visible).toBe(false);
    expect(c.scene.getObjectByName('dough-ball')?.visible).toBe(true);
  });

  it('wears a chef hat, and waves with every page on the peel at the end', () => {
    const c = ctx(3);
    const pilot = pizzaPilot(c);
    expect(c.scene.getObjectByName('chef-hat')).toBeTruthy();
    expect(c.scene.getObjectByName('pizza-oven')).toBeTruthy();
    expect(c.scene.getObjectByName('dough-page-3')).toBeUndefined();
    let t = 0;
    for (let i = 0; i < 30; i++) pilot.update(0.9, (t += 1 / 60), 1 / 60);
    for (let i = 0; i < 90; i++) pilot.update(1, (t += 1 / 60), 1 / 60);
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(at(c.scene, `dough-page-${i}`).x - PEEL.x)).toBeLessThan(8);
    }
    expect(c.scene.getObjectByName('dough-ball')?.visible).toBe(false);
    // The paw on the peel side waves up high, above the shoulder.
    expect(at(c.scene, 'pip-grip-R').y).toBeGreaterThan(at(c.scene, 'pip-shoulder-R').y);
  });

  it('copes with stalled frames', () => {
    const c = ctx();
    const pilot = pizzaPilot(c);
    let t = 0;
    for (const progress of [0.2, 0.6, 1]) {
      for (let i = 0; i < 5; i++) pilot.update(progress, (t += 0.5), 0.1);
      const p = at(c.scene, 'pip');
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
  });
});
