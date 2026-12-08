/*
 * Add page numbers: writes a label (1, Page 1, 1 of 9, roman numbers...) in one
 * of six spots on every page, level with the page as the reader sees it. The
 * label text and placement maths live in number-format.ts.
 */
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  FONT_SIZES,
  numberedName,
  pageLabels,
  placeLabel,
  toPageSpace,
  type NumberOptions,
} from './number-format';

export { numberedName } from './number-format';

/** The steps of a numbering run, in order; the wait screen shows one at a time. */
export type NumberStage = 'reading' | 'working' | 'packing';

/** A progress report sent while pages are being numbered. */
export interface NumberProgress {
  stage: NumberStage;
  /** How far through this stage, 0 to 1. */
  progress: number;
}

/** One file to number: its name, its bytes and the options picked on the page. */
export interface NumberRequest {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
  options: NumberOptions;
}

/** The numbered file plus what the done card says about it. */
export interface NumberResult {
  bytes: Uint8Array;
  name: string;
  /** Pages in the file. */
  pages: number;
  /** Pages that got a number. */
  numbered: number;
  /** First and last labels written, e.g. "1" and "12". */
  first: string;
  last: string;
}

export class NumberError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NumberError';
  }
}

const INK = rgb(0.16, 0.15, 0.22);

/**
 * Write a page number on every page (or every page after the cover). Labels
 * are placed on the page as the reader sees it, so pages saved sideways with
 * /Rotate still get level numbers in the chosen corner. Progress is one tick
 * per page.
 */
export async function numberPdf(
  { name, bytes, options }: NumberRequest,
  onProgress: (p: NumberProgress) => void = () => {},
): Promise<NumberResult> {
  onProgress({ stage: 'reading', progress: 0 });
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() === 0) throw new Error('no pages');
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new NumberError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }
  const font = await doc.embedFont(StandardFonts.Helvetica);
  onProgress({ stage: 'reading', progress: 1 });

  onProgress({ stage: 'working', progress: 0 });
  const pages = doc.getPages();
  const labels = pageLabels(pages.length, options);
  const size = FONT_SIZES[options.size];
  let numbered = 0;
  for (const [i, page] of pages.entries()) {
    const label = labels[i];
    if (label) {
      const box = page.getCropBox();
      const rotation = (((page.getRotation().angle % 360) + 360) % 360) as number;
      const sideways = rotation === 90 || rotation === 270;
      const shownW = sideways ? box.height : box.width;
      const shownH = sideways ? box.width : box.height;
      const textWidth = font.widthOfTextAtSize(label, size);
      const spot = placeLabel(options.position, shownW, shownH, textWidth, size);
      const at = toPageSpace(spot.x, spot.y, box, rotation);
      page.drawText(label, {
        x: at.x,
        y: at.y,
        size,
        font,
        color: INK,
        rotate: degrees(rotation),
      });
      numbered++;
    }
    onProgress({ stage: 'working', progress: (i + 1) / pages.length });
  }

  onProgress({ stage: 'packing', progress: 0 });
  const saved = await doc.save();
  onProgress({ stage: 'packing', progress: 1 });
  const written = labels.filter((l): l is string => l !== null);
  return {
    bytes: saved,
    name: numberedName(name),
    pages: pages.length,
    numbered,
    first: written[0] ?? '',
    last: written[written.length - 1] ?? '',
  };
}
