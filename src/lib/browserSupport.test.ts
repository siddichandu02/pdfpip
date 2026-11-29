import { describe, expect, it } from 'vitest';
import { canRedrawPhotos, isMissingCanvas } from './browserSupport';

describe('canRedrawPhotos', () => {
  it('needs both the worker canvas and createImageBitmap', () => {
    const fn = () => undefined;
    expect(canRedrawPhotos({ OffscreenCanvas: fn, createImageBitmap: fn })).toBe(true);
    expect(canRedrawPhotos({ createImageBitmap: fn })).toBe(false);
    expect(canRedrawPhotos({ OffscreenCanvas: fn })).toBe(false);
    expect(canRedrawPhotos({})).toBe(false);
  });
});

describe('isMissingCanvas', () => {
  it('spots the worker canvas missing, in Safari and Chromium wording', () => {
    expect(isMissingCanvas(new ReferenceError("Can't find variable: OffscreenCanvas"))).toBe(true);
    expect(isMissingCanvas(new ReferenceError('OffscreenCanvas is not defined'))).toBe(true);
    expect(isMissingCanvas(new ReferenceError('foo is not defined'))).toBe(false);
    expect(isMissingCanvas(new Error('OffscreenCanvas'))).toBe(false);
  });
});
