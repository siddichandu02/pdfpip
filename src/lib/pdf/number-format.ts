// Page number labels and placement maths. No pdf-lib here so the page UI can
// share it for the live preview without loading the PDF library.

/** Which of the six spots on a page the number goes in. */
export type NumberPosition =
  'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

/** How a label reads: "3", "Page 3", "3 of 9", "Page 3 of 9" or "iii". */
export type NumberStyle = 'plain' | 'page' | 'of' | 'page-of' | 'roman';

/** Text size; FONT_SIZES has the points for each. */
export type NumberSize = 'small' | 'medium' | 'large';

/** Everything the user picks for page numbers. */
export interface NumberOptions {
  position: NumberPosition;
  style: NumberStyle;
  size: NumberSize;
  /** The number the first numbered page shows. */
  start: number;
  /** Leave the first page (a cover) without a number. */
  skipFirst: boolean;
  /** The words around the number, in the visitor's language. English when left out. */
  words?: StampWords;
}

/** How "Page 3", "3 of 9" and "Page 3 of 9" read; {n} is the number, {total} the last. */
export interface StampWords {
  page: string;
  of: string;
  pageOf: string;
}

const ENGLISH_WORDS: StampWords = {
  page: 'Page {n}',
  of: '{n} of {total}',
  pageOf: 'Page {n} of {total}',
};

/**
 * Words stamped on the page are drawn with the built-in Helvetica, which only
 * has Latin letters. Spanish fits; Hindi would need a Devanagari font inside
 * the PDF, so it keeps the English words for now.
 */
const STAMP_WORDS: Record<string, StampWords> = {
  en: ENGLISH_WORDS,
  es: { page: 'Página {n}', of: '{n} de {total}', pageOf: 'Página {n} de {total}' },
};

export const stampWords = (locale: string): StampWords => STAMP_WORDS[locale] ?? ENGLISH_WORDS;

export const DEFAULT_NUMBER_OPTIONS: NumberOptions = {
  position: 'bottom-center',
  style: 'plain',
  size: 'medium',
  start: 1,
  skipFirst: false,
};

export const POSITIONS: readonly NumberPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

/** Text height in points for each size. */
export const FONT_SIZES: Record<NumberSize, number> = { small: 9, medium: 11, large: 14 };

export const MAX_START = 9999;

/** Keep a typed start number sensible: a whole number from 0 to 9999. */
export function clampStart(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_START, Math.max(0, Math.round(n)));
}

const ROMAN: readonly [number, string][] = [
  [1000, 'm'],
  [900, 'cm'],
  [500, 'd'],
  [400, 'cd'],
  [100, 'c'],
  [90, 'xc'],
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
];

/** 4 -> "iv". Zero and below have no roman form, so they stay as digits. */
export function toRoman(n: number): string {
  if (n < 1) return String(n);
  let left = Math.floor(n);
  let out = '';
  for (const [value, mark] of ROMAN) {
    while (left >= value) {
      out += mark;
      left -= value;
    }
  }
  return out;
}

/**
 * The label for each page (0-based index), or null for a page left blank.
 * With the cover skipped, the second page shows the start number and the
 * total in "1 of 9" counts only numbered pages.
 */
export function pageLabels(count: number, options: NumberOptions): (string | null)[] {
  const start = clampStart(options.start);
  const skip = options.skipFirst && count > 1 ? 1 : 0;
  const last = start + count - skip - 1;
  const words = options.words ?? ENGLISH_WORDS;
  const say = (text: string, n: number) =>
    text.replace('{n}', String(n)).replace('{total}', String(last));
  return Array.from({ length: count }, (_, i) => {
    if (i < skip) return null;
    const n = start + i - skip;
    switch (options.style) {
      case 'page':
        return say(words.page, n);
      case 'of':
        return say(words.of, n);
      case 'page-of':
        return say(words.pageOf, n);
      case 'roman':
        return toRoman(n);
      default:
        return String(n);
    }
  });
}

/** Space between the number and the page edge, in points. Smaller on tiny pages. */
export function edgeGap(width: number, height: number): number {
  return Math.max(10, Math.min(36, Math.min(width, height) * 0.06));
}

/** A label's place on the page, as returned by placeLabel. */
export interface Placed {
  /** Where the text starts on its baseline, from the shown page's bottom left. */
  x: number;
  y: number;
}

/**
 * Where a label of `textWidth` goes on a page shown `width` x `height`
 * points, measured from the bottom left of the page as the reader sees it.
 */
export function placeLabel(
  position: NumberPosition,
  width: number,
  height: number,
  textWidth: number,
  fontSize: number,
): Placed {
  const gap = edgeGap(width, height);
  const [row, col] = position.split('-') as ['top' | 'bottom', 'left' | 'center' | 'right'];
  const x =
    col === 'left' ? gap : col === 'right' ? width - gap - textWidth : (width - textWidth) / 2;
  // Cap height of Helvetica is about 0.72 of the size.
  const y = row === 'bottom' ? gap : height - gap - fontSize * 0.72;
  return { x, y };
}

/**
 * Turn a point on the shown page into the page's own coordinates, for a page
 * whose crop box starts at (cx, cy), is cw x ch points, and is turned
 * `rotation` degrees clockwise for display. The text must be drawn rotated
 * by the same angle so it reads level.
 */
export function toPageSpace(
  vx: number,
  vy: number,
  box: { x: number; y: number; width: number; height: number },
  rotation: number,
): { x: number; y: number } {
  const r = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const { x: cx, y: cy, width: cw, height: ch } = box;
  switch (r) {
    case 90:
      return { x: cx + cw - vy, y: cy + vx };
    case 180:
      return { x: cx + cw - vx, y: cy + ch - vy };
    case 270:
      return { x: cx + vy, y: cy + ch - vx };
    default:
      return { x: cx + vx, y: cy + vy };
  }
}

/** "report.pdf" -> "report-numbered.pdf". */
export const numberedName = (name: string) =>
  `${name.replace(/\.pdf$/i, '').trim() || 'document'}-numbered.pdf`;
