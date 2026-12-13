import { motion, useMotionValue } from 'framer-motion';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n';
import { toDegrees } from '../../lib/pdf/page-edits';
import { useStillMotion } from '../../useStillMotion';
import { PageThumb } from '../pages/PageThumb';
import { TurnIcon } from '../rotate/PageTurner';
import type { Accent } from '../ui/accent';
import { tileName, type DeckLook, type Tile } from './board';

export type BoardAction =
  /** `live` moves happen mid drag and share the one undo step taken at pickup. */
  | { type: 'move'; from: number; to: number; live?: boolean }
  | { type: 'pickup' }
  | { type: 'dropped'; at: number }
  | { type: 'turn'; at: number; by: 1 | -1 }
  | { type: 'duplicate'; at: number }
  | { type: 'blank'; at: number }
  | { type: 'remove'; at: number };

export interface PageBoardProps {
  tiles: readonly Tile[];
  decks: Record<string, DeckLook>;
  accent: Accent;
  /** Show the file letter on each page (only useful with two or more files). */
  showLetters: boolean;
  onAction: (action: BoardAction) => void;
  /** A tile to put focus on after the next render, by id. */
  focusId: string | null;
  onFocused: () => void;
}

/** Wait this long after a move before the next, so tiles sliding past don't bounce it back. */
const SETTLE_MS = 160;
/** Hold a finger this long on a page to pick it up. */
const LONG_PRESS_MS = 260;
const EDGE = 72;

/**
 * The pages of the new PDF as a grid of paper cards. Drag a card (or hold a
 * finger on it) to move it; the others slide out of the way. Each card can be
 * turned, copied or removed, and a blank page can go after any of them. A
 * focused card answers to the keyboard too (see the hint above the board).
 */
export function PageBoard({
  tiles,
  decks,
  accent,
  showLetters,
  onAction,
  focusId,
  onFocused,
}: PageBoardProps) {
  const { t } = useI18n();
  const still = useStillMotion();
  const list = useRef<HTMLUListElement>(null);
  const latest = useRef(tiles);
  const act = useRef(onAction);
  // Drag listeners live on window for the whole gesture; give them fresh values.
  useLayoutEffect(() => {
    latest.current = tiles;
    act.current = onAction;
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [ghostSize, setGhostSize] = useState({ w: 0, h: 0 });
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  useLayoutEffect(() => {
    if (!focusId) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-tile-id="${focusId}"] [data-tile]`);
    el?.focus({ preventScroll: false });
    onFocused();
  }, [focusId, tiles, onFocused]);

  const startPress = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    const card = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;
    const touch = e.pointerType === 'touch';
    let armed = false;
    let last = { x: startX, y: startY };
    let settleUntil = 0;
    let frame = 0;
    let timer = 0;

    const hitTest = () => {
      if (performance.now() < settleUntil) return;
      const from = latest.current.findIndex((t) => t.id === id);
      const els = list.current?.querySelectorAll<HTMLElement>('[data-tile-id], [data-board-end]');
      if (!els || from < 0) return;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (last.x < r.left || last.x > r.right || last.y < r.top || last.y > r.bottom) continue;
        const over = el.dataset.tileId;
        const to = over
          ? latest.current.findIndex((t) => t.id === over)
          : latest.current.length - 1;
        if (to >= 0 && to !== from) {
          act.current({ type: 'move', from, to, live: true });
          settleUntil = performance.now() + SETTLE_MS;
        }
        return;
      }
    };

    const loop = () => {
      // Scroll when the page is held near the top or bottom of the screen.
      const h = window.innerHeight;
      const speed =
        last.y < EDGE ? -(EDGE - last.y) / 4 : last.y > h - EDGE ? (last.y - (h - EDGE)) / 4 : 0;
      if (speed) window.scrollBy(0, speed);
      hitTest();
      frame = requestAnimationFrame(loop);
    };

    const arm = () => {
      armed = true;
      const r = card.getBoundingClientRect();
      const offX = startX - r.left;
      const offY = startY - r.top;
      gx.set(last.x - offX);
      gy.set(last.y - offY);
      setGhostSize({ w: r.width, h: r.height });
      act.current({ type: 'pickup' });
      setDragId(id);
      move.offX = offX;
      move.offY = offY;
      frame = requestAnimationFrame(loop);
      if (touch && 'vibrate' in navigator) navigator.vibrate?.(8);
    };

    const move = {
      offX: 0,
      offY: 0,
      handle: (ev: PointerEvent) => {
        last = { x: ev.clientX, y: ev.clientY };
        if (!armed) {
          const far = Math.hypot(last.x - startX, last.y - startY) > (touch ? 10 : 5);
          // A finger that moves before the hold is a scroll, not a drag.
          if (far && touch) return stop();
          if (far) arm();
          return;
        }
        gx.set(last.x - move.offX);
        gy.set(last.y - move.offY);
      },
    };

    const blockScroll = (ev: TouchEvent) => {
      if (armed) ev.preventDefault();
    };

    const stop = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move.handle);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('touchmove', blockScroll);
      cleanup.current = null;
      if (armed) {
        setDragId(null);
        const at = latest.current.findIndex((t) => t.id === id);
        list.current
          ?.querySelector<HTMLElement>(`[data-tile-id="${id}"] [data-tile]`)
          ?.focus({ preventScroll: true });
        if (at >= 0) act.current({ type: 'dropped', at });
      }
    };

    cleanup.current?.();
    cleanup.current = stop;
    window.addEventListener('pointermove', move.handle);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('touchmove', blockScroll, { passive: false });
    if (touch) timer = window.setTimeout(arm, LONG_PRESS_MS);
  };

  const columns = () => {
    const el = list.current;
    if (!el) return 1;
    return Math.max(1, getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length);
  };

  const onKey = (index: number) => (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns(),
      ArrowDown: columns(),
    };
    const by = step[e.key];
    const count = latest.current.length;
    if (by !== undefined) {
      e.preventDefault();
      const to = Math.max(0, Math.min(count - 1, index + by));
      if (to === index) return;
      if (e.shiftKey) act.current({ type: 'move', from: index, to });
      else focusAt(to);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      focusAt(e.key === 'Home' ? 0 : count - 1);
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      act.current({ type: 'turn', at: index, by: e.shiftKey ? -1 : 1 });
    } else if (e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      act.current({ type: 'duplicate', at: index });
    } else if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      act.current({ type: 'blank', at: index });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      act.current({ type: 'remove', at: index });
    }
  };

  const focusAt = (i: number) =>
    list.current?.querySelectorAll<HTMLElement>('[data-tile]')[i]?.focus();

  const dragged = dragId ? tiles.find((t) => t.id === dragId) : undefined;
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 420, damping: 34 };

  return (
    <>
      <ul
        ref={list}
        aria-label={t('board.list')}
        className="grid grid-cols-2 gap-x-4 gap-y-5 min-[420px]:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5"
        style={{ '--board': `var(--${accent})` } as CSSProperties}
        data-testid="page-board"
      >
        {tiles.map((tile, i) => (
          <motion.li
            key={tile.id}
            layout={still ? false : 'position'}
            transition={spring}
            data-tile-id={tile.id}
            className="group/tile relative"
          >
            <TileCard
              tile={tile}
              index={i}
              count={tiles.length}
              decks={decks}
              showLetters={showLetters}
              lifted={tile.id === dragId}
              onPointerDown={(e) => startPress(e, tile.id)}
              onKeyDown={onKey(i)}
              onAction={(a) => act.current(a)}
            />
            <InsertButton
              label={t('board.insert', { page: i + 1 })}
              onClick={() => act.current({ type: 'blank', at: i })}
            />
          </motion.li>
        ))}
        <motion.li layout={still ? false : 'position'} transition={spring} data-board-end>
          <button
            type="button"
            onClick={() => act.current({ type: 'blank', at: tiles.length - 1 })}
            className="group/add tap flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-sm font-semibold text-muted transition-colors hover:border-[var(--board)] hover:text-fg"
          >
            <span className="relative grid h-14 w-11 place-items-center rounded-md border-2 border-current bg-canvas/40 transition-transform duration-200 group-hover/add:-rotate-3">
              <PlusIcon />
            </span>
            {t('board.addBlank')}
          </button>
        </motion.li>
      </ul>

      {dragged
        ? createPortal(
            <motion.div
              aria-hidden="true"
              className="pointer-events-none fixed top-0 left-0 z-[80]"
              style={{ x: gx, y: gy, width: ghostSize.w, height: ghostSize.h }}
              initial={still ? false : { scale: 1, rotate: 0 }}
              animate={still ? undefined : { scale: 1.06, rotate: -3 }}
              transition={{ type: 'spring', stiffness: 500, damping: 26 }}
            >
              <div
                className="size-full rounded-2xl border-2 border-[var(--ghost)] bg-canvas shadow-[0_24px_48px_-18px_rgb(0_0_0/0.6)] backdrop-blur-xl"
                style={{ '--ghost': `var(--${accent})` } as CSSProperties}
              >
                <Paper tile={dragged} decks={decks} />
              </div>
            </motion.div>,
            document.body,
          )
        : null}
    </>
  );
}

interface TileCardProps {
  tile: Tile;
  index: number;
  count: number;
  decks: Record<string, DeckLook>;
  showLetters: boolean;
  lifted: boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent) => void;
  onAction: (a: BoardAction) => void;
}

function TileCard({
  tile,
  index,
  count,
  decks,
  showLetters,
  lifted,
  onPointerDown,
  onKeyDown,
  onAction,
}: TileCardProps) {
  const deck = tile.kind === 'page' ? decks[tile.file] : undefined;
  const color = deck ? `var(--${deck.color})` : 'var(--muted)';
  const angle = toDegrees(tile.turns);
  const { t } = useI18n();
  const name = tileName(tile, decks, showLetters, t);
  const position = index + 1;
  const label = t(angle ? 'board.tileTurned' : 'board.tile', {
    page: position,
    count,
    name,
    angle,
  });

  return (
    <div style={{ '--deck': color } as CSSProperties}>
      <div
        role="group"
        tabIndex={0}
        aria-label={label}
        aria-roledescription="page"
        aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight R D B Delete"
        data-tile
        data-testid="board-tile"
        data-kind={tile.kind}
        data-source={tile.kind === 'page' ? `${deck?.letter ?? ''}${tile.page}` : 'blank'}
        data-angle={angle}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onContextMenu={(e) => {
          if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch')
            e.preventDefault();
        }}
        className={`relative aspect-square cursor-grab touch-manipulation rounded-2xl border-2 select-none [-webkit-touch-callout:none] active:cursor-grabbing ${
          lifted
            ? 'border-dashed border-[var(--board)] bg-[color-mix(in_srgb,var(--board)_10%,transparent)]'
            : 'border-line bg-canvas/40 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--deck)_60%,transparent)] hover:shadow-[0_14px_30px_-18px_var(--deck)]'
        }`}
      >
        {lifted ? null : <Paper tile={tile} decks={decks} />}

        {!lifted && showLetters && deck ? (
          <span
            aria-hidden="true"
            className="absolute top-2 left-2 grid size-6 place-items-center rounded-full font-display text-xs font-extrabold text-canvas shadow-sm"
            style={{ background: color }}
          >
            {deck.letter}
          </span>
        ) : null}
        {!lifted && angle ? (
          <span
            aria-hidden="true"
            className="absolute bottom-2 left-2 rounded-md bg-canvas/85 px-1.5 py-0.5 text-xs font-bold tabular-nums backdrop-blur-sm"
          >
            {angle}°
          </span>
        ) : null}

        {/* Mouse: tools fade in on hover or focus. Touch: they sit under the card. */}
        <div
          className={`absolute top-1.5 right-1.5 flex flex-col gap-1 opacity-0 transition-opacity duration-150 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:hidden ${lifted ? 'invisible' : ''}`}
        >
          <ToolButtons position={position} index={index} onAction={onAction} />
        </div>
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2 px-1">
        <span className="font-display text-sm font-bold tabular-nums" aria-hidden="true">
          {position}
        </span>
        <span className="truncate text-xs text-muted" aria-hidden="true">
          {tile.kind === 'blank'
            ? t('board.blank')
            : showLetters
              ? t('board.short', { letter: deck?.letter ?? '', page: tile.page })
              : t('board.was', { page: tile.page })}
        </span>
      </div>
      <div className="mt-1.5 hidden grid-cols-3 gap-1 pointer-coarse:grid">
        <ToolButtons position={position} index={index} onAction={onAction} touch />
      </div>
    </div>
  );
}

function ToolButtons({
  position,
  index,
  onAction,
  touch,
}: {
  position: number;
  index: number;
  onAction: (a: BoardAction) => void;
  touch?: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      <IconButton
        label={t('board.turn', { page: position })}
        onClick={() => onAction({ type: 'turn', at: index, by: 1 })}
        touch={touch}
      >
        <TurnIcon dir={1} />
      </IconButton>
      <IconButton
        label={t('board.copy', { page: position })}
        onClick={() => onAction({ type: 'duplicate', at: index })}
        touch={touch}
      >
        <CopyIcon />
      </IconButton>
      <IconButton
        label={t('board.remove', { page: position })}
        onClick={() => onAction({ type: 'remove', at: index })}
        touch={touch}
        danger
      >
        <BinIcon />
      </IconButton>
    </>
  );
}

/** The page itself: the real drawing, or a plain sheet for blank pages. */
function Paper({ tile, decks }: { tile: Tile; decks: Record<string, DeckLook> }) {
  const still = useStillMotion();
  const deck = tile.kind === 'page' ? decks[tile.file] : undefined;
  return (
    <motion.div
      className="absolute inset-y-[8%] right-[19%] left-[19%]"
      initial={false}
      animate={{ rotate: tile.turns * 90 }}
      transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 20 }}
    >
      <span
        className={`relative block size-full overflow-hidden rounded-md shadow-[0_6px_16px_-8px_rgb(0_0_0/0.45)] ${
          tile.kind === 'blank' ? 'bg-white ring-1 ring-black/5' : 'bg-white'
        }`}
      >
        {tile.kind === 'page' && deck ? (
          <PageThumb pages={deck.pages} page={tile.page} />
        ) : (
          <span className="absolute inset-x-[18%] top-[16%] block h-px bg-black/[0.07]" />
        )}
        {/* A strip of the file's colour down the spine, like a tabbed deck. */}
        {deck ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1"
            style={{ background: `var(--${deck.color})` }}
          />
        ) : null}
      </span>
    </motion.div>
  );
}

function InsertButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="tap absolute top-[calc(50%-1.5rem)] -right-2 z-10 grid size-6 translate-x-1/2 place-items-center rounded-full border border-line bg-surface-strong text-muted opacity-0 shadow-soft backdrop-blur-xl transition-[opacity,color,border-color,scale] duration-150 group-hover/tile:opacity-100 hover:scale-110 hover:border-[var(--board)] hover:text-fg focus-visible:opacity-100 sm:-right-2.5 pointer-coarse:hidden"
    >
      <PlusIcon small />
    </button>
  );
}

function IconButton({
  label,
  onClick,
  danger,
  touch,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  touch?: boolean;
  children: ReactNode;
}) {
  const still = useStillMotion();
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      whileTap={still ? undefined : { scale: 0.86 }}
      transition={{ type: 'spring', stiffness: 600, damping: 26 }}
      className={`tap grid place-items-center rounded-lg border bg-surface-strong backdrop-blur-xl transition-colors ${
        touch ? 'h-11 w-full' : 'size-7'
      } ${
        danger
          ? 'border-line text-muted hover:border-coral/50 hover:text-coral'
          : 'border-line text-muted hover:border-[var(--board)] hover:text-fg'
      }`}
    >
      {children}
    </motion.button>
  );
}

const iconProps = {
  viewBox: '0 0 20 20',
  className: 'size-4',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function CopyIcon() {
  return (
    <svg {...iconProps}>
      <rect x="7" y="7" width="9" height="10" rx="1.6" />
      <path d="M13 4.5V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1h.5" />
    </svg>
  );
}

function BinIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 6h12M8 6V4.5h4V6M5.5 6l.8 10h7.4l.8-10" />
    </svg>
  );
}

function PlusIcon({ small }: { small?: boolean }) {
  return (
    <svg {...iconProps} className={small ? 'size-3.5' : 'size-5'}>
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}
