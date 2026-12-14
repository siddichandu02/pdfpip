import { describe, expect, it } from 'vitest';
import {
  chosenPages,
  cleanImageOptions,
  DEFAULT_IMAGE_OPTIONS,
  estimateBytes,
  pageImageName,
  pageImagesZipName,
  pixelSize,
  renderScale,
} from './page-images';

describe('pixelSize', () => {
  it('turns points into pixels at the chosen dpi', () => {
    expect(pixelSize(612, 792, 72)).toEqual({ width: 612, height: 792, shrunk: false });
    expect(pixelSize(612, 792, 150)).toEqual({ width: 1275, height: 1650, shrunk: false });
    expect(pixelSize(595.28, 841.89, 300)).toEqual({ width: 2480, height: 3508, shrunk: false });
  });

  it('scales huge pages down to stay under the pixel limit', () => {
    const size = pixelSize(2384, 3370, 300, 16_000_000);
    expect(size.shrunk).toBe(true);
    expect(size.width * size.height).toBeLessThanOrEqual(16_000_000);
    expect(size.width / size.height).toBeCloseTo(2384 / 3370, 2);
  });

  it('render scale matches the pixel size', () => {
    expect(renderScale(612, 792, 150) * 612).toBeCloseTo(1275, 5);
  });
});

describe('names', () => {
  it('pads page numbers to the document length', () => {
    expect(pageImageName('report.pdf', 3, 9, 'png')).toBe('report-page-3.png');
    expect(pageImageName('report.pdf', 3, 12, 'jpg')).toBe('report-page-03.jpg');
    expect(pageImageName('Big.PDF', 7, 120, 'png')).toBe('Big-page-007.png');
  });

  it('names the zip after the pdf', () => {
    expect(pageImagesZipName('report.pdf')).toBe('report-images.zip');
    expect(pageImagesZipName('.pdf')).toBe('document-images.zip');
  });
});

describe('cleanImageOptions', () => {
  it('keeps good values and fixes bad ones', () => {
    expect(cleanImageOptions({})).toEqual(DEFAULT_IMAGE_OPTIONS);
    const odd = cleanImageOptions({
      format: 'gif' as never,
      dpi: 600 as never,
      quality: 3,
      which: 'some',
      ranges: '1-2',
    });
    expect(odd).toEqual({ format: 'png', dpi: 150, quality: 1, which: 'some', ranges: '1-2' });
  });
});

describe('estimateBytes', () => {
  it('guesses jpg smaller than png and grows with quality', () => {
    const px = 1275 * 1650;
    expect(estimateBytes(px, 'jpg', 0.9)).toBeLessThan(estimateBytes(px, 'png', 0.9));
    expect(estimateBytes(px, 'jpg', 0.6)).toBeLessThan(estimateBytes(px, 'jpg', 0.95));
  });
});

describe('chosenPages', () => {
  const opts = (which: 'all' | 'some', ranges = '') => ({
    ...DEFAULT_IMAGE_OPTIONS,
    which,
    ranges,
  });
  it('takes every page, or the typed ones in page order', () => {
    expect(chosenPages(opts('all'), 3)).toEqual({ pages: [1, 2, 3], error: null, problem: null });
    expect(chosenPages(opts('some', '5, 1-2'), 6)).toEqual({
      pages: [1, 2, 5],
      error: null,
      problem: null,
    });
    expect(chosenPages(opts('some', ''), 6)).toEqual({ pages: [], error: null, problem: null });
  });
  it('passes on range mistakes', () => {
    const got = chosenPages(opts('some', '9'), 3);
    expect(got.error).toMatch(/past the end/);
    expect(got.problem).toEqual({ code: 'pastEnd', page: 9, count: 3 });
  });
});
