import { motion } from 'framer-motion';
import { useId, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { isTiny, KIND_LABEL, picturesToSave, type FoundImage } from '../../lib/pdf/picture-names';
import { toolPath } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import type { ScanJob } from '../../workers/usePicturesJob';
import { formatBytes } from '../drop/validate';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { Pip } from '../pip/Pip';
import { ErrorCard } from '../result/ErrorCard';
import { pipFor } from '../result/panel';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';

const picturesWord = (n: number) => (n === 1 ? '1 picture' : `${n} pictures`);

/** How many pictures the light table shows before folding the rest away. */
const SHOWN = 60;

export interface ExtractPanelProps {
  file: File;
  accent: Accent;
  scan: ScanJob;
  /** Preview URLs by picture key. */
  urls: Map<string, string>;
  onRescan: () => void;
  /** Take the PDF away to pick another. */
  onClear: () => void;
  /** Keys of the pictures left out by tapping. */
  left: ReadonlySet<string>;
  onLeftChange: (left: Set<string>) => void;
  hideTiny: boolean;
  onHideTinyChange: (hide: boolean) => void;
  onSave: (images: FoundImage[]) => void;
}

/** The pictures found in the PDF, tap to leave one out, then save the rest. */
export function ExtractPanel({
  file,
  accent,
  scan,
  urls,
  onRescan,
  onClear,
  left,
  onLeftChange,
  hideTiny,
  onHideTinyChange,
  onSave,
}: ExtractPanelProps) {
  const result = scan.status === 'done' ? scan : null;
  const images = result?.images ?? [];
  const tiny = images.filter(isTiny).length;
  const visible = hideTiny ? images.filter((i) => !isTiny(i)) : images;
  const chosen = picturesToSave(images, left, hideTiny);

  if (scan.status === 'error') {
    const locked = /password/i.test(scan.message);
    if (locked || /could not be read/i.test(scan.message))
      return <PdfOpenProblem name={file.name} locked={locked} accent={accent} />;
    return (
      <ErrorCard
        reason={scan.reason}
        title="The pictures could not be listed"
        message={scan.message}
        onRetry={onRescan}
        onBack={onClear}
        backLabel="Choose another PDF"
      />
    );
  }

  if (result && images.length === 0) {
    return <NoPictures accent={accent} skipped={result.skipped} pages={result.pages} />;
  }

  const toggle = (key: string) => {
    const next = new Set(left);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onLeftChange(next);
  };

  const pageSpan = new Set(images.flatMap((i) => i.pages)).size;

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Pictures in this PDF</h2>
          <p className="mt-1 text-sm text-muted" aria-live="polite">
            {result
              ? `Found ${picturesWord(images.length)} on ${pageSpan === 1 ? '1 page' : `${pageSpan} pages`}. Tap one to leave it out.`
              : 'Looking through the pages...'}
          </p>
        </div>
        {result && images.length > 1 ? (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onLeftChange(new Set())}
              disabled={left.size === 0}
            >
              Keep all
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onLeftChange(new Set(images.map((i) => i.key)))}
              disabled={chosen.length === 0}
            >
              Leave all out
            </Button>
          </div>
        ) : null}
      </div>

      {scan.status === 'running' ? (
        <ScanWait progress={scan.progress} accent={accent} />
      ) : (
        <LightTable
          images={visible.slice(0, SHOWN)}
          urls={urls}
          left={left}
          accent={accent}
          onToggle={toggle}
        />
      )}
      {visible.length > SHOWN ? (
        <p className="mt-3 text-center text-sm text-muted">
          +{visible.length - SHOWN} more pictures, all saved unless you leave them out above.
        </p>
      ) : null}

      {result && tiny > 0 ? (
        <div className="mt-5 max-w-md">
          <TinySwitch on={hideTiny} accent={accent} count={tiny} onChange={onHideTinyChange} />
        </div>
      ) : null}
      {result && result.skipped > 0 ? (
        <p className="mt-3 text-xs text-muted">
          {result.skipped === 1
            ? '1 more picture is stored in a way we can’t read yet (like a fax scan).'
            : `${result.skipped} more pictures are stored in a way we can’t read yet (like fax scans).`}
        </p>
      ) : null}

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Summary chosen={chosen} ready={!!result} />
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(chosen)}
          disabled={!result || chosen.length === 0}
          className="shrink-0"
          icon={<HookIcon />}
        >
          {chosen.length > 1 ? `Save ${chosen.length} pictures` : 'Save the picture'}
        </Button>
      </div>
    </div>
  );
}

/** A thin progress line and ghost tiles while the scan runs. */
function ScanWait({ progress, accent }: { progress: number; accent: Accent }) {
  return (
    <div className="mt-6">
      <div
        role="progressbar"
        aria-label="Looking for pictures"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        className="h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${Math.max(4, progress * 100)}%`, background: `var(--${accent})` }}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {[1.4, 0.8, 1, 1.6, 0.75].map((ratio, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-lg bg-line"
            style={{ width: `${ratio * 7}rem` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The pictures laid out like prints on a light table: each keeps its own
 * shape, rows wrap, see-through areas show a checker. Tap to leave one out.
 */
function LightTable({
  images,
  urls,
  left,
  accent,
  onToggle,
}: {
  images: FoundImage[];
  urls: Map<string, string>;
  left: ReadonlySet<string>;
  accent: Accent;
  onToggle: (key: string) => void;
}) {
  const still = useStillMotion();
  return (
    <ul
      aria-label="Pictures"
      className="mt-6 flex flex-wrap gap-3 rounded-[1.25rem] border border-line bg-canvas/60 p-3 [--row:5.25rem] sm:gap-4 sm:p-4 sm:[--row:7rem]"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--${accent}) 14%, transparent), transparent 70%)`,
      }}
    >
      {images.map((img) => {
        const on = !left.has(img.key);
        // Keep the shape, but don't let a long thin rule take a whole row.
        const ratio = Math.min(2.4, Math.max(0.9, img.width / Math.max(1, img.height)));
        const where =
          img.pages.length > 1 ? `pages ${img.pages.join(', ')}` : `page ${img.pages[0] ?? 1}`;
        return (
          <li key={img.key} className="grow-0" style={{ width: `calc(var(--row) * ${ratio})` }}>
            <button
              type="button"
              aria-pressed={on}
              aria-label={`${KIND_LABEL[img.kind]} picture, ${img.width} by ${img.height} pixels, on ${where}${on ? '' : ', left out'}`}
              onClick={() => onToggle(img.key)}
              className="group block w-full rounded-xl p-1 text-left transition-[scale] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] active:scale-[0.97] motion-reduce:active:scale-100"
              style={{ '--pick': `var(--${accent})` } as CSSProperties}
            >
              <motion.div
                initial={false}
                animate={{
                  opacity: on ? 1 : 0.35,
                  rotate: on || still ? 0 : -2,
                  filter: on ? 'grayscale(0)' : 'grayscale(1)',
                }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="relative overflow-hidden rounded-md border-[3px] bg-white bg-[repeating-conic-gradient(#e7e3f5_0_25%,#ffffff_0_50%)] bg-[length:12px_12px] shadow-soft"
                style={{
                  height: 'var(--row)',
                  borderColor: on ? `var(--${accent})` : 'transparent',
                }}
              >
                {urls.get(img.key) ? (
                  <img
                    src={urls.get(img.key)}
                    alt=""
                    draggable={false}
                    className="size-full object-contain"
                    style={{ imageRendering: img.width < 64 ? 'pixelated' : undefined }}
                  />
                ) : null}
                <span
                  className="absolute bottom-1 left-1 rounded-full bg-[#14102a]/75 px-1.5 py-0.5 text-[10px] font-bold text-white"
                  aria-hidden="true"
                >
                  {KIND_LABEL[img.kind]}
                </span>
              </motion.div>
              <span
                className={`mt-1.5 block truncate text-[11px] font-semibold tabular-nums ${on ? 'text-fg' : 'text-muted line-through'}`}
              >
                {img.width} × {img.height}
              </span>
              <span className="block truncate text-[11px] text-muted capitalize">{where}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function TinySwitch({
  on,
  accent,
  count,
  onChange,
}: {
  on: boolean;
  accent: Accent;
  count: number;
  onChange: (on: boolean) => void;
}) {
  const still = useStillMotion();
  const hintId = useId();
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={hintId}
        onClick={() => onChange(!on)}
        className="flex w-full items-center justify-between gap-4 rounded-xl text-left font-semibold"
      >
        Skip tiny pictures
        <span
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
            on ? 'justify-end border-transparent' : 'justify-start border-line bg-canvas/60'
          }`}
          style={on ? { background: `var(--${accent})` } : undefined}
        >
          <motion.span
            layout={!still}
            transition={{ type: 'spring', stiffness: 600, damping: 32 }}
            className="size-[1.375rem] rounded-full bg-white shadow-soft"
          />
        </span>
      </button>
      <p id={hintId} className="mt-1 text-xs text-muted">
        {count === 1
          ? '1 picture is smaller than 48 pixels, like an icon or a line.'
          : `${count} pictures are smaller than 48 pixels, like icons and lines.`}
        {on ? ' They are hidden and not saved.' : ''}
      </p>
    </div>
  );
}

function Summary({ chosen, ready }: { chosen: FoundImage[]; ready: boolean }) {
  if (!ready) return <p className="text-muted">You get the pictures; the PDF is not changed.</p>;
  if (chosen.length === 0) return <p className="text-muted">Pick at least one picture.</p>;
  const jpgs = chosen.filter((c) => c.kind !== 'png');
  const known = jpgs.reduce((s, c) => s + (c.size ?? 0), 0);
  return (
    <p className="text-muted" aria-live="polite">
      You get{' '}
      <span className="font-semibold text-fg">
        {chosen.length === 1 ? 'one picture' : `${picturesWord(chosen.length)} in a ZIP`}
      </span>
      .{' '}
      {jpgs.length === chosen.length
        ? `Exactly as stored in the PDF, ${formatBytes(known)}.`
        : jpgs.length > 0
          ? 'Photos come out exactly as stored; the rest are saved as PNG.'
          : 'Saved as PNG at full size.'}
    </p>
  );
}

function NoPictures({
  accent,
  skipped,
  pages,
}: {
  accent: Accent;
  skipped: number;
  pages: number;
}) {
  return (
    <section className="grid gap-5 rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:grid-cols-[auto_1fr] sm:items-center sm:gap-7 sm:p-7">
      <div className="mx-auto w-24 sm:mx-0 sm:w-28">
        <Pip pose="shrug" accent={pipFor(accent)} className="w-full" />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">
          {skipped > 0 ? 'No pictures we can read' : 'No pictures in this PDF'}
        </h2>
        <p className="mt-2 text-muted">
          {skipped > 0
            ? `The ${pages === 1 ? 'page holds' : `${pages} pages hold`} ${picturesWord(skipped)} stored in a way we can’t read yet, like fax scans.`
            : `We looked through ${pages === 1 ? 'the page' : `all ${pages} pages`}. Text and charts drawn with lines are not pictures, so there is nothing to pull out.`}
        </p>
        <p className="mt-3 text-sm">
          To save whole pages as pictures instead, use{' '}
          <Link
            to={toolPath('pdf-to-images')}
            className="font-semibold underline underline-offset-4"
          >
            PDF to images
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function HookIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2.5v9.5a4 4 0 0 1-8 0V10l2.5 2" />
      <circle cx="12" cy="2.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
