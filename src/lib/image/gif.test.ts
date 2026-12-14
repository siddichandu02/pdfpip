import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { describe, expect, it } from 'vitest';
import {
  ditherToPalette,
  frameDelays,
  frameOrder,
  gifName,
  gifSize,
  HOLD,
  placePhoto,
  playTime,
  framesPerSecond,
  repeatFor,
  secondsText,
} from './gif';
import { readGif } from './gif-read';

describe('frameOrder', () => {
  it('plays the photos in order', () => {
    expect(frameOrder(4, false)).toEqual([0, 1, 2, 3]);
  });
  it('bounces back without showing either end twice', () => {
    expect(frameOrder(4, true)).toEqual([0, 1, 2, 3, 2, 1]);
    expect(frameOrder(3, true)).toEqual([0, 1, 2, 1]);
  });
  it('has nothing to bounce with two photos', () => {
    expect(frameOrder(2, true)).toEqual([0, 1]);
    expect(frameOrder(0, true)).toEqual([]);
  });
});

describe('frameDelays', () => {
  it('rounds to 10 ms steps and keeps within limits', () => {
    expect(frameDelays([0, 1], 333, false)).toEqual([330, 330]);
    expect(frameDelays([0], 5, false)).toEqual([50]);
    expect(frameDelays([0], 9000, false)).toEqual([2000]);
  });
  it('holds the last photo longer, once, even when bouncing', () => {
    expect(frameDelays([0, 1, 2], 100, true)).toEqual([100, 100, 100 * HOLD]);
    expect(frameDelays(frameOrder(4, true), 100, true)).toEqual([100, 100, 100, 300, 100, 100]);
  });
  it('adds up to the play time', () => {
    expect(playTime(frameDelays([0, 1, 2], 200, false))).toBe(600);
  });
});

describe('repeatFor', () => {
  it('maps loops to the NETSCAPE count', () => {
    expect(repeatFor('forever')).toBe(0);
    expect(repeatFor('three')).toBe(2);
    expect(repeatFor('once')).toBe(-1);
  });
});

describe('gifSize', () => {
  it('follows the first photo, with even sides', () => {
    expect(gifSize(4 / 3, 480)).toEqual({ width: 480, height: 360 });
    expect(gifSize(3 / 4, 480)).toEqual({ width: 360, height: 480 });
    expect(gifSize(1.777, 321)).toEqual({ width: 322, height: 180 });
  });
  it('keeps very long shapes to 2:1', () => {
    expect(gifSize(5, 720)).toEqual({ width: 720, height: 360 });
    expect(gifSize(0.1, 720)).toEqual({ width: 360, height: 720 });
    expect(gifSize(Number.NaN, 320)).toEqual({ width: 320, height: 320 });
  });
});

describe('placePhoto', () => {
  it('fits the whole photo, centred', () => {
    expect(placePhoto(200, 100, 100, 100, 'fit')).toEqual({ x: 0, y: 25, width: 100, height: 50 });
  });
  it('crops to fill', () => {
    expect(placePhoto(200, 100, 100, 100, 'fill')).toEqual({
      x: -50,
      y: 0,
      width: 200,
      height: 100,
    });
  });
});

describe('words', () => {
  it('says the speed plainly', () => {
    expect(secondsText(250)).toBe('0.25 s');
    expect(secondsText(1000)).toBe('1 s');
    expect(secondsText(1500)).toBe('1.5 s');
    expect(secondsText(1500, 'es')).toBe('1,5 s');
    expect(framesPerSecond(250)).toBe(4);
    expect(framesPerSecond(400)).toBe(2.5);
    expect(framesPerSecond(1000)).toBe(1);
    expect(framesPerSecond(60)).toBe(17);
    expect(framesPerSecond(2000)).toBeNull();
  });
  it('names the file after the first photo', () => {
    const day = new Date(2026, 11, 5);
    expect(gifName('Beach Day 3.jpg', day)).toBe('beach-day.gif');
    expect(gifName('IMG_2041.HEIC', day)).toBe('animation-2026-12-05.gif');
    expect(gifName(undefined, day)).toBe('animation-2026-12-05.gif');
  });
});

describe('ditherToPalette', () => {
  const grey = (w: number) => {
    const px = new Uint8ClampedArray(w * 4);
    for (let x = 0; x < w; x++) px.set([128, 128, 128, 255], x * 4);
    return px;
  };
  it('mixes black and white to make grey', () => {
    const out = ditherToPalette(grey(100), 100, 1, [
      [0, 0, 0],
      [255, 255, 255],
    ]);
    const white = out.reduce((n, i) => n + i, 0);
    expect(white).toBeGreaterThan(40);
    expect(white).toBeLessThan(60);
  });
  it('keeps exact colours exact', () => {
    const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    expect([
      ...ditherToPalette(px, 2, 1, [
        [0, 0, 255],
        [255, 0, 0],
      ]),
    ]).toEqual([1, 0]);
  });
});

describe('a real GIF', () => {
  it('writes frames, delays and the loop count that readGif finds again', () => {
    const w = 8;
    const h = 6;
    const gif = GIFEncoder();
    const order = frameOrder(3, true);
    const delays = frameDelays(order, 120, true);
    order.forEach((photo, i) => {
      const px = new Uint8ClampedArray(w * h * 4);
      for (let p = 0; p < w * h; p++) px.set([photo * 100, 50, 200 - photo * 60, 255], p * 4);
      const palette = quantize(px, 256);
      const index = i % 2 ? ditherToPalette(px, w, h, palette) : applyPalette(px, palette);
      gif.writeFrame(index, w, h, {
        palette,
        delay: delays[i] ?? 0,
        repeat: repeatFor('three'),
      });
    });
    gif.finish();
    const info = readGif(gif.bytes());
    expect(info).toEqual({ width: w, height: h, delays: [120, 120, 360, 120], loops: 2 });
  });
  it('has no loop block when it plays once', () => {
    const gif = GIFEncoder();
    const px = new Uint8ClampedArray(16).fill(255);
    const palette = quantize(px, 2);
    gif.writeFrame(applyPalette(px, palette), 2, 2, { palette, repeat: -1 });
    gif.finish();
    expect(readGif(gif.bytes()).loops).toBeNull();
  });
});
