import { motion } from 'framer-motion';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import {
  MAX_START,
  POSITIONS,
  clampStart,
  pageLabels,
  type NumberOptions,
  type NumberPosition,
  type NumberSize,
  type NumberStyle,
} from '../../lib/pdf/number-format';
import { useStillMotion } from '../../useStillMotion';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { PageThumb } from '../pages/PageThumb';
import { usePdfPages } from '../pages/usePdfPages';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { NumberPreview } from './NumberPreview';

const pagesWord = (n: number) => (n === 1 ? '1 page' : `${n} pages`);

const POSITION_NAMES: Record<NumberPosition, string> = {
  'top-left': 'Top left',
  'top-center': 'Top middle',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-center': 'Bottom middle',
  'bottom-right': 'Bottom right',
};

const STYLES: readonly NumberStyle[] = ['plain', 'page', 'of', 'page-of', 'roman'];

const SIZES: readonly SegmentOption<NumberSize>[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
];

/** How many pages the strip under the preview shows. */
const STRIP = 6;

export interface NumbersPanelProps {
  file: File;
  accent: Accent;
  options: NumberOptions;
  onOptionsChange: (options: NumberOptions) => void;
  onSave: (options: NumberOptions, labels: (string | null)[]) => void;
}

/** Pick where and how page numbers go, with a live page preview. */
export function NumbersPanel({
  file,
  accent,
  options,
  onOptionsChange,
  onSave,
}: NumbersPanelProps) {
  const doc = usePdfPages(file);
  const count = doc.status === 'ready' ? doc.pages.count : 0;
  const labels = pageLabels(count, options);
  const numbered = labels.filter(Boolean).length;
  const [picked, setPicked] = useState({ file, page: 1 });
  const page = picked.file === file ? Math.min(picked.page, Math.max(1, count)) : 1;
  const set = (patch: Partial<NumberOptions>) => onOptionsChange({ ...options, ...patch });
  const sample = pageLabels(Math.max(count, 1), options).find(Boolean) ?? '1';

  if (doc.status === 'error') {
    return <PdfOpenProblem name={file.name} locked={doc.locked} accent={accent} />;
  }

  // The summary speaks in plain numbers, whatever the style.
  const plain = pageLabels(count, { ...options, style: 'plain' }).filter(Boolean);
  const firstLabel = plain[0];
  const lastLabel = plain[plain.length - 1];

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Number your pages</h2>
        <p className="mt-1 text-sm text-muted">
          {doc.status !== 'ready'
            ? 'Opening the pages...'
            : numbered === count
              ? `${pagesWord(count)}, numbered ${firstLabel} to ${lastLabel}.`
              : `${pagesWord(count)}. The first page stays clean, the rest are numbered ${firstLabel} to ${lastLabel}.`}
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-10">
        {/* Preview */}
        <div className="min-w-0">
          <div
            className="rounded-[1.25rem] border border-line bg-canvas/60 px-4 py-6 sm:px-8 sm:py-8"
            style={{
              backgroundImage: `radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--${accent}) 14%, transparent), transparent 70%)`,
            }}
          >
            {doc.status === 'ready' ? (
              <NumberPreview
                pages={doc.pages}
                page={page}
                label={labels[page - 1] ?? null}
                options={options}
                accent={accent}
              />
            ) : (
              <div className="mx-auto aspect-[1/1.414] w-full max-w-[22rem] animate-pulse rounded-md bg-line" />
            )}
          </div>
          {doc.status === 'ready' && count > 1 ? (
            <PageStrip
              count={count}
              page={page}
              labels={labels}
              accent={accent}
              onPick={(n) => setPicked({ file, page: n })}
              pages={doc.pages}
            />
          ) : null}
        </div>

        {/* Options */}
        <div className="flex min-w-0 flex-col gap-6">
          <PositionPicker
            value={options.position}
            accent={accent}
            onChange={(position) => set({ position })}
          />

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold text-muted">Style</legend>
            <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
              {STYLES.map((style) => (
                <StyleCard
                  key={style}
                  name="number-style"
                  on={options.style === style}
                  accent={accent}
                  onPick={() => set({ style })}
                >
                  {pageLabels(Math.max(count, 2), { ...options, style }).find(Boolean)}
                </StyleCard>
              ))}
            </div>
          </fieldset>

          <Segmented
            legend="Size"
            options={SIZES}
            value={options.size}
            onChange={(size) => set({ size })}
            accent={accent}
          />

          <StartAt value={options.start} onChange={(start) => set({ start })} sample={sample} />

          <Switch
            on={options.skipFirst && count > 1}
            disabled={count === 1}
            accent={accent}
            onChange={(skipFirst) => set({ skipFirst })}
            label="Leave the first page clean"
            hint={
              count === 1
                ? 'There is only one page, so it gets a number.'
                : 'For a cover or title page. Numbering starts on page 2.'
            }
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">You get a numbered copy; the original is not changed.</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(options, labels)}
          disabled={doc.status !== 'ready'}
          className="shrink-0"
          icon={<StampIcon />}
        >
          Add page numbers
        </Button>
      </div>
    </div>
  );
}

/** A small paper page with six spots to put the number. */
function PositionPicker({
  value,
  accent,
  onChange,
}: {
  value: NumberPosition;
  accent: Accent;
  onChange: (p: NumberPosition) => void;
}) {
  const still = useStillMotion();
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">Where</legend>
      <div className="flex items-center gap-4">
        <div
          className="relative aspect-[3/4] w-28 shrink-0 rounded-lg border border-line-strong bg-white shadow-soft sm:w-32"
          style={{ '--pick': `var(--${accent})` } as CSSProperties}
        >
          {/* A few grey lines so it reads as a page. */}
          <div className="absolute inset-x-[22%] top-[30%] space-y-[9%]" aria-hidden="true">
            {[100, 86, 94, 70].map((w) => (
              <div key={w} className="h-[3px] rounded bg-black/10" style={{ width: `${w}%` }} />
            ))}
          </div>
          {POSITIONS.map((p) => {
            const on = p === value;
            const [row, col] = p.split('-');
            return (
              <label
                key={p}
                title={POSITION_NAMES[p]}
                className={`absolute grid size-9 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-[var(--pick)] pointer-coarse:size-10 ${
                  row === 'top' ? 'top-0.5' : 'bottom-0.5'
                } ${col === 'left' ? 'left-0.5' : col === 'right' ? 'right-0.5' : 'left-1/2 -translate-x-1/2'}`}
              >
                <input
                  type="radio"
                  name={name}
                  value={p}
                  checked={on}
                  onChange={() => onChange(p)}
                  className="sr-only"
                  aria-label={POSITION_NAMES[p]}
                />
                {on ? (
                  <motion.span
                    layoutId={still ? undefined : `${name}-dot`}
                    className="grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-extrabold text-[#14102a]"
                    style={{ background: `var(--${accent})` }}
                    transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                  >
                    1
                  </motion.span>
                ) : (
                  <span className="size-2.5 rounded-full border border-black/25 bg-black/5 transition-transform hover:scale-150" />
                )}
              </label>
            );
          })}
        </div>
        <p className="text-sm text-muted" aria-live="polite">
          {POSITION_NAMES[value]}
        </p>
      </div>
    </fieldset>
  );
}

function StyleCard({
  name,
  on,
  accent,
  onPick,
  children,
}: {
  name: string;
  on: boolean;
  accent: Accent;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-2 py-2.5 text-center text-sm font-semibold whitespace-nowrap transition-[border-color,background-color,color,scale] duration-150 active:scale-[0.97] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] motion-reduce:active:scale-100 ${
        on
          ? 'border-[var(--pick)] text-fg'
          : 'border-line text-muted hover:border-line-strong hover:text-fg'
      }`}
      style={
        {
          '--pick': `var(--${accent})`,
          background: on ? `color-mix(in srgb, var(--${accent}) 14%, transparent)` : undefined,
        } as CSSProperties
      }
    >
      <input type="radio" name={name} checked={on} onChange={onPick} className="sr-only" />
      {children}
    </label>
  );
}

function StartAt({
  value,
  onChange,
  sample,
}: {
  value: number;
  onChange: (n: number) => void;
  sample: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        Start at
      </label>
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-full border border-line bg-canvas/60">
          <StepButton
            label="One less"
            onClick={() => onChange(clampStart(value - 1))}
            disabled={value <= 0}
          >
            <path d="M5 10h10" />
          </StepButton>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_START}
            value={value}
            onChange={(e) => onChange(clampStart(Number(e.target.value)))}
            className="w-16 [appearance:textfield] bg-transparent text-center font-display text-lg font-bold tabular-nums [&::-webkit-inner-spin-button]:appearance-none"
          />
          <StepButton
            label="One more"
            onClick={() => onChange(clampStart(value + 1))}
            disabled={value >= MAX_START}
          >
            <path d="M5 10h10M10 5v10" />
          </StepButton>
        </div>
        <p className="text-sm text-muted">
          First number: <span className="font-semibold text-fg">{sample}</span>
        </p>
      </div>
    </div>
  );
}

function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-10 place-items-center rounded-full text-muted transition-[color,scale] hover:text-fg active:scale-90 disabled:opacity-35 motion-reduce:active:scale-100"
    >
      <svg
        viewBox="0 0 20 20"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}

function Switch({
  on,
  disabled,
  accent,
  onChange,
  label,
  hint,
}: {
  on: boolean;
  disabled?: boolean;
  accent: Accent;
  onChange: (on: boolean) => void;
  label: string;
  hint: string;
}) {
  const still = useStillMotion();
  const hintId = useId();
  return (
    <div className={disabled ? 'opacity-50' : ''}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={hintId}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className="flex w-full items-center justify-between gap-4 rounded-xl text-left font-semibold disabled:cursor-not-allowed"
      >
        {label}
        <span
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
            on ? 'border-transparent' : 'border-line bg-canvas/60'
          } ${on ? 'justify-end' : 'justify-start'}`}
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
        {hint}
      </p>
    </div>
  );
}

/** Small pages under the preview; click one to see it big. */
function PageStrip({
  count,
  page,
  labels,
  accent,
  onPick,
  pages,
}: {
  count: number;
  page: number;
  labels: (string | null)[];
  accent: Accent;
  onPick: (n: number) => void;
  pages: Parameters<typeof PageThumb>[0]['pages'];
}) {
  const labelId = useId();
  const shown = Array.from({ length: Math.min(count, STRIP) }, (_, i) => i + 1);
  if (count > STRIP && !shown.includes(count)) shown[STRIP - 1] = count;
  return (
    <div className="mt-4">
      <p className="sr-only" id={labelId}>
        Preview another page
      </p>
      <ul className="flex flex-wrap justify-center gap-1 sm:gap-2" aria-labelledby={labelId}>
        {shown.map((n, i) => {
          const on = n === page;
          const gapBefore = i > 0 && n - (shown[i - 1] ?? n) > 1;
          return (
            <li key={n} className="flex items-center gap-2">
              {gapBefore ? (
                <span className="text-muted" aria-hidden="true">
                  ...
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => onPick(n)}
                aria-pressed={on}
                aria-label={`Page ${n}${labels[n - 1] ? `, shows ${labels[n - 1]}` : ', no number'}`}
                className={`group flex w-12 flex-col items-center gap-1 rounded-lg p-1 transition-colors sm:w-14 ${on ? '' : 'hover:bg-line/50'}`}
                style={
                  on
                    ? { background: `color-mix(in srgb, var(--${accent}) 16%, transparent)` }
                    : undefined
                }
              >
                <span
                  className={`relative block aspect-[3/4] w-full overflow-hidden rounded-[4px] bg-white ring-1 ${on ? 'ring-2' : 'ring-black/10'}`}
                  style={
                    on ? ({ '--tw-ring-color': `var(--${accent})` } as CSSProperties) : undefined
                  }
                >
                  <PageThumb pages={pages} page={n} />
                </span>
                <span className="max-w-full truncate text-[11px] font-semibold text-muted tabular-nums">
                  {labels[n - 1] ?? '-'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function StampIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.5 4.5a2.5 2.5 0 0 1 5 0c0 1.6-1 2.4-1 4v2.5h-3V8.5c0-1.6-1-2.4-1-4Z" />
      <path d="M5 13.5h14v3H5zM7 20h10" />
    </svg>
  );
}
