import { describe, expect, it } from 'vitest';
import {
  badChars,
  changedValues,
  emptyFields,
  filledName,
  isFilled,
  nextEmpty,
  readingOrder,
  shownBox,
  textSize,
  tidyName,
  valuesFrom,
  type FormField,
} from './form-fields';

const field = (name: string, over: Partial<FormField> = {}): FormField => ({
  name,
  label: name,
  kind: 'text',
  value: '',
  options: [],
  boxes: [{ page: 1, x: 0, y: 0, w: 0.2, h: 0.02 }],
  readOnly: false,
  required: false,
  multiline: false,
  password: false,
  comb: false,
  maxLength: null,
  fontSize: 0,
  editable: false,
  multi: false,
  ...over,
});

const at = (page: number, x: number, y: number) => [{ page, x, y, w: 0.2, h: 0.02 }];

describe('form fields', () => {
  it('tidies raw field names', () => {
    expect(tidyName('topmostSubform[0].Page1[0].firstName[0]')).toBe('First name');
    expect(tidyName('zip_code')).toBe('Zip code');
    expect(tidyName('f1_01[0]')).toBe('F1 01');
    expect(tidyName('SSN')).toBe('SSN');
    expect(tidyName('[0]')).toBe('Field');
  });

  it('sorts by page, then row, then left to right', () => {
    const list = [
      field('d', { boxes: at(2, 0, 0) }),
      field('c', { boxes: at(1, 0.1, 0.5) }),
      field('b', { boxes: at(1, 0.5, 0.101) }),
      field('a', { boxes: at(1, 0.1, 0.1) }),
    ];
    expect(readingOrder(list).map((f) => f.name)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('knows what counts as filled', () => {
    expect([isFilled(' '), isFilled('x'), isFilled(false), isFilled(true)]).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect([isFilled([]), isFilled(['a']), isFilled(undefined)]).toEqual([false, true, false]);
  });

  it('sends only what changed, never read-only fields', () => {
    const fields = [
      field('a', { value: 'x' }),
      field('b'),
      field('c', { readOnly: true }),
      field('d', { kind: 'list', value: ['1'] }),
    ];
    const values = { ...valuesFrom(fields), b: 'new', c: 'no', d: ['1'] };
    expect(changedValues(fields, values)).toEqual({ b: 'new' });
    expect(changedValues(fields, { ...values, a: '' })).toEqual({ a: '', b: 'new' });
  });

  it('jumps to the next empty field and wraps round', () => {
    const fields = [field('a'), field('b', { value: 'x' }), field('c'), field('d')];
    const values = { ...valuesFrom(fields), d: 'done' };
    expect(emptyFields(fields, values).map((f) => f.name)).toEqual(['a', 'c']);
    expect(nextEmpty(fields, values, null)?.name).toBe('a');
    expect(nextEmpty(fields, values, 'a')?.name).toBe('c');
    expect(nextEmpty(fields, values, 'c')?.name).toBe('a');
    expect(nextEmpty(fields, { ...values, a: '1' }, 'c')).toBeNull();
  });

  it('flags letters the font lacks but allows new lines', () => {
    expect(badChars('two\nlines é €')).toEqual([]);
    expect(badChars('Привет').length).toBeGreaterThan(0);
    expect(badChars(true)).toEqual([]);
  });

  it('places boxes on turned pages', () => {
    const crop = { x: 10, y: 20, width: 100, height: 200 };
    const rect = { x: 20, y: 40, width: 30, height: 20 };
    const round = (b: ReturnType<typeof shownBox>) =>
      [b.x, b.y, b.w, b.h].map((n) => Math.round(n * 100) / 100);
    expect(round(shownBox(rect, crop, 0))).toEqual([0.1, 0.8, 0.3, 0.1]);
    expect(round(shownBox(rect, crop, 90))).toEqual([0.1, 0.1, 0.1, 0.3]);
    expect(round(shownBox(rect, crop, 180))).toEqual([0.6, 0.1, 0.3, 0.1]);
    expect(round(shownBox(rect, crop, -90))).toEqual([0.8, 0.6, 0.1, 0.3]);
  });

  it('picks a readable text size', () => {
    expect(textSize(10, 24, false)).toBe(10);
    expect(textSize(0, 20, false)).toBeCloseTo(13.2);
    expect(textSize(0, 90, true)).toBe(12);
    expect(textSize(70, 90, true)).toBe(12);
    expect(textSize(30, 10, false)).toBeCloseTo(6.6);
  });

  it('names the copy', () => {
    expect(filledName('lease.PDF', 2)).toBe('lease-filled.pdf');
    expect(filledName('lease.pdf', 0)).toBe('lease-flat.pdf');
  });
});
