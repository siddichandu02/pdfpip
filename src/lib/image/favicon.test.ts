import { describe, expect, it } from 'vitest';
import {
  buildIco,
  FALLBACK_GROUND,
  headTags,
  iconsZipName,
  layoutIcon,
  manifestFor,
  readIcoSizes,
  SAFE_ZONE,
  sharpEdge,
  shortName,
  siteNameFrom,
  ZIP_FILES,
  type IconLook,
} from './favicon';

const look = (patch: Partial<IconLook> = {}): IconLook => ({
  fit: 'contain',
  padding: 0,
  ground: { kind: 'clear' },
  corners: 0,
  ...patch,
});

describe('layoutIcon', () => {
  it('fits a wide picture inside the square, centred', () => {
    const l = layoutIcon(200, 100, 32, look());
    expect(l.draw).toEqual({ x: 0, y: 8, width: 32, height: 16 });
    expect(l.clip).toBe(false);
    expect(l.fill).toBeNull();
  });

  it('fills the square and trims the sides with cover', () => {
    const l = layoutIcon(200, 100, 32, look({ fit: 'cover' }));
    expect(l.draw).toEqual({ x: -16, y: 0, width: 64, height: 32 });
    expect(l.clip).toBe(true);
  });

  it('leaves room around the picture for padding', () => {
    const l = layoutIcon(100, 100, 100, look({ padding: 0.1 }));
    expect(l.box).toEqual({ x: 10, y: 10, width: 80, height: 80 });
    expect(l.draw.width).toBeCloseTo(80);
  });

  it('keeps padding in range', () => {
    expect(layoutIcon(10, 10, 100, look({ padding: 2 })).box.width).toBeCloseTo(40);
    expect(layoutIcon(10, 10, 100, look({ padding: Number.NaN })).box.width).toBe(100);
  });

  it('rounds plain icons only', () => {
    const l = look({ corners: 0.25, ground: { kind: 'solid', color: '#112233' } });
    expect(layoutIcon(1, 1, 64, l).radius).toBe(16);
    expect(layoutIcon(1, 1, 64, l, 'apple').radius).toBe(0);
    expect(layoutIcon(1, 1, 64, l, 'maskable').radius).toBe(0);
  });

  it('fills apple and maskable icons even when see-through was picked', () => {
    expect(layoutIcon(1, 1, 180, look(), 'apple').fill).toBe(FALLBACK_GROUND);
    expect(layoutIcon(1, 1, 180, look(), 'maskable').fill).toBe(FALLBACK_GROUND);
    expect(
      layoutIcon(1, 1, 180, look({ ground: { kind: 'solid', color: '#7c5cff' } }), 'apple').fill,
    ).toBe('#7c5cff');
  });

  it('keeps maskable pictures in the safe zone', () => {
    const l = layoutIcon(100, 100, 500, look(), 'maskable');
    expect(l.box.width).toBeCloseTo(500 * SAFE_ZONE);
    expect(l.box.x).toBeCloseTo(50);
  });
});

describe('buildIco', () => {
  it('writes a directory that points at each PNG', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([4, 5]);
    const ico = buildIco([
      { size: 16, png: a },
      { size: 256, png: b },
    ]);
    const view = new DataView(ico.buffer);
    expect(view.getUint16(2, true)).toBe(1);
    expect(view.getUint16(4, true)).toBe(2);
    expect(readIcoSizes(ico)).toEqual([16, 256]);
    expect(view.getUint16(6 + 6, true)).toBe(32);
    expect(view.getUint32(6 + 8, true)).toBe(3);
    const first = view.getUint32(6 + 12, true);
    const second = view.getUint32(22 + 12, true);
    expect(first).toBe(6 + 32);
    expect([...ico.slice(first, first + 3)]).toEqual([1, 2, 3]);
    expect([...ico.slice(second)]).toEqual([4, 5]);
  });

  it('reads nothing from a file that is not an icon', () => {
    expect(readIcoSizes(new Uint8Array([0, 0, 2, 0, 1, 0]))).toEqual([]);
  });
});

describe('manifest and tags', () => {
  it('lists the android icons, maskable last', () => {
    const m = JSON.parse(
      manifestFor({ name: 'Bakery on Fifth Street', themeColor: '#ff6b8b' }, look()),
    );
    expect(m.short_name).toBe('Bakery on');
    expect(m.icons.map((i: { src: string }) => i.src)).toEqual([
      'android-chrome-192x192.png',
      'android-chrome-512x512.png',
      'maskable-icon-512x512.png',
    ]);
    expect(m.icons[2].purpose).toBe('maskable');
    expect(m.background_color).toBe(FALLBACK_GROUND);
    expect(m.theme_color).toBe('#ff6b8b');
  });

  it('names a nameless site', () => {
    expect(JSON.parse(manifestFor({ name: '  ', themeColor: '#000000' }, look())).name).toBe(
      'My site',
    );
  });

  it('writes head tags for every file', () => {
    const tags = headTags({ name: 'x', themeColor: '#123456' });
    for (const f of [
      'favicon.ico',
      'favicon-32x32.png',
      'apple-touch-icon.png',
      'site.webmanifest',
    ])
      expect(tags).toContain(f);
    expect(tags).toContain('content="#123456"');
  });

  it('lists every file in the zip once', () => {
    expect(new Set(ZIP_FILES).size).toBe(ZIP_FILES.length);
    expect(ZIP_FILES).toHaveLength(9);
  });
});

describe('names', () => {
  it('shortens names for the home screen', () => {
    expect(shortName('Pancakes')).toBe('Pancakes');
    expect(shortName('Supercalifragilistic')).toBe('Supercalifra');
  });

  it('makes zip and site names from the file name', () => {
    expect(iconsZipName('Logo Final.PNG')).toBe('logo-final-icons.zip');
    expect(iconsZipName('.png')).toBe('site-icons.zip');
    expect(siteNameFrom('moon-bakery_logo-final.png')).toBe('Moon bakery');
    expect(siteNameFrom('logo.png')).toBe('My site');
    expect(siteNameFrom('logo-final.png', 'Mi sitio')).toBe('Mi sitio');
  });

  it('measures the side that ends up across the icon', () => {
    expect(sharpEdge(800, 300, 'contain')).toBe(800);
    expect(sharpEdge(800, 300, 'cover')).toBe(300);
  });
});
