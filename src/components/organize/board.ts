import type { I18n } from '../../i18n';
import type { OrganizeSlot } from '../../lib/pdf/organize';
import type { PdfPages } from '../drop/preview';
import type { Accent } from '../ui/accent';

/** One tile on the board. `file` is the queue item id; pages are 1-based. */
export type Tile =
  | { id: string; kind: 'page'; file: string; page: number; turns: number }
  | { id: string; kind: 'blank'; turns: number };

export interface Deck {
  /** Queue item id. */
  id: string;
  count: number;
}

let made = 0;
const nextId = (prefix: string) => `${prefix}-${++made}`;

/** Every page of a file, in its own order. */
export const deckTiles = (deck: Deck): Tile[] =>
  Array.from({ length: deck.count }, (_, i) => ({
    id: nextId('p'),
    kind: 'page' as const,
    file: deck.id,
    page: i + 1,
    turns: 0,
  }));

/**
 * Keep the board in step with the file list: pages of a removed file go,
 * a newly opened file's pages join at the end. Returns the same array when
 * nothing changed, so callers can skip a render.
 */
export function syncDecks(
  tiles: readonly Tile[],
  seen: readonly string[],
  decks: readonly Deck[],
): { tiles: Tile[]; seen: string[] } {
  const ids = new Set(decks.map((d) => d.id));
  let next = tiles.filter((t) => t.kind === 'blank' || ids.has(t.file));
  const fresh = decks.filter((d) => !seen.includes(d.id));
  for (const d of fresh) next = [...next, ...deckTiles(d)];
  // Blank pages alone have nothing to stand next to; clear the board.
  if (!next.some((t) => t.kind === 'page')) next = [];
  const changed = next.length !== tiles.length || next.some((t, i) => t !== tiles[i]);
  const seenChanged = fresh.length > 0 || seen.some((s) => !ids.has(s));
  return {
    tiles: changed ? next : (tiles as Tile[]),
    seen: seenChanged ? decks.map((d) => d.id) : (seen as string[]),
  };
}

/** Move the tile at `from` so it sits at `to`. */
export function moveTile(tiles: readonly Tile[], from: number, to: number): Tile[] {
  if (from === to || from < 0 || from >= tiles.length) return [...tiles];
  const next = [...tiles];
  const [tile] = next.splice(from, 1);
  if (tile) next.splice(Math.max(0, Math.min(next.length, to)), 0, tile);
  return next;
}

/** A copy of the tile right after it. */
export function duplicateTile(tiles: readonly Tile[], at: number): Tile[] {
  const tile = tiles[at];
  if (!tile) return [...tiles];
  const next = [...tiles];
  next.splice(at + 1, 0, { ...tile, id: nextId(tile.kind === 'page' ? 'p' : 'b') });
  return next;
}

/** A blank page right after `at` (-1 puts it first). */
export function insertBlank(tiles: readonly Tile[], at: number): Tile[] {
  const next = [...tiles];
  next.splice(at + 1, 0, { id: nextId('b'), kind: 'blank', turns: 0 });
  return next;
}

export const removeTile = (tiles: readonly Tile[], at: number): Tile[] =>
  tiles.filter((_, i) => i !== at);

export const turnTile = (tiles: readonly Tile[], at: number, by: 1 | -1): Tile[] =>
  tiles.map((t, i) => (i === at ? { ...t, turns: t.turns + by } : t));

/** True when the board is just every file's pages, in file order, untouched. */
export function isUntouched(tiles: readonly Tile[], decks: readonly Deck[]): boolean {
  const start = decks.flatMap((d) => Array.from({ length: d.count }, (_, i) => `${d.id}:${i + 1}`));
  return (
    tiles.length === start.length &&
    tiles.every(
      (t, i) =>
        t.kind === 'page' && ((t.turns % 4) + 4) % 4 === 0 && `${t.file}:${t.page}` === start[i],
    )
  );
}

/** What the worker needs: file indexes and 0-based pages. */
export function toSlots(tiles: readonly Tile[], files: readonly string[]): OrganizeSlot[] {
  return tiles.map((t) =>
    t.kind === 'blank'
      ? { kind: 'blank', turns: t.turns }
      : { kind: 'page', file: files.indexOf(t.file), page: t.page - 1, turns: t.turns },
  );
}

/** A short history for undo; the newest board is last. */
export function pushHistory(history: readonly Tile[][], tiles: Tile[], limit = 50): Tile[][] {
  return [...history, tiles].slice(-limit);
}

/** File colours on the board, in file list order. */
export const DECK_COLORS: readonly Accent[] = ['sky', 'coral', 'mint', 'sunshine', 'violet'];

/** How each source file shows on the board. */
export interface DeckLook {
  pages: PdfPages;
  name: string;
  /** "A", "B", ... in file list order. */
  letter: string;
  color: Accent;
}

/** How a tile is named in spoken updates, in the page's language. */
export const tileName = (
  tile: Tile,
  decks: Record<string, DeckLook>,
  showLetters: boolean,
  t: I18n['t'],
) => {
  if (tile.kind === 'blank') return t('board.blankPage');
  const deck = decks[tile.file];
  if (!deck) return t('board.page', { page: tile.page });
  return showLetters
    ? t('board.filePage', { file: deck.name, page: tile.page })
    : t('board.original', { page: tile.page });
};
