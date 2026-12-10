/*
 * The QR scene's story in plain numbers (scene units, y down), shared by the
 * flat scene, the 3D layer and the tests. A low play table holds a wall of
 * 5 x 5 toy blocks, each with its piece of the real code on its face. Pip
 * stands in front with a basket of blocks on its left arm: for each block it
 * picks one out, winds up and tosses it, and the block lands in its slot,
 * the bottom row first. Then a phone's beam sweeps the finished wall, and in
 * the finale the blocks close up and lose their colours, so the wall reads
 * as one clean code.
 *
 * A block lands exactly when the flat scene counts it (`laidAt`), so the
 * helper riding the top of the wall stays in step with both.
 */

/** The flat scene's size. */
export const BLOCKS_W = 300;
export const BLOCKS_H = 180;
export const TABLE_Y = 156;
/** The wall is this many blocks across and high. */
export const N = 5;
export const SIDE = 90;
export const WALL = { x: 190, y: TABLE_Y - SIDE - 2 };
export const CELL = SIDE / N;
export const BUILD_END = 0.74;
export const SCAN_END = 0.96;

/** Pip in 3D: this many times its model size, on the floor left of the table. */
export const BLOCKS_SCALE = 2;
export const BLOCKS_FLOOR = 178;
export const BLOCKS_Z = 22;
export const BLOCKS_X = 116;
/** How far Pip turns toward the wall. */
export const BLOCKS_TURN = 0.55;
/** The gap between blocks while they are toys; it closes in the finale. */
export const GAP = 1.2;

/** Steps of one block's trip, as shares of its slice: pick it out, wind up, let go. */
export const TRIP = { pick: 0.3, wind: 0.55 };
/** Where the paw lets go (scene point, y down) when the real spot is not known. */
export const RELEASE = { x: 152, y: 94, z: 24 };
/** How far above the higher end a toss arcs. */
export const ARC = 28;
/** A landed block bounces for this share of the next slice. */
export const SETTLE = 0.35;

/** Finale beats, seconds after the scan ends. */
export const BLOCKS_FINALE = { close: 0.5, ripple: 0.9, logo: 0.45, cheer: 0.6 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** A piece of a module inside one block, in block units (0..1 from its top left). */
export interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The dark modules of a size x size code that fall inside the block at
 * (row, col), clipped to it. A module on a seam is shared: each block keeps
 * its own part, so the blocks side by side show the whole code.
 */
export function pieces(
  size: number,
  dark: (r: number, c: number) => boolean,
  row: number,
  col: number,
) {
  const out: Piece[] = [];
  if (size <= 0) return out;
  const m = N / size;
  const r0 = Math.floor(row / m);
  const c0 = Math.floor(col / m);
  for (let r = r0; r < size && r * m < row + 1; r++) {
    for (let c = c0; c < size && c * m < col + 1; c++) {
      if (!dark(r, c)) continue;
      const x0 = Math.max(c * m, col);
      const y0 = Math.max(r * m, row);
      const x1 = Math.min((c + 1) * m, col + 1);
      const y1 = Math.min((r + 1) * m, row + 1);
      if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6) continue;
      out.push({ x: x0 - col, y: y0 - row, w: x1 - x0, h: y1 - y0 });
    }
  }
  return out;
}

/** Blocks are laid from the bottom row up, left to right: the order of the block at (row, col). */
export const layOrder = (row: number, col: number) => (N - 1 - row) * N + col;
/** The block laid in turn i. */
export const blockAt = (i: number) => ({ row: N - 1 - Math.floor(i / N), col: i % N });

/** How far along the build is, in blocks (block i lands at i + 0.5). */
export const buildU = (progress: number) => {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return (Math.min(p, BUILD_END) / BUILD_END) * N * N;
};

/** Blocks in the wall at progress p: the same count the flat scene shows. */
export const laidAt = (progress: number) => {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return Math.min(N * N, Math.round((p / BUILD_END) * N * N));
};

export type BlocksAct = 'build' | 'scan' | 'finale';
export const blocksAct = (progress: number): BlocksAct => {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return p >= 1 ? 'finale' : p >= BUILD_END ? 'scan' : 'build';
};

/** How much of the wall the scan has covered, top down, 0 to 1. */
export const sweptAt = (progress: number) => {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  return clamp01((p - BUILD_END) / (SCAN_END - BUILD_END));
};

/** The middle of a block's slot in the wall, in the world (y up). */
export function slot(row: number, col: number): Pt3 {
  return {
    x: WALL.x + col * CELL + CELL / 2,
    y: -(WALL.y + row * CELL + CELL / 2),
    z: 0,
  };
}

export type BlockWhere = 'basket' | 'paw' | 'fly' | 'wall';

/**
 * Where block i is at progress p: waiting in the basket, in Pip's paw, in
 * the air (k from 0 to 1) or in the wall (`settle` from 0 to 1 while it
 * bounces after landing, then 1).
 */
export function blockState(i: number, progress: number) {
  const u = buildU(progress);
  const k = u - i + 0.5;
  if (k >= 1 || blocksAct(progress) !== 'build') {
    return { where: 'wall' as BlockWhere, k: 1, settle: clamp01((k - 1) / SETTLE) };
  }
  if (k < TRIP.pick * 0.75) return { where: 'basket' as BlockWhere, k: 0, settle: 0 };
  if (k < TRIP.wind) return { where: 'paw' as BlockWhere, k: 0, settle: 0 };
  return { where: 'fly' as BlockWhere, k: (k - TRIP.wind) / (1 - TRIP.wind), settle: 0 };
}

/**
 * A point along a block's toss from `from` (where the paw let go) to its
 * slot, k from 0 to 1. It rises ARC above the higher end, so even the top
 * row is reached from above, and drops in.
 */
export function tossAt(from: Pt3, to: Pt3, k: number): Pt3 {
  const e = clamp01(k);
  const lift = ARC + Math.abs(from.y - to.y) / 2;
  return {
    x: mix(from.x, to.x, e),
    y: mix(from.y, to.y, e) + 4 * lift * e * (1 - e),
    z: mix(from.z, to.z, e) + Math.sin(e * Math.PI) * 6,
  };
}

/** The tumble of a block in the air: a full turn and a bit, ending square. */
export const tumble = (k: number) => (1 - smooth(k)) * Math.PI * 2.5;

export type BlocksStep = 'pick' | 'wind' | 'toss' | 'scan' | 'finale';

/** What Pip is doing at progress p, and how far along the step it is (0 to 1). */
export function blocksPlan(progress: number) {
  const act = blocksAct(progress);
  if (act === 'finale') return { step: 'finale' as BlocksStep, block: N * N, k: 1 };
  if (act === 'scan') return { step: 'scan' as BlocksStep, block: N * N, k: sweptAt(progress) };
  const u = buildU(progress);
  const block = Math.min(N * N - 1, Math.floor(u + 0.5));
  const k = clamp01(u - block + 0.5);
  if (k < TRIP.pick) return { step: 'pick' as BlocksStep, block, k: k / TRIP.pick };
  if (k < TRIP.wind)
    return { step: 'wind' as BlocksStep, block, k: (k - TRIP.pick) / (TRIP.wind - TRIP.pick) };
  return { step: 'toss' as BlocksStep, block, k: (k - TRIP.wind) / (1 - TRIP.wind) };
}

/** The finale's beats at s seconds after the scan ends. */
export function blocksFinale(s: number) {
  const f = BLOCKS_FINALE;
  return {
    /** Gaps closing and colours fading, 0 to 1. */
    close: smooth(s / f.close),
    /** A wave of little hops across the wall, from the bottom left: block i's hop at s. */
    ripple: (row: number, col: number) => {
      const start = 0.15 + ((N - 1 - row + col) / (2 * N - 2)) * (f.ripple - 0.35);
      return Math.sin(clamp01((s - start) / 0.2) * Math.PI);
    },
    /** The logo pressed into the middle, 0 to 1 with a little overshoot. */
    logo: s < f.logo ? 0 : 1 - Math.exp(-(s - f.logo) * 9) * Math.cos((s - f.logo) * 14),
    cheer: smooth((s - f.cheer) / 0.25),
    hop: Math.sin(clamp01((s - f.cheer) / 0.45) * Math.PI),
  };
}
