import { describe, expect, it } from 'vitest';
import {
  deckTiles,
  duplicateTile,
  insertBlank,
  isUntouched,
  moveTile,
  pushHistory,
  removeTile,
  syncDecks,
  toSlots,
  turnTile,
  type Tile,
} from './board';

const label = (tiles: Tile[]) =>
  tiles.map((t) => (t.kind === 'blank' ? 'blank' : `${t.file}${t.page}`));

const two = () => [...deckTiles({ id: 'a', count: 3 }), ...deckTiles({ id: 'b', count: 2 })];
const decksAB = [
  { id: 'a', count: 3 },
  { id: 'b', count: 2 },
];

describe('board', () => {
  it('lays out every page of a file with unique ids', () => {
    const tiles = two();
    expect(label(tiles)).toEqual(['a1', 'a2', 'a3', 'b1', 'b2']);
    expect(new Set(tiles.map((t) => t.id)).size).toBe(5);
  });

  it('moves a tile forward and back', () => {
    expect(label(moveTile(two(), 0, 3))).toEqual(['a2', 'a3', 'b1', 'a1', 'b2']);
    expect(label(moveTile(two(), 4, 0))).toEqual(['b2', 'a1', 'a2', 'a3', 'b1']);
    expect(label(moveTile(two(), 1, 99))).toEqual(['a1', 'a3', 'b1', 'b2', 'a2']);
  });

  it('duplicates right after with a new id', () => {
    const next = duplicateTile(two(), 1);
    expect(label(next)).toEqual(['a1', 'a2', 'a2', 'a3', 'b1', 'b2']);
    expect(next[2]?.id).not.toBe(next[1]?.id);
  });

  it('inserts blank pages anywhere, even first', () => {
    expect(label(insertBlank(two(), 2))).toEqual(['a1', 'a2', 'a3', 'blank', 'b1', 'b2']);
    expect(label(insertBlank(two(), -1))[0]).toBe('blank');
  });

  it('removes and turns', () => {
    expect(label(removeTile(two(), 0))).toEqual(['a2', 'a3', 'b1', 'b2']);
    expect(turnTile(turnTile(two(), 1, 1), 1, 1)[1]?.turns).toBe(2);
  });

  it('tells an untouched board from an edited one', () => {
    expect(isUntouched(two(), decksAB)).toBe(true);
    expect(isUntouched(moveTile(two(), 0, 1), decksAB)).toBe(false);
    expect(isUntouched(turnTile(two(), 0, -1), decksAB)).toBe(false);
    let full = two();
    for (let i = 0; i < 4; i++) full = turnTile(full, 0, 1);
    expect(isUntouched(full, decksAB)).toBe(true);
    expect(isUntouched(insertBlank(two(), 0), decksAB)).toBe(false);
  });

  it('keeps in step with the file list', () => {
    const first = syncDecks([], [], [{ id: 'a', count: 2 }]);
    expect(label(first.tiles)).toEqual(['a1', 'a2']);
    const both = [
      { id: 'a', count: 2 },
      { id: 'b', count: 1 },
    ];
    const withB = syncDecks(insertBlank(first.tiles, 0), first.seen, both);
    expect(label(withB.tiles)).toEqual(['a1', 'blank', 'a2', 'b1']);
    const same = syncDecks(withB.tiles, withB.seen, both);
    expect(same.tiles).toBe(withB.tiles);
    expect(same.seen).toBe(withB.seen);
    const noA = syncDecks(withB.tiles, withB.seen, [{ id: 'b', count: 1 }]);
    expect(label(noA.tiles)).toEqual(['blank', 'b1']);
    expect(noA.seen).toEqual(['b']);
    expect(syncDecks(noA.tiles, noA.seen, []).tiles).toEqual([]);
  });

  it('does not add a file twice when only its place in the list changes', () => {
    const a = { id: 'a', count: 1 };
    const b = { id: 'b', count: 1 };
    const one = syncDecks([], [], [a, b]);
    expect(label(syncDecks(one.tiles, one.seen, [b, a]).tiles)).toEqual(['a1', 'b1']);
  });

  it('turns tiles into worker slots', () => {
    const tiles = insertBlank(turnTile(two(), 3, -1), 0);
    expect(toSlots(tiles, ['a', 'b']).slice(0, 5)).toEqual([
      { kind: 'page', file: 0, page: 0, turns: 0 },
      { kind: 'blank', turns: 0 },
      { kind: 'page', file: 0, page: 1, turns: 0 },
      { kind: 'page', file: 0, page: 2, turns: 0 },
      { kind: 'page', file: 1, page: 0, turns: -1 },
    ]);
  });

  it('keeps a bounded history', () => {
    let h: Tile[][] = [];
    for (let i = 0; i < 5; i++) h = pushHistory(h, [], 3);
    expect(h).toHaveLength(3);
  });
});
