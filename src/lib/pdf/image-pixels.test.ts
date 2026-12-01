import { describe, expect, it } from 'vitest';
import {
  applySoftMask,
  isOpaque,
  PixelError,
  shrinkRgba,
  toRgba,
  unpredictPng,
  unpredictTiff,
} from './image-pixels';

const px = (rgba: Uint8ClampedArray, i: number) => Array.from(rgba.subarray(i * 4, i * 4 + 4));

describe('toRgba', () => {
  it('reads 8-bit rgb', () => {
    const out = toRgba(Uint8Array.from([255, 0, 0, 0, 0, 255]), {
      width: 2,
      height: 1,
      bitsPerComponent: 8,
      colors: { kind: 'rgb' },
    });
    expect(px(out, 0)).toEqual([255, 0, 0, 255]);
    expect(px(out, 1)).toEqual([0, 0, 255, 255]);
  });

  it('reads 1-bit gray rows that start on a new byte', () => {
    // 3 pixels per row: 1 0 1 | 0 1 0, each row padded to a byte.
    const out = toRgba(Uint8Array.from([0b10100000, 0b01000000]), {
      width: 3,
      height: 2,
      bitsPerComponent: 1,
      colors: { kind: 'gray' },
    });
    expect([0, 1, 2, 3, 4, 5].map((i) => px(out, i)[0])).toEqual([255, 0, 255, 0, 255, 0]);
  });

  it('flips gray when /Decode is [1 0]', () => {
    const out = toRgba(Uint8Array.from([0, 255]), {
      width: 2,
      height: 1,
      bitsPerComponent: 8,
      colors: { kind: 'gray' },
      inverted: true,
    });
    expect(px(out, 0)[0]).toBe(255);
    expect(px(out, 1)[0]).toBe(0);
  });

  it('looks colours up in a palette', () => {
    const palette = Uint8Array.from([10, 20, 30, 200, 100, 50]);
    const out = toRgba(Uint8Array.from([0b01000000]), {
      width: 2,
      height: 1,
      bitsPerComponent: 1,
      colors: { kind: 'indexed', base: 'rgb', hival: 1, palette },
    });
    expect(px(out, 0)).toEqual([10, 20, 30, 255]);
    expect(px(out, 1)).toEqual([200, 100, 50, 255]);
  });

  it('turns cmyk into rgb', () => {
    const out = toRgba(Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 255, 255, 0, 0, 0]), {
      width: 3,
      height: 1,
      bitsPerComponent: 8,
      colors: { kind: 'cmyk' },
    });
    expect(px(out, 0)).toEqual([255, 255, 255, 255]);
    expect(px(out, 1)).toEqual([0, 0, 0, 255]);
    expect(px(out, 2)).toEqual([0, 255, 255, 255]);
  });

  it('paints a stencil mask where the sample is 0', () => {
    const out = toRgba(Uint8Array.from([0b01000000]), {
      width: 2,
      height: 1,
      bitsPerComponent: 1,
      colors: { kind: 'mask' },
    });
    expect(px(out, 0)).toEqual([0, 0, 0, 255]);
    expect(px(out, 1)).toEqual([0, 0, 0, 0]);
  });

  it('refuses data that is cut short', () => {
    expect(() =>
      toRgba(new Uint8Array(2), {
        width: 2,
        height: 2,
        bitsPerComponent: 8,
        colors: { kind: 'gray' },
      }),
    ).toThrow(PixelError);
  });
});

describe('predictors', () => {
  it('undoes the png sub, up and paeth filters', () => {
    // 2 rows of 3 gray pixels. Row 1: sub filter. Row 2: up filter. Row 3: paeth.
    const data = Uint8Array.from([1, 10, 5, 5, 2, 1, 1, 1, 4, 0, 0, 0]);
    expect(Array.from(unpredictPng(data, 3, 1, 8))).toEqual([10, 15, 20, 11, 16, 21, 11, 16, 21]);
  });

  it('undoes the png average filter', () => {
    const data = Uint8Array.from([0, 100, 200, 3, 10, 10]);
    // Row 2: first = 10 + (0 + 100) / 2, second = 10 + (60 + 200) / 2.
    expect(Array.from(unpredictPng(data, 2, 1, 8))).toEqual([100, 200, 60, 140]);
  });

  it('undoes the tiff predictor per channel', () => {
    expect(Array.from(unpredictTiff(Uint8Array.from([10, 20, 1, 2]), 2, 2))).toEqual([
      10, 20, 11, 22,
    ]);
  });
});

describe('masks and sizes', () => {
  it('stretches a smaller soft mask over the image', () => {
    const rgba = new Uint8ClampedArray(4 * 4).fill(255);
    const mask = Uint8ClampedArray.from([0, 0, 0, 255, 128, 128, 128, 255]);
    applySoftMask(rgba, 4, 1, mask, 2, 1);
    expect([0, 1, 2, 3].map((i) => px(rgba, i)[3])).toEqual([0, 0, 128, 128]);
    expect(isOpaque(rgba)).toBe(false);
  });

  it('shrinks to the longest edge and leaves small pictures alone', () => {
    const rgba = new Uint8ClampedArray(400 * 100 * 4).fill(9);
    const small = shrinkRgba(rgba, 400, 100, 200);
    expect([small.width, small.height]).toEqual([200, 50]);
    expect(shrinkRgba(rgba, 400, 100, 500).rgba).toBe(rgba);
    expect(isOpaque(new Uint8ClampedArray([1, 2, 3, 255]))).toBe(true);
  });
});
