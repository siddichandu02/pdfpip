import { describe, expect, it } from 'vitest';
import {
  colorName,
  contrast,
  exportPalette,
  extractPalette,
  hslText,
  inkOn,
  oklabToRgb,
  orderSwatches,
  paletteName,
  parseHex,
  rgbToOklab,
  uniqueNames,
  type PaletteSample,
  type Rgb,
  type Swatch,
} from './palette';

/** A photo made of horizontal bands, each [colour, rows]. */
function bands(width: number, rows: [Rgb, number][], alpha = 255): PaletteSample {
  const height = rows.reduce((a, [, h]) => a + h, 0);
  const data = new Uint8ClampedArray(width * height * 4);
  let y = 0;
  for (const [[r, g, b], h] of rows) {
    for (let i = y * width; i < (y + h) * width; i++) data.set([r, g, b, alpha], i * 4);
    y += h;
  }
  return { data, width, height };
}

const near = (a: Rgb, b: Rgb, tol = 4) => a.every((c, i) => Math.abs(c - (b[i] ?? 0)) <= tol);

describe('colour maths', () => {
  it('goes to OKLab and back without drifting', () => {
    for (const c of [
      [0, 0, 0],
      [255, 255, 255],
      [124, 92, 255],
      [255, 107, 139],
      [61, 220, 151],
    ] as Rgb[]) {
      expect(near(oklabToRgb(rgbToOklab(c)), c, 1)).toBe(true);
    }
  });

  it('reads hex and names colours plainly', () => {
    expect(parseHex('#7C5CFF')).toEqual([124, 92, 255]);
    expect(parseHex('nope')).toBeNull();
    expect(colorName([20, 131, 123])).toBe('teal');
    expect(colorName([250, 250, 250])).toBe('white');
    expect(colorName([214, 40, 40])).toBe('red');
  });

  it('picks readable text and writes hsl', () => {
    expect(inkOn([255, 230, 80])).toBe('#0b0b1a');
    expect(inkOn([20, 33, 61])).toBe('#ffffff');
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0);
    expect(hslText([255, 0, 0])).toBe('hsl(0 100% 50%)');
  });
});

describe('extractPalette', () => {
  const red: Rgb = [214, 40, 40];
  const teal: Rgb = [20, 131, 123];
  const yellow: Rgb = [255, 227, 71];

  it('finds the main colours with their shares, most common first', () => {
    const photo = bands(10, [
      [red, 50],
      [teal, 30],
      [yellow, 20],
    ]);
    const found = extractPalette([photo], { count: 3, skipEdges: false });
    expect(found).toHaveLength(3);
    expect(near(found[0]?.rgb ?? [0, 0, 0], red)).toBe(true);
    expect(near(found[1]?.rgb ?? [0, 0, 0], teal)).toBe(true);
    expect(near(found[2]?.rgb ?? [0, 0, 0], yellow)).toBe(true);
    expect(found.map((s) => Math.round(s.share * 100))).toEqual([50, 30, 20]);
    expect(found[0]?.name).toBe('red');
  });

  it('marks where each colour can be seen', () => {
    const photo = bands(10, [
      [red, 50],
      [teal, 50],
    ]);
    const [top, bottom] = extractPalette([photo], { count: 2, skipEdges: false });
    expect(top?.spot?.y).toBeLessThan(0.5);
    expect(bottom?.spot?.y).toBeGreaterThan(0.5);
  });

  it('gives the same palette every time', () => {
    const photo = bands(16, [
      [red, 9],
      [teal, 13],
      [yellow, 7],
      [[40, 40, 140], 11],
    ]);
    const a = extractPalette([photo], { count: 3, skipEdges: false }).map((s) => s.hex);
    const b = extractPalette([photo], { count: 3, skipEdges: false }).map((s) => s.hex);
    expect(a).toEqual(b);
  });

  it('can leave out white and black, unless that is all there is', () => {
    const page = bands(10, [
      [[255, 255, 255], 80],
      [[5, 5, 5], 10],
      [teal, 10],
    ]);
    const kept = extractPalette([page], { count: 3, skipEdges: true });
    expect(kept).toHaveLength(1);
    expect(kept[0]?.share).toBe(1);
    const plain = bands(10, [[[255, 255, 255], 10]]);
    expect(extractPalette([plain], { count: 3, skipEdges: true })[0]?.hex).toBe('#ffffff');
  });

  it('pools several photos and ignores see-through pixels', () => {
    const found = extractPalette(
      [bands(4, [[red, 4]]), bands(4, [[teal, 4]]), bands(4, [[yellow, 4]], 0)],
      { count: 5, skipEdges: false },
    );
    expect(found).toHaveLength(2);
    expect(found.map((s) => s.spot?.photo).sort()).toEqual([0, 1]);
    expect(extractPalette([], { count: 4, skipEdges: false })).toEqual([]);
  });
});

const sw = (hex: string, share: number, name: string): Swatch => {
  const rgb = parseHex(hex) as Rgb;
  return { hex, rgb, share, name, spot: null };
};

describe('ordering and export', () => {
  const list = [
    sw('#14213d', 0.2, 'navy'),
    sw('#ffe347', 0.5, 'yellow'),
    sw('#d62828', 0.3, 'red'),
  ];

  it('sorts by amount, lightness or hue', () => {
    expect(orderSwatches(list, 'amount').map((s) => s.name)).toEqual(['yellow', 'red', 'navy']);
    expect(orderSwatches(list, 'light').map((s) => s.name)).toEqual(['yellow', 'red', 'navy']);
    expect(orderSwatches(list, 'hue').map((s) => s.name)).toEqual(['red', 'yellow', 'navy']);
  });

  it('keeps names unique', () => {
    expect(uniqueNames([sw('#000000', 0, 'teal'), sw('#000001', 0, 'teal')])).toEqual([
      'teal',
      'teal-2',
    ]);
  });

  it('writes CSS, Sass, Tailwind and JSON', () => {
    const two = [sw('#14837b', 0.6, 'teal'), sw('#15847c', 0.4, 'teal')];
    expect(exportPalette(two, 'css')).toBe(
      ':root {\n  --color-teal: #14837b;\n  --color-teal-2: #15847c;\n}\n',
    );
    expect(exportPalette(two, 'scss')).toBe('$teal: #14837b;\n$teal-2: #15847c;\n');
    const tw = exportPalette(two, 'tailwind');
    expect(tw).toContain("teal: '#14837b',");
    expect(tw).toContain("'teal-2': '#15847c',");
    const json = JSON.parse(exportPalette(two, 'json')) as { name: string; rgb: number[] }[];
    expect(json[1]).toMatchObject({ name: 'teal-2', rgb: [21, 132, 124] });
  });

  it('names the saved file after the photo', () => {
    expect(paletteName('Sunset at the beach.JPG')).toBe('Sunset at the beach-palette.zip');
    expect(paletteName('.png')).toBe('photo-palette.zip');
  });
});
