// Names and small rules for pulling pictures out of a PDF. No pdf-lib in
// here, so the page can use it without loading the PDF code.

/** The file an image becomes: JPEGs and JPEG 2000 keep their bytes, the rest become PNG. */
export type PictureKind = 'jpg' | 'jp2' | 'png';

/** One image found in a PDF, as the scan reports it. */
export interface FoundImage {
  /** The PDF object it lives in, e.g. "12 0". Stable for one file. */
  key: string;
  /** Every page it is drawn on, first page first. */
  pages: number[];
  width: number;
  height: number;
  kind: PictureKind;
  /** Stored size in bytes when it comes out as is (JPEG); unknown for PNG until saved. */
  size?: number;
  /** A small picture to show (the JPEG itself, or a tiny PNG). */
  preview?: Uint8Array;
  previewMime: string;
}

/** Shorter side under this many pixels counts as a tiny image (icons, rules, bullets). */
export const TINY_EDGE = 48;

export const isTiny = (img: Pick<FoundImage, 'width' | 'height'>) =>
  Math.min(img.width, img.height) < TINY_EDGE;

const baseName = (name: string) => name.replace(/\.pdf$/i, '').trim() || 'document';

/**
 * "report.pdf", page 3, second image -> "report-page-03-2.png". Pages are
 * padded to the document's length so the files sort in order.
 */
export function pictureName(
  pdfName: string,
  page: number,
  nth: number,
  pageCount: number,
  kind: PictureKind,
): string {
  const digits = String(Math.max(1, pageCount)).length;
  return `${baseName(pdfName)}-page-${String(page).padStart(digits, '0')}-${nth}.${kind}`;
}

/** "report.pdf" -> "report-pictures.zip". */
export const picturesZipName = (pdfName: string) => `${baseName(pdfName)}-pictures.zip`;

/** Human label for a kind, as shown on the tiles. */
export const KIND_LABEL: Record<PictureKind, string> = {
  jpg: 'JPG',
  jp2: 'JPEG 2000',
  png: 'PNG',
};

/** The images to save: everything picked, minus tiny ones when they are hidden. */
export function picturesToSave(
  images: readonly FoundImage[],
  left: ReadonlySet<string>,
  hideTiny: boolean,
): FoundImage[] {
  return images.filter((img) => !left.has(img.key) && !(hideTiny && isTiny(img)));
}
