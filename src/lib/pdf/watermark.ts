/*
 * Watermark PDF: lays words or a picture over every page, once in the middle or
 * tiled, at any angle and strength, placed on the page as the reader sees it.
 */
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage } from 'pdf-lib';
import { toPageSpace } from './number-format';
import {
  MARK_COLORS,
  cleanMarkOptions,
  markPlacements,
  markSize,
  unsupportedChars,
  watermarkedName,
  type MarkOptions,
} from './watermark-layout';

export { watermarkedName } from './watermark-layout';

/** The stages a watermark job reports, in order, for the wait screen. */
export type MarkStage = 'reading' | 'working' | 'packing';

/** One progress report from a watermark job. */
export interface MarkProgress {
  stage: MarkStage;
  /** How far through this stage, 0 to 1. */
  progress: number;
}

/** The picture for an image watermark, as the file's own bytes. */
export interface MarkImage {
  bytes: ArrayBuffer | Uint8Array;
  /** Which embed call pdf-lib needs; other formats are turned into PNG first. */
  type: 'png' | 'jpg';
}

/** What the worker gets: the PDF, its file name and the user's watermark settings. */
export interface MarkRequest {
  /** The original file name, used to name the result. */
  name: string;
  /** The PDF's bytes. */
  bytes: ArrayBuffer | Uint8Array;
  options: MarkOptions;
  /** The picture for an image watermark (PNG or JPEG). */
  image?: MarkImage;
}

/** The watermarked PDF and what the done card says about it. */
export interface MarkResult {
  bytes: Uint8Array;
  /** The new file name, e.g. "report-watermarked.pdf". */
  name: string;
  /** How many pages got a mark. */
  pages: number;
  /** Marks drawn on each page (1 in the middle, more when tiled). */
  perPage: number;
}

export class MarkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MarkError';
  }
}

/**
 * Lay a see-through watermark over every page: a word or a picture, in the
 * middle or tiled, at any angle. Placement uses the page as the reader sees
 * it, so pages saved sideways with /Rotate get the same look. One progress
 * tick per page.
 */
export async function watermarkPdf(
  { name, bytes, options: raw, image }: MarkRequest,
  onProgress: (p: MarkProgress) => void = () => {},
): Promise<MarkResult> {
  const options = cleanMarkOptions(raw);
  if (options.kind === 'text') {
    if (!options.text.trim()) throw new MarkError('Type the words for your watermark first.');
    const bad = unsupportedChars(options.text);
    if (bad.length) {
      throw new MarkError(`The watermark can't use ${bad.join(' ')} yet. Try plain letters.`);
    }
  } else if (!image) {
    throw new MarkError('Pick a picture for your watermark first.');
  }

  onProgress({ stage: 'reading', progress: 0 });
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() === 0) throw new Error('no pages');
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new MarkError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }

  let font: PDFFont | null = null;
  let picture: PDFImage | null = null;
  if (options.kind === 'text') {
    font = await doc.embedFont(StandardFonts.HelveticaBold);
  } else if (image) {
    try {
      picture =
        image.type === 'png' ? await doc.embedPng(image.bytes) : await doc.embedJpg(image.bytes);
    } catch {
      throw new MarkError('That picture could not be read. Try a PNG or JPG file.');
    }
  }
  onProgress({ stage: 'reading', progress: 1 });

  onProgress({ stage: 'working', progress: 0 });
  const pages = doc.getPages();
  const [r, g, b] = MARK_COLORS[options.color];
  const color = rgb(r, g, b);
  let perPage = 0;
  for (const [i, page] of pages.entries()) {
    const box = page.getCropBox();
    const rotation = (((page.getRotation().angle % 360) + 360) % 360) as number;
    const sideways = rotation === 90 || rotation === 270;
    const shownW = sideways ? box.height : box.width;
    const shownH = sideways ? box.width : box.height;
    const size = markSize(options, shownW, {
      textWidth: font ? font.widthOfTextAtSize(options.text, 1) : undefined,
      aspect: picture ? picture.width / picture.height : undefined,
    });
    const spots = markPlacements(options, shownW, shownH, size);
    const turn = degrees(options.angle + rotation);
    for (const spot of spots) {
      const at = toPageSpace(spot.x, spot.y, box, rotation);
      if (font) {
        page.drawText(options.text, {
          x: at.x,
          y: at.y,
          size: size.fontSize,
          font,
          color,
          opacity: options.opacity,
          rotate: turn,
        });
      } else if (picture) {
        page.drawImage(picture, {
          x: at.x,
          y: at.y,
          width: size.width,
          height: size.height,
          opacity: options.opacity,
          rotate: turn,
        });
      }
    }
    if (i === 0) perPage = spots.length;
    onProgress({ stage: 'working', progress: (i + 1) / pages.length });
  }

  onProgress({ stage: 'packing', progress: 0 });
  const saved = await doc.save();
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes: saved, name: watermarkedName(name), pages: pages.length, perPage };
}
