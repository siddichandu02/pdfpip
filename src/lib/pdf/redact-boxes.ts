// Boxes drawn over a page to black it out. No pdf-lib in here, so the page
// and the worker can both use it cheaply.

/** Shares of the shown page, 0 to 1, from its top left corner. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A black box the user drew or a search found, as shares of its page. */
export interface RedactBox extends Rect {
  id: string;
  /** 1-based. */
  page: number;
}

/** Smallest side a box can have, as a share of the page. */
export const MIN_SIDE = 0.006;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** Keep a box on the page and at least big enough to see. */
export function fitRect({ x, y, w, h }: Rect): Rect {
  const width = clamp(w, MIN_SIDE, 1);
  const height = clamp(h, MIN_SIDE, 1);
  return { x: clamp(x, 0, 1 - width), y: clamp(y, 0, 1 - height), w: width, h: height };
}

/** The box between two corners, cut off at the page edge. */
export function rectBetween(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  const x0 = clamp(Math.min(a.x, b.x), 0, 1);
  const y0 = clamp(Math.min(a.y, b.y), 0, 1);
  return {
    x: x0,
    y: y0,
    w: clamp(Math.max(a.x, b.x), 0, 1) - x0,
    h: clamp(Math.max(a.y, b.y), 0, 1) - y0,
  };
}

/** A drag this small was a click, not a box. */
export const isTiny = (r: Rect) => r.w < MIN_SIDE || r.h < MIN_SIDE;

/** Pages that carry at least one box, in order. */
export const markedPages = (boxes: readonly RedactBox[]) =>
  [...new Set(boxes.map((b) => b.page))].sort((a, b) => a - b);

/** True when `outer` already hides all of `inner`. */
export const covers = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x + 1e-6 &&
  outer.y <= inner.y + 1e-6 &&
  outer.x + outer.w >= inner.x + inner.w - 1e-6 &&
  outer.y + outer.h >= inner.y + inner.h - 1e-6;

/** Both lists together, without new boxes that one on the same page already hides. */
export function addBoxes(boxes: readonly RedactBox[], more: readonly RedactBox[]): RedactBox[] {
  const all = [...boxes];
  for (const b of more) if (!all.some((o) => o.page === b.page && covers(o, b))) all.push(b);
  return all;
}

/**
 * A box in whole pixels of the drawn page. Rounded outwards, with a pixel to
 * spare, so no half-covered edge of a letter stays behind.
 */
export function pixelRect(r: Rect, width: number, height: number): Rect {
  const x = Math.max(0, Math.floor(r.x * width) - 1);
  const y = Math.max(0, Math.floor(r.y * height) - 1);
  return {
    x,
    y,
    w: Math.min(width, Math.ceil((r.x + r.w) * width) + 1) - x,
    h: Math.min(height, Math.ceil((r.y + r.h) * height) + 1) - y,
  };
}

/** "lease.pdf" -> "lease-redacted.pdf". */
export const redactName = (name: string) =>
  `${name.replace(/\.pdf$/i, '').trim() || 'document'}-redacted.pdf`;
