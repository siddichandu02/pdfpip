import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import type { ImageEncoder } from './compress';
import { markPhotos, MARK_ZIP_NAME, type MarkSource } from './mark-photos';
import {
  boundsOf,
  defaultPhotoMark,
  dropWhite,
  hasWhiteCorners,
  isLight,
  lumaOf,
  markBox,
  markedPhotoName,
  markSpots,
  photoMarkReady,
  spotAt,
  type PhotoMark,
} from './photo-mark';

const base = defaultPhotoMark(2026);
const one = (patch: Partial<PhotoMark> = {}, look = {}): PhotoMark => ({
  ...base,
  ...patch,
  looks: { ...base.looks, one: { ...base.looks.one, ...look } },
});
const tiled: PhotoMark = { ...base, layout: 'tiled' };

describe('one mark', () => {
  it('sits on the margin in the corner it was sent to', () => {
    const mark = one({}, { scale: 0.2 });
    const box = markBox(mark, 1000, 800, 4);
    expect(box).toEqual({ width: 200, height: 50 });
    const [s] = markSpots(mark, 1000, 800, 4);
    expect(s).toEqual({ x: 1000 - 24 - 100, y: 800 - 24 - 25 });
    const [t] = markSpots(one({ spot: { x: 0, y: 0.5 } }, { scale: 0.2 }), 1000, 800, 4);
    expect(t).toEqual({ x: 124, y: 400 });
  });

  it('shrinks to stay inside the photo when it is too tall or tilted', () => {
    for (const [w, h, aspect, angle] of [
      [1000, 300, 0.5, 0],
      [300, 1000, 8, 0],
      [900, 900, 5, 45],
      [1200, 200, 6, 90],
    ] as const) {
      const mark = one({}, { scale: 1, angle });
      const b = boundsOf(markBox(mark, w, h, aspect), angle);
      expect(b.width).toBeLessThanOrEqual(w);
      expect(b.height).toBeLessThanOrEqual(h);
      const [s] = markSpots(mark, w, h, aspect);
      expect((s?.x ?? 0) + b.width / 2).toBeLessThanOrEqual(w);
      expect((s?.y ?? 0) - b.height / 2).toBeGreaterThanOrEqual(0);
    }
  });

  it('turns a drag into a spot and back, snapping near the edges', () => {
    const mark = one({}, { scale: 0.2 });
    const spot = spotAt(mark, 1000, 800, 4, 400, 300);
    const [s] = markSpots({ ...mark, spot }, 1000, 800, 4);
    expect(s?.x).toBeCloseTo(400);
    expect(s?.y).toBeCloseTo(300);
    expect(spotAt(mark, 1000, 800, 4, 130, 792)).toEqual({ x: 0, y: 1 });
    expect(spotAt(mark, 1000, 800, 4, 505, -50)).toEqual({ x: 0.5, y: 0 });
    // As wide as the photo: there is nowhere to go sideways.
    expect(spotAt(one({}, { scale: 1 }), 1000, 800, 4, 20, 400).x).toBe(1);
  });
});

describe('tiled marks', () => {
  it('cover the photo edge to edge and never run into thousands', () => {
    const spots = markSpots(tiled, 1200, 800, 4);
    expect(spots.length).toBeGreaterThan(8);
    expect(spots.some((s) => s.x < 200 && s.y < 200)).toBe(true);
    expect(spots.some((s) => s.x > 1000 && s.y > 600)).toBe(true);
    const tiny = {
      ...tiled,
      looks: { ...tiled.looks, tiled: { angle: 0, opacity: 1, scale: 0.01 } },
    };
    expect(markSpots(tiny, 4000, 3000, 8).length).toBeLessThan(700);
  });
});

describe('small helpers', () => {
  it('knows when there is something to paint', () => {
    expect(photoMarkReady(base, false)).toBe(true);
    expect(photoMarkReady({ ...base, text: '  ' }, true)).toBe(false);
    expect(photoMarkReady({ ...base, kind: 'logo' }, false)).toBe(false);
    expect(photoMarkReady({ ...base, kind: 'logo' }, true)).toBe(true);
  });

  it('tells light from dark, with see-through counted as white', () => {
    expect(isLight([250, 250, 250, 255])).toBe(true);
    expect(isLight([20, 30, 40, 255])).toBe(false);
    expect(isLight([0, 0, 0, 0])).toBe(true);
    expect(lumaOf('#ffffff')).toBeCloseTo(255);
    expect(lumaOf('#000000')).toBe(0);
  });

  it('drops a white background and keeps the logo', () => {
    const px = new Uint8ClampedArray([255, 255, 255, 255, 200, 20, 30, 255, 232, 232, 232, 255]);
    dropWhite(px);
    expect(px[3]).toBe(0);
    expect(px[7]).toBe(255);
    expect(px[11]).toBeGreaterThan(60);
    expect(px[11]).toBeLessThan(200);
    expect(hasWhiteCorners(new Uint8ClampedArray(16).fill(255), 2, 2)).toBe(true);
    expect(hasWhiteCorners(new Uint8ClampedArray(16), 2, 2)).toBe(false);
  });

  it('names the copy after the original', () => {
    expect(markedPhotoName('beach.HEIC', 'image/jpeg')).toBe('beach-watermarked.jpg');
    expect(markedPhotoName('.png', 'image/png')).toBe('photo-watermarked.png');
  });
});

describe('markPhotos', () => {
  const src = (name: string, type = 'image/jpeg', rest: Partial<MarkSource> = {}): MarkSource => ({
    name,
    type,
    bytes: new ArrayBuffer(10),
    ...rest,
  });
  const encode: ImageEncoder = vi.fn(async (s, r) => {
    if (s.name.startsWith('bad')) throw new Error('nope');
    return {
      bytes: new Uint8Array([1, 2]),
      mime: r.type,
      width: 1,
      height: 1,
      sourceWidth: 1,
      sourceHeight: 1,
    };
  });
  const paint = () => {};

  it('hands the painter to the encoder and keeps the photo type', async () => {
    const r = await markPhotos([src('a.webp', 'image/webp')], paint, encode);
    expect(encode).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'image/webp', maxEdge: null, paint }),
    );
    expect(r.name).toBe('a-watermarked.webp');
  });

  it('zips a batch, naming twins apart and leaving out what cannot be opened', async () => {
    const r = await markPhotos(
      [
        src('a.jpg'),
        src('a.png.jpg'),
        src('a.jpg'),
        src('bad.png'),
        src('x.heic', '', { undecoded: true }),
      ],
      paint,
      encode,
    );
    expect(r.name).toBe(MARK_ZIP_NAME);
    expect(r.skipped.map((s) => s.name)).toEqual(['bad.png', 'x.heic']);
    const zip = await JSZip.loadAsync(r.bytes);
    expect(Object.keys(zip.files).sort()).toEqual(r.items.map((i) => i.name).sort());
    expect(new Set(r.items.map((i) => i.name)).size).toBe(3);
  });

  it('explains itself when nothing could be opened', async () => {
    await expect(markPhotos([], paint, encode)).rejects.toThrow('Add at least one photo.');
    await expect(markPhotos([src('bad.jpg')], paint, encode)).rejects.toThrow(/bad.jpg could not/);
    await expect(markPhotos([src('bad.jpg'), src('bad2.jpg')], paint, encode)).rejects.toThrow(
      /None of these photos/,
    );
  });
});
