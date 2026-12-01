import { motion } from 'framer-motion';
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  MAX_TEXT,
  markCss,
  markReady,
  unsupportedChars,
  type MarkColor,
  type MarkKind,
  type MarkLayout,
  type MarkOptions,
} from '../../lib/pdf/watermark-layout';
import { useStillMotion } from '../../useStillMotion';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { PageThumb } from '../pages/PageThumb';
import { usePdfPages } from '../pages/usePdfPages';
import { Button } from '../ui';
import { accentText, type Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { PICTURE_ACCEPT, type MarkPicture } from './markPicture';
import { dialAngle } from './markMeasure';
import { MarkPreview } from './MarkPreview';

const pagesWord = (n: number) => (n === 1 ? '1 page' : `${n} pages`);

const KINDS: readonly SegmentOption<MarkKind>[] = [
  { id: 'text', label: 'Words' },
  { id: 'image', label: 'Picture' },
];

const PRESET_WORDS = ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY'];

const COLOR_NAMES: Record<MarkColor, string> = {
  red: 'Red',
  ink: 'Ink',
  blue: 'Blue',
  green: 'Green',
  grey: 'Grey',
};
const COLORS = Object.keys(COLOR_NAMES) as MarkColor[];

const ANGLES = [
  { value: 0, label: 'Flat' },
  { value: 45, label: '45°' },
  { value: -45, label: '-45°' },
  { value: 90, label: 'Upright' },
];

/** How many pages the strip under the preview shows. */
const STRIP = 6;

export interface WatermarkPanelProps {
  file: File;
  accent: Accent;
  options: MarkOptions;
  onOptionsChange: (options: MarkOptions) => void;
  picture: MarkPicture | null;
  pictureProblem: string | null;
  onPickPicture: (file: File) => void;
  onSave: (options: MarkOptions) => void;
}

/** Choose the words or picture, colour, angle and layout, with a live page preview. */
export function WatermarkPanel({
  file,
  accent,
  options,
  onOptionsChange,
  picture,
  pictureProblem,
  onPickPicture,
  onSave,
}: WatermarkPanelProps) {
  const doc = usePdfPages(file);
  const count = doc.status === 'ready' ? doc.pages.count : 0;
  const [picked, setPicked] = useState({ file, page: 1 });
  const page = picked.file === file ? Math.min(picked.page, Math.max(1, count)) : 1;
  const set = (patch: Partial<MarkOptions>) => onOptionsChange({ ...options, ...patch });
  const ready = markReady(options, !!picture);

  if (doc.status === 'error') {
    return <PdfOpenProblem name={file.name} locked={doc.locked} accent={accent} />;
  }

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Add a watermark</h2>
        <p className="mt-1 text-sm text-muted">
          {doc.status !== 'ready'
            ? 'Opening the pages...'
            : count === 1
              ? 'Your one page gets the watermark.'
              : `All ${pagesWord(count)} get the same watermark.`}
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
              <MarkPreview
                pages={doc.pages}
                page={page}
                options={options}
                picture={picture}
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
              accent={accent}
              onPick={(n) => setPicked({ file, page: n })}
              pages={doc.pages}
            />
          ) : null}
        </div>

        {/* Options */}
        <div className="flex min-w-0 flex-col gap-6">
          <Segmented
            legend="Watermark"
            options={KINDS}
            value={options.kind}
            onChange={(kind) => set({ kind })}
            accent={accent}
          />

          {options.kind === 'text' ? (
            <>
              <WordsField value={options.text} accent={accent} onChange={(text) => set({ text })} />
              <ColorPicker
                value={options.color}
                accent={accent}
                onChange={(color) => set({ color })}
              />
            </>
          ) : (
            <PicturePicker
              picture={picture}
              problem={pictureProblem}
              accent={accent}
              onPick={onPickPicture}
            />
          )}

          <LayoutPicker
            value={options.layout}
            accent={accent}
            onChange={(layout) =>
              // A page-wide mark would overlap itself when tiled; start smaller.
              set(
                layout === 'tiled' && options.scale > 0.4
                  ? { layout, scale: 0.3 }
                  : layout === 'center' && options.scale < 0.3
                    ? { layout, scale: 0.6 }
                    : { layout },
              )
            }
          />

          <AngleDial value={options.angle} accent={accent} onChange={(angle) => set({ angle })} />

          <ToneSlider
            id="mark-opacity"
            label="Strength"
            value={Math.round(options.opacity * 100)}
            min={5}
            max={100}
            step={5}
            accent={accent}
            shown={`${Math.round(options.opacity * 100)}%`}
            ends={['Faint', 'Solid']}
            onChange={(v) => set({ opacity: v / 100 })}
          />

          <ToneSlider
            id="mark-size"
            label="Size"
            value={Math.round(options.scale * 100)}
            min={10}
            max={100}
            step={5}
            accent={accent}
            shown={`${Math.round(options.scale * 100)}% of the page width`}
            ends={['Small', 'Page wide']}
            onChange={(v) => set({ scale: v / 100 })}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">You get a watermarked copy; the original is not changed.</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(options)}
          disabled={doc.status !== 'ready' || !ready}
          className="shrink-0"
          icon={<RollerIcon />}
        >
          Add watermark
        </Button>
      </div>
    </div>
  );
}

function WordsField({
  value,
  accent,
  onChange,
}: {
  value: string;
  accent: Accent;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const hintId = useId();
  const bad = unsupportedChars(value);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        Words
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={MAX_TEXT}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={bad.length > 0 || undefined}
        aria-describedby={hintId}
        className="w-full rounded-xl border border-line bg-canvas/60 px-4 py-3 font-display text-lg font-bold tracking-wide transition-colors outline-none focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] aria-[invalid]:border-coral"
        style={{ '--pick': `var(--${accent})` } as CSSProperties}
      />
      <p id={hintId} className={`mt-1 text-xs ${bad.length ? 'text-coral' : 'text-muted'}`}>
        {bad.length
          ? `The PDF's built-in font can't write ${bad.slice(0, 5).join(' ')}. Use plain letters, numbers and common symbols.`
          : !value.trim()
            ? 'Type a word or two, or pick one below.'
            : 'Short words read best.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quick words">
        {PRESET_WORDS.map((w) => {
          const on = value === w;
          return (
            <button
              key={w}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(w)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold tracking-wide transition-[border-color,color,scale] active:scale-95 motion-reduce:active:scale-100 ${
                on
                  ? `border-[var(--pick)] ${accentText[accent]}`
                  : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
              style={{ '--pick': `var(--${accent})` } as CSSProperties}
            >
              {w}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ColorPicker({
  value,
  accent,
  onChange,
}: {
  value: MarkColor;
  accent: Accent;
  onChange: (c: MarkColor) => void;
}) {
  const name = useId();
  const still = useStillMotion();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">
        Colour <span className="font-normal">({COLOR_NAMES[value]})</span>
      </legend>
      <div className="flex gap-2.5">
        {COLORS.map((c) => {
          const on = c === value;
          return (
            <label
              key={c}
              title={COLOR_NAMES[c]}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]"
              style={{ '--pick': `var(--${accent})` } as CSSProperties}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(c)}
                className="sr-only"
                aria-label={COLOR_NAMES[c]}
              />
              {on ? (
                <motion.span
                  layoutId={still ? undefined : `${name}-ring`}
                  className="absolute inset-0 rounded-full border-2 border-[var(--pick)]"
                  transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                />
              ) : null}
              <span
                className="size-7 rounded-full ring-1 ring-line-strong transition-transform hover:scale-110"
                style={{ background: markCss(c) }}
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function PicturePicker({
  picture,
  problem,
  accent,
  onPick,
}: {
  picture: MarkPicture | null;
  problem: string | null;
  accent: Accent;
  onPick: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-muted">Picture</p>
      <div className="flex items-center gap-4">
        <div
          className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-[repeating-conic-gradient(var(--line)_0_25%,transparent_0_50%)] bg-[length:14px_14px]"
          aria-hidden="true"
        >
          {picture ? (
            <img src={picture.url} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <svg
              viewBox="0 0 24 24"
              className="size-7 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
              <path d="m4 17 5-5 4 4 2.5-2.5L20 18" />
              <circle cx="15.5" cy="9" r="1.6" />
            </svg>
          )}
        </div>
        <div className="min-w-0">
          <Button
            variant="ghost"
            accent={accent}
            onClick={() => input.current?.click()}
            aria-describedby={hintId}
          >
            {picture ? 'Change picture' : 'Choose a picture'}
          </Button>
          {picture ? (
            <p className="mt-1 truncate text-xs text-muted" title={picture.name}>
              {picture.name}
            </p>
          ) : null}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={PICTURE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="mark-picture-input"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
      <p
        id={hintId}
        className={`mt-2 text-xs ${problem ? 'text-coral' : 'text-muted'}`}
        role={problem ? 'alert' : undefined}
      >
        {problem ?? 'A logo or stamp. PNG with a see-through background looks best.'}
      </p>
    </div>
  );
}

function LayoutPicker({
  value,
  accent,
  onChange,
}: {
  value: MarkLayout;
  accent: Accent;
  onChange: (l: MarkLayout) => void;
}) {
  const name = useId();
  const cards: { id: MarkLayout; label: string; art: ReactNode }[] = [
    {
      id: 'center',
      label: 'One in the middle',
      art: <rect x="9" y="17" width="18" height="5" rx="1.5" transform="rotate(-35 18 19.5)" />,
    },
    {
      id: 'tiled',
      label: 'Tiled across',
      art: (
        <g>
          {[
            [8, 9],
            [22, 9],
            [15, 19],
            [29, 19],
            [1, 19],
            [8, 29],
            [22, 29],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={(x ?? 0) - 4}
              y={(y ?? 0) - 1.5}
              width="8"
              height="3"
              rx="1"
              transform={`rotate(-35 ${x} ${y})`}
            />
          ))}
        </g>
      ),
    },
  ];
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">Layout</legend>
      <div className="grid grid-cols-2 gap-2">
        {cards.map((c) => {
          const on = c.id === value;
          return (
            <label
              key={c.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-sm font-semibold transition-[border-color,background-color,color,scale] duration-150 active:scale-[0.97] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] motion-reduce:active:scale-100 ${
                on
                  ? 'border-[var(--pick)] text-fg'
                  : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
              style={
                {
                  '--pick': `var(--${accent})`,
                  background: on
                    ? `color-mix(in srgb, var(--${accent}) 14%, transparent)`
                    : undefined,
                } as CSSProperties
              }
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(c.id)}
                className="sr-only"
              />
              <svg
                viewBox="0 0 36 39"
                className="h-11 w-10 shrink-0 overflow-hidden rounded-[5px] bg-white ring-1 ring-black/10"
                aria-hidden="true"
              >
                <g fill={on ? `var(--${accent})` : '#b9b6c8'}>{c.art}</g>
              </svg>
              {c.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * A half dial for the angle: drag the handle round, use the keys, or tap a
 * preset. The little "Aa" on the arm leans just like the watermark will.
 */
function AngleDial({
  value,
  accent,
  onChange,
}: {
  value: number;
  accent: Accent;
  onChange: (n: number) => void;
}) {
  const still = useStillMotion();
  const labelId = useId();
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const cx = 14;
  const cy = 62;
  const r = 50;
  const t = (value * Math.PI) / 180;
  const hx = cx + r * Math.cos(t);
  const hy = cy - r * Math.sin(t);

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const k = 72 / box.width;
    onChange(dialAngle((e.clientX - box.left) * k - cx, (e.clientY - box.top) * k - cy));
  };

  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 15 : 1;
    const next =
      e.key === 'ArrowUp' || e.key === 'ArrowRight'
        ? value + step
        : e.key === 'ArrowDown' || e.key === 'ArrowLeft'
          ? value - step
          : e.key === 'PageUp'
            ? value + 15
            : e.key === 'PageDown'
              ? value - 15
              : e.key === 'Home'
                ? -90
                : e.key === 'End'
                  ? 90
                  : null;
    if (next === null) return;
    e.preventDefault();
    onChange(Math.max(-90, Math.min(90, next)));
  };

  const ticks = Array.from({ length: 13 }, (_, i) => -90 + i * 15);

  return (
    <div>
      <p id={labelId} className="mb-2 text-sm font-semibold text-muted">
        Angle
      </p>
      <div className="flex items-center gap-4">
        <svg
          ref={svg}
          viewBox="0 0 72 124"
          role="slider"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-valuemin={-90}
          aria-valuemax={90}
          aria-valuenow={value}
          aria-valuetext={`${value} degrees`}
          data-testid="angle-dial"
          onKeyDown={keys}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            fromPointer(e);
          }}
          onPointerMove={(e) => {
            if (dragging.current) fromPointer(e);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          className="h-32 w-auto shrink-0 cursor-grab touch-none rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] active:cursor-grabbing"
          style={{ '--pick': `var(--${accent})` } as CSSProperties}
        >
          <path
            d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r}`}
            fill={`color-mix(in srgb, var(--${accent}) 10%, transparent)`}
            stroke="var(--line-strong)"
            strokeWidth="1.5"
          />
          {ticks.map((d) => {
            const a = (d * Math.PI) / 180;
            const long = d % 45 === 0;
            const r1 = r - (long ? 9 : 5);
            return (
              <line
                key={d}
                x1={cx + r1 * Math.cos(a)}
                y1={cy - r1 * Math.sin(a)}
                x2={cx + (r - 1.5) * Math.cos(a)}
                y2={cy - (r - 1.5) * Math.sin(a)}
                stroke="var(--muted)"
                strokeOpacity={long ? 0.8 : 0.4}
                strokeWidth={long ? 1.6 : 1}
                strokeLinecap="round"
              />
            );
          })}
          <line
            x1={cx}
            y1={cy}
            x2={hx}
            y2={hy}
            stroke={`var(--${accent})`}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text
            transform={`translate(${cx + r * 0.52 * Math.cos(t)} ${cy - r * 0.52 * Math.sin(t)}) rotate(${-value})`}
            textAnchor="middle"
            dy="-5"
            fontSize="11"
            fontWeight="800"
            fill="currentColor"
            className="select-none"
          >
            Aa
          </text>
          <circle cx={cx} cy={cy} r="4" fill={`var(--${accent})`} />
          <motion.circle
            cx={hx}
            cy={hy}
            r="8"
            fill="#fff"
            stroke={`var(--${accent})`}
            strokeWidth="3"
            initial={false}
            whileHover={still ? undefined : { scale: 1.2 }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          />
        </svg>
        <div className="min-w-0">
          <p
            className={`font-display text-3xl font-bold tabular-nums ${accentText[accent]}`}
            aria-hidden="true"
          >
            {value}°
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Quick angles">
            {ANGLES.map((a) => (
              <button
                key={a.value}
                type="button"
                aria-pressed={value === a.value}
                onClick={() => onChange(a.value)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-[border-color,color,scale] active:scale-95 motion-reduce:active:scale-100 ${
                  value === a.value
                    ? `border-[var(--pick)] ${accentText[accent]}`
                    : 'border-line text-muted hover:border-line-strong hover:text-fg'
                }`}
                style={{ '--pick': `var(--${accent})` } as CSSProperties}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToneSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  accent,
  shown,
  ends,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent: Accent;
  shown: string;
  ends: [string, string];
  onChange: (v: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-muted">
          {label}
        </label>
        <span className="text-sm font-semibold tabular-nums">{shown}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={shown}
        className="tone-range w-full"
        style={{ '--fill': `${fill}%`, '--tone': `var(--${accent})` } as CSSProperties}
      />
      <div aria-hidden="true" className="-mt-1 flex justify-between text-xs text-muted">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}

/** Small pages under the preview; click one to see it big. */
function PageStrip({
  count,
  page,
  accent,
  onPick,
  pages,
}: {
  count: number;
  page: number;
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
                aria-label={`Page ${n}`}
                className={`flex w-12 flex-col items-center gap-1 rounded-lg p-1 transition-colors sm:w-14 ${on ? '' : 'hover:bg-line/50'}`}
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
                <span className="text-[11px] font-semibold text-muted tabular-nums">{n}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RollerIcon() {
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
      <rect x="3.5" y="3.5" width="14" height="6" rx="2" />
      <path d="M17.5 6.5h2.5v5h-8v3" />
      <path d="M11 14.5h2v6h-2z" />
    </svg>
  );
}
