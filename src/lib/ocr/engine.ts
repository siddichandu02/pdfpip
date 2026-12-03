import type { LangPack } from './langData';
import { readBlocks, type OcrPage, type OcrParagraph, type RawBlock } from './text';

interface OcrApi {
  Init: (path: null, langs: string, mode: number) => number;
  SetVariable: (name: string, value: string) => void;
  SetImageFile: (exif: number, angle: number) => number;
  Recognize: (monitor: null) => number;
  GetJSONText: () => string;
  End: () => void;
}

/** The loaded reader, with a small file system of its own. */
export interface OcrCore {
  FS: {
    writeFile: (path: string, data: Uint8Array) => void;
    unlink: (path: string) => void;
  };
  TessBaseAPI: new () => OcrApi;
}

/** A photo upright and ready to read. */
export interface OcrPicture {
  name: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface OcrResult {
  pages: OcrPage[];
  /** Photos the reader could not open. */
  unreadable: string[];
}

/** Tesseract's LSTM reader; the older one is not in our build. */
const LSTM_ONLY = 1;
/** "Find the columns and blocks yourself" instead of assuming one block of text. */
const AUTO_LAYOUT = '3';
/** Tesseract spends the first part of its own count finding lines. */
const LAYOUT_PERCENT = 30;

export const readShare = (percent: number) =>
  Math.max(0, Math.min(1, (percent - LAYOUT_PERCENT) / (100 - LAYOUT_PERCENT)));

/** A failure with words meant for the person using the tool. */
export class OcrError extends Error {}

/** Read every photo in turn. `listen` passes the reader's own percentage through. */
export async function readPictures(
  core: OcrCore,
  packs: readonly LangPack[],
  pictures: readonly OcrPicture[],
  onProgress: (stage: 'working' | 'packing', progress: number) => void,
  listen: (onPercent: (percent: number) => void) => void,
): Promise<OcrResult> {
  for (const pack of packs) core.FS.writeFile(`./${pack.code}.traineddata`, pack.data);
  const api = new core.TessBaseAPI();
  if (api.Init(null, packs.map((p) => p.code).join('+'), LSTM_ONLY) !== 0)
    throw new OcrError('The language pack did not load properly. Reload the page and try again.');
  api.SetVariable('tessedit_pageseg_mode', AUTO_LAYOUT);
  api.SetVariable('debug_file', '/dev/null'); // Its chatter would show up as console errors.

  const pages: OcrPage[] = [];
  const unreadable: string[] = [];
  let at = 0;
  listen((percent) => onProgress('working', (at + readShare(percent)) / pictures.length));
  for (const picture of pictures) {
    core.FS.writeFile('/input', new Uint8Array(await picture.blob.arrayBuffer()));
    let paragraphs: OcrParagraph[] | null = null;
    if (api.SetImageFile(1, 0) !== 1 && api.Recognize(null) === 0) {
      const found = JSON.parse(api.GetJSONText()) as { blocks?: RawBlock[] | null };
      paragraphs = readBlocks(found.blocks ?? [], picture.width, picture.height);
    }
    core.FS.unlink('/input');
    if (paragraphs) pages.push({ name: picture.name, picture: at, paragraphs });
    else unreadable.push(picture.name);
    at += 1;
    onProgress('working', at / pictures.length);
  }
  api.End();
  onProgress('packing', 1);
  if (pages.length === 0)
    throw new OcrError(
      pictures.length === 1
        ? 'This photo could not be read. Save it as a PNG or JPG and try again.'
        : 'None of these photos could be read. Save them as PNG or JPG and try again.',
    );
  return { pages, unreadable };
}
