import { describe, expect, it } from 'vitest';
import {
  isTiny,
  pictureName,
  picturesToSave,
  picturesZipName,
  type FoundImage,
} from './picture-names';

const img = (key: string, width: number, height: number): FoundImage => ({
  key,
  pages: [1],
  width,
  height,
  kind: 'png',
  previewMime: 'image/png',
});

describe('picture names', () => {
  it('pads the page to the length of the document', () => {
    expect(pictureName('report.pdf', 3, 2, 120, 'png')).toBe('report-page-003-2.png');
    expect(pictureName('report.PDF', 3, 1, 9, 'jpg')).toBe('report-page-3-1.jpg');
    expect(pictureName('.pdf', 1, 1, 1, 'jp2')).toBe('document-page-1-1.jp2');
    expect(picturesZipName('trip notes.pdf')).toBe('trip notes-pictures.zip');
  });

  it('counts thin rules and icons as tiny', () => {
    expect(isTiny({ width: 600, height: 2 })).toBe(true);
    expect(isTiny({ width: 32, height: 32 })).toBe(true);
    expect(isTiny({ width: 48, height: 300 })).toBe(false);
  });

  it('saves what is picked, leaving tiny ones out only when hidden', () => {
    const all = [img('a', 400, 300), img('b', 16, 16), img('c', 800, 600)];
    expect(picturesToSave(all, new Set(['c']), true).map((i) => i.key)).toEqual(['a']);
    expect(picturesToSave(all, new Set(), false).map((i) => i.key)).toEqual(['a', 'b', 'c']);
  });
});
