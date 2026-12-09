/**
 * Colour palette extraction. Pixels are binned, moved to OKLab (where
 * distance matches what the eye sees) and grouped with a weighted k-means
 * that always starts the same way, so the same photos give the same palette.
 */

/** A colour as red, green and blue, each 0 to 255. */
export type Rgb = readonly [number, number, number];
type Lab = [number, number, number];

/** Pixels of one photo, as read from a canvas. */
export interface PaletteSample {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Where a colour can be seen: photo index and position as shares of its size. */
export interface Spot {
  photo: number;
  x: number;
  y: number;
}

/** One colour in the palette, found in the photos or picked with the dropper. */
export interface Swatch {
  hex: string;
  rgb: Rgb;
  /** Share of the photos' pixels nearest to this colour, 0 to 1. Zero for picked colours. */
  share: number;
  /** A plain name for it, e.g. "teal". Not unique; see `uniqueNames`. */
  name: string;
  spot: Spot | null;
  /** Picked by hand with the dropper rather than found. */
  picked?: boolean;
}

/** How the palette is sorted: most used first, light to dark, or round the colour wheel. */
export type PaletteOrder = 'amount' | 'light' | 'hue';

/** How many colours to find and whether to skip near-white and near-black. */
export interface PaletteOptions {
  count: number;
  /** Leave out near-white and near-black, e.g. page backgrounds and text. */
  skipEdges: boolean;
}

export const MIN_COLORS = 3;
export const MAX_COLORS = 12;
/** Hand-picked colours on top of the found ones. */
export const MAX_PICKED = 8;

const srgbToLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const linearToSrgb = (v: number) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
};

export function rgbToOklab([r, g, b]: Rgb): Lab {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const dist2 = (p: Lab, q: Lab) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

export const toHex = (rgb: Rgb) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A small set of everyday colour names, matched in OKLab. */
const NAMES: readonly [string, string][] = [
  ['black', '#111111'],
  ['charcoal', '#36454f'],
  ['slate', '#5c6b7a'],
  ['grey', '#8e8e8e'],
  ['silver', '#c4c4c4'],
  ['white', '#fafafa'],
  ['cream', '#f4ecd6'],
  ['beige', '#d9c7a3'],
  ['sand', '#c9a66b'],
  ['tan', '#b48a5a'],
  ['brown', '#7a4a2a'],
  ['chocolate', '#4a2b1a'],
  ['maroon', '#6e1423'],
  ['red', '#d62828'],
  ['crimson', '#a4161a'],
  ['coral', '#ff6b6b'],
  ['salmon', '#f4a28c'],
  ['peach', '#ffc8a2'],
  ['orange', '#f77f00'],
  ['rust', '#b7410e'],
  ['amber', '#ffb703'],
  ['gold', '#d4a017'],
  ['yellow', '#ffe347'],
  ['lemon', '#fff59d'],
  ['olive', '#6b7a2a'],
  ['lime', '#a7d129'],
  ['green', '#2e9d4f'],
  ['forest', '#1f4d2b'],
  ['mint', '#9be3c0'],
  ['sage', '#a3b18a'],
  ['teal', '#14837b'],
  ['turquoise', '#3cc8c0'],
  ['cyan', '#4cc9f0'],
  ['sky', '#8ecae6'],
  ['blue', '#2f6fdb'],
  ['navy', '#14213d'],
  ['indigo', '#3a2e8c'],
  ['periwinkle', '#a5a8f0'],
  ['violet', '#7c5cff'],
  ['lavender', '#c8b6ff'],
  ['purple', '#6a2c91'],
  ['plum', '#5e2750'],
  ['magenta', '#d6249f'],
  ['pink', '#ff8fb8'],
  ['blush', '#f6c6d0'],
  ['rose', '#c9496b'],
];
const NAME_LABS = NAMES.map(([name, hex]) => [name, rgbToOklab(parseHex(hex) as Rgb)] as const);

export function colorName(rgb: Rgb): string {
  const lab = rgbToOklab(rgb);
  let best = NAME_LABS[0]?.[0] ?? 'colour';
  let bestD = Infinity;
  for (const [name, ref] of NAME_LABS) {
    const d = dist2(lab, ref);
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

/** Names safe for CSS and code, with "-2", "-3" when two colours share one. */
export function uniqueNames(swatches: readonly Swatch[]): string[] {
  const seen = new Map<string, number>();
  return swatches.map((s) => {
    const n = (seen.get(s.name) ?? 0) + 1;
    seen.set(s.name, n);
    return n === 1 ? s.name : `${s.name}-${n}`;
  });
}

interface Bin {
  count: number;
  r: number;
  g: number;
  b: number;
  spot: Spot;
}

const middleness = (x: number, y: number) => (x - 0.5) ** 2 + (y - 0.5) ** 2;

/** Group pixels by their top 5 bits per channel, keeping a sum and one place each is seen. */
function binPixels(samples: readonly PaletteSample[], skipEdges: boolean) {
  const bins = new Map<number, Bin>();
  const edges = new Map<number, Bin>();
  samples.forEach(({ data, width, height }, photo) => {
    for (let i = 0, px = 0; i + 3 < data.length; i += 4, px++) {
      if ((data[i + 3] ?? 0) < 128) continue;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const hi = Math.max(r, g, b);
      const lo = Math.min(r, g, b);
      const edge = (lo > 236 && hi - lo < 14) || hi < 22;
      const into = skipEdges && edge ? edges : bins;
      const bin = into.get(key);
      const x = ((px % width) + 0.5) / width;
      const y = (Math.floor(px / width) + 0.5) / height;
      if (bin) {
        bin.count++;
        bin.r += r;
        bin.g += g;
        bin.b += b;
        // Mark each colour where it is closest to the middle of the photo, not at its edge.
        if (bin.spot.photo === photo && middleness(x, y) < middleness(bin.spot.x, bin.spot.y)) {
          bin.spot = { photo, x, y };
        }
      } else {
        into.set(key, { count: 1, r, g, b, spot: { photo, x, y } });
      }
    }
  });
  // A photo that is nearly all white or black still gets a palette.
  let kept = 0;
  let left = 0;
  for (const b of bins.values()) kept += b.count;
  for (const b of edges.values()) left += b.count;
  if (kept < (kept + left) * 0.04) for (const [k, b] of edges) bins.set(k, b);
  return [...bins.values()];
}

/** The main colours of some photos, most common first. */
export function extractPalette(
  samples: readonly PaletteSample[],
  { count, skipEdges }: PaletteOptions,
): Swatch[] {
  const k = Math.min(MAX_COLORS, Math.max(1, Math.round(count)));
  const bins = binPixels(samples, skipEdges);
  if (!bins.length) return [];
  const labs = bins.map((b) => rgbToOklab([b.r / b.count, b.g / b.count, b.b / b.count]));
  const weights = bins.map((b) => b.count);
  const total = weights.reduce((a, w) => a + w, 0);

  // Seeds: the busiest bin, then each time the bin that is both common and far from every seed.
  const centres: Lab[] = [];
  const near = new Float64Array(bins.length).fill(Infinity);
  let first = 0;
  weights.forEach((w, i) => {
    if (w > (weights[first] ?? 0)) first = i;
  });
  centres.push([...(labs[first] as Lab)]);
  while (centres.length < Math.min(k, bins.length)) {
    const last = centres[centres.length - 1] as Lab;
    let pick = -1;
    let score = 0;
    labs.forEach((lab, i) => {
      near[i] = Math.min(near[i] ?? Infinity, dist2(lab, last));
      const s = (weights[i] ?? 0) * (near[i] ?? 0);
      if (s > score) {
        score = s;
        pick = i;
      }
    });
    if (pick < 0) break;
    centres.push([...(labs[pick] as Lab)]);
  }

  const owner = new Int32Array(bins.length);
  for (let round = 0; round < 16; round++) {
    let moved = false;
    labs.forEach((lab, i) => {
      let best = 0;
      let bestD = Infinity;
      centres.forEach((c, j) => {
        const d = dist2(lab, c);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      });
      if (owner[i] !== best) moved = true;
      owner[i] = best;
    });
    if (!moved && round > 0) break;
    const sums = centres.map(() => [0, 0, 0, 0]);
    labs.forEach((lab, i) => {
      const s = sums[owner[i] ?? 0] as number[];
      const w = weights[i] ?? 0;
      s[0] = (s[0] ?? 0) + lab[0] * w;
      s[1] = (s[1] ?? 0) + lab[1] * w;
      s[2] = (s[2] ?? 0) + lab[2] * w;
      s[3] = (s[3] ?? 0) + w;
    });
    sums.forEach(([L = 0, a = 0, b = 0, w = 0], j) => {
      if (w > 0) centres[j] = [L / w, a / w, b / w];
    });
  }

  const shares = centres.map(() => 0);
  const spots: (Spot | null)[] = centres.map(() => null);
  const spotD = centres.map(() => Infinity);
  labs.forEach((lab, i) => {
    const j = owner[i] ?? 0;
    shares[j] = (shares[j] ?? 0) + (weights[i] ?? 0);
    // Where the colour can be seen: the busiest bins close to its middle.
    const d = dist2(lab, centres[j] as Lab) / Math.sqrt(weights[i] ?? 1);
    if (d < (spotD[j] ?? Infinity)) {
      spotD[j] = d;
      spots[j] = bins[i]?.spot ?? null;
    }
  });

  return centres
    .map((c, j): Swatch => {
      const rgb = oklabToRgb(c);
      return {
        hex: toHex(rgb),
        rgb,
        share: (shares[j] ?? 0) / total,
        name: colorName(rgb),
        spot: spots[j] ?? null,
      };
    })
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share);
}

const hueOf = (rgb: Rgb) => {
  const [L, a, b] = rgbToOklab(rgb);
  const chroma = Math.hypot(a, b);
  // Greys go to the end, light to dark.
  return chroma < 0.03 ? 10 - L : (Math.atan2(b, a) + 2 * Math.PI) % (2 * Math.PI);
};

export function orderSwatches(swatches: readonly Swatch[], order: PaletteOrder): Swatch[] {
  const list = [...swatches];
  if (order === 'light') return list.sort((a, b) => rgbToOklab(b.rgb)[0] - rgbToOklab(a.rgb)[0]);
  if (order === 'hue') return list.sort((a, b) => hueOf(a.rgb) - hueOf(b.rgb));
  return list.sort((a, b) => b.share - a.share);
}

/** WCAG relative luminance. */
export function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map(srgbToLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const INK: Rgb = [11, 11, 26];
const WHITE: Rgb = [255, 255, 255];

/** The text colour that reads best on a swatch: ink or white. */
export function inkOn(rgb: Rgb): '#0b0b1a' | '#ffffff' {
  return contrast(rgb, INK) >= contrast(rgb, WHITE) ? '#0b0b1a' : '#ffffff';
}

export const rgbText = ([r, g, b]: Rgb) => `rgb(${r} ${g} ${b})`;

export function hslText(rgb: Rgb): string {
  const [r, g, b] = rgb.map((c) => c / 255) as [number, number, number];
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  const l = (hi + lo) / 2;
  const d = hi - lo;
  let h = 0;
  if (d) {
    if (hi === r) h = ((g - b) / d) % 6;
    else if (hi === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return `hsl(${Math.round((h * 60 + 360) % 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

/** The code formats a palette can be copied or saved as. */
export type ExportFormat = 'css' | 'tailwind' | 'scss' | 'json';

export const EXPORT_FILES: Record<ExportFormat, string> = {
  css: 'palette.css',
  tailwind: 'tailwind.palette.js',
  scss: '_palette.scss',
  json: 'palette.json',
};

/** The palette written out for a stylesheet, a Tailwind config, Sass or code. */
export function exportPalette(swatches: readonly Swatch[], format: ExportFormat): string {
  const names = uniqueNames(swatches);
  const rows = swatches.map((s, i) => [names[i] ?? `color-${i + 1}`, s.hex] as const);
  if (format === 'css') {
    return `:root {\n${rows.map(([n, h]) => `  --color-${n}: ${h};`).join('\n')}\n}\n`;
  }
  if (format === 'scss') return `${rows.map(([n, h]) => `$${n}: ${h};`).join('\n')}\n`;
  if (format === 'json') {
    return `${JSON.stringify(
      swatches.map((s, i) => ({
        name: names[i],
        hex: s.hex,
        rgb: [...s.rgb],
        share: Math.round(s.share * 1000) / 1000,
      })),
      null,
      2,
    )}\n`;
  }
  const key = (n: string) => (/^[a-z]+$/.test(n) ? n : `'${n}'`);
  return [
    '/** @type {import("tailwindcss").Config} */',
    'module.exports = {',
    '  theme: {',
    '    extend: {',
    '      colors: {',
    '        palette: {',
    ...rows.map(([n, h]) => `          ${key(n)}: '${h}',`),
    '        },',
    '      },',
    '    },',
    '  },',
    '};',
    '',
  ].join('\n');
}

/** "sunset.jpg" -> "sunset-palette.zip". */
export function paletteName(file: string): string {
  const base = file.replace(/\.[^./\\]+$/, '').trim() || 'photo';
  return `${base}-palette.zip`;
}
