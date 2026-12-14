// Settings and names for turning PDF pages into pictures. No pdf.js or
// JSZip in here, so the page and the worker can both use it cheaply.
import { pagesIn, parseRanges } from './ranges';

/** The picture format pages are saved as. */
export type ImageFormat = 'png' | 'jpg';

/** Dots per inch: 72 is the page's own size in points, 300 is print quality. */
export type ImageDpi = 72 | 150 | 300;

export const DPIS: readonly ImageDpi[] = [72, 150, 300];

/** The choices on the PDF to images panel. */
export interface PageImageOptions {
  format: ImageFormat;
  dpi: ImageDpi;
  /** JPG quality, 0.5 to 1. PNG ignores it. */
  quality: number;
  /** Every page, or only the ones typed in `ranges`. */
  which: 'all' | 'some';
  ranges: string;
}

export const DEFAULT_IMAGE_OPTIONS: PageImageOptions = {
  format: 'png',
  dpi: 150,
  quality: 0.9,
  which: 'all',
  ranges: '',
};

export const MIME: Record<ImageFormat, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
};

/** Biggest picture we draw, in pixels. Phones refuse much larger canvases. */
export const MAX_IMAGE_PIXELS = 16_000_000;

/** How big a page comes out in pixels at the chosen dpi. */
export interface PixelSize {
  width: number;
  height: number;
  /** True when the page was drawn smaller than asked to stay under the limit. */
  shrunk: boolean;
}

/**
 * How many pixels a page of `width` x `height` points comes out at `dpi`.
 * One point is 1/72 inch. Very large pages are scaled down to fit the limit.
 */
export function pixelSize(
  width: number,
  height: number,
  dpi: number,
  maxPixels = MAX_IMAGE_PIXELS,
): PixelSize {
  const scale = dpi / 72;
  const w = Math.max(1, width * scale);
  const h = Math.max(1, height * scale);
  if (w * h <= maxPixels) return { width: Math.round(w), height: Math.round(h), shrunk: false };
  const fit = Math.sqrt(maxPixels / (w * h));
  return {
    width: Math.max(1, Math.floor(w * fit)),
    height: Math.max(1, Math.floor(h * fit)),
    shrunk: true,
  };
}

/** The scale to hand pdf.js for a page, matching `pixelSize`. */
export function renderScale(
  width: number,
  height: number,
  dpi: number,
  maxPixels = MAX_IMAGE_PIXELS,
) {
  const size = pixelSize(width, height, dpi, maxPixels);
  return size.width / Math.max(1, width);
}

const baseName = (name: string) => name.replace(/\.pdf$/i, '').trim() || 'document';

/**
 * File name for one page, e.g. "report-page-03.png". Numbers are padded to the
 * document's length so the files sort in page order everywhere.
 */
export function pageImageName(
  pdfName: string,
  page: number,
  pageCount: number,
  format: ImageFormat,
): string {
  const digits = String(Math.max(1, pageCount)).length;
  return `${baseName(pdfName)}-page-${String(page).padStart(digits, '0')}.${format}`;
}

/** The ZIP that holds every picture, e.g. "report-images.zip". */
export const pageImagesZipName = (pdfName: string) => `${baseName(pdfName)}-images.zip`;

export function cleanImageOptions(o: Partial<PageImageOptions>): PageImageOptions {
  const d = DEFAULT_IMAGE_OPTIONS;
  return {
    format: o.format === 'jpg' ? 'jpg' : o.format === 'png' ? 'png' : d.format,
    dpi: DPIS.includes(o.dpi as ImageDpi) ? (o.dpi as ImageDpi) : d.dpi,
    quality:
      typeof o.quality === 'number' && Number.isFinite(o.quality)
        ? Math.min(1, Math.max(0.5, o.quality))
        : d.quality,
    which: o.which === 'some' ? 'some' : 'all',
    ranges: typeof o.ranges === 'string' ? o.ranges.slice(0, 200) : '',
  };
}

/**
 * A rough size for one picture, to set expectations before saving. PNG of a
 * typical text page lands near 0.35 bytes per pixel; JPG depends on quality.
 */
export function estimateBytes(pixels: number, format: ImageFormat, quality: number): number {
  if (format === 'png') return pixels * 0.35;
  return pixels * (0.06 + 0.32 * Math.pow(Math.max(0.5, Math.min(1, quality)), 3));
}

/** The pages that will be saved for these options, or an error to show. */
export function chosenPages(options: PageImageOptions, count: number) {
  if (count === 0) return { pages: [] as number[], error: null, problem: null };
  if (options.which === 'all') {
    return { pages: Array.from({ length: count }, (_, i) => i + 1), error: null, problem: null };
  }
  if (!options.ranges.trim()) return { pages: [], error: null, problem: null };
  const parsed = parseRanges(options.ranges, count);
  return parsed.ok
    ? { pages: pagesIn(parsed.ranges).sort((a, b) => a - b), error: null, problem: null }
    : { pages: [], error: parsed.error, problem: parsed.problem };
}
