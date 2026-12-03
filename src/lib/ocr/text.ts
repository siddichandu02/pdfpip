/** One word on the photo. The box is in shares of the picture, 0 to 1. */
export interface OcrWord {
  text: string;
  /** How sure the reader is, 0 to 100. */
  sure: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type OcrLine = OcrWord[];
export type OcrParagraph = OcrLine[];

/** What was read on one photo. */
export interface OcrPage {
  name: string;
  /** Which of the prepared pictures it is; two photos can share a name. */
  picture: number;
  paragraphs: OcrParagraph[];
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** The part of Tesseract's own result we read. */
export interface RawBlock {
  blocktype: number;
  paragraphs?:
    | { lines?: { words?: { text: string; confidence: number; bbox: Box }[] | null }[] | null }[]
    | null;
}

/** Below this a "word" is nearly always a scratch, a shadow or a bit of a picture. */
const NOISE = 25;
/** A whole line less sure than this is texture, not writing. */
const NOISE_LINE = 35;
/** Words under this are worth a second look. */
export const UNSURE = 70;
/** Tesseract block types from here on are pictures and rules. */
const FIRST_PICTURE_TYPE = 9;

const mean = (list: readonly number[]) => list.reduce((s, v) => s + v, 0) / (list.length || 1);

/** Turn Tesseract's result into paragraphs of lines of words, with the noise left out. */
export function readBlocks(
  blocks: readonly RawBlock[],
  width: number,
  height: number,
): OcrParagraph[] {
  const out: OcrParagraph[] = [];
  for (const block of blocks) {
    if (block.blocktype >= FIRST_PICTURE_TYPE) continue;
    for (const paragraph of block.paragraphs ?? []) {
      const lines: OcrLine[] = [];
      for (const line of paragraph.lines ?? []) {
        const words = (line.words ?? []).filter((w) => w.text.trim() && w.confidence >= NOISE);
        if (!words.length || mean(words.map((w) => w.confidence)) < NOISE_LINE) continue;
        lines.push(
          words.map((w) => ({
            text: w.text.trim(),
            sure: w.confidence,
            x: w.bbox.x0 / width,
            y: w.bbox.y0 / height,
            w: (w.bbox.x1 - w.bbox.x0) / width,
            h: (w.bbox.y1 - w.bbox.y0) / height,
          })),
        );
      }
      if (lines.length) out.push(lines);
    }
  }
  return out;
}

/** `photo` keeps the line breaks of the photo; `flow` joins each paragraph into one run. */
export type TextLayout = 'photo' | 'flow';

export interface TextSpan {
  word: OcrWord;
  start: number;
  end: number;
}

export interface LaidOut {
  text: string;
  /** Where each word sits in the text, in reading order. */
  spans: TextSpan[];
}

/** Write the words out as text and remember where each one landed. */
export function layOut(paragraphs: readonly OcrParagraph[], layout: TextLayout): LaidOut {
  let text = '';
  const spans: TextSpan[] = [];
  paragraphs.forEach((lines, p) => {
    if (p > 0) text += '\n\n';
    lines.forEach((line, l) => {
      if (l > 0) {
        const last = spans[spans.length - 1];
        // A word split over two lines is put back together.
        const split =
          layout === 'flow' && /\p{L}-$/u.test(text) && /^\p{Ll}/u.test(line[0]?.text ?? '');
        if (split && last) {
          text = text.slice(0, -1);
          last.end -= 1;
        } else text += layout === 'photo' ? '\n' : ' ';
      }
      line.forEach((word, w) => {
        if (w > 0) text += ' ';
        spans.push({ word, start: text.length, end: text.length + word.text.length });
        text += word.text;
      });
    });
  });
  return { text, spans };
}

export const isUnsure = (word: OcrWord) => word.sure < UNSURE;

export const wordsOf = (page: OcrPage): OcrWord[] => page.paragraphs.flat(2);

/**
 * Where a word is in text that may have been edited since: its own place when
 * nothing changed, else the same-numbered copy of that word, else null.
 */
export function findSpan(laid: LaidOut, index: number, text: string): [number, number] | null {
  const span = laid.spans[index];
  if (!span) return null;
  if (text === laid.text) return [span.start, span.end];
  const target = laid.text.slice(span.start, span.end);
  let nth = 0;
  for (let at = laid.text.indexOf(target); at !== -1 && at < span.start; nth += 1)
    at = laid.text.indexOf(target, at + target.length);
  let at = text.indexOf(target);
  for (let i = 0; i < nth && at !== -1; i += 1) at = text.indexOf(target, at + target.length);
  return at === -1 ? null : [at, at + target.length];
}

/** The word the caret is in or touching, when the text is still as it was read. */
export function wordAt(laid: LaidOut, text: string, caret: number): number {
  if (text !== laid.text) return -1;
  return laid.spans.findIndex((s) => caret >= s.start && caret <= s.end);
}

/** Every photo's text in one file, each under its photo's name when there are several. */
export function joinTexts(pages: readonly { name: string; text: string }[]): string {
  if (pages.length === 1) return `${pages[0]?.text.trim() ?? ''}\n`;
  return `${pages.map((p) => `${p.name}\n\n${p.text.trim() || '(no words found)'}`).join('\n\n\n')}\n`;
}

export const textFileName = (names: readonly string[]) =>
  names.length === 1
    ? `${(names[0] ?? 'photo').replace(/\.[^.]+$/, '')}.txt`
    : `text-from-${names.length}-photos.txt`;
