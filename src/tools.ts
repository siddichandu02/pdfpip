import type { Accent } from './components/ui/accent';

export type ToolCategory = 'pdf' | 'image';

/** What a tool is for, used to group the home page grid into shelves. */
export type ToolShelf = 'pages' | 'edit' | 'convert' | 'shrink' | 'make';

export interface ShelfInfo {
  id: ToolShelf;
  name: string;
  /** One plain line under the shelf heading. */
  line: string;
}

/** Shelves in the order the home page shows them. */
export const SHELVES: readonly ShelfInfo[] = [
  {
    id: 'pages',
    name: 'Arrange pages',
    line: 'Put pages together, take them apart, turn them around.',
  },
  {
    id: 'edit',
    name: 'Edit and sign',
    line: 'Add numbers, marks and signatures, or hide what should stay private.',
  },
  { id: 'convert', name: 'Convert and extract', line: 'Move between PDFs, photos and text.' },
  {
    id: 'shrink',
    name: 'Shrink and clean up',
    line: 'Smaller files, the right size, no hidden location data.',
  },
  {
    id: 'make',
    name: 'Make something new',
    line: 'Collages, icons, GIFs, palettes and QR codes from your photos.',
  },
];

export interface ToolInput {
  kind: 'pdf' | 'image';
  multiple: boolean;
  ordered: boolean;
}

export interface ToolInfo {
  id: string;
  name: string;
  category: ToolCategory;
  shelf: ToolShelf;
  /** Day the tool went live (YYYY-MM-DD), for the "New" badge. */
  added: string;
  /** Tailwind color token name used for the tool's accent. */
  accent: Accent;
  /** One plain sentence about what the tool does. */
  blurb: string;
  /**
   * What the tool takes: file kind, one or many, and whether order matters.
   * Null when it starts from nothing.
   */
  input: ToolInput | null;
  /** Other words people search with, e.g. "join" for merge. */
  keywords?: readonly string[];
  /** True once the tool works end to end. */
  ready?: boolean;
  /** Redraws every photo on a worker canvas, so browsers without one (Safari before 16.4) can't run it. */
  needsCanvas?: boolean;
}

/** Tools planned for v1, in build order. */
export const TOOLS: readonly ToolInfo[] = [
  {
    id: 'merge',
    name: 'Merge PDF',
    category: 'pdf',
    shelf: 'pages',
    added: '2026-11-16',
    accent: 'violet',
    blurb: 'Combine several PDFs into one file, in the order you choose.',
    input: { kind: 'pdf', multiple: true, ordered: true },
    keywords: ['join', 'combine', 'stitch'],
    ready: true,
  },
  {
    id: 'split',
    name: 'Split PDF',
    category: 'pdf',
    shelf: 'pages',
    added: '2026-11-16',
    accent: 'coral',
    blurb: 'Pull out page ranges or single pages into new PDFs.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['extract', 'cut', 'separate', 'pages'],
    ready: true,
  },
  {
    id: 'rotate',
    name: 'Rotate pages',
    category: 'pdf',
    shelf: 'pages',
    added: '2026-11-16',
    accent: 'sunshine',
    blurb: 'Turn sideways pages upright and drop the ones you do not need.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['turn', 'delete', 'remove', 'upside down', 'landscape'],
    ready: true,
  },
  {
    id: 'organize',
    name: 'Organize PDF',
    category: 'pdf',
    shelf: 'pages',
    added: '2026-11-30',
    accent: 'sky',
    blurb: 'Move, copy and remove pages, add blank ones, and mix pages from several PDFs.',
    input: { kind: 'pdf', multiple: true, ordered: false },
    keywords: ['reorder', 'rearrange', 'sort', 'pages', 'blank page', 'duplicate', 'shuffle'],
    ready: true,
  },
  {
    id: 'page-numbers',
    name: 'Add page numbers',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-11-30',
    accent: 'coral',
    blurb: 'Number every page in the corner you like, with your own style and start number.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['page numbers', 'numbering', 'paginate', 'footer', 'header', 'bates'],
    ready: true,
  },
  {
    id: 'watermark',
    name: 'Watermark PDF',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-11-30',
    accent: 'violet',
    blurb: 'Lay words or your logo over every page, faint or bold, straight or tilted.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['watermark', 'confidential', 'draft', 'stamp', 'logo', 'overlay'],
    ready: true,
  },
  {
    id: 'pdf-to-images',
    name: 'PDF to images',
    category: 'pdf',
    shelf: 'convert',
    added: '2026-12-01',
    accent: 'sky',
    blurb: 'Save every page, or just the ones you pick, as a sharp PNG or JPG.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['png', 'jpg', 'jpeg', 'picture', 'image', 'export', 'convert', 'screenshot', 'dpi'],
    ready: true,
  },
  {
    id: 'extract-images',
    name: 'Extract images',
    category: 'pdf',
    shelf: 'convert',
    added: '2026-12-01',
    accent: 'mint',
    blurb: 'Pull out the photos and pictures inside a PDF, at the quality they were stored.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['photos', 'pictures', 'jpg', 'png', 'save', 'pull', 'get', 'embedded', 'rip'],
    ready: true,
  },
  {
    id: 'edit-metadata',
    name: 'Edit PDF metadata',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-12-01',
    accent: 'sunshine',
    blurb: 'Change the title, author and keywords a PDF carries, or remove them all.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: [
      'details',
      'properties',
      'title',
      'author',
      'keywords',
      'info',
      'clean',
      'privacy',
      'xmp',
    ],
    ready: true,
  },
  {
    id: 'fill-form',
    name: 'Fill PDF form',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-12-02',
    accent: 'coral',
    blurb: 'Type into a PDF form, tick its boxes and lock it in.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['form', 'fields', 'flatten', 'type', 'checkbox', 'acroform', 'answers', 'fillable'],
    ready: true,
  },
  {
    id: 'redact',
    name: 'Redact PDF',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-12-02',
    accent: 'violet',
    blurb: 'Black out names and numbers so they are deleted, not just covered.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: [
      'black out',
      'censor',
      'hide',
      'cover',
      'erase',
      'remove text',
      'private',
      'sanitize',
    ],
    ready: true,
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    category: 'pdf',
    shelf: 'convert',
    added: '2026-11-16',
    accent: 'mint',
    blurb: 'Turn photos and scans into a single, tidy PDF.',
    input: { kind: 'image', multiple: true, ordered: true },
    keywords: ['jpg', 'png', 'scan', 'photos'],
    ready: true,
  },
  {
    id: 'sign',
    name: 'Sign PDF',
    category: 'pdf',
    shelf: 'edit',
    added: '2026-11-16',
    accent: 'sky',
    blurb: 'Draw or type your signature and place it on any page.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['signature', 'autograph', 'initials'],
    ready: true,
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    category: 'pdf',
    shelf: 'shrink',
    added: '2026-11-16',
    accent: 'coral',
    blurb: 'Shrink a PDF so it fits in an email or a web form.',
    input: { kind: 'pdf', multiple: false, ordered: false },
    keywords: ['shrink', 'smaller', 'reduce', 'email'],
    ready: true,
  },
  {
    id: 'compress-image',
    name: 'Compress image',
    category: 'image',
    shelf: 'shrink',
    added: '2026-11-16',
    accent: 'mint',
    blurb: 'Make photos smaller while keeping them sharp.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['shrink', 'smaller', 'reduce', 'optimize'],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'convert',
    name: 'Convert image',
    category: 'image',
    shelf: 'convert',
    added: '2026-11-16',
    accent: 'sky',
    blurb: 'Switch between HEIC, PNG, WebP and JPG.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['jpg', 'jpeg', 'png', 'webp', 'iphone', 'format'],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'resize',
    name: 'Resize and crop',
    category: 'image',
    shelf: 'shrink',
    added: '2026-11-16',
    accent: 'sunshine',
    blurb: 'Fit photos to a passport, profile or banner size.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['crop', 'passport', 'instagram', 'linkedin', 'profile', 'dimensions'],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'exif',
    name: 'Remove EXIF',
    category: 'image',
    shelf: 'shrink',
    added: '2026-11-16',
    accent: 'violet',
    blurb: 'See and strip the location and camera details hidden in a photo.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['gps', 'location', 'metadata', 'privacy', 'strip'],
    ready: true,
  },
  {
    id: 'image-watermark',
    name: 'Watermark image',
    category: 'image',
    shelf: 'edit',
    added: '2026-12-03',
    accent: 'sunshine',
    blurb: 'Put your name or logo on a whole batch of photos at once.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['watermark', 'logo', 'copyright', 'photos', 'stamp', 'proof', 'batch', 'brand'],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'collage',
    name: 'Collage maker',
    category: 'image',
    shelf: 'make',
    added: '2026-12-03',
    accent: 'sky',
    blurb: 'Arrange up to 12 photos on one page and save it as a picture.',
    input: { kind: 'image', multiple: true, ordered: true },
    keywords: ['collage', 'grid', 'layout', 'photos', 'combine', 'moodboard', 'poster', 'frames'],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'screenshot',
    name: 'Screenshot beautifier',
    category: 'image',
    shelf: 'make',
    added: '2026-12-04',
    accent: 'violet',
    blurb: 'Put a screenshot in a browser or phone frame on a colourful background.',
    input: { kind: 'image', multiple: false, ordered: false },
    keywords: [
      'screenshot',
      'mockup',
      'frame',
      'browser',
      'phone',
      'background',
      'shadow',
      'pretty',
      'share',
    ],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'palette',
    name: 'Colour palette',
    category: 'image',
    shelf: 'make',
    added: '2026-12-05',
    accent: 'coral',
    blurb: 'Find the main colours in a photo and copy them as hex, CSS or Tailwind.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: [
      'color',
      'colour',
      'palette',
      'hex',
      'swatch',
      'scheme',
      'eyedropper',
      'picker',
      'tailwind',
      'css',
      'brand',
    ],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'favicon',
    name: 'Favicon maker',
    category: 'image',
    shelf: 'make',
    added: '2026-12-05',
    accent: 'sky',
    blurb: 'Turn a logo into a favicon and app icons in every size, with the manifest.',
    input: { kind: 'image', multiple: false, ordered: false },
    keywords: [
      'favicon',
      'ico',
      'icon',
      'app icon',
      'apple touch',
      'manifest',
      'pwa',
      'logo',
      'website',
      'android',
    ],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'images-to-gif',
    name: 'Images to GIF',
    category: 'image',
    shelf: 'make',
    added: '2026-12-05',
    accent: 'sunshine',
    blurb: 'Turn photos into an animated GIF, with the speed and looping you pick.',
    input: { kind: 'image', multiple: true, ordered: true },
    keywords: [
      'gif',
      'animation',
      'animated',
      'flipbook',
      'slideshow',
      'stop motion',
      'loop',
      'boomerang',
      'frames',
      'meme',
    ],
    ready: true,
    needsCanvas: true,
  },
  {
    id: 'image-to-text',
    name: 'Image to text',
    category: 'image',
    shelf: 'convert',
    added: '2026-12-02',
    accent: 'coral',
    blurb: 'Read the words in photos and screenshots so you can copy them.',
    input: { kind: 'image', multiple: true, ordered: false },
    keywords: ['ocr', 'copy text', 'recognize', 'read', 'scan', 'receipt', 'extract', 'words'],
    ready: true,
  },
  {
    id: 'qr-code',
    name: 'QR code maker',
    category: 'image',
    shelf: 'make',
    added: '2026-12-03',
    accent: 'mint',
    blurb: 'Turn a link, text or your Wi-Fi into a code anyone can scan.',
    input: null,
    keywords: ['qr', 'barcode', 'wifi', 'url', 'scan', 'link', 'svg', 'code'],
    ready: true,
  },
];

export function getTool(id: string | undefined): ToolInfo | undefined {
  return TOOLS.find((t) => t.id === id);
}

export const toolPath = (id: string) => `/tools/${id}`;

export type CategoryFilter = 'all' | ToolCategory;

/** Normalise for search: lowercase, no accents, single spaces. */
const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Tools in the chosen category whose name or blurb contains every word of the
 * query, in any order. An empty query matches everything.
 */
export function filterTools(
  tools: readonly ToolInfo[],
  category: CategoryFilter,
  query: string,
): ToolInfo[] {
  const words = fold(query).split(' ').filter(Boolean);
  return tools.filter((t) => {
    if (category !== 'all' && t.category !== category) return false;
    const haystack = fold(`${t.name} ${t.blurb} ${(t.keywords ?? []).join(' ')}`);
    return words.every((w) => haystack.includes(w));
  });
}

/**
 * How well one tool matches a query, for the command palette: 0 means no
 * match. Every word has to hit somewhere; a word that starts the name or a
 * name word beats a keyword, which beats the blurb.
 */
export function matchScore(tool: ToolInfo, query: string): number {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return 1;
  const name = fold(tool.name);
  const nameWords = name.split(' ');
  const keywords = (tool.keywords ?? []).map(fold);
  const blurb = fold(tool.blurb);
  let score = 0;
  for (const w of words) {
    if (name.startsWith(w)) score += 8;
    else if (nameWords.some((n) => n.startsWith(w))) score += 6;
    else if (name.includes(w)) score += 4;
    else if (keywords.some((k) => k.startsWith(w))) score += 3;
    else if (keywords.some((k) => k.includes(w)) || blurb.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

const DAY = 86_400_000;
/** A tool stays new for this many days after it went live... */
export const NEW_FOR_DAYS = 30;
/** ...and only the most recent few get the badge, so it still means something. */
export const NEW_AT_MOST = 6;

/**
 * Ids of the tools to badge as new on `today`: added in the last
 * NEW_FOR_DAYS days, newest first, at most NEW_AT_MOST. Same-day ties keep
 * registry order, newest registry entry first.
 */
export function newToolIds(tools: readonly ToolInfo[], today: Date): Set<string> {
  const now = today.getTime();
  const fresh = tools
    .map((tool, index) => ({ tool, index, at: Date.parse(`${tool.added}T00:00:00Z`) }))
    .filter((r) => Number.isFinite(r.at) && r.at <= now && now - r.at < NEW_FOR_DAYS * DAY)
    .sort((a, b) => b.at - a.at || b.index - a.index)
    .slice(0, NEW_AT_MOST);
  return new Set(fresh.map((r) => r.tool.id));
}

/** Id of a shelf's heading on the home page. */
export const shelfHeadingId = (id: ToolShelf) => `shelf-${id}`;

/** Tools grouped by shelf, in shelf order; empty shelves are left out. */
export function byShelf(tools: readonly ToolInfo[]): { shelf: ShelfInfo; tools: ToolInfo[] }[] {
  return SHELVES.map((shelf) => ({
    shelf,
    tools: tools.filter((t) => t.shelf === shelf.id),
  })).filter((g) => g.tools.length > 0);
}

/** Tools that match the query, best first; ties keep registry order. */
export function rankTools(tools: readonly ToolInfo[], query: string): ToolInfo[] {
  return tools
    .map((tool, index) => ({ tool, index, score: matchScore(tool, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.tool);
}
