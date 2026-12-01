import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { encodePng } from './png-encode';

const u32 = (b: Uint8Array, at: number) => new DataView(b.buffer, b.byteOffset).getUint32(at);

function idat(png: Uint8Array): Uint8Array {
  // Signature, then IHDR (25 bytes), then IDAT.
  const at = 8 + 25;
  const len = u32(png, at);
  expect(String.fromCharCode(...png.subarray(at + 4, at + 8))).toBe('IDAT');
  return inflateSync(png.subarray(at + 8, at + 8 + len));
}

describe('encodePng', () => {
  it('writes an rgba png with up-filtered rows', async () => {
    const rgba = Uint8ClampedArray.from([255, 0, 0, 128, 0, 255, 0, 255, 1, 2, 3, 4, 5, 6, 7, 8]);
    const png = await encodePng(rgba, 2, 2);
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(u32(png, 16)).toBe(2);
    expect(u32(png, 20)).toBe(2);
    expect(png[25]).toBe(6);
    const raw = idat(png);
    expect(raw.length).toBe(2 * (1 + 8));
    expect(raw[0]).toBe(2);
    expect(Array.from(raw.subarray(1, 9))).toEqual([255, 0, 0, 128, 0, 255, 0, 255]);
    // Second row stores the difference from the first.
    expect(raw[10]).toBe((1 - 255) & 255);
  });

  it('drops alpha for opaque pictures', async () => {
    const png = await encodePng(Uint8ClampedArray.from([9, 8, 7, 255]), 1, 1, false);
    expect(png[25]).toBe(2);
    expect(Array.from(idat(png))).toEqual([2, 9, 8, 7]);
    expect(String.fromCharCode(...png.subarray(png.length - 8, png.length - 4))).toBe('IEND');
  });
});
