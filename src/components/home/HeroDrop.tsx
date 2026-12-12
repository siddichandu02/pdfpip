import { AnimatePresence, motion } from 'framer-motion';
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n, useLocalTool, type CountKey, type Key } from '../../i18n';
import { toolPath, type ToolInfo } from '../../tools';
import { TOUCH_QUERY, useMedia } from '../../useMedia';
import { useStillMotion } from '../../useStillMotion';
import { handOff } from '../drop/handoff';
import { IMAGE_RULES, PDF_RULES, extensionOf, formatBytes, rulesFor } from '../drop/validate';
import { useIdle } from '../../useIdle';
import type { Arrival } from '../../lib/incoming';
import { ToolIcon } from '../tools/ToolIcon';
import { accentSoft, accentText } from '../ui/accent';
import { accessoryFor } from '../pip/accessories';
import { useHoveredTool, usePageDrop } from './pageDrag';
import { sortFiles, suggestTools, type Sorted } from './suggest';
import { HeroPipLayer, HeroPipStage } from './HeroPipStage';
import { useCaughtPicture, useHeroPip, useLate3D } from './heroPipHooks';

type Say = (key: Key, values?: Record<string, string | number>) => string;
type SayCount = (key: CountKey, count: number) => string;

/** One line about what was picked: the name for one file, counts for more. */
function describe(sorted: Sorted, t: Say, tn: SayCount): string {
  const files = [...sorted.pdf, ...sorted.image];
  const first = files[0];
  if (!first) return '';
  const size = formatBytes(files.reduce((sum, f) => sum + f.size, 0));
  if (files.length === 1) return `${first.name}, ${size}`;
  const pdfs = sorted.pdf.length ? tn('hero.pdfs', sorted.pdf.length) : '';
  const images = sorted.image.length ? tn('hero.images', sorted.image.length) : '';
  const both = pdfs && images ? t('hero.both', { pdfs, images }) : pdfs || images;
  return t('hero.total', { files: both, size });
}

/**
 * A small tag beside the file name when the files came from another app, so
 * it is clear why the home page opened with something already in it.
 */
function ArrivalTag({ how, still }: { how: Arrival; still: boolean }) {
  const { t } = useI18n();
  return (
    <motion.span
      data-testid="hero-arrival"
      data-arrival={how}
      initial={still ? false : { opacity: 0, x: -10, rotate: -6 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.15 }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-mint/14 py-0.5 pr-2.5 pl-2 text-xs font-semibold text-fg ring-1 ring-mint/40"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 text-mint">
        {how === 'shared' ? (
          // A folded paper plane, like the one Pip throws on the hero.
          <path
            d="M1.5 7.2 14.5 1.5 11.2 14.5 7.6 9.4zM7.6 9.4 14.5 1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        ) : (
          // A page coming out of a folder.
          <path
            d="M1.8 5.5V13a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V6.6a1 1 0 0 0-1-1H8L6.6 3.8H2.8a1 1 0 0 0-1 1.7M5.5 10.5 8 8l2.5 2.5M8 8v4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {t(how === 'shared' ? 'hero.shared' : 'hero.opened')}
    </motion.span>
  );
}

/** Names the kind of file that cannot be opened, when there is just one. */
function unsupportedLine(files: File[], t: Say): string {
  if (files.length > 1) return t('hero.cantOpenMany');
  const type = extensionOf(files[0]?.name ?? '')
    .toUpperCase()
    .slice(1);
  return type ? t('hero.cantOpenType', { type }) : t('hero.cantOpenOne');
}

const ACCEPT = [...PDF_RULES.extensions, ...IMAGE_RULES.extensions].join(',');

/** How long the page has to sit untouched before Pip naps. */
const NAP_AFTER = 45_000;

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

/**
 * The home page's first step: drop or pick any file, then choose from the
 * tools that can open it. The files are handed straight to that tool's page.
 */
export function HeroDrop({ className = '', id }: { className?: string; id?: string }) {
  const still = useStillMotion();
  const touch = useMedia(TOUCH_QUERY);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const [ownSorted, setOwnSorted] = useState<Sorted | null>(null);
  // On the home page the whole page takes drops, so the files live there.
  const page = usePageDrop();
  const hovered = useHoveredTool();
  // Pip stands a little taller to show off what it is wearing or holding.
  const showing = over ? null : accessoryFor(hovered);
  const sorted = page ? page.sorted : ownSorted;
  // Left alone for a while with nothing picked, Pip dozes off on the edge.
  const asleep = useIdle(NAP_AFTER, !over && !showing && !sorted);
  const setSorted = page ? page.setSorted : setOwnSorted;
  const headingId = useId();
  const { t, tn } = useI18n();
  const localTool = useLocalTool();

  const usable = sorted ? sorted.pdf.length + sorted.image.length : 0;
  // Suggestions come from the registry; names and blurbs are shown translated.
  const tools =
    sorted && usable ? suggestTools(sorted).map((tool) => localTool(tool.id) ?? tool) : [];
  const unsupported = sorted && usable === 0 ? sorted.other : [];

  // Pip lives in the card's right-hand corner and reacts to all of this.
  const small = useMedia('(max-width: 639px)');
  const stage = useRef<HTMLDivElement>(null);
  const late = useLate3D();
  const [pip, tell] = useHeroPip({
    dragging: over || !!page?.peek,
    caught: tools.length > 0,
    small,
    still,
  });
  const firstFile = sorted ? (sorted.pdf[0] ?? sorted.image[0]) : undefined;
  const picture = useCaughtPicture(firstFile, late.mode === 'ready' && tools.length > 0);

  const take = (files: File[]) => {
    if (files.length) setSorted(sortFiles(files));
  };
  const open = () => input.current?.click();
  const reset = () => {
    setSorted(null);
    // Back to the zone, so keyboard users are not left on a removed button.
    requestAnimationFrame(() => document.getElementById(`${headingId}-zone`)?.focus());
  };

  const pick = (tool: ToolInfo) => {
    if (!sorted || !tool.input) return;
    const files = sorted[tool.input.kind];
    const max = rulesFor(tool.input).maxFiles;
    handOff(tool.id, max ? files.slice(0, max) : files);
    navigate(toolPath(tool.id));
  };

  const drag = {
    onDragEnter: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setOver(true);
    },
    onDragOver: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      take(Array.from(e.dataTransfer.files));
    },
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    take(Array.from(e.target.files ?? []));
    e.target.value = '';
  };

  const fade = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -6 },
      };

  return (
    <div id={id} className={`relative scroll-mt-24 ${className}`} {...drag}>
      <motion.div
        data-testid="hero-drop"
        data-dragging={over}
        animate={still ? undefined : over ? { scale: 1.015, y: -4 } : { scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        className={`relative overflow-hidden rounded-panel border-2 border-dashed backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-200 ${
          over
            ? 'border-violet bg-violet/12 shadow-glow-violet'
            : 'border-line-strong bg-surface shadow-soft'
        }`}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') tell({ type: 'hover', on: true });
        }}
        onPointerLeave={() => tell({ type: 'hover', on: false })}
      >
        <HeroPipLayer stage={stage} state={pip} still={still} picture={picture} late={late} />
        <div className="relative flex">
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              {tools.length && sorted ? (
                <motion.div
                  key="pick"
                  {...fade}
                  transition={{ duration: 0.2 }}
                  className="p-5 sm:p-6"
                  role="group"
                  aria-labelledby={headingId}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 id={headingId} className="font-display text-xl font-bold tracking-tight">
                        {t('hero.ask')}
                      </h2>
                      <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-muted">
                        <span className="max-w-full min-w-0 truncate" data-testid="hero-drop-file">
                          {describe(sorted, t, tn)}
                        </span>
                        {page?.arrival ? <ArrivalTag how={page.arrival} still={still} /> : null}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={reset}
                      className="shrink-0 rounded-lg text-sm font-semibold text-muted transition-colors hover:text-coral"
                    >
                      {t('hero.pickAnother')}
                    </button>
                  </div>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {tools.map((tool, i) => (
                      <motion.li
                        key={tool.id}
                        className={i === 0 ? 'sm:col-span-2' : undefined}
                        initial={still ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: still ? 0 : 0.04 * i, duration: 0.2 }}
                      >
                        <motion.button
                          type="button"
                          onClick={() => pick(tool)}
                          whileHover={still ? undefined : { y: -2 }}
                          whileTap={still ? undefined : { scale: 0.97 }}
                          className={`flex w-full items-center gap-3 rounded-control border border-line bg-surface p-2.5 text-left font-semibold transition-colors hover:border-line-strong hover:bg-surface-strong`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${accentSoft[tool.accent]}`}
                          >
                            <ToolIcon id={tool.id} className="size-5" />
                          </span>
                          <span className="min-w-0">
                            {tool.name}
                            {i === 0 ? (
                              <span className="block text-sm font-medium text-muted">
                                {tool.blurb}
                              </span>
                            ) : null}
                          </span>
                        </motion.button>
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <motion.div key="drop" {...fade} transition={{ duration: 0.2 }}>
                  <div
                    id={`${headingId}-zone`}
                    role="button"
                    tabIndex={0}
                    aria-label={t(touch ? 'hero.choose' : 'hero.dropOrChoose')}
                    aria-describedby={`${headingId}-hint`}
                    onClick={open}
                    onKeyDown={onKeyDown}
                    className="group flex cursor-pointer items-center rounded-panel py-6 pr-1 pl-5 focus-visible:rounded-panel sm:py-10 sm:pl-7"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                        {over ? (
                          t('hero.letGo')
                        ) : (
                          <>
                            <span className="pointer-coarse:hidden">{t('hero.drop')}</span>
                            <span className="hidden pointer-coarse:inline">{t('hero.choose')}</span>
                          </>
                        )}
                      </p>
                      <p id={`${headingId}-hint`} className="mt-1.5 text-[0.95rem] text-muted">
                        {t('hero.hint')}{' '}
                        <span className="font-semibold text-fg underline decoration-violet/60 decoration-2 underline-offset-4 group-hover:decoration-violet">
                          {t('hero.browse')}
                        </span>
                      </p>
                    </div>
                  </div>
                  {unsupported.length ? (
                    <p
                      role="alert"
                      className="mx-5 -mt-2 mb-5 rounded-xl bg-coral/12 px-4 py-3 text-sm sm:mx-7"
                    >
                      <span className={`font-semibold ${accentText.coral}`}>
                        {unsupportedLine(unsupported, t)}
                      </span>{' '}
                      {t('hero.tryInstead')}
                    </p>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <HeroPipStage
            stage={stage}
            mode={late.mode}
            state={pip}
            dispatch={tell}
            accessory={showing}
            asleep={asleep}
            className={`shrink-0 transition-[width] duration-300 ${
              tools.length ? 'hidden w-36 sm:flex' : 'w-24 sm:w-44 lg:w-52'
            }`}
          />
        </div>
      </motion.div>

      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        onChange={onChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="hero-file-input"
      />
    </div>
  );
}
