/*
 * Edit PDF details: reads a PDF's title, author, subject, keywords and dates for
 * the details form, and writes the person's edits back (or clears them all).
 */
import {
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFString,
  type PDFObject,
} from 'pdf-lib';
import {
  cleanEdits,
  detailsName,
  isWipe,
  splitKeywords,
  type CustomDetail,
  type DetailEdits,
  type PdfDetails,
} from './doc-details';

/** The steps of an edit metadata run, in order; the wait screen shows one at a time. */
export type DetailsStage = 'reading' | 'working' | 'packing';

/** A progress report sent while the details are being rewritten. */
export interface DetailsProgress {
  stage: DetailsStage;
  progress: number;
}

/** One file to rewrite: its name, its bytes and the new details. */
export interface DetailsRequest {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
  edits: DetailEdits;
}

/** The saved file plus the numbers the done card shows. */
export interface DetailsResult {
  bytes: Uint8Array;
  name: string;
  /** Details the saved file carries. */
  kept: number;
  /** True when nothing at all was left. */
  wiped: boolean;
}

export class DetailsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DetailsError';
  }
}

const STANDARD = [
  'Title',
  'Author',
  'Subject',
  'Keywords',
  'Creator',
  'Producer',
  'CreationDate',
  'ModDate',
];
const MAX_CUSTOM = 20;

async function open(name: string, bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  try {
    // updateMetadata off, or pdf-lib stamps its own name and today's date in.
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new DetailsError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }
}

function infoDict(doc: PDFDocument): PDFDict | undefined {
  const info = doc.context.trailerInfo.Info;
  if (!info) return undefined;
  const dict = info instanceof PDFRef ? doc.context.lookup(info) : info;
  return dict instanceof PDFDict ? dict : undefined;
}

function text(doc: PDFDocument, value: PDFObject | undefined): string {
  const v = value instanceof PDFRef ? doc.context.lookup(value) : value;
  if (v instanceof PDFString || v instanceof PDFHexString) {
    try {
      return v.decodeText().replace(/\0/g, '').trim();
    } catch {
      return '';
    }
  }
  if (v instanceof PDFName) return v.decodeText();
  return v ? String(v) : '';
}

function date(doc: PDFDocument, value: PDFObject | undefined): string | null {
  const v = value instanceof PDFRef ? doc.context.lookup(value) : value;
  if (!(v instanceof PDFString || v instanceof PDFHexString)) return null;
  try {
    const d = v.decodeDate();
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  } catch {
    return null;
  }
}

/** Read everything the PDF says about itself. */
export async function readDetails(
  name: string,
  bytes: ArrayBuffer | Uint8Array,
): Promise<PdfDetails> {
  const doc = await open(name, bytes);
  const info = infoDict(doc);
  const get = (key: string) => info?.get(PDFName.of(key));
  const custom: CustomDetail[] = [];
  for (const [key, value] of info?.entries() ?? []) {
    const k = key.decodeText();
    if (STANDARD.includes(k) || custom.length >= MAX_CUSTOM) continue;
    const v = text(doc, value);
    if (v) custom.push({ key: k, value: v.slice(0, 200) });
  }
  return {
    title: text(doc, get('Title')),
    author: text(doc, get('Author')),
    subject: text(doc, get('Subject')),
    keywords: splitKeywords(text(doc, get('Keywords'))),
    creator: text(doc, get('Creator')),
    producer: text(doc, get('Producer')),
    created: date(doc, get('CreationDate')),
    modified: date(doc, get('ModDate')),
    custom,
    hasXmp: doc.catalog.has(PDFName.of('Metadata')),
    pages: doc.getPageCount(),
  };
}

/**
 * Write a fresh details dictionary with the user's edits and whatever they
 * chose to keep. The old dictionary and the XMP packet are deleted from the
 * file, not just unlinked, so the old values are really gone (pdf-lib would
 * otherwise save unlinked objects too).
 */
export async function writeDetails(
  { name, bytes, edits }: DetailsRequest,
  onProgress: (p: DetailsProgress) => void = () => {},
): Promise<DetailsResult> {
  onProgress({ stage: 'reading', progress: 0 });
  const doc = await open(name, bytes);
  const ctx = doc.context;
  onProgress({ stage: 'reading', progress: 1 });

  onProgress({ stage: 'working', progress: 0 });
  const e = cleanEdits(edits);
  const old = infoDict(doc);
  const fresh = ctx.obj({});
  const put = (key: string, value: string) => {
    if (value) fresh.set(PDFName.of(key), PDFHexString.fromText(value));
  };
  put('Title', e.title);
  put('Author', e.author);
  put('Subject', e.subject);
  put('Keywords', e.keywords.join(', '));
  const copy = (key: string) => {
    const value = old?.get(PDFName.of(key));
    if (value) fresh.set(PDFName.of(key), value);
  };
  if (e.keepApps) ['Creator', 'Producer'].forEach(copy);
  if (e.keepDates) ['CreationDate', 'ModDate'].forEach(copy);
  if (e.keepCustom) {
    for (const [key, value] of old?.entries() ?? []) {
      if (!STANDARD.includes(key.decodeText())) fresh.set(key, value);
    }
  }

  const oldRef = ctx.trailerInfo.Info;
  if (oldRef instanceof PDFRef) ctx.delete(oldRef);
  ctx.trailerInfo.Info = fresh.keys().length > 0 ? ctx.register(fresh) : undefined;

  // The XMP packet repeats the details and some readers prefer it, so it goes.
  const xmp = doc.catalog.get(PDFName.of('Metadata'));
  if (xmp instanceof PDFRef) ctx.delete(xmp);
  doc.catalog.delete(PDFName.of('Metadata'));
  onProgress({ stage: 'working', progress: 1 });

  onProgress({ stage: 'packing', progress: 0 });
  const saved = await doc.save();
  onProgress({ stage: 'packing', progress: 1 });
  const wiped = isWipe(e);
  return {
    bytes: saved,
    name: detailsName(name, wiped),
    kept: fresh.keys().length,
    wiped,
  };
}
