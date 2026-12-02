import { describe, expect, it } from 'vitest';
import {
  EMPTY_DETAILS,
  WIPED_EDITS,
  cleanEdits,
  countDetails,
  countKept,
  detailsName,
  editsFrom,
  isWipe,
  sameAsFile,
  splitKeywords,
  type PdfDetails,
} from './doc-details';

const file: PdfDetails = {
  ...EMPTY_DETAILS,
  title: 'Plan',
  author: 'Dana',
  keywords: ['a', 'b'],
  creator: 'Word',
  producer: 'Quartz',
  created: '2024-01-01T00:00:00.000Z',
  custom: [{ key: 'Company', value: 'Acme' }],
  pages: 3,
};

describe('splitKeywords', () => {
  it('splits on commas, semicolons and lines, dropping repeats', () => {
    expect(splitKeywords('travel, Rome;2024\n rome ,, ')).toEqual(['travel', 'Rome', '2024']);
  });
  it('caps the count and each word', () => {
    expect(splitKeywords(Array.from({ length: 40 }, (_, i) => `k${i}`).join(','))).toHaveLength(30);
    expect(splitKeywords('x'.repeat(90))[0]).toHaveLength(60);
  });
});

describe('edits', () => {
  it('starts from the file and keeps everything', () => {
    expect(editsFrom(file)).toMatchObject({ title: 'Plan', keepApps: true, keepDates: true });
    expect(sameAsFile(file, editsFrom(file))).toBe(true);
    expect(sameAsFile(file, { ...editsFrom(file), title: 'Plan 2' })).toBe(false);
    expect(sameAsFile({ ...file, hasXmp: true }, editsFrom(file))).toBe(false);
  });

  it('tidies text before writing', () => {
    expect(
      cleanEdits({ ...WIPED_EDITS, title: '  a   b ', keywords: ['x', 'X', ' y '] }),
    ).toMatchObject({ title: 'a b', keywords: ['x', 'y'] });
  });

  it('knows a full wipe', () => {
    expect(isWipe(WIPED_EDITS)).toBe(true);
    expect(isWipe({ ...WIPED_EDITS, title: '   ' })).toBe(true);
    expect(isWipe({ ...WIPED_EDITS, keepDates: true })).toBe(false);
  });

  it('counts details found and kept', () => {
    expect(countDetails(file)).toBe(7);
    expect(countKept(file, editsFrom(file))).toBe(7);
    expect(countKept(file, { ...editsFrom(file), keepApps: false, title: '' })).toBe(4);
    expect(countKept(file, WIPED_EDITS)).toBe(0);
  });

  it('names the file', () => {
    expect(detailsName('Plan.PDF', true)).toBe('Plan-clean.pdf');
    expect(detailsName('Plan.pdf', false)).toBe('Plan-edited.pdf');
    expect(detailsName('.pdf', false)).toBe('document-edited.pdf');
  });
});
