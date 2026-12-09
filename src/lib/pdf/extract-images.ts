/*
 * Extract images: finds every picture drawn on a PDF's pages (forms included),
 * makes small previews for the picker, then saves the chosen ones at full size.
 * JPEGs come out byte for byte; other images are decoded and saved as PNG.
 */
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  PDFHexString,
  decodePDFRawStream,
  type PDFObject,
} from 'pdf-lib';
import { encodePng } from '../image/png-encode';
import {
  applySoftMask,
  isOpaque,
  shrinkRgba,
  toRgba,
  unpredictPng,
  unpredictTiff,
  channelsOf,
  type PixelColors,
  type PixelSource,
} from './image-pixels';
import { pictureName, type FoundImage, type PictureKind } from './picture-names';

/** The wait screen's stages: reading the PDF, pulling pictures out, zipping them. */
export type ExtractStage = 'reading' | 'working' | 'packing';

/** A progress report from the worker: the stage, and how far through it (0 to 1). */
export interface ExtractProgress {
  stage: ExtractStage;
  progress: number;
}

/** A finished picture, ready to save or zip. */
export interface ExtractedPicture {
  name: string;
  bytes: Uint8Array;
  mime: string;
  width: number;
  height: number;
}

export class ExtractError extends Error {}

interface ImageEntry {
  key: string;
  stream: PDFRawStream;
  pages: number[];
}

const NAME = (n: string) => PDFName.of(n);

const asName = (o: PDFObject | undefined) => (o instanceof PDFName ? o.decodeText() : undefined);

const num = (dict: PDFDict, key: string) => {
  const v = dict.lookup(NAME(key));
  return v instanceof PDFNumber ? v.asNumber() : undefined;
};

function filtersOf(dict: PDFDict): string[] {
  const f = dict.lookup(NAME('Filter'));
  if (f instanceof PDFName) return [f.decodeText()];
  if (f instanceof PDFArray)
    return f
      .asArray()
      .map((x) => asName(dict.context.lookup(x)))
      .filter((x): x is string => !!x);
  return [];
}

/**
 * Every image drawn on the pages, once each (an image used on several pages
 * is listed once, with all its pages). Images inside forms (/Form XObjects)
 * are found too. Inline images written into the page text are not.
 */
function collectImages(doc: PDFDocument): ImageEntry[] {
  const found = new Map<string, ImageEntry>();
  const visitResources = (resources: PDFDict | undefined, page: number, seen: Set<string>) => {
    const xobjects = resources?.lookupMaybe(NAME('XObject'), PDFDict);
    if (!xobjects) return;
    for (const [, value] of xobjects.entries()) {
      const ref = value instanceof PDFRef ? value : undefined;
      const key = ref ? `${ref.objectNumber} ${ref.generationNumber}` : undefined;
      const obj = doc.context.lookup(value);
      if (!(obj instanceof PDFStream)) continue;
      const subtype = asName(obj.dict.lookup(NAME('Subtype')));
      if (subtype === 'Image' && obj instanceof PDFRawStream && key) {
        const entry = found.get(key) ?? { key, stream: obj, pages: [] };
        if (!entry.pages.includes(page)) entry.pages.push(page);
        found.set(key, entry);
      } else if (subtype === 'Form' && key && !seen.has(key)) {
        seen.add(key);
        visitResources(obj.dict.lookupMaybe(NAME('Resources'), PDFDict), page, seen);
      }
    }
  };
  doc.getPages().forEach((page, i) => {
    visitResources(page.node.Resources(), i + 1, new Set());
  });
  return [...found.values()];
}

/** What kind of file an image becomes, or why it can't be read. */
function kindOf(stream: PDFRawStream): PictureKind | 'unsupported' {
  const filters = filtersOf(stream.dict);
  const last = filters[filters.length - 1];
  if (last === 'DCTDecode') return filters.length === 1 ? 'jpg' : 'unsupported';
  if (last === 'JPXDecode') return filters.length === 1 ? 'jp2' : 'unsupported';
  if (last === 'CCITTFaxDecode' || last === 'JBIG2Decode') return 'unsupported';
  return 'png';
}

function colorsOf(doc: PDFDocument, dict: PDFDict): PixelColors | undefined {
  const mask = dict.lookup(NAME('ImageMask'));
  if (mask && String(mask) === 'true') return { kind: 'mask' };
  return readSpace(doc, dict.lookup(NAME('ColorSpace')));
}

function readSpace(doc: PDFDocument, space: PDFObject | undefined): PixelColors | undefined {
  const name = asName(space);
  if (name === 'DeviceGray' || name === 'CalGray' || name === 'G') return { kind: 'gray' };
  if (name === 'DeviceRGB' || name === 'CalRGB' || name === 'RGB') return { kind: 'rgb' };
  if (name === 'DeviceCMYK' || name === 'CMYK') return { kind: 'cmyk' };
  if (!(space instanceof PDFArray)) return undefined;
  const family = asName(space.lookup(0));
  if (family === 'CalGray') return { kind: 'gray' };
  if (family === 'CalRGB' || family === 'Lab')
    return family === 'Lab' ? undefined : { kind: 'rgb' };
  if (family === 'ICCBased') {
    const profile = space.lookup(1);
    const n = profile instanceof PDFStream ? num(profile.dict, 'N') : undefined;
    return n === 1
      ? { kind: 'gray' }
      : n === 3
        ? { kind: 'rgb' }
        : n === 4
          ? { kind: 'cmyk' }
          : undefined;
  }
  if (family === 'Indexed' || family === 'I') {
    const base = readSpace(doc, space.lookup(1));
    const hival = space.lookup(2);
    const lookup = space.lookup(3);
    if (!base || base.kind === 'indexed' || base.kind === 'mask') return undefined;
    if (!(hival instanceof PDFNumber)) return undefined;
    let palette: Uint8Array | undefined;
    if (lookup instanceof PDFString || lookup instanceof PDFHexString) palette = lookup.asBytes();
    else if (lookup instanceof PDFRawStream) palette = decodePDFRawStream(lookup).decode();
    if (!palette) return undefined;
    return { kind: 'indexed', base: base.kind, hival: hival.asNumber(), palette };
  }
  return undefined;
}

/** The image's samples with every filter and predictor undone. */
function samplesOf(stream: PDFRawStream, source: PixelSource): Uint8Array {
  const decoded = filtersOf(stream.dict).length
    ? decodePDFRawStream(stream).decode()
    : stream.contents;
  const params = stream.dict.lookup(NAME('DecodeParms'));
  const parms =
    params instanceof PDFDict
      ? params
      : params instanceof PDFArray
        ? params.lookupMaybe(params.size() - 1, PDFDict)
        : undefined;
  const predictor = parms ? (num(parms, 'Predictor') ?? 1) : 1;
  const channels = source.colors.kind === 'indexed' ? 1 : channelsOf(source.colors);
  if (predictor >= 10)
    return unpredictPng(
      decoded,
      (parms && num(parms, 'Columns')) ?? source.width,
      (parms && num(parms, 'Colors')) ?? channels,
      (parms && num(parms, 'BitsPerComponent')) ?? source.bitsPerComponent,
    );
  if (predictor === 2 && source.bitsPerComponent === 8)
    return unpredictTiff(decoded, source.width, channels);
  return decoded;
}

function sourceOf(doc: PDFDocument, dict: PDFDict): PixelSource | undefined {
  const width = num(dict, 'Width') ?? 0;
  const height = num(dict, 'Height') ?? 0;
  const colors = colorsOf(doc, dict);
  if (!colors || width < 1 || height < 1) return undefined;
  const bits = colors.kind === 'mask' ? 1 : (num(dict, 'BitsPerComponent') ?? 8);
  const decode = dict.lookupMaybe(NAME('Decode'), PDFArray);
  const first = decode?.lookup(0);
  const inverted = first instanceof PDFNumber && first.asNumber() === 1;
  return { width, height, bitsPerComponent: bits, colors, inverted };
}

/** Plain RGBA pixels for an image that isn't a JPEG, with its soft mask applied. */
function pixelsOf(doc: PDFDocument, stream: PDFRawStream) {
  const source = sourceOf(doc, stream.dict);
  if (!source) return undefined;
  const rgba = toRgba(samplesOf(stream, source), source);
  const smask = stream.dict.lookup(NAME('SMask'));
  if (smask instanceof PDFRawStream) {
    const maskSource = sourceOf(doc, smask.dict) ?? undefined;
    if (maskSource && maskSource.colors.kind === 'gray') {
      const mask = toRgba(samplesOf(smask, maskSource), maskSource);
      applySoftMask(rgba, source.width, source.height, mask, maskSource.width, maskSource.height);
    }
  }
  return { rgba, width: source.width, height: source.height };
}

/** Open a PDF for reading its images; a locked one gets its own message. */
export async function openForImages(
  name: string,
  bytes: ArrayBuffer | Uint8Array,
): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new ExtractError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }
}

/** Biggest preview edge, in pixels. */
export const PREVIEW_EDGE = 200;

/** What `scanImages` found: every picture with its preview, and the page count. */
export interface ScanResult {
  images: FoundImage[];
  /** Images in a form we can't read (fax and JBIG2 scans, odd colours). */
  skipped: number;
  pages: number;
}

/**
 * List every image in the PDF with a small preview. JPEGs are previewed from
 * their own bytes (the page shrinks them); other images get a tiny PNG.
 */
export async function scanImages(
  name: string,
  bytes: ArrayBuffer | Uint8Array,
  onProgress: (progress: number) => void = () => {},
): Promise<ScanResult> {
  const doc = await openForImages(name, bytes);
  const entries = collectImages(doc);
  const images: FoundImage[] = [];
  let skipped = 0;
  for (const [i, entry] of entries.entries()) {
    const kind = kindOf(entry.stream);
    const dict = entry.stream.dict;
    const width = num(dict, 'Width') ?? 0;
    const height = num(dict, 'Height') ?? 0;
    try {
      if (kind === 'unsupported') throw new ExtractError('unsupported');
      let preview: Uint8Array | undefined;
      let previewMime = 'image/png';
      if (kind === 'jpg') {
        preview = entry.stream.contents;
        previewMime = 'image/jpeg';
      } else if (kind === 'png') {
        const px = pixelsOf(doc, entry.stream);
        if (!px) throw new ExtractError('unsupported');
        const small = shrinkRgba(px.rgba, px.width, px.height, PREVIEW_EDGE);
        preview = await encodePng(small.rgba, small.width, small.height, !isOpaque(small.rgba));
      }
      images.push({
        key: entry.key,
        pages: entry.pages,
        width,
        height,
        kind,
        size: kind === 'png' ? undefined : entry.stream.contents.byteLength,
        preview,
        previewMime,
      });
    } catch {
      skipped++;
    }
    onProgress((i + 1) / Math.max(1, entries.length));
  }
  images.sort((a, b) => (a.pages[0] ?? 0) - (b.pages[0] ?? 0));
  return { images, skipped, pages: doc.getPageCount() };
}

/**
 * Save the chosen images (by key) at full size: JPEG and JPEG 2000 come out
 * byte for byte as stored, everything else becomes a PNG.
 */
export async function extractImages(
  input: { name: string; bytes: ArrayBuffer | Uint8Array; keys: readonly string[] },
  onProgress: (p: ExtractProgress) => void = () => {},
): Promise<ExtractedPicture[]> {
  onProgress({ stage: 'reading', progress: 0.1 });
  const doc = await openForImages(input.name, input.bytes);
  const pageCount = doc.getPageCount();
  const byKey = new Map(collectImages(doc).map((e) => [e.key, e]));
  const wanted = input.keys.map((k) => byKey.get(k)).filter((e): e is ImageEntry => !!e);
  if (wanted.length === 0)
    throw new ExtractError('None of the chosen images were found in this PDF.');
  wanted.sort((a, b) => (a.pages[0] ?? 0) - (b.pages[0] ?? 0));
  onProgress({ stage: 'reading', progress: 1 });

  const perPage = new Map<number, number>();
  const out: ExtractedPicture[] = [];
  for (const [i, entry] of wanted.entries()) {
    const kind = kindOf(entry.stream);
    const page = entry.pages[0] ?? 1;
    const nth = (perPage.get(page) ?? 0) + 1;
    perPage.set(page, nth);
    const dict = entry.stream.dict;
    const name = pictureName(
      input.name,
      page,
      nth,
      pageCount,
      kind === 'unsupported' ? 'png' : kind,
    );
    if (kind === 'jpg' || kind === 'jp2') {
      out.push({
        name,
        bytes: entry.stream.contents,
        mime: kind === 'jpg' ? 'image/jpeg' : 'image/jp2',
        width: num(dict, 'Width') ?? 0,
        height: num(dict, 'Height') ?? 0,
      });
    } else if (kind === 'png') {
      const px = pixelsOf(doc, entry.stream);
      if (px) {
        const bytes = await encodePng(px.rgba, px.width, px.height, !isOpaque(px.rgba));
        out.push({ name, bytes, mime: 'image/png', width: px.width, height: px.height });
      }
    }
    onProgress({ stage: 'working', progress: (i + 1) / wanted.length });
  }
  if (out.length === 0)
    throw new ExtractError("The chosen images are in a form we can't read yet.");
  return out;
}
