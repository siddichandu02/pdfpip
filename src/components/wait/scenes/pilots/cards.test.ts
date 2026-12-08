import { Color, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Track } from '../../../pip3d/fox';
import { cardsPilot } from './cards3d';
import {
  FELT,
  MESS,
  PICK,
  PILE,
  activeDeal,
  dealAt,
  dealCount,
  dealFinale,
  flightAt,
  heldCard,
  landedAt,
  markOf,
  onFelt,
  pawAt,
  pileSpot,
  rakeAt,
  toFelt,
  RELEASE,
} from './cardsPlan';

const track: Track = (thing) => thing;
const ctx = (slices = 6) => ({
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
/** A scene point (y down) in world space. */
const w = (pt: { x: number; y: number; z: number }) => new Vector3(pt.x, -pt.y, pt.z);

/** Runs the pilot from progress a to b over `frames` frames at 60 fps; calls `each` after every frame. */
function run(
  pilot: ReturnType<typeof cardsPilot>,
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

describe('organize plan', () => {
  it('lands each card when the flat scene counts it', () => {
    const n = 6;
    expect(landedAt(0, n)).toBe(0);
    expect(landedAt(0.5, n)).toBe(3);
    expect(landedAt(1, n)).toBe(6);
    expect(landedAt(Number.NaN, n)).toBe(0);
    for (let i = 0; i < n; i++) {
      expect(dealAt(markOf(i, n) - 0.001, i, n).step).toBe('fly');
      expect(dealAt(markOf(i, n), i, n).step).toBe('pile');
    }
    expect(dealCount(0)).toBe(1);
    expect(dealCount(20)).toBe(MESS.length);
    expect(dealCount(Number.NaN)).toBe(6);
  });

  it('deals one card at a time', () => {
    for (let p = 0; p <= 1; p += 0.004) {
      const busy = [0, 1, 2, 3, 4, 5].filter(
        (i) => !['wait', 'pile'].includes(dealAt(p, i, 6).step),
      );
      expect(busy.length).toBeLessThanOrEqual(1);
    }
    expect(activeDeal(1, 6)).toBeNull();
  });

  it('maps felt points to the scene and back', () => {
    const pt = onFelt(12, -7, 3);
    const back = toFelt(pt.x, pt.y, pt.z);
    expect(back.x).toBeCloseTo(12);
    expect(back.z).toBeCloseTo(-7);
    expect(back.lift).toBeCloseTo(3);
    // The felt leans toward the viewer: its front edge is lower on screen than its back edge.
    expect(onFelt(0, FELT.d / 2).y).toBeGreaterThan(onFelt(0, -FELT.d / 2).y);
  });

  it('rakes each card in to the pick spot and flies it onto the pile', () => {
    const n = 6;
    const i = 2;
    const start = markOf(i, n) - 0.92 / n;
    const pulled = start + (0.92 / n) * 0.349;
    const head = rakeAt(pulled, n);
    expect(head.x).toBeCloseTo(PICK.x + 9, 0);
    // The flight starts where the paw lets go and ends on the pile.
    const first = flightAt(0, i);
    const held = heldCard(RELEASE, 1);
    expect(first.x).toBeCloseTo(held.x);
    expect(first.z).toBeCloseTo(held.z);
    const last = flightAt(1, i);
    expect(last.x).toBeCloseTo(pileSpot(i).x);
    expect(last.lift).toBeCloseTo(pileSpot(i).lift);
    expect(Math.abs(pileSpot(i).x - PILE.x)).toBeLessThan(1.2);
  });

  it('runs the finale beats in order', () => {
    expect(dealFinale(0).band).toBe(0);
    expect(dealFinale(0.7).square).toBe(1);
    expect(dealFinale(0.7).band).toBe(1);
    expect(dealFinale(1.2).cheer).toBe(1);
  });
});

describe('organize in 3D', () => {
  it('keeps the left paw on its plan and the rake head on its target every frame', () => {
    const c = ctx();
    const pilot = cardsPilot(c);
    let worstPaw = 0;
    let worstRake = 0;
    run(pilot, 0, 0.995, 600, 0, (p) => {
      const plan = w(pawAt(p, 6));
      worstPaw = Math.max(worstPaw, at(c.scene, 'pip-paw-L').distanceTo(plan));
      const h = rakeAt(p, 6);
      const want = w(onFelt(h.x, h.z, h.lift + 0.9));
      worstRake = Math.max(worstRake, at(c.scene, 'rake-head').distanceTo(want));
    });
    expect(worstPaw).toBeLessThan(1.5);
    expect(worstRake).toBeLessThan(1.5);
  });

  it('moves a card from the spread through the paw to the pile', () => {
    const c = ctx();
    const pilot = cardsPilot(c);
    const n = 6;
    const card = () => at(c.scene, 'card-0');
    pilot.update(0, 0, 1 / 60);
    const inSpread = card().clone();
    expect(inSpread.x).toBeCloseTo(FELT.cx + (MESS[0]?.x ?? 0), 0);
    // While it is shown, the card sits right by the left paw.
    const share = 0.92 / n;
    const showing = markOf(0, n) - share + share * 0.58;
    run(pilot, 0, showing, 60);
    expect(card().distanceTo(at(c.scene, 'pip-paw-L'))).toBeLessThan(10);
    run(pilot, showing, markOf(0, n), 30, 1);
    expect(Math.abs(card().x - (FELT.cx + PILE.x))).toBeLessThan(1.2);
  });

  it('squares the pile, wraps it and cheers in the finale, and starts over', () => {
    const c = ctx(4);
    const pilot = cardsPilot(c);
    let t = run(pilot, 0, 1, 240);
    t = run(pilot, 1, 1, 90, t);
    expect(find(c.scene, 'pile-band').visible).toBe(true);
    expect(find(c.scene, 'chip-3').visible).toBe(true);
    // Both paws up for the cheer.
    expect(at(c.scene, 'pip-paw-L').y).toBeGreaterThan(at(c.scene, 'pip').y + 40);
    run(pilot, 0, 0, 10, t);
    expect(find(c.scene, 'pile-band').visible).toBe(false);
    expect(find(c.scene, 'chip-0').visible).toBe(false);
    expect(find(c.scene, 'placard').visible).toBe(false);
  });

  it('copes with stalled frames and jumps', () => {
    const c = ctx();
    const pilot = cardsPilot(c);
    pilot.update(0.3, 0, 0);
    pilot.update(0.3, 0, 0);
    pilot.update(0.9, 0.1, 0.5);
    pilot.update(Number.NaN, 0.2, 1 / 60);
    const pos = at(c.scene, 'card-5');
    expect(Number.isFinite(pos.x + pos.y + pos.z)).toBe(true);
  });
});
