// Watermark options and placement maths. No pdf-lib here so the page UI can
// share it for the live preview without loading the PDF library.

/** What the watermark is: words typed by the user, or a picture they picked. */
export type MarkKind = 'text' | 'image';

/** One mark in the middle of each page, or a grid of smaller ones over the whole page. */
export type MarkLayout = 'center' | 'tiled';

/** The colours a text mark can be; `markCss` and MARK_COLORS turn them into real colours. */
export type MarkColor = 'ink' | 'red' | 'blue' | 'green' | 'grey';

/** Everything the user sets for a watermark, shared by the live preview and the worker. */
export interface MarkOptions {
  kind: MarkKind;
  /** The words for a text mark; ignored for a picture. */
  text: string;
  /** Colour of a text mark. */
  color: MarkColor;
  /** 0.05 (barely there) to 1 (solid). */
  opacity: number;
  /** Degrees counter-clockwise, -90 to 90. 45 runs bottom left to top right. */
  angle: number;
  /** Width of one mark as a share of the page width, 0.1 to 1. */
  scale: number;
  /** Centred or tiled; see MarkLayout. */
  layout: MarkLayout;
}

export const DEFAULT_MARK_OPTIONS: MarkOptions = {
  kind: 'text',
  text: 'CONFIDENTIAL',
  color: 'red',
  opacity: 0.25,
  angle: 45,
  scale: 0.7,
  layout: 'center',
};

/** Colours as 0-1 RGB, shared by the preview (as CSS) and the PDF. */
export const MARK_COLORS: Record<MarkColor, readonly [number, number, number]> = {
  ink: [0.16, 0.15, 0.22],
  red: [0.84, 0.16, 0.22],
  blue: [0.13, 0.35, 0.8],
  green: [0.1, 0.55, 0.33],
  grey: [0.5, 0.5, 0.55],
};

export const markCss = (color: MarkColor) => {
  const [r, g, b] = MARK_COLORS[color];
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;
};

export const MIN_OPACITY = 0.05;
export const MIN_SCALE = 0.1;
export const MAX_TEXT = 60;

const clamp = (n: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

/** Keep options in range, whatever the inputs sent. */
export function cleanMarkOptions(o: MarkOptions): MarkOptions {
  return {
    ...o,
    text: o.text.replace(/\s+/g, ' ').slice(0, MAX_TEXT),
    opacity: clamp(o.opacity, MIN_OPACITY, 1, DEFAULT_MARK_OPTIONS.opacity),
    angle: Math.round(clamp(o.angle, -90, 90, DEFAULT_MARK_OPTIONS.angle)),
    scale: clamp(o.scale, MIN_SCALE, 1, DEFAULT_MARK_OPTIONS.scale),
  };
}

// The built-in PDF fonts can only write Windows-1252 characters. These are
// the ones above Latin-1 that the code page adds.
const CP1252_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

/** Characters in `text` the PDF's built-in font can't draw, each once. */
export function unsupportedChars(text: string): string[] {
  const bad = new Set<string>();
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    const ok = (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || CP1252_EXTRA.includes(ch);
    if (!ok) bad.add(ch);
  }
  return [...bad];
}

/** True when the options would put something on the page. */
export function markReady(o: MarkOptions, hasImage: boolean): boolean {
  if (o.kind === 'image') return hasImage;
  return o.text.trim().length > 0 && unsupportedChars(o.text).length === 0;
}

/** The size of one mark before it is turned. */
export interface MarkBox {
  /** Size of one mark before it is turned, in points. */
  width: number;
  height: number;
}

/**
 * How big one mark is on a page `pageWidth` points wide. A text mark is
 * `textWidth` points wide per point of font size; an image keeps its shape.
 * Returns the font size too for text.
 */
export function markSize(
  o: MarkOptions,
  pageWidth: number,
  shape: { textWidth?: number; aspect?: number },
): MarkBox & { fontSize: number } {
  const width = pageWidth * o.scale;
  if (o.kind === 'text') {
    const per = Math.max(shape.textWidth ?? 1, 0.01);
    const fontSize = width / per;
    // Cap height of Helvetica Bold is about 0.72 of the size.
    return { width, height: fontSize * 0.72, fontSize };
  }
  const aspect = shape.aspect && shape.aspect > 0 ? shape.aspect : 1;
  return { width, height: width / aspect, fontSize: 0 };
}

/** Where one mark goes on a page, as both its drawing origin and its middle. */
export interface Placement {
  /** Bottom-left corner of the mark (its origin before turning), shown-page coords. */
  x: number;
  y: number;
  /** Middle of the mark, shown-page coords. */
  cx: number;
  cy: number;
}

/** Bottom-left origin for a mark of `box` turned `angle` degrees around its middle at (cx, cy). */
export function originFor(cx: number, cy: number, box: MarkBox, angle: number): Placement {
  const t = (angle * Math.PI) / 180;
  const hw = box.width / 2;
  const hh = box.height / 2;
  const dx = hw * Math.cos(t) - hh * Math.sin(t);
  const dy = hw * Math.sin(t) + hh * Math.cos(t);
  return { x: cx - dx, y: cy - dy, cx, cy };
}

/** Width and height of the upright box around a turned mark. */
export function turnedBounds(box: MarkBox, angle: number) {
  const t = (angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(t));
  const s = Math.abs(Math.sin(t));
  return { width: box.width * c + box.height * s, height: box.width * s + box.height * c };
}

/** Tiles never get closer than this (points), and the grid has a sensible cap. */
const TILE_GAP = 24;
const MAX_TILES = 400;

/**
 * Where marks go on a page shown `width` x `height` points: one in the
 * middle, or a brick pattern that covers the page edge to edge. Marks that
 * hang over the edge are cut off by the page, like real wallpaper.
 */
export function markPlacements(
  o: MarkOptions,
  width: number,
  height: number,
  box: MarkBox,
): Placement[] {
  if (o.layout === 'center') return [originFor(width / 2, height / 2, box, o.angle)];
  const b = turnedBounds(box, o.angle);
  const gap = Math.max(TILE_GAP, Math.min(width, height) * 0.06);
  let stepX = b.width + gap;
  let stepY = b.height + gap;
  // Very small marks on a big page: spread them out rather than draw thousands.
  const guess = (width / stepX + 2) * (height / stepY + 2);
  if (guess > MAX_TILES) {
    const k = Math.sqrt(guess / MAX_TILES);
    stepX *= k;
    stepY *= k;
  }
  const out: Placement[] = [];
  const rows = Math.ceil(height / stepY / 2) + 1;
  const cols = Math.ceil(width / stepX / 2) + 1;
  for (let r = -rows; r <= rows; r++) {
    const shift = r % 2 === 0 ? 0 : stepX / 2;
    for (let c = -cols; c <= cols; c++) {
      const cx = width / 2 + c * stepX + shift;
      const cy = height / 2 + r * stepY;
      // Keep only marks whose turned box touches the page.
      if (cx + b.width / 2 < 0 || cx - b.width / 2 > width) continue;
      if (cy + b.height / 2 < 0 || cy - b.height / 2 > height) continue;
      out.push(originFor(cx, cy, box, o.angle));
    }
  }
  return out;
}

/** "report.pdf" -> "report-watermarked.pdf". */
export const watermarkedName = (name: string) =>
  `${name.replace(/\.pdf$/i, '').trim() || 'document'}-watermarked.pdf`;
