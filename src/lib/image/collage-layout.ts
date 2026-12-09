// Collage layouts: a board is cut into rows and columns, over and over, until
// there is one frame per photo. No canvas here, so it is easy to test.

/** Where one photo goes on the board, in board units. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A cut of the board (or of one of its parts) into rows or columns. */
export interface Split {
  /** "row" puts its parts side by side, "col" puts them under each other. */
  dir: 'row' | 'col';
  parts: LayoutNode[];
  /** How much room each part gets, compared with its neighbours. */
  sizes: number[];
}

/** A part of a layout: a photo frame, or a split into more parts. */
export type LayoutNode = 'photo' | Split;

/** A named layout, as the layout picker lists it. */
export interface Layout {
  id: string;
  name: string;
  tree: LayoutNode;
}

/** A gap between two parts that can be dragged to give one of them more room. */
export interface Seam {
  /** Which split, as the part numbers on the way down to it. */
  path: string;
  /** Between this part and the next one. */
  index: number;
  dir: 'row' | 'col';
  frame: Frame;
  /** Length shared by the two parts along the cut, in board units. */
  span: number;
  /** Share of that length the first part has, 0 to 1. */
  share: number;
}

/** Sizes changed by hand, by the path of the split. */
export type SizeChanges = Readonly<Record<string, readonly number[]>>;

export const MAX_PHOTOS = 12;
/** A part never gets smaller than this share of the two parts at a seam. */
export const MIN_SHARE = 0.15;
/** The board's short side in board units. */
export const BOARD = 1000;

export function boardSize(aspect: number) {
  return aspect >= 1
    ? { width: BOARD * aspect, height: BOARD }
    : { width: BOARD, height: BOARD / aspect };
}

const split = (dir: Split['dir'], parts: LayoutNode[], sizes?: number[]): LayoutNode =>
  parts.length === 1 && parts[0] ? parts[0] : { dir, parts, sizes: sizes ?? parts.map(() => 1) };

const line = (dir: Split['dir'], n: number) =>
  split(
    dir,
    Array.from({ length: n }, (): LayoutNode => 'photo'),
  );

/** `n` shared out over `groups` as evenly as it goes, the smaller ones first. */
function spread(n: number, groups: number): number[] {
  const low = Math.floor(n / groups);
  const extra = n - low * groups;
  return Array.from({ length: groups }, (_, i) => low + (i >= groups - extra ? 1 : 0));
}

const across = (dir: Split['dir']) => (dir === 'row' ? 'col' : 'row');

const grid = (counts: readonly number[], dir: Split['dir']) =>
  split(
    dir,
    counts.map((c) => line(across(dir), c)),
  );

/** One big photo with the others packed beside (or under) it. */
function feature(n: number, dir: Split['dir'], last = false): LayoutNode {
  const rest = n - 1;
  const lanes = rest > 8 ? 3 : rest > 4 ? 2 : 1;
  const others = grid(spread(rest, lanes), dir);
  const sizes = [lanes === 1 ? 2 : 1.4, 1];
  return last
    ? split(dir, [others, 'photo'], sizes.reverse())
    : split(dir, ['photo', others], sizes);
}

/**
 * Rows of whole photos: each row is as tall as its photos need to share its
 * width, and the rows are chosen so together they come closest to the board.
 */
export function fitTree(aspects: readonly number[], boardAspect: number): LayoutNode {
  const n = aspects.length;
  if (n < 2) return 'photo';
  let best: { score: number; rows: number[][] } | null = null;
  for (let cuts = 0; cuts < 1 << (n - 1); cuts++) {
    const rows: number[][] = [[]];
    for (let i = 0; i < n; i++) {
      rows.at(-1)?.push(aspects[i] ?? 1);
      if (i < n - 1 && cuts & (1 << i)) rows.push([]);
    }
    const heights = rows.map((r) => 1 / r.reduce((s, a) => s + a, 0));
    const total = heights.reduce((s, h) => s + h, 0);
    const even = Math.log(Math.max(...heights) / Math.min(...heights));
    // Cropping matters most; after that, rows of about the same height look calmer.
    const score = Math.abs(Math.log(total * boardAspect)) + even * 0.25;
    if (!best || score < best.score) best = { score, rows };
  }
  const rows = best?.rows ?? [[...aspects]];
  return split(
    'col',
    rows.map((r) =>
      split(
        'row',
        r.map(() => 'photo'),
        [...r],
      ),
    ),
    rows.map((r) => 1 / r.reduce((s, a) => s + a, 0)),
  );
}

/** Every layout offered for these photos, the least cropped one first. */
export function layoutsFor(aspects: readonly number[], boardAspect: number): Layout[] {
  const n = aspects.length;
  const list: Layout[] = [
    { id: 'fit', name: 'Least cropping', tree: fitTree(aspects, boardAspect) },
  ];
  if (n < 2) return list;
  const seen = new Set<string>();
  const add = (id: string, name: string, tree: LayoutNode) => {
    const key = JSON.stringify(tree);
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ id, name, tree });
  };
  const root = Math.max(1, Math.round(Math.sqrt(n)));
  if (n > 3) {
    for (const r of [root, root + 1, root - 1]) {
      if (r < 2 || r >= n) continue;
      add(`rows-${r}`, `${r} rows`, grid(spread(n, r), 'col'));
      add(`cols-${r}`, `${r} columns`, grid(spread(n, r), 'row'));
    }
  }
  if (n < 5) {
    add('side', 'Side by side', line('row', n));
    add('stack', 'Stacked', line('col', n));
  }
  if (n > 2) {
    add('big-left', 'Big photo on the left', feature(n, 'row'));
    add('big-top', 'Big photo on top', feature(n, 'col'));
    add('big-right', 'Big photo on the right', feature(n, 'row', true));
    add('big-bottom', 'Big photo at the bottom', feature(n, 'col', true));
  } else {
    add('wide-left', 'Bigger on the left', split('row', ['photo', 'photo'], [2, 1]));
    add('tall-top', 'Bigger on top', split('col', ['photo', 'photo'], [2, 1]));
  }
  return list;
}

/** Cut the board up. `gap` is the space between frames and around them. */
export function placeFrames(
  tree: LayoutNode,
  board: { width: number; height: number },
  gap: number,
  changes: SizeChanges = {},
): { frames: Frame[]; seams: Seam[] } {
  const frames: Frame[] = [];
  const seams: Seam[] = [];
  const walk = (node: LayoutNode, at: Frame, path: string) => {
    if (node === 'photo') {
      frames.push(at);
      return;
    }
    const own = changes[path];
    const sizes = own && own.length === node.parts.length ? own : node.sizes;
    const sum = sizes.reduce((s, v) => s + v, 0);
    const row = node.dir === 'row';
    const room = (row ? at.width : at.height) - gap * (node.parts.length - 1);
    let from = row ? at.x : at.y;
    node.parts.forEach((part, i) => {
      const size = (room * (sizes[i] ?? 1)) / sum;
      const box = row
        ? { x: from, y: at.y, width: size, height: at.height }
        : { x: at.x, y: from, width: at.width, height: size };
      walk(part, box, `${path}${i}`);
      if (i < node.parts.length - 1) {
        const next = (room * (sizes[i + 1] ?? 1)) / sum;
        seams.push({
          path,
          index: i,
          dir: node.dir,
          frame: row
            ? { x: from + size, y: at.y, width: gap, height: at.height }
            : { x: at.x, y: from + size, width: at.width, height: gap },
          span: size + next,
          share: size / (size + next),
        });
      }
      from += size + gap;
    });
  };
  walk(tree, { x: gap, y: gap, width: board.width - gap * 2, height: board.height - gap * 2 }, '');
  return { frames, seams };
}

/** The sizes of the split at `path` after its seam moved to `share`. */
export function moveSeam(
  tree: LayoutNode,
  changes: SizeChanges,
  seam: Pick<Seam, 'path' | 'index'>,
  share: number,
): SizeChanges {
  let node: LayoutNode | undefined = tree;
  for (const step of seam.path) node = node === 'photo' ? undefined : node?.parts[Number(step)];
  if (!node || node === 'photo') return changes;
  const own = changes[seam.path];
  const sizes = [...(own && own.length === node.parts.length ? own : node.sizes)];
  const a = sizes[seam.index];
  const b = sizes[seam.index + 1];
  if (a === undefined || b === undefined || !Number.isFinite(share)) return changes;
  const s = Math.min(1 - MIN_SHARE, Math.max(MIN_SHARE, share));
  sizes[seam.index] = (a + b) * s;
  sizes[seam.index + 1] = (a + b) * (1 - s);
  return { ...changes, [seam.path]: sizes };
}
