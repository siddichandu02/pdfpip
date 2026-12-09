/*
 * Organize PDF: builds a new PDF from a board of pages taken from one or more
 * files, in any order, with copies, turns, removed pages and blank pages.
 */
import { PDFDocument, degrees, type PDFPage } from 'pdf-lib';
import { organizeName } from './file-names';
import { toDegrees } from './page-edits';

export { organizeName } from './file-names';

/** The steps of an organize run, in order; the wait screen shows one at a time. */
export type OrganizeStage = 'reading' | 'working' | 'packing';

/** A progress report sent while the new file is being put together. */
export interface OrganizeProgress {
  stage: OrganizeStage;
  /** How far through this stage, 0 to 1. */
  progress: number;
}

/** One page of the new file: a page from one of the sources, or a blank one. */
export type OrganizeSlot =
  { kind: 'page'; file: number; page: number; turns: number } | { kind: 'blank'; turns: number };

/** One of the PDFs the pages come from. */
export interface OrganizeSource {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
}

/** The files to take pages from and the order to put them in. */
export interface OrganizeRequest {
  sources: readonly OrganizeSource[];
  /** The new file, page by page. Page numbers are 0-based. */
  slots: readonly OrganizeSlot[];
}

/** The new file plus the numbers the done card shows. */
export interface OrganizeResult {
  bytes: Uint8Array;
  name: string;
  pages: number;
  /** Blank pages that were added. */
  blanks: number;
}

export class OrganizeError extends Error {
  constructor(
    message: string,
    readonly fileName?: string,
  ) {
    super(message);
    this.name = 'OrganizeError';
  }
}

/** A4 in points, for a file made of blank pages only. */
const A4: [number, number] = [595.28, 841.89];

/** The size a page shows at, after its own rotation. */
function shownSize(page: PDFPage): [number, number] {
  const { width, height } = page.getSize();
  return toDegrees(Math.round(page.getRotation().angle / 90)) % 180
    ? [height, width]
    : [width, height];
}

/**
 * Build a new PDF from pages of one or more files, in any order. The same
 * page can appear more than once, and blank pages take the size of the page
 * before them (or after, at the very start). Progress is real: one tick per
 * file read, one per page placed, then while saving.
 */
export async function organizePdf(
  { sources, slots }: OrganizeRequest,
  onProgress: (p: OrganizeProgress) => void = () => {},
): Promise<OrganizeResult> {
  if (sources.length === 0) throw new OrganizeError('There are no files to organize.');
  if (slots.length === 0) throw new OrganizeError('Keep at least one page. A PDF cannot be empty.');

  onProgress({ stage: 'reading', progress: 0 });
  const docs: PDFDocument[] = [];
  for (const [i, source] of sources.entries()) {
    try {
      const doc = await PDFDocument.load(source.bytes);
      if (doc.getPageCount() === 0) throw new Error('no pages');
      docs.push(doc);
    } catch (err) {
      const locked = err instanceof Error && /encrypt/i.test(err.message);
      throw new OrganizeError(
        locked
          ? `${source.name} is password protected. Unlock it first, then try again.`
          : `${source.name} could not be read. It may be damaged or not really a PDF.`,
        source.name,
      );
    }
    onProgress({ stage: 'reading', progress: (i + 1) / sources.length });
  }

  const docOf = (slot: { file: number; page: number }) => {
    const doc = docs[slot.file];
    if (!doc || slot.page < 0 || slot.page >= doc.getPageCount()) {
      throw new OrganizeError('The page list is out of date. Add the files again.');
    }
    return doc;
  };
  const sizes = slots.map((slot) =>
    slot.kind === 'page' ? shownSize(docOf(slot).getPage(slot.page)) : null,
  );

  onProgress({ stage: 'working', progress: 0 });
  const out = await PDFDocument.create();
  // Each use copies the page again: pdf-lib can't add one page object twice.
  const blankSize = (i: number): [number, number] =>
    [...sizes.slice(0, i).reverse(), ...sizes.slice(i + 1)].find((s) => s !== null) ?? A4;
  let blanks = 0;
  for (const [i, slot] of slots.entries()) {
    let page: PDFPage;
    if (slot.kind === 'blank') {
      page = out.addPage(blankSize(i));
      blanks++;
      if (toDegrees(slot.turns)) page.setRotation(degrees(toDegrees(slot.turns)));
    } else {
      const name = sources[slot.file]?.name ?? 'One of the files';
      try {
        const [copy] = await out.copyPages(docOf(slot), [slot.page]);
        page = out.addPage(copy);
      } catch {
        throw new OrganizeError(
          `${name} has pages that could not be copied. It may be damaged.`,
          name,
        );
      }
      if (toDegrees(slot.turns)) {
        const existing = Math.round(page.getRotation().angle / 90);
        page.setRotation(degrees(toDegrees(existing + slot.turns)));
      }
    }
    onProgress({ stage: 'working', progress: (i + 1) / slots.length });
  }

  onProgress({ stage: 'packing', progress: 0 });
  const bytes = await out.save();
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes, name: organizeName(sources[0]?.name), pages: slots.length, blanks };
}
