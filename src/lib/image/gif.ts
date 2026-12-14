/** Most photos one GIF takes. More than this makes a file too big to share. */
export const MAX_FRAMES = 60;

/** How many times the GIF plays: forever, three times or once. */
export type GifLoop = 'forever' | 'three' | 'once';
/** Whole photo on a background, or cropped to fill the frame. */
export type GifFit = 'fit' | 'fill';
/** The GIF's long side, from the size buttons. */
export type GifSizeId = 'small' | 'medium' | 'large';

/** Every choice on the Make GIF page, as the preview and the saved GIF both read it. */
export interface GifLook {
  /** How long each frame shows, in milliseconds. */
  delay: number;
  loop: GifLoop;
  /** Play forward, then back again, so the end runs into the start. */
  bounce: boolean;
  /** Show the last frame a little longer before it starts over. */
  holdLast: boolean;
  size: GifSizeId;
  /** Whole photo on a background, or crop the photo to fill the frame. */
  fit: GifFit;
  /** Background behind photos that do not fill the frame, as #rrggbb. */
  ground: string;
  /** Spread the rounding of colours as fine grain, so skies do not band. */
  smooth: boolean;
}

/** Long side of the GIF for each size. */
export const GIF_SIZES: Record<GifSizeId, number> = { small: 320, medium: 480, large: 720 };

/** Shortest and longest frame. Browsers slow anything under 20 ms right down. */
export const MIN_DELAY = 50;
export const MAX_DELAY = 2000;
/** How many frames long the last frame shows with `holdLast`. */
export const HOLD = 3;

/** NETSCAPE loop count: 0 plays forever, -1 writes none (plays once), 2 plays three times. */
export function repeatFor(loop: GifLoop) {
  return loop === 'forever' ? 0 : loop === 'three' ? 2 : -1;
}

/** Which photo each frame shows. Bounce goes back without showing either end twice. */
export function frameOrder(count: number, bounce: boolean): number[] {
  const forward = Array.from({ length: Math.max(0, count) }, (_, i) => i);
  if (!bounce || count < 3) return forward;
  return [...forward, ...forward.slice(1, -1).reverse()];
}

/** How long each frame in `order` shows, in ms, rounded to the 10 ms steps a GIF can hold. */
export function frameDelays(order: readonly number[], delay: number, holdLast: boolean): number[] {
  const d = Math.round(Math.min(MAX_DELAY, Math.max(MIN_DELAY, delay)) / 10) * 10;
  const last = Math.max(-1, ...order);
  return order.map((photo, i) =>
    // In bounce mode the far end is the turn, held once on the way there.
    holdLast && photo === last && order.indexOf(last) === i ? d * HOLD : d,
  );
}

/** Size of the GIF: the first photo's shape (kept between 1:2 and 2:1), even numbers. */
export function gifSize(aspect: number, longSide: number) {
  const a = Number.isFinite(aspect) && aspect > 0 ? Math.min(2, Math.max(0.5, aspect)) : 1;
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return a >= 1
    ? { width: even(longSide), height: even(longSide / a) }
    : { width: even(longSide * a), height: even(longSide) };
}

/** A rectangle in the GIF frame's pixels. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a photo goes in a w x h frame: whole and centred, or cropped to fill it. */
export function placePhoto(pw: number, ph: number, w: number, h: number, fit: GifFit): Rect {
  const scale = fit === 'fill' ? Math.max(w / pw, h / ph) : Math.min(w / pw, h / ph);
  const width = pw * scale;
  const height = ph * scale;
  return { x: (w - width) / 2, y: (h - height) / 2, width, height };
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Draw one frame. Used by both the live preview and the worker. */
export function paintFrame(
  ctx: Ctx2D,
  photo: CanvasImageSource & { width: number; height: number },
  w: number,
  h: number,
  look: Pick<GifLook, 'fit' | 'ground'>,
) {
  ctx.fillStyle = look.ground;
  ctx.fillRect(0, 0, w, h);
  const r = placePhoto(photo.width, photo.height, w, h, look.fit);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, r.x, r.y, r.width, r.height);
}

/** Total play time of one pass, in ms. */
export const playTime = (delays: readonly number[]) => delays.reduce((a, b) => a + b, 0);

/** "0.25 s", "1 s", "1.5 s"; "0,25 s" for a language that writes a decimal comma. */
export function secondsText(ms: number, locale = 'en') {
  return `${parseFloat((ms / 1000).toFixed(2)).toLocaleString(locale)} s`;
}

/**
 * Frames per second, rounded the way people say it (4, 2.5, 17), or null when
 * frames are slower than one a second and read better as "1 frame every 2 s".
 */
export function framesPerSecond(ms: number): number | null {
  const fps = 1000 / ms;
  if (fps < 1) return null;
  return fps >= 10 ? Math.round(fps) : Math.round(fps * 10) / 10;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Named after the first photo, or the day when there is no good name. */
export function gifName(first: string | undefined, day: Date) {
  const base = (first ?? '')
    .replace(/\.[^.]+$/, '')
    .replace(/[-_ ]*\d+$/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 40);
  if (base && !/^(img|dsc|image|photo|pxl|screenshot)$/.test(base)) return `${base}.gif`;
  return `animation-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.gif`;
}

/**
 * Map RGBA pixels onto a palette, pushing each pixel's rounding error on to its
 * neighbours (Floyd-Steinberg) so smooth gradients come out as fine grain
 * instead of bands. `palette` is a list of [r, g, b].
 */
export function ditherToPalette(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  palette: readonly (readonly number[])[],
): Uint8Array {
  const out = new Uint8Array(width * height);
  // Error carried to this row and the next, three channels per pixel.
  let row = new Float32Array((width + 2) * 3);
  let next = new Float32Array((width + 2) * 3);
  // Nearest colour for each 5-6-5 bucket, worked out once.
  const cache = new Int16Array(65536).fill(-1);
  const nearest = (r: number, g: number, b: number) => {
    const key = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
    const hit = cache[key] ?? -1;
    if (hit >= 0) return hit;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const c = palette[i] as readonly number[];
      const dr = r - (c[0] ?? 0);
      const dg = g - (c[1] ?? 0);
      const db = b - (c[2] ?? 0);
      const d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    cache[key] = best;
    return best;
  };
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0; y < height; y++) {
    next.fill(0);
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      const e = (x + 1) * 3;
      const r = clamp((rgba[p] ?? 0) + (row[e] ?? 0));
      const g = clamp((rgba[p + 1] ?? 0) + (row[e + 1] ?? 0));
      const b = clamp((rgba[p + 2] ?? 0) + (row[e + 2] ?? 0));
      const i = nearest(r | 0, g | 0, b | 0);
      out[y * width + x] = i;
      const c = palette[i] as readonly number[];
      const err = [r - (c[0] ?? 0), g - (c[1] ?? 0), b - (c[2] ?? 0)];
      for (let k = 0; k < 3; k++) {
        const v = err[k] ?? 0;
        row[e + 3 + k] = (row[e + 3 + k] ?? 0) + (v * 7) / 16;
        next[e - 3 + k] = (next[e - 3 + k] ?? 0) + (v * 3) / 16;
        next[e + k] = (next[e + k] ?? 0) + (v * 5) / 16;
        next[e + 3 + k] = (next[e + 3 + k] ?? 0) + v / 16;
      }
    }
    [row, next] = [next, row];
  }
  return out;
}
