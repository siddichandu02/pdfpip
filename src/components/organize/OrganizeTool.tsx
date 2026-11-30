import { AnimatePresence, motion } from 'framer-motion';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useOrganizeJob } from '../../workers/useOrganizeJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue, type QueuedFile } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import type { PdfPagesState } from '../pages/usePdfPages';
import { UndoIcon } from '../rotate/PageTurner';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import type { WaitStep } from '../wait/progress';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { CardsScene } from '../wait/scenes/CardsScene';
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
  tileName,
  DECK_COLORS,
  type Deck,
  type DeckLook,
  type Tile,
} from './board';
import { PageBoard, type BoardAction } from './PageBoard';
import { usePdfDecks } from './usePdfDecks';

const pagesWord = (n: number) => (n === 1 ? '1 page' : `${n} pages`);

const STEPS: readonly WaitStep[] = [
  { id: 'reading', label: 'Reading your PDFs' },
  { id: 'working', label: 'Shuffling the pages' },
  { id: 'packing', label: 'Saving the new file' },
];

interface Board {
  /** The files the board was last synced with. */
  key: string;
  tiles: Tile[];
  seen: string[];
  history: Tile[][];
}

/** The files whose pages are open and drawable, in list order. */
function readyDecks(items: readonly QueuedFile[], states: Record<string, PdfPagesState>): Deck[] {
  return items.flatMap((item) => {
    const s = states[item.id];
    return s?.status === 'ready' ? [{ id: item.id, count: s.pages.count }] : [];
  });
}

/** Organize PDF: lay out every page of one or more PDFs, rearrange, save in a worker. */
export function OrganizeTool({ tool }: { tool: ToolInfo }) {
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useOrganizeJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, STEPS);
  const job = story.job;
  const still = useStillMotion();
  const states = usePdfDecks(queue.items);
  const decks = readyDecks(queue.items, states);
  const deckKey = decks.map((d) => `${d.id}:${d.count}`).join('|');
  const [board, setBoard] = useState<Board>({ key: '', tiles: [], seen: [], history: [] });
  const [lastRun, setLastRun] = useState<Tile[]>([]);
  const thumbs = useThumbnails(job.status === 'running' ? queue.items.map((i) => i.file) : [], 3);

  // Keep the board in step with the file list (adjusted while rendering, so
  // there is no frame with stale pages). Undo can't reach past a file change,
  // since older boards may hold pages of a file that is gone.
  if (board.key !== deckKey) {
    const r = syncDecks(board.tiles, board.seen, decks);
    setBoard({
      key: deckKey,
      tiles: r.tiles,
      seen: r.seen,
      history: r.tiles === board.tiles ? board.history : [],
    });
  }

  const run = (tiles: Tile[]) => {
    const files = queue.items.map((i) => i.file);
    setLastRun(tiles);
    start({
      files,
      slots: toSlots(
        tiles,
        queue.items.map((i) => i.id),
      ),
    });
  };
  const startOver = () => {
    reset();
    queue.clear();
  };

  const swap = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.98 },
      };
  const transition = { duration: 0.22 };

  // Long page grids push the wait card off screen; bring it back up.
  const top = useRef<HTMLDivElement>(null);
  const busy = job.status !== 'idle';
  useEffect(() => {
    const el = top.current;
    if (!busy || !el || el.getBoundingClientRect().top >= 0) return;
    el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [busy, still]);

  const problem = queue.items.find((i) => states[i.id]?.status === 'error');
  const problemState = problem ? states[problem.id] : undefined;

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...swap} transition={transition}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                problem && problemState?.status === 'error' ? (
                  <PdfOpenProblem
                    name={problem.file.name}
                    locked={problemState.locked}
                    accent={tool.accent}
                  />
                ) : queue.items.length ? (
                  <OrganizePanel
                    items={queue.items}
                    states={states}
                    decks={decks}
                    board={board}
                    setBoard={setBoard}
                    accent={tool.accent}
                    onSave={run}
                  />
                ) : null
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...swap}
            transition={transition}
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title="Putting your pages in order"
                steps={STEPS}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <CardsScene accent={tool.accent} progress={story.progress} thumbs={thumbs} />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title="Your PDF is ready"
                fileName={job.name}
                blob={job.blob}
                details={[
                  pagesWord(job.pages),
                  job.blanks ? `${job.blanks} blank` : null,
                  formatBytes(job.blob.size),
                ]
                  .filter(Boolean)
                  .join(', ')
                  .concat('.')}
                downloadLabel="Download PDF"
                actions={[
                  { label: 'Organize another PDF', onClick: startOver },
                  { label: 'Keep editing', onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title="Your pages were not saved"
                message={job.message}
                fileName={job.fileName}
                onRetry={() => run(lastRun)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface OrganizePanelProps {
  items: readonly QueuedFile[];
  states: Record<string, PdfPagesState>;
  decks: Deck[];
  board: Board;
  setBoard: (update: (b: Board) => Board) => void;
  accent: Accent;
  onSave: (tiles: Tile[]) => void;
}

function OrganizePanel({
  items,
  states,
  decks,
  board,
  setBoard,
  accent,
  onSave,
}: OrganizePanelProps) {
  const [said, setSaid] = useState('');
  const [focusId, setFocusId] = useState<string | null>(null);
  const clearFocus = useCallback(() => setFocusId(null), []);
  const { tiles, history } = board;
  const loading = items.some((i) => states[i.id]?.status !== 'ready');
  const showLetters = items.length > 1;

  const looks = useMemo(() => {
    const out: Record<string, DeckLook> = {};
    items.forEach((item, i) => {
      const s = states[item.id];
      if (s?.status !== 'ready') return;
      out[item.id] = {
        pages: s.pages,
        name: item.file.name,
        letter: String.fromCharCode(65 + (i % 26)),
        color: DECK_COLORS[i % DECK_COLORS.length] ?? 'sky',
      };
    });
    return out;
  }, [items, states]);

  const untouched = isUntouched(tiles, decks);
  const ready = !loading && tiles.length > 0 && (!untouched || decks.length > 1);

  const commit = (next: Tile[], message: string, focus?: string | null, record = true) => {
    setBoard((b) => ({
      ...b,
      tiles: next,
      history: record ? pushHistory(b.history, b.tiles) : b.history,
    }));
    setSaid(message);
    if (focus !== undefined) setFocusId(focus);
  };

  const name = (t: Tile | undefined) => (t ? tileName(t, looks, showLetters) : 'page');

  const onAction = (a: BoardAction) => {
    switch (a.type) {
      case 'pickup':
        setBoard((b) => ({ ...b, history: pushHistory(b.history, b.tiles) }));
        return;
      case 'dropped':
        setSaid(`Moved ${name(tiles[a.at])} to position ${a.at + 1}.`);
        return;
      case 'move': {
        const moved = tiles[a.from];
        const next = moveTile(tiles, a.from, a.to);
        if (a.live) {
          setBoard((b) => ({ ...b, tiles: next }));
          return;
        }
        commit(next, `Moved ${name(moved)} to position ${a.to + 1}.`, moved?.id ?? null);
        return;
      }
      case 'turn': {
        const next = turnTile(tiles, a.at, a.by);
        commit(next, `Turned page ${a.at + 1}.`);
        return;
      }
      case 'duplicate': {
        const next = duplicateTile(tiles, a.at);
        commit(next, `Copied page ${a.at + 1}. The copy is page ${a.at + 2}.`, next[a.at + 1]?.id);
        return;
      }
      case 'blank': {
        const next = insertBlank(tiles, a.at);
        commit(next, `Added a blank page at position ${a.at + 2}.`, next[a.at + 1]?.id);
        return;
      }
      case 'remove': {
        if (tiles.length <= 1) {
          setSaid('Keep at least one page. A PDF cannot be empty.');
          return;
        }
        const next = removeTile(tiles, a.at);
        const neighbour = next[Math.min(a.at, next.length - 1)];
        commit(next, `Removed ${name(tiles[a.at])}. Press Ctrl+Z to bring it back.`, neighbour?.id);
      }
    }
  };

  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setBoard((b) => ({ ...b, tiles: prev, history: b.history.slice(0, -1) }));
    setSaid('Undone.');
  };
  const startAgain = () => {
    commit(
      decks.flatMap((d) => deckTiles(d)),
      'Back to the original order.',
    );
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (!history.length) return;
      e.preventDefault();
      e.stopPropagation();
      undo();
    }
  };

  const blanks = tiles.filter((t) => t.kind === 'blank').length;

  return (
    <div
      className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7"
      onKeyDown={onKeyDown}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight">Arrange your pages</h2>
          <p className="mt-1 max-w-prose text-sm text-muted">
            {loading
              ? 'Opening the pages...'
              : 'Drag pages into any order. On a phone, hold a page to pick it up.'}
          </p>
        </div>
        <div className="flex gap-2 text-sm font-semibold">
          <Chip onClick={undo} disabled={!history.length} title="Undo (Ctrl+Z)">
            <UndoIcon />
            Undo
          </Chip>
          <Chip onClick={startAgain} disabled={untouched || loading}>
            <ResetIcon />
            Start over
          </Chip>
        </div>
      </div>

      {showLetters ? (
        <ul aria-label="Pages used from each file" className="mt-4 flex flex-wrap gap-2">
          {items.map((item, i) => {
            const look = looks[item.id];
            const color = `var(--${DECK_COLORS[i % DECK_COLORS.length]})`;
            const used = tiles.filter((t) => t.kind === 'page' && t.file === item.id).length;
            return (
              <li
                key={item.id}
                className="flex max-w-full items-center gap-2 rounded-full border border-line bg-canvas/40 py-1 pr-3 pl-1 text-sm"
              >
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full font-display text-xs font-extrabold text-canvas"
                  style={{ background: color }}
                >
                  {String.fromCharCode(65 + (i % 26))}
                </span>
                <span className="truncate font-semibold">{item.file.name}</span>
                <span className="shrink-0 text-muted">
                  {look ? `${used} of ${look.pages.count}` : 'opening'}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <details className="group mt-4 text-sm text-muted">
        <summary className="w-fit cursor-pointer rounded font-semibold hover:text-fg">
          Keyboard keys
        </summary>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <Key k="Arrow keys">Go to the next page</Key>
          <Key k="Shift + arrows">Move the page</Key>
          <Key k="D">Copy it</Key>
          <Key k="B">Add a blank page after it</Key>
          <Key k="R">Turn it (Shift + R turns it back)</Key>
          <Key k="Delete">Remove it</Key>
          <Key k="Ctrl + Z">Undo</Key>
        </dl>
      </details>

      <p className="sr-only" aria-live="polite">
        {said}
      </p>

      <div className="mt-6">
        {tiles.length ? (
          <PageBoard
            tiles={tiles}
            decks={looks}
            accent={accent}
            showLetters={showLetters}
            onAction={onAction}
            focusId={focusId}
            onFocused={clearFocus}
          />
        ) : (
          <div
            className="grid grid-cols-2 gap-4 min-[420px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
            aria-hidden="true"
          >
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-line" />
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          {loading
            ? 'Opening the pages...'
            : untouched && decks.length < 2
              ? 'Move, copy or add a page to begin.'
              : `The new PDF has ${pagesWord(tiles.length)}${blanks ? `, ${blanks} of them blank` : ''}. Your files are not changed.`}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(tiles)}
          disabled={!ready}
          className="shrink-0"
          icon={<ShuffleIcon />}
        >
          Save PDF
        </Button>
      </div>
    </div>
  );
}

function Key({ k, children }: { k: string; children: ReactNode }) {
  return (
    <>
      <dt>
        <kbd className="rounded-md border border-line bg-canvas/50 px-1.5 py-0.5 font-sans text-xs font-semibold text-fg">
          {k}
        </kbd>
      </dt>
      <dd>{children}</dd>
    </>
  );
}

function Chip({
  children,
  onClick,
  disabled,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line py-1.5 pr-3.5 pl-3 whitespace-nowrap text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40 disabled:hover:border-line disabled:hover:text-muted pointer-coarse:py-3"
    >
      {children}
    </button>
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

function ResetIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4.5 10a5.5 5.5 0 1 0 1.6-3.9" />
      <path d="M4.3 3.5v3.3h3.3" />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg {...iconProps} className="size-5">
      <path d="M3 6h3.5c3 0 4 8 7 8H17M14.5 11.5 17 14l-2.5 2.5" />
      <path d="M3 14h3.5c1.2 0 2-1.2 2.6-2.6M11 8.6C11.6 7.2 12.4 6 13.6 6H17M14.5 3.5 17 6l-2.5 2.5" />
    </svg>
  );
}
