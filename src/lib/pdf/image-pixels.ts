// Turning the raw samples of a PDF image into plain RGBA pixels. No pdf-lib
// in here: the caller hands over the decoded bytes and a description of the
// colours, so this stays small and easy to test.

/** How the samples of one image are coloured. */
export type PixelColors =
  | { kind: 'gray' }
  | { kind: 'rgb' }
  | { kind: 'cmyk' }
  /** Each sample is an index into `palette`, which holds `base` colours. */
  | { kind: 'indexed'; base: 'gray' | 'rgb' | 'cmyk'; hival: number; palette: Uint8Array }
  /** A stencil: 1-bit samples, painted ones are drawn in black, the rest is see-through. */
  | { kind: 'mask' };

/** The raw sample layout of an image stream: size, bit depth, colours and /Decode flip. */
export interface PixelSource {
  width: number;
  height: number;
  bitsPerComponent: number;
  colors: PixelColors;
  /** True when the /Decode array flips the samples ([1 0] for gray and masks). */
  inverted?: boolean;
}

export const channelsOf = (colors: PixelColors): number =>
  colors.kind === 'rgb' ? 3 : colors.kind === 'cmyk' ? 4 : 1;

const baseChannels = (base: 'gray' | 'rgb' | 'cmyk') =>
  base === 'rgb' ? 3 : base === 'cmyk' ? 4 : 1;

/** Bytes in one row of samples, as stored (rows start on a byte boundary). */
export const rowBytes = (width: number, channels: number, bits: number) =>
  Math.ceil((width * channels * bits) / 8);

export class PixelError extends Error {}

/**
 * Undo a PNG predictor (/Predictor 10-15 in DecodeParms). Every row starts with
 * a filter byte, as in a PNG file. Rows that are cut short are padded with 0.
 */
export function unpredictPng(
  data: Uint8Array,
  columns: number,
  colors: number,
  bits: number,
): Uint8Array {
  const row = rowBytes(columns, colors, bits);
  const bpp = Math.max(1, Math.ceil((colors * bits) / 8));
  const rows = Math.floor(data.length / (row + 1));
  const out = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) {
    const filter = data[y * (row + 1)] ?? 0;
    const src = y * (row + 1) + 1;
    const at = y * row;
    for (let x = 0; x < row; x++) {
      const raw = data[src + x] ?? 0;
      const left = x >= bpp ? (out[at + x - bpp] ?? 0) : 0;
      const up = y > 0 ? (out[at - row + x] ?? 0) : 0;
      const upLeft = y > 0 && x >= bpp ? (out[at - row + x - bpp] ?? 0) : 0;
      let value: number;
      switch (filter) {
        case 1:
          value = raw + left;
          break;
        case 2:
          value = raw + up;
          break;
        case 3:
          value = raw + ((left + up) >> 1);
          break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          value = raw + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
          break;
        }
        default:
          value = raw;
      }
      out[at + x] = value & 255;
    }
  }
  return out;
}

/** Undo a TIFF predictor (/Predictor 2) for 8-bit samples: each sample adds the one to its left. */
export function unpredictTiff(data: Uint8Array, columns: number, colors: number): Uint8Array {
  const out = Uint8Array.from(data);
  const row = columns * colors;
  for (let at = 0; at + row <= out.length; at += row) {
    for (let x = colors; x < row; x++)
      out[at + x] = ((out[at + x] ?? 0) + (out[at + x - colors] ?? 0)) & 255;
  }
  return out;
}

/** Read sample `i` of a row as a 0-255 value, whatever its bit depth. */
function sampleReader(bits: number): (data: Uint8Array, rowStart: number, i: number) => number {
  if (bits === 8) return (d, r, i) => d[r + i] ?? 0;
  if (bits === 16) return (d, r, i) => d[r + i * 2] ?? 0;
  const max = (1 << bits) - 1;
  return (d, r, i) => {
    const bit = i * bits;
    const byte = d[r + (bit >> 3)] ?? 0;
    const value = (byte >> (8 - bits - (bit & 7))) & max;
    return Math.round((value * 255) / max);
  };
}

/** Raw index (not scaled to 0-255) for indexed images. */
function indexReader(bits: number): (data: Uint8Array, rowStart: number, i: number) => number {
  if (bits === 8) return (d, r, i) => d[r + i] ?? 0;
  const max = (1 << bits) - 1;
  return (d, r, i) => {
    const bit = i * bits;
    const byte = d[r + (bit >> 3)] ?? 0;
    return (byte >> (8 - bits - (bit & 7))) & max;
  };
}

/** A plain CMYK to RGB guess. Real printing profiles are not used. */
function cmykToRgb(c: number, m: number, y: number, k: number): [number, number, number] {
  const kk = 1 - k / 255;
  return [
    Math.round(255 * (1 - c / 255) * kk),
    Math.round(255 * (1 - m / 255) * kk),
    Math.round(255 * (1 - y / 255) * kk),
  ];
}

/** Turn decoded samples into RGBA (4 bytes per pixel, fully opaque unless it is a mask). */
export function toRgba(data: Uint8Array, source: PixelSource): Uint8ClampedArray {
  const { width, height, bitsPerComponent: bits, colors } = source;
  if (![1, 2, 4, 8, 16].includes(bits)) throw new PixelError(`bits ${bits}`);
  if (width < 1 || height < 1) throw new PixelError('empty image');
  const channels = channelsOf(colors);
  const row = rowBytes(width, channels, bits);
  if (data.length < row * height) throw new PixelError('image data is cut short');
  const out = new Uint8ClampedArray(width * height * 4);
  const read = sampleReader(bits);
  const flip = source.inverted === true;

  if (colors.kind === 'indexed') {
    const pick = indexReader(bits);
    const per = baseChannels(colors.base);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = Math.min(pick(data, y * row, x), colors.hival);
        const p = colors.palette;
        const o = index * per;
        const px = (y * width + x) * 4;
        let rgb: [number, number, number];
        if (colors.base === 'rgb') rgb = [p[o] ?? 0, p[o + 1] ?? 0, p[o + 2] ?? 0];
        else if (colors.base === 'cmyk')
          rgb = cmykToRgb(p[o] ?? 0, p[o + 1] ?? 0, p[o + 2] ?? 0, p[o + 3] ?? 0);
        else rgb = [p[o] ?? 0, p[o] ?? 0, p[o] ?? 0];
        out[px] = rgb[0];
        out[px + 1] = rgb[1];
        out[px + 2] = rgb[2];
        out[px + 3] = 255;
      }
    }
    return out;
  }

  for (let y = 0; y < height; y++) {
    const r = y * row;
    for (let x = 0; x < width; x++) {
      const px = (y * width + x) * 4;
      const s = x * channels;
      if (colors.kind === 'mask') {
        // A stencil paints where the sample is 0, unless /Decode [1 0] flips it.
        const painted = (read(data, r, x) === 0) !== flip;
        out[px + 3] = painted ? 255 : 0;
      } else if (colors.kind === 'gray') {
        const v = read(data, r, x);
        const g = flip ? 255 - v : v;
        out[px] = g;
        out[px + 1] = g;
        out[px + 2] = g;
        out[px + 3] = 255;
      } else if (colors.kind === 'rgb') {
        out[px] = read(data, r, s);
        out[px + 1] = read(data, r, s + 1);
        out[px + 2] = read(data, r, s + 2);
        out[px + 3] = 255;
      } else {
        const rgb = cmykToRgb(
          read(data, r, s),
          read(data, r, s + 1),
          read(data, r, s + 2),
          read(data, r, s + 3),
        );
        out[px] = rgb[0];
        out[px + 1] = rgb[1];
        out[px + 2] = rgb[2];
        out[px + 3] = 255;
      }
    }
  }
  return out;
}

/**
 * Put a soft mask (an 8-bit gray image) into the alpha of `rgba`. A mask of
 * another size is stretched to fit, picking the nearest mask pixel.
 */
export function applySoftMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8ClampedArray,
  maskWidth: number,
  maskHeight: number,
): void {
  for (let y = 0; y < height; y++) {
    const my = Math.min(maskHeight - 1, Math.floor((y * maskHeight) / height));
    for (let x = 0; x < width; x++) {
      const mx = Math.min(maskWidth - 1, Math.floor((x * maskWidth) / width));
      // The mask was turned into gray RGBA, so its red channel is the gray value.
      rgba[(y * width + x) * 4 + 3] = mask[(my * maskWidth + mx) * 4] ?? 255;
    }
  }
}

/** True when every pixel is fully opaque, so the PNG can skip the alpha channel. */
export function isOpaque(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) return false;
  return true;
}

/**
 * A smaller copy (nearest pixel) whose longer side is at most `maxEdge`.
 * Returns the same pixels when the image is already small enough.
 */
export function shrinkRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  maxEdge: number,
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  if (scale >= 1) return { rgba, width, height };
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(height - 1, Math.floor((y * height) / h));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(width - 1, Math.floor((x * width) / w));
      const from = (sy * width + sx) * 4;
      out.set(rgba.subarray(from, from + 4), (y * w + x) * 4);
    }
  }
  return { rgba: out, width: w, height: h };
}
