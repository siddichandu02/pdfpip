import { describe, expect, it } from 'vitest';
import {
  addBoxes,
  fitRect,
  isTiny,
  markedPages,
  pixelRect,
  rectBetween,
  redactName,
} from './redact-boxes';
import { findText, type PageText, type TextRun } from './redact-find';

const run = (text: string, x: number, y: number, over: Partial<TextRun> = {}): TextRun => ({
  text,
  x,
  y,
  angle: 0,
  width: text.length * 10,
  size: 20,
  ...over,
});
const page = (...runs: TextRun[]): PageText => ({ width: 1000, height: 1000, runs });

describe('findText', () => {
  it('boxes every match, whatever its case', () => {
    const out = findText(page(run('Ana met ANA', 100, 200)), 'ana');
    expect(out.matches).toBe(2);
    const [first, second] = out.boxes;
    // A bit wider than the three letters (100 to 130).
    expect(first?.x).toBeCloseTo(0.0968);
    expect((first?.x ?? 0) + (first?.w ?? 0)).toBeCloseTo(0.1332);
    expect(first?.y).toBeCloseTo(0.181);
    expect(first?.h).toBeCloseTo(0.025);
    expect(second?.x).toBeCloseTo(0.1768);
  });

  it('follows a word over runs and a name over a line break', () => {
    const split = findText(page(run('Jo', 100, 100), run('hn', 120, 100)), 'john');
    expect(split).toMatchObject({ matches: 1 });
    expect(split.boxes).toHaveLength(2);
    const lines = findText(
      page(run('call John', 100, 100), run('Smith now', 100, 130)),
      'John  Smith',
    );
    expect(lines.boxes.map((b) => Math.round(b.y * 1000))).toEqual([81, 111]);
    // Two columns far apart are not one word.
    expect(findText(page(run('Jo', 100, 100), run('hn', 400, 100)), 'john').matches).toBe(0);
  });

  it('takes odd letters and symbols as they are', () => {
    expect(findText(page(run('cost (a+b) $5', 0, 50)), '(a+b) $').matches).toBe(1);
    expect(findText(page(run('İstanbul x', 0, 50)), 'x').boxes[0]?.x).toBeCloseTo(0.0868);
    expect(findText(page(run('abc', 0, 50)), '   ').matches).toBe(0);
  });

  it('boxes text that runs up the page', () => {
    const up = findText(page(run('abc', 500, 500, { angle: -Math.PI / 2 })), 'abc');
    const [b] = up.boxes;
    expect(b?.h).toBeGreaterThan(b?.w ?? 1);
    expect(b?.y).toBeCloseTo(0.4668);
  });
});

describe('redact boxes', () => {
  it('makes a box from any two corners and keeps it on the page', () => {
    const r = rectBetween({ x: 0.5, y: 1.4 }, { x: 0.2, y: 0.9 });
    expect(r.x).toBeCloseTo(0.2);
    expect(r.y + r.h).toBeCloseTo(1);
    expect(isTiny(rectBetween({ x: 0.5, y: 0.5 }, { x: 0.502, y: 0.9 }))).toBe(true);
    const fitted = fitRect({ x: 0.95, y: -1, w: 0.2, h: 0 });
    expect(fitted).toMatchObject({ x: 0.8, y: 0 });
    expect(fitted.h).toBeGreaterThan(0);
  });

  it('rounds outwards to whole pixels, inside the picture', () => {
    expect(pixelRect({ x: 0.101, y: 0.1, w: 0.2, h: 0.1 }, 100, 100)).toEqual({
      x: 9,
      y: 9,
      w: 23,
      h: 12,
    });
    expect(pixelRect({ x: 0, y: 0, w: 1, h: 1 }, 50, 60)).toEqual({ x: 0, y: 0, w: 50, h: 60 });
  });

  it('skips boxes that are already hidden', () => {
    const big = { id: 'a', page: 1, x: 0.1, y: 0.1, w: 0.5, h: 0.5 };
    const inside = { id: 'b', page: 1, x: 0.2, y: 0.2, w: 0.1, h: 0.1 };
    const other = { ...inside, id: 'c', page: 2 };
    expect(addBoxes([big], [inside, other]).map((b) => b.id)).toEqual(['a', 'c']);
    expect(markedPages([other, big])).toEqual([1, 2]);
    expect(redactName('lease.PDF')).toBe('lease-redacted.pdf');
    expect(redactName('')).toBe('document-redacted.pdf');
  });
});
