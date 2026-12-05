import { describe, expect, it } from 'vitest';
import {
  framedName,
  groundIsDark,
  layoutShot,
  paintShot,
  shotPixels,
  type ShotLook,
} from './beautify';

const LOOK: ShotLook = {
  ground: { kind: 'mesh', id: 'dusk' },
  padding: 0.1,
  radius: 0.02,
  shadow: 0.5,
  frame: 'none',
  address: '',
  shape: 'auto',
};

describe('layoutShot', () => {
  it('pads evenly around a bare screenshot', () => {
    const l = layoutShot(1000, 500, LOOK);
    expect(l.card).toEqual({ x: 100, y: 100, width: 1000, height: 500 });
    expect(l.shot).toEqual(l.card);
    expect(l.width).toBe(1200);
    expect(l.height).toBe(700);
    expect(l.cardRadius).toBe(10);
  });

  it('puts a browser bar above the screenshot', () => {
    const l = layoutShot(1000, 500, { ...LOOK, frame: 'browser', padding: 0 });
    expect(l.bar).toBe(42);
    expect(l.card.height).toBe(542);
    expect(l.shot.y).toBe(l.card.y + 42);
    expect(l.height).toBe(542);
  });

  it('wraps a phone screenshot in a rounded body', () => {
    const l = layoutShot(1000, 2000, { ...LOOK, frame: 'phone', radius: 0 });
    expect(l.bezel).toBe(40);
    expect(l.card.width).toBe(1080);
    expect(l.shot.x - l.card.x).toBe(40);
    // A phone screen is never square-cornered, and the body follows it.
    expect(l.shotRadius).toBeGreaterThan(60);
    expect(l.cardRadius).toBe(l.shotRadius + 40);
  });

  it('grows the canvas to the chosen shape and keeps the card centred', () => {
    const l = layoutShot(1000, 500, { ...LOOK, shape: 'square' });
    expect(l.width).toBe(l.height);
    expect(l.width).toBe(1200);
    expect(l.card.y).toBe(350);
    const wide = layoutShot(500, 1000, { ...LOOK, shape: 'wide', padding: 0 });
    expect(wide.width / wide.height).toBeCloseTo(16 / 9, 2);
    expect(wide.card.x + wide.card.width / 2).toBeCloseTo(wide.width / 2, 0);
  });

  it('keeps odd settings inside their limits', () => {
    const l = layoutShot(100, 100, { ...LOOK, padding: 9, radius: Number.NaN });
    expect(l.width).toBe(160);
    expect(l.cardRadius).toBe(0);
  });
});

describe('names and helpers', () => {
  it('names the framed file after the screenshot', () => {
    expect(framedName('Screen Shot.PNG', 'image/png')).toBe('Screen Shot-framed.png');
    expect(framedName('a.b.webp', 'image/jpeg')).toBe('a.b-framed.jpg');
    expect(framedName('', 'image/png')).toBe('screenshot-framed.png');
  });

  it('scales the output', () => {
    expect(shotPixels({ width: 601, height: 300 }, 2)).toEqual({ width: 1202, height: 600 });
  });

  it('knows dark grounds from light ones', () => {
    expect(groundIsDark({ kind: 'mesh', id: 'night' })).toBe(true);
    expect(groundIsDark({ kind: 'mesh', id: 'lilac' })).toBe(false);
    expect(groundIsDark({ kind: 'solid', color: '#ffffff' })).toBe(false);
    expect(groundIsDark({ kind: 'clear' })).toBe(false);
  });
});

/** Records what gets drawn, enough to check the order of things. */
function fakeCtx() {
  const calls: string[] = [];
  const ctx = new Proxy({ calls, shadowBlur: 0 } as Record<string, unknown>, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key === 'measureText') return (t: string) => ({ width: t.length * 10 });
      if (key === 'createRadialGradient') return () => ({ addColorStop: () => {} });
      return (...args: unknown[]) => {
        calls.push(
          key === 'drawImage' ? 'drawImage' : key === 'fillText' ? `text:${String(args[0])}` : key,
        );
      };
    },
    set(target, key: string, value) {
      target[key] = value;
      if (key === 'shadowBlur') calls.push(`shadow:${String(value)}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe('paintShot', () => {
  const picture = { width: 1000, height: 500 } as unknown as HTMLCanvasElement;

  it('draws ground, shadow, then the screenshot clipped to its corners', () => {
    const { ctx, calls } = fakeCtx();
    const layout = layoutShot(1000, 500, LOOK);
    paintShot(ctx, layout, LOOK, picture, () => null, 2);
    const shadow = calls.findIndex((c) => c.startsWith('shadow:'));
    expect(calls[shadow]).toBe(`shadow:${0.5 * 0.06 * 1000 * 2}`);
    expect(calls.indexOf('fillRect')).toBeLessThan(shadow);
    expect(calls.lastIndexOf('clip')).toBeLessThan(calls.indexOf('drawImage'));
  });

  it('writes the address into a browser bar, shortened to fit', () => {
    const { ctx, calls } = fakeCtx();
    const look: ShotLook = { ...LOOK, frame: 'browser', address: 'x'.repeat(200), shadow: 0 };
    paintShot(ctx, layoutShot(1000, 500, look), look, picture, () => null, 1);
    const text = calls.find((c) => c.startsWith('text:'));
    expect(text?.endsWith('…')).toBe(true);
    expect(calls.some((c) => c.startsWith('shadow:'))).toBe(false);
  });

  it('leaves the background empty when it should be see-through', () => {
    const { ctx, calls } = fakeCtx();
    const look: ShotLook = { ...LOOK, ground: { kind: 'clear' }, shadow: 0 };
    paintShot(ctx, layoutShot(1000, 500, look), look, picture, () => null, 1);
    expect(calls.indexOf('fillRect')).toBe(-1);
  });
});
