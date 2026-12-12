/*
 * Merge PDFs: copies every page of each file, in the order given, into one new
 * document. Damaged or locked files stop the merge with a message naming the file.
 * Files are opened one at a time and let go once their pages are copied, so a
 * big pile needs room for the result plus one file, not for every file at once.
 */
import { PDFDocument } from 'pdf-lib';

export { mergedName } from './file-names';

/** The real stages a merge goes through, as the wait story shows them. */
export type MergeStage = 'reading' | 'working' | 'packing';

/** One progress report from mergePdfs. */
export interface MergeProgress {
  stage: MergeStage;
  /** How far through this stage, 0 to 1. */
  progress: number;
}

type Bytes = ArrayBuffer | Uint8Array;

/** A file to merge: its name (for messages) and its bytes, or a way to read them when needed. */
export interface MergeSource {
  name: string;
  bytes: Bytes | (() => Promise<Bytes>);
}

/** A merge that could not finish, with a message to show the person. */
export class MergeError extends Error {
  constructor(
    message: string,
    /** Name of the file that could not be read, when there is one. */
    readonly fileName?: string,
  ) {
    super(message);
    this.name = 'MergeError';
  }
}

/** The merged file and how many pages it has. */
export interface MergeResult {
  bytes: Uint8Array;
  /** Pages in the merged file. */
  pages: number;
}

/** Open one source as a PDF, or say plainly why it cannot be. */
async function openSource(source: MergeSource): Promise<PDFDocument> {
  // Reading happens outside the try: a file that cannot be read from disk is
  // not a damaged PDF, and the caller has its own message for that.
  const bytes = typeof source.bytes === 'function' ? await source.bytes() : source.bytes;
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    // pdf-lib is lenient: a file with a PDF header but a broken body loads
    // fine and only fails later. Touching the page tree catches that here.
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new MergeError(
      locked
        ? `${source.name} is password protected. Unlock it first, then try again.`
        : `${source.name} could not be read. It may be damaged or not really a PDF.`,
      source.name,
    );
  }
}

/**
 * Join PDFs in the given order into one document. Reports real progress:
 * reading ends once the first file is open, working moves on as each file
 * is opened and copied, then packing while saving.
 */
export async function mergePdfs(
  sources: readonly MergeSource[],
  onProgress: (p: MergeProgress) => void = () => {},
): Promise<MergeResult> {
  if (sources.length === 0) throw new MergeError('There are no files to merge.');

  onProgress({ stage: 'reading', progress: 0 });
  const out = await PDFDocument.create();
  for (const [i, source] of sources.entries()) {
    // Only this file's bytes and document are alive here; both are dropped
    // when the loop moves on.
    const doc = await openSource(source);
    if (i === 0) {
      onProgress({ stage: 'reading', progress: 1 });
      onProgress({ stage: 'working', progress: 0 });
    }
    try {
      const pages = await out.copyPages(doc, doc.getPageIndices());
      for (const page of pages) out.addPage(page);
    } catch {
      throw new MergeError(
        `${source.name} has pages that could not be copied. It may be damaged.`,
        source.name,
      );
    }
    onProgress({ stage: 'working', progress: (i + 1) / sources.length });
  }

  onProgress({ stage: 'packing', progress: 0 });
  const bytes = await out.save();
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes, pages: out.getPageCount() };
}
