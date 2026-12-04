import { describe, expect, it } from 'vitest';
import { collageName, collagePixels, leanOf, photoBox } from './collage';
import {
  boardSize,
  fitTree,
  layoutsFor,
  MAX_PHOTOS,
  MIN_SHARE,
  moveSeam,
  placeFrames,
  type Frame,
} from './collage-layout';

const squares = (n: number) => Array.from({ length: n }, () => 1);
const overlap = (a: Frame, b: Frame) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.01 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.01;

describe('collage layouts', () => {
  it('gives every photo a frame of its own inside the board, in every layout', () => {
    for (let n = 1; n <= MAX_PHOTOS; n++) {
      for (const aspect of [1, 9 / 16, 16 / 9]) {
        const board = boardSize(aspect);
        const layouts = layoutsFor(squares(n), aspect);
        expect(new Set(layouts.map((l) => l.id)).size).toBe(layouts.length);
        for (const { tree, id } of layouts) {
          const { frames } = placeFrames(tree, board, 20);
          expect(frames, `${n} ${id}`).toHaveLength(n);
          frames.forEach((f, i) => {
            expect(f.width).toBeGreaterThan(40);
            expect(f.height).toBeGreaterThan(40);
            expect(f.x).toBeGreaterThanOrEqual(19.99);
            expect(f.x + f.width).toBeLessThanOrEqual(board.width - 19.99);
            expect(f.y + f.height).toBeLessThanOrEqual(board.height - 19.99);
            for (const g of frames.slice(i + 1)) expect(overlap(f, g)).toBe(false);
          });
        }
      }
    }
  });

  it('offers several layouts from two photos up', () => {
    expect(layoutsFor([1], 1).map((l) => l.id)).toEqual(['fit']);
    for (let n = 2; n <= MAX_PHOTOS; n++)
      expect(layoutsFor(squares(n), 1).length).toBeGreaterThanOrEqual(5);
  });

  it('hardly crops in the first layout', () => {
    const aspects = [1.5, 1.5, 0.67, 1.5, 0.75];
    const { frames } = placeFrames(fitTree(aspects, 1), boardSize(1), 0);
    frames.forEach((f, i) => {
      const off = Math.abs(Math.log(f.width / f.height / (aspects[i] ?? 1)));
      expect(off).toBeLessThan(0.35);
    });
    // Two wide photos on a square go under each other, two tall ones side by side.
    expect(fitTree([2, 2], 1)).toMatchObject({ dir: 'col' });
    expect(fitTree([0.5, 0.5], 1)).toMatchObject({ dir: 'row' });
  });

  it('moves a seam, keeps the neighbours where they are and stops at the limit', () => {
    const tree = layoutsFor(squares(3), 1).find((l) => l.id === 'side')?.tree ?? 'photo';
    const board = boardSize(1);
    const before = placeFrames(tree, board, 0);
    expect(before.seams).toHaveLength(2);
    const seam = before.seams[0];
    if (!seam) throw new Error('no seam');
    expect(seam.share).toBeCloseTo(0.5);
    const after = placeFrames(tree, board, 0, moveSeam(tree, {}, seam, 0.7));
    expect(after.frames[0]?.width).toBeCloseTo((2000 / 3) * 0.7);
    expect(after.frames[2]?.x).toBeCloseTo(before.frames[2]?.x ?? 0);
    const far = placeFrames(tree, board, 0, moveSeam(tree, {}, seam, -3));
    expect(far.seams[0]?.share).toBeCloseTo(MIN_SHARE);
    expect(moveSeam(tree, {}, { path: '9', index: 0 }, 0.4)).toEqual({});
    expect(moveSeam(tree, {}, seam, Number.NaN)).toEqual({});
  });

  it('ignores sizes left over from another layout', () => {
    const tree = layoutsFor(squares(2), 1).find((l) => l.id === 'side')?.tree ?? 'photo';
    const plain = placeFrames(tree, boardSize(1), 10);
    expect(placeFrames(tree, boardSize(1), 10, { '': [1, 2, 3] })).toEqual(plain);
  });
});

describe('collage drawing numbers', () => {
  it('works out pixels and the file name', () => {
    expect(collagePixels(1, 1920)).toEqual({ width: 1920, height: 1920 });
    expect(collagePixels(9 / 16, 1920)).toEqual({ width: 1080, height: 1920 });
    expect(collagePixels(3 / 2, 3000)).toEqual({ width: 3000, height: 2000 });
    expect(collageName('image/png', new Date(2026, 0, 5))).toBe('collage-2026-01-05.png');
    expect(collageName('image/jpeg', new Date(2026, 10, 25))).toBe('collage-2026-11-25.jpg');
  });

  it('leaves a print a thicker border at the bottom and never leans two the same way in a row', () => {
    const frame = { x: 0, y: 0, width: 400, height: 300 };
    expect(photoBox(frame, 'flat')).toBe(frame);
    const inside = photoBox(frame, 'prints');
    expect(300 - inside.y - inside.height).toBeGreaterThan(inside.y * 2);
    for (let i = 0; i < 12; i++) expect(leanOf(i, frame)).not.toBe(leanOf(i + 1, frame));
    expect(Math.abs(leanOf(0, { ...frame, height: 900 }))).toBeLessThan(Math.abs(leanOf(0, frame)));
  });
});
