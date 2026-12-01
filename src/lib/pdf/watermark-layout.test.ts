import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MARK_OPTIONS,
  cleanMarkOptions,
  markCss,
  markPlacements,
  markReady,
  markSize,
  originFor,
  turnedBounds,
  unsupportedChars,
  watermarkedName,
  type MarkOptions,
} from './watermark-layout';

const opts = (o: Partial<MarkOptions> = {}): MarkOptions => ({ ...DEFAULT_MARK_OPTIONS, ...o });

describe('watermark layout', () => {
  it('names the copy', () => {
    expect(watermarkedName('Report.PDF')).toBe('Report-watermarked.pdf');
    expect(watermarkedName('.pdf')).toBe('document-watermarked.pdf');
  });

  it('keeps options in range', () => {
    const o = cleanMarkOptions(opts({ opacity: 3, angle: -200, scale: 0, text: 'a\n  b' }));
    expect(o).toMatchObject({ opacity: 1, angle: -90, scale: 0.1, text: 'a b' });
    expect(cleanMarkOptions(opts({ opacity: NaN })).opacity).toBe(0.25);
    expect(cleanMarkOptions(opts({ text: 'x'.repeat(99) })).text).toHaveLength(60);
  });

  it('finds characters the built-in font cannot draw', () => {
    expect(unsupportedChars('DRAFT – café €5')).toEqual([]);
    expect(unsupportedChars('Привет ok П')).toEqual(['П', 'р', 'и', 'в', 'е', 'т']);
    expect(unsupportedChars('hi 😀')).toEqual(['😀']);
  });

  it('knows when there is something to stamp', () => {
    expect(markReady(opts({ text: '  ' }), false)).toBe(false);
    expect(markReady(opts({ text: 'DRAFT' }), false)).toBe(true);
    expect(markReady(opts({ text: 'ж' }), false)).toBe(false);
    expect(markReady(opts({ kind: 'image' }), false)).toBe(false);
    expect(markReady(opts({ kind: 'image' }), true)).toBe(true);
  });

  it('sizes text by width and pictures by shape', () => {
    const text = markSize(opts({ scale: 0.5 }), 600, { textWidth: 6 });
    expect(text.width).toBe(300);
    expect(text.fontSize).toBe(50);
    expect(text.height).toBeCloseTo(36);
    const pic = markSize(opts({ kind: 'image', scale: 0.5 }), 600, { aspect: 2 });
    expect(pic).toMatchObject({ width: 300, height: 150 });
  });

  it('turns a mark around its middle', () => {
    const box = { width: 100, height: 20 };
    expect(originFor(300, 400, box, 0)).toMatchObject({ x: 250, y: 390 });
    const up = originFor(300, 400, box, 90);
    expect(up.x).toBeCloseTo(310);
    expect(up.y).toBeCloseTo(350);
    const b = turnedBounds(box, 90);
    expect(b.width).toBeCloseTo(20);
    expect(b.height).toBeCloseTo(100);
  });

  it('puts one mark in the middle', () => {
    const spots = markPlacements(opts(), 600, 800, { width: 200, height: 40 });
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ cx: 300, cy: 400 });
  });

  it('tiles marks across the whole page in a brick pattern', () => {
    const box = { width: 120, height: 24 };
    const spots = markPlacements(opts({ layout: 'tiled', angle: 0 }), 600, 800, box);
    expect(spots.length).toBeGreaterThan(12);
    // Every mark touches the page.
    for (const s of spots) {
      expect(s.cx + 60).toBeGreaterThanOrEqual(0);
      expect(s.cx - 60).toBeLessThanOrEqual(600);
      expect(s.cy + 12).toBeGreaterThanOrEqual(0);
      expect(s.cy - 12).toBeLessThanOrEqual(800);
    }
    // Corners are covered.
    expect(Math.min(...spots.map((s) => s.cx - 60))).toBeLessThanOrEqual(0);
    expect(Math.max(...spots.map((s) => s.cx + 60))).toBeGreaterThanOrEqual(600);
    expect(Math.min(...spots.map((s) => s.cy))).toBeLessThanOrEqual(40);
    expect(Math.max(...spots.map((s) => s.cy))).toBeGreaterThanOrEqual(760);
    // Odd rows shift by half a step.
    const rows = [...new Set(spots.map((s) => s.cy))].sort((a, b) => a - b);
    const first = spots.filter((s) => s.cy === rows[0]).map((s) => s.cx);
    const second = spots.filter((s) => s.cy === rows[1]).map((s) => s.cx);
    expect(first).not.toEqual(second);
  });

  it('caps the number of tiles for tiny marks', () => {
    const spots = markPlacements(opts({ layout: 'tiled' }), 3000, 3000, { width: 2, height: 1 });
    expect(spots.length).toBeLessThanOrEqual(500);
  });

  it('gives css colours', () => {
    expect(markCss('red')).toBe('rgb(214 41 56)');
  });
});
