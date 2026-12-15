// Favicon and app icon maths, shared by the live preview and the worker that
// saves the real files: where the picture sits in each icon, the ICO file
// (PNG pictures inside), and the manifest and <head> tags that go with them.

/** Show the whole picture inside the icon, or fill the square and trim the sides. */
export type IconFit = 'contain' | 'cover';

/** Behind the picture: nothing (see-through) or a flat colour. */
export type IconGround = { kind: 'clear' } | { kind: 'solid'; color: string };

/** Every choice on the Favicon page, as the preview and the saved icons both read it. */
export interface IconLook {
  /** Show the whole picture, or fill the square and trim the sides. */
  fit: IconFit;
  /** Room around the picture, as a share of the icon's side, 0 to MAX_PADDING. */
  padding: number;
  ground: IconGround;
  /** Corner rounding as a share of the side: 0 square, 0.5 a circle. */
  corners: number;
}

export const MAX_PADDING = 0.3;
export const MAX_CORNERS = 0.5;

/**
 * How an icon is used decides how it is drawn:
 * - plain: drawn as picked (browser tabs, Android launchers that show it as is)
 * - apple: iPhones round the corners themselves and show see-through as black,
 *   so the background is always filled and the corners stay square
 * - maskable: Android may cut it to any shape, so the picture keeps to the
 *   middle 80% (the safe zone) and the background fills the rest
 */
export type IconVariant = 'plain' | 'apple' | 'maskable';

/** One PNG icon in the saved set: its file name, size in pixels and kind. */
export interface IconFile {
  name: string;
  size: number;
  variant: IconVariant;
}

export const ICON_FILES: readonly IconFile[] = [
  { name: 'favicon-16x16.png', size: 16, variant: 'plain' },
  { name: 'favicon-32x32.png', size: 32, variant: 'plain' },
  { name: 'apple-touch-icon.png', size: 180, variant: 'apple' },
  { name: 'android-chrome-192x192.png', size: 192, variant: 'plain' },
  { name: 'android-chrome-512x512.png', size: 512, variant: 'plain' },
  { name: 'maskable-icon-512x512.png', size: 512, variant: 'maskable' },
];

/** Pictures inside favicon.ico, smallest first. */
export const ICO_SIZES = [16, 32, 48] as const;

export const ICO_NAME = 'favicon.ico';
export const MANIFEST_NAME = 'site.webmanifest';
export const TAGS_NAME = 'favicon-tags.html';

/** Share of a maskable icon the picture keeps to. */
export const SAFE_ZONE = 0.8;

/** Background used where an icon must not be see-through but none was picked. */
export const FALLBACK_GROUND = '#ffffff';

/** A rectangle in an icon's pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How one icon is drawn: its size, background, corner shape and where the picture goes. */
export interface IconLayout {
  size: number;
  /** Fill the whole square with this colour first, or leave it see-through. */
  fill: string | null;
  /** Corner radius of the icon's own shape, in pixels. */
  radius: number;
  /** The square the picture belongs in, after padding (and the safe zone). */
  box: Box;
  /** Where the picture is drawn, which can spill past the box when it fills. */
  draw: Box;
  /** Trim the picture to the box (it fills the square and spills over). */
  clip: boolean;
}

const clamp = (v: number, lo: number, hi: number) =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;

/** Where a picture of `srcW` x `srcH` goes in one icon of `size` pixels. */
export function layoutIcon(
  srcW: number,
  srcH: number,
  size: number,
  look: IconLook,
  variant: IconVariant = 'plain',
): IconLayout {
  const pad = clamp(look.padding, 0, MAX_PADDING);
  const zone = variant === 'maskable' ? SAFE_ZONE : 1;
  const side = size * zone * (1 - pad * 2);
  const off = (size - side) / 2;
  const box = { x: off, y: off, width: side, height: side };
  const w = Math.max(1, srcW);
  const h = Math.max(1, srcH);
  const k = look.fit === 'cover' ? Math.max(side / w, side / h) : Math.min(side / w, side / h);
  const draw = {
    x: off + (side - w * k) / 2,
    y: off + (side - h * k) / 2,
    width: w * k,
    height: h * k,
  };
  const solid = look.ground.kind === 'solid' ? look.ground.color : null;
  const fill = variant === 'plain' ? solid : (solid ?? FALLBACK_GROUND);
  const radius = variant === 'plain' ? clamp(look.corners, 0, MAX_CORNERS) * size : 0;
  return { size, fill, radius, box, draw, clip: look.fit === 'cover' };
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Source = CanvasImageSource & { width: number; height: number };
/** Makes a canvas of the given size (a page canvas or an OffscreenCanvas), or null where it cannot. */
export type MakeCanvas = (w: number, h: number) => (HTMLCanvasElement | OffscreenCanvas) | null;

function roundRect(ctx: Ctx2D, b: Box, r: number) {
  const rr = Math.min(r, b.width / 2, b.height / 2);
  ctx.beginPath();
  if (rr <= 0) {
    ctx.rect(b.x, b.y, b.width, b.height);
    return;
  }
  ctx.moveTo(b.x + rr, b.y);
  ctx.arcTo(b.x + b.width, b.y, b.x + b.width, b.y + b.height, rr);
  ctx.arcTo(b.x + b.width, b.y + b.height, b.x, b.y + b.height, rr);
  ctx.arcTo(b.x, b.y + b.height, b.x, b.y, rr);
  ctx.arcTo(b.x, b.y, b.x + b.width, b.y, rr);
  ctx.closePath();
}

/**
 * Halve a big picture step by step until it is at most twice `edge`, so tiny
 * icons stay crisp instead of picking every 30th pixel.
 */
export function shrinkFor(source: Source, edge: number, make: MakeCanvas): Source {
  let cur: Source = source;
  let w = source.width;
  let h = source.height;
  while (Math.max(w, h) > edge * 2 && Math.max(w, h) > 2) {
    const nw = Math.max(1, Math.round(w / 2));
    const nh = Math.max(1, Math.round(h / 2));
    const c = make(nw, nh);
    const ctx = c?.getContext('2d') as Ctx2D | null | undefined;
    if (!c || !ctx) break;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, 0, 0, nw, nh);
    cur = c;
    w = nw;
    h = nh;
  }
  return cur;
}

/** Draw one icon at (0, 0), laid out by `layoutIcon`. */
export function paintIcon(ctx: Ctx2D, layout: IconLayout, source: Source, make: MakeCanvas): void {
  const { size, fill, radius, box, draw, clip } = layout;
  const pic = shrinkFor(source, Math.max(draw.width, draw.height), make);
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  roundRect(ctx, { x: 0, y: 0, width: size, height: size }, radius);
  ctx.clip();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
  }
  if (clip) {
    roundRect(ctx, box, radius > 0 && box.width === size ? radius : 0);
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pic, draw.x, draw.y, draw.width, draw.height);
  ctx.restore();
}

/**
 * Pack PNG pictures into one .ico file. Every browser since IE 11 reads PNG
 * pictures inside an ICO, which keeps the file small and see-through.
 */
export function buildIco(entries: readonly { size: number; png: Uint8Array }[]): Uint8Array {
  const head = 6 + entries.length * 16;
  const total = entries.reduce((n, e) => n + e.png.length, head);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // 1 = icon
  view.setUint16(4, entries.length, true);
  let offset = head;
  entries.forEach((e, i) => {
    const at = 6 + i * 16;
    const side = e.size >= 256 ? 0 : e.size; // 0 means 256
    out[at] = side;
    out[at + 1] = side;
    out[at + 2] = 0; // no colour table
    out[at + 3] = 0;
    view.setUint16(at + 4, 1, true); // planes
    view.setUint16(at + 6, 32, true); // bits per pixel
    view.setUint32(at + 8, e.png.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(e.png, offset);
    offset += e.png.length;
  });
  return out;
}

/** Sizes stored in an .ico, read back from its directory (for tests and checks). */
export function readIcoSizes(bytes: Uint8Array): number[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 6 || view.getUint16(2, true) !== 1) return [];
  const count = view.getUint16(4, true);
  return Array.from({ length: count }, (_, i) => bytes[6 + i * 16] || 256);
}

/** What goes in the web manifest and the <head> tags alongside the icons. */
export interface SiteInfo {
  /** The site or app's name, shown under the icon on a home screen. */
  name: string;
  /** Colour of the browser bar on phones. */
  themeColor: string;
}

/** A home screen label: the name cut to 12 letters at a word break if it can. */
export function shortName(name: string) {
  const n = name.trim() || 'My site';
  if (n.length <= 12) return n;
  const cut = n.slice(0, 13).lastIndexOf(' ');
  return (cut > 3 ? n.slice(0, cut) : n.slice(0, 12)).trim();
}

/** The web app manifest, pointing at the icons next to it. */
export function manifestFor(site: SiteInfo, look: IconLook): string {
  const name = site.name.trim() || 'My site';
  const icon = (src: string, size: number, purpose?: string) => ({
    src,
    sizes: `${size}x${size}`,
    type: 'image/png',
    ...(purpose ? { purpose } : {}),
  });
  const manifest = {
    name,
    short_name: shortName(name),
    icons: [
      icon('android-chrome-192x192.png', 192),
      icon('android-chrome-512x512.png', 512),
      icon('maskable-icon-512x512.png', 512, 'maskable'),
    ],
    theme_color: site.themeColor,
    background_color: look.ground.kind === 'solid' ? look.ground.color : FALLBACK_GROUND,
    display: 'standalone',
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** The tags to paste into a page's <head>. */
export function headTags(site: SiteInfo): string {
  return [
    `<link rel="icon" href="/${ICO_NAME}" sizes="48x48">`,
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    `<link rel="manifest" href="/${MANIFEST_NAME}">`,
    `<meta name="theme-color" content="${site.themeColor}">`,
  ].join('\n');
}

/** The tags file in the zip: the tags plus a line on where the files go. */
export function tagsFile(site: SiteInfo): string {
  return [
    '<!-- Put the icon files in the top folder of your site, then paste these tags into <head>. -->',
    headTags(site),
    '',
  ].join('\n');
}

/** Every file name in the zip, in the order they are listed. */
export const ZIP_FILES = [ICO_NAME, ...ICON_FILES.map((f) => f.name), MANIFEST_NAME, TAGS_NAME];

/** "Logo Final.png" becomes "logo-final-icons.zip". */
export function iconsZipName(name: string) {
  const stem =
    name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'site';
  return `${stem}-icons.zip`;
}

/**
 * A starting name for the site, from the picture's file name. `fallback` is
 * used when nothing is left, in the visitor's language.
 */
export function siteNameFrom(fileName: string, fallback = 'My site') {
  const stem = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b(logo|icon|favicon|final|copy|v\d+)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stem ? stem.replace(/^\w/, (c) => c.toUpperCase()) : fallback;
}

/**
 * The picture's side that ends up across the biggest icon. Below 512 the
 * biggest icons are stretched and look soft.
 */
export function sharpEdge(srcW: number, srcH: number, fit: IconFit) {
  return fit === 'cover' ? Math.min(srcW, srcH) : Math.max(srcW, srcH);
}

export const SHARP_MIN = 512;

export function isHexColor(v: string) {
  return /^#[0-9a-f]{6}$/i.test(v);
}
