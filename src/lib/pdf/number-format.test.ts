import { describe, expect, it } from 'vitest';
import {
  clampStart,
  DEFAULT_NUMBER_OPTIONS,
  edgeGap,
  numberedName,
  type NumberOptions,
  pageLabels,
  placeLabel,
  stampWords,
  toPageSpace,
  toRoman,
} from './number-format';

const opts = (o: Partial<NumberOptions>): NumberOptions => ({ ...DEFAULT_NUMBER_OPTIONS, ...o });

describe('toRoman', () => {
  it('writes lowercase roman numbers', () => {
    expect([1, 4, 9, 14, 40, 90, 400, 1994].map(toRoman)).toEqual([
      'i',
      'iv',
      'ix',
      'xiv',
      'xl',
      'xc',
      'cd',
      'mcmxciv',
    ]);
  });
  it('keeps zero as a digit', () => {
    expect(toRoman(0)).toBe('0');
  });
});

describe('pageLabels', () => {
  it('numbers every page from the start number', () => {
    expect(pageLabels(3, opts({}))).toEqual(['1', '2', '3']);
    expect(pageLabels(3, opts({ start: 5 }))).toEqual(['5', '6', '7']);
  });

  it('writes each style', () => {
    expect(pageLabels(2, opts({ style: 'page' }))).toEqual(['Page 1', 'Page 2']);
    expect(pageLabels(2, opts({ style: 'of' }))).toEqual(['1 of 2', '2 of 2']);
    expect(pageLabels(2, opts({ style: 'page-of', start: 3 }))).toEqual([
      'Page 3 of 4',
      'Page 4 of 4',
    ]);
    expect(pageLabels(3, opts({ style: 'roman' }))).toEqual(['i', 'ii', 'iii']);
  });

  it('writes the words in Spanish, and keeps English where the font has no letters for it', () => {
    const es = opts({ style: 'page-of', words: stampWords('es') });
    expect(pageLabels(2, es)).toEqual(['Página 1 de 2', 'Página 2 de 2']);
    expect(pageLabels(2, opts({ style: 'of', words: stampWords('es') }))).toEqual([
      '1 de 2',
      '2 de 2',
    ]);
    expect(stampWords('hi')).toEqual(stampWords('en'));
  });

  it('leaves the cover blank and counts only numbered pages', () => {
    expect(pageLabels(4, opts({ skipFirst: true, style: 'of' }))).toEqual([
      null,
      '1 of 3',
      '2 of 3',
      '3 of 3',
    ]);
  });

  it('never skips the only page', () => {
    expect(pageLabels(1, opts({ skipFirst: true }))).toEqual(['1']);
  });
});

describe('clampStart', () => {
  it('keeps whole numbers from 0 to 9999', () => {
    expect(clampStart(3.6)).toBe(4);
    expect(clampStart(-2)).toBe(0);
    expect(clampStart(123456)).toBe(9999);
    expect(clampStart(Number.NaN)).toBe(1);
  });
});

describe('placeLabel', () => {
  const gap = edgeGap(600, 800);

  it('keeps the gap from the edges', () => {
    expect(gap).toBe(36);
    expect(placeLabel('bottom-left', 600, 800, 20, 10)).toEqual({ x: 36, y: 36 });
    expect(placeLabel('bottom-right', 600, 800, 20, 10)).toEqual({ x: 544, y: 36 });
    expect(placeLabel('bottom-center', 600, 800, 20, 10)).toEqual({ x: 290, y: 36 });
    expect(placeLabel('top-center', 600, 800, 20, 10).y).toBeCloseTo(800 - 36 - 7.2);
  });

  it('uses a smaller gap on small pages', () => {
    expect(edgeGap(100, 300)).toBe(10);
    expect(edgeGap(400, 300)).toBe(18);
  });
});

describe('toPageSpace', () => {
  const box = { x: 10, y: 20, width: 200, height: 300 };
  it('maps points for each turn so the text lands where the reader sees it', () => {
    expect(toPageSpace(5, 7, box, 0)).toEqual({ x: 15, y: 27 });
    // Turned right: shown bottom left is the page's bottom right.
    expect(toPageSpace(0, 0, box, 90)).toEqual({ x: 210, y: 20 });
    expect(toPageSpace(0, 0, box, 180)).toEqual({ x: 210, y: 320 });
    expect(toPageSpace(0, 0, box, 270)).toEqual({ x: 10, y: 320 });
    expect(toPageSpace(0, 0, box, -90)).toEqual({ x: 10, y: 320 });
  });
});

describe('numberedName', () => {
  it('adds a suffix', () => {
    expect(numberedName('thesis.PDF')).toBe('thesis-numbered.pdf');
    expect(numberedName('.pdf')).toBe('document-numbered.pdf');
  });
});
