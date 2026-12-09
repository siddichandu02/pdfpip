// Watermark options and placement maths for photos. Shared by the live
// preview and the worker, so what you see is what gets saved.

/** A watermark of words, or the user's logo. */
export type PhotoMarkKind = 'text' | 'logo';
/** One mark in a chosen spot, or marks tiled across the whole photo. */
export type PhotoMarkLayout = 'one' | 'tiled';
/** The typefaces the words can be set in. */
export type PhotoMarkFont = 'bold' | 'clean' | 'hand';
/** What helps the mark stand out: nothing, a soft shadow or an outline. */
export type PhotoMarkEdge = 'none' | 'shadow' | 'outline';
/** A CSS colour, or "auto" for white on dark photos and ink on light ones. */
export type PhotoMarkInk = string;

/** Each layout keeps its own angle, strength and size. */
export interface PhotoMarkLook {
  /** Degrees counter-clockwise, -90 to 90. */
  angle: number;
  /** 0.05 to 1. */
  opacity: number;
  /** Width of one mark as a share of the photo's width, 0.05 to 1. */
  scale: number;
}

/** Every choice on the Watermark photos page, as the preview and the worker both read it. */
export interface PhotoMark {
  kind: PhotoMarkKind;
  text: string;
  font: PhotoMarkFont;
  ink: PhotoMarkInk;
  edge: PhotoMarkEdge;
  layout: PhotoMarkLayout;
  /** Where a single mark sits: 0 is the left or top margin, 1 the right or bottom one. */
  spot: Spot;
  looks: Record<PhotoMarkLayout, PhotoMarkLook>;
}

/** Where a single mark sits, as shares across and down between the margins. */
export interface Spot {
  x: number;
  y: number;
}

export const LIGHT_INK = '#ffffff';
export const DARK_INK = '#16142b';
export const MAX_MARK_TEXT = 60;

export const defaultPhotoMark = (year: number): PhotoMark => ({
  kind: 'text',
  text: `© ${year}`,
  font: 'bold',
  ink: 'auto',
  edge: 'shadow',
  layout: 'one',
  spot: { x: 1, y: 1 },
  looks: {
    one: { angle: 0, opacity: 0.9, scale: 0.25 },
    tiled: { angle: 30, opacity: 0.35, scale: 0.2 },
  },
});

export const photoMarkReady = (mark: PhotoMark, hasLogo: boolean) =>
  mark.kind === 'logo' ? hasLogo : mark.text.trim().length > 0;

/** A width and height, in pixels. */
export interface Box {
  width: number;
  height: number;
}

/** Width and height of the upright box around a turned one. */
export function boundsOf(box: Box, angle: number): Box {
  const t = (angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(t));
  const s = Math.abs(Math.sin(t));
  return { width: box.width * c + box.height * s, height: box.width * s + box.height * c };
}

/** Space kept between a single mark and the photo's edges. */
export const marginOf = (w: number, h: number) => Math.min(w, h) * 0.03;

/**
 * Size of one mark before turning on a photo `w` x `h`. A single mark never
 * pokes over the margin, however tall or tilted it is.
 */
export function markBox(mark: PhotoMark, w: number, h: number, aspect: number): Box {
  const look = mark.looks[mark.layout];
  const width = Math.max(1, w * look.scale);
  const box = { width, height: width / aspect };
  if (mark.layout === 'tiled') return box;
  const b = boundsOf(box, look.angle);
  const m = marginOf(w, h) * 2;
  const k = Math.min(1, (w - m) / b.width, (h - m) / b.height);
  return { width: box.width * k, height: box.height * k };
}

const MAX_TILES = 400;

/** Middles of every mark on a photo `w` x `h`, measured from its top left. */
export function markSpots(mark: PhotoMark, w: number, h: number, aspect: number): Spot[] {
  const look = mark.looks[mark.layout];
  const b = boundsOf(markBox(mark, w, h, aspect), look.angle);
  if (mark.layout === 'one') {
    const m = marginOf(w, h);
    const at = (size: number, span: number, share: number) =>
      m + span / 2 + Math.max(0, size - 2 * m - span) * share;
    return [{ x: at(w, b.width, mark.spot.x), y: at(h, b.height, mark.spot.y) }];
  }
  const gap = Math.min(w, h) * 0.07;
  let stepX = b.width + gap;
  let stepY = b.height + gap;
  // Tiny marks: spread them out rather than draw thousands.
  const guess = (w / stepX + 2) * (h / stepY + 2);
  if (guess > MAX_TILES) {
    const k = Math.sqrt(guess / MAX_TILES);
    stepX *= k;
    stepY *= k;
  }
  const out: Spot[] = [];
  const rows = Math.ceil(h / stepY / 2) + 1;
  const cols = Math.ceil(w / stepX / 2) + 1;
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const x = w / 2 + c * stepX + (r % 2 === 0 ? 0 : stepX / 2);
      const y = h / 2 + r * stepY;
      if (x + b.width / 2 < 0 || x - b.width / 2 > w) continue;
      if (y + b.height / 2 < 0 || y - b.height / 2 > h) continue;
      out.push({ x, y });
    }
  }
  return out;
}

/** A dragged mark sticks to the margins and the middle when it comes this close. */
const SNAP = 0.025;

/** The spot that puts a single mark's middle at (cx, cy), or as near as it fits. */
export function spotAt(
  mark: PhotoMark,
  w: number,
  h: number,
  aspect: number,
  cx: number,
  cy: number,
): Spot {
  const b = boundsOf(markBox(mark, w, h, aspect), mark.looks.one.angle);
  const m = marginOf(w, h);
  const share = (size: number, span: number, c: number, was: number) => {
    const free = size - 2 * m - span;
    // No room to move in this direction: keep what was asked for.
    if (free < 1) return was;
    const s = Math.min(1, Math.max(0, (c - m - span / 2) / free));
    return [0, 0.5, 1].find((v) => Math.abs(v - s) <= SNAP) ?? s;
  };
  return { x: share(w, b.width, cx, mark.spot.x), y: share(h, b.height, cy, mark.spot.y) };
}

/** True when pixels (RGBA) are light enough that ink reads better than white. */
export function isLight(rgba: ArrayLike<number>): boolean {
  let sum = 0;
  let n = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = (rgba[i + 3] ?? 0) / 255;
    const luma = 0.299 * (rgba[i] ?? 0) + 0.587 * (rgba[i + 1] ?? 0) + 0.114 * (rgba[i + 2] ?? 0);
    // See-through parts usually end up on white.
    sum += luma * a + 255 * (1 - a);
    n += 1;
  }
  return n > 0 && sum / n > 145;
}

/** Relative lightness of a #rrggbb colour, 0 to 255. */
export function lumaOf(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}

/**
 * Make a logo's plain white background see-through, with a soft ramp so
 * edges stay smooth. Changes `rgba` in place.
 */
export function dropWhite(rgba: Uint8ClampedArray): void {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const low = Math.min(rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0);
    if (low <= 215) continue;
    const keep = Math.max(0, (248 - low) / (248 - 215));
    rgba[i + 3] = Math.round((rgba[i + 3] ?? 0) * Math.min(1, keep));
  }
}

/** True when all four corners are solid and nearly white. */
export function hasWhiteCorners(rgba: ArrayLike<number>, w: number, h: number): boolean {
  return [0, w - 1, (h - 1) * w, h * w - 1].every((p) =>
    [0, 1, 2, 3].every((c) => (rgba[p * 4 + c] ?? 0) >= 244),
  );
}

type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The mark drawn flat, ready to be placed: one picture, or one per background. */
export interface MarkArt<T> {
  /** For every photo, or for dark photos when there is a `dark` one too. */
  light: T;
  /** Ink version for light photos. Only with "auto". */
  dark: T | null;
}

/** Size the photo is shrunk to when looking how bright it is under the mark. */
export const SAMPLE = 24;

/**
 * Draw the mark on a photo that is already on `ctx`. `sample` is a small
 * scratch canvas used to see how bright the photo is under the mark.
 */
export function paintMark<T extends CanvasImageSource & Box>(
  ctx: AnyCtx,
  w: number,
  h: number,
  mark: PhotoMark,
  art: MarkArt<T>,
  sample: () => AnyCtx | null,
): number {
  const aspect = art.light.width / Math.max(1, art.light.height);
  const look = mark.looks[mark.layout];
  const box = markBox(mark, w, h, aspect);
  const spots = markSpots(mark, w, h, aspect);

  let picture = art.light;
  const probe = art.dark ? sample() : null;
  if (art.dark && probe) {
    const b = boundsOf(box, look.angle);
    const at = mark.layout === 'one' ? spots[0] : undefined;
    probe.imageSmoothingQuality = 'high';
    if (at) {
      const sw = Math.min(w, b.width);
      const sh = Math.min(h, b.height);
      probe.drawImage(ctx.canvas, at.x - sw / 2, at.y - sh / 2, sw, sh, 0, 0, SAMPLE, SAMPLE);
    } else {
      probe.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, SAMPLE, SAMPLE);
    }
    if (isLight(probe.getImageData(0, 0, SAMPLE, SAMPLE).data)) picture = art.dark;
  }

  ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = look.opacity;
  for (const s of spots) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((-look.angle * Math.PI) / 180);
    ctx.drawImage(picture, -box.width / 2, -box.height / 2, box.width, box.height);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return spots.length;
}

const EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/** "beach.HEIC" saved as JPG -> "beach-watermarked.jpg". */
export function markedPhotoName(name: string, type: string): string {
  const base = name.replace(/\.[^./\\]+$/, '').trim() || 'photo';
  return `${base}-watermarked${EXT[type] ?? '.png'}`;
}
