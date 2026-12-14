import { motion } from 'framer-motion';
import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
import { useI18n, type Locale } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { PageThumb } from '../pages/PageThumb';
import { usePdfPages } from '../pages/usePdfPages';
import { Button } from '../ui';
import { accentText, type Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { AngleDial } from './AngleDial';
import { PICTURE_ACCEPT, type MarkPicture } from './markPicture';
import { MarkPreview } from './MarkPreview';
import { ToneSlider } from './ToneSlider';

/**
 * Ready-made words in each language. The PDF's built-in font has no
 * Devanagari letters, so Hindi keeps the English words it can write.
 */
const PRESET_WORDS: Record<Locale, readonly string[]> = {
  en: ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY'],
  es: ['CONFIDENCIAL', 'BORRADOR', 'COPIA', 'MUESTRA', 'NO COPIAR'],
  hi: ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY'],
};
export const quickWords = (locale: Locale) => PRESET_WORDS[locale];

const COLORS: readonly MarkColor[] = ['red', 'ink', 'blue', 'green', 'grey'];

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
  const { t, tn } = useI18n();
  const kinds: readonly SegmentOption<MarkKind>[] = [
    { id: 'text', label: t('watermark.words') },
    { id: 'image', label: t('watermark.picture') },
  ];

  if (doc.status === 'error') {
    return <PdfOpenProblem name={file.name} locked={doc.locked} accent={accent} />;
  }

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">{t('watermark.heading')}</h2>
        <p className="mt-1 text-sm text-muted">
          {doc.status !== 'ready' ? t('watermark.opening') : tn('watermark.allPages', count)}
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
            legend={t('watermark.kind')}
            options={kinds}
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
            label={t('watermark.strength')}
            value={Math.round(options.opacity * 100)}
            min={5}
            max={100}
            step={5}
            accent={accent}
            shown={`${Math.round(options.opacity * 100)}%`}
            ends={[t('watermark.faint'), t('watermark.solid')]}
            onChange={(v) => set({ opacity: v / 100 })}
          />

          <ToneSlider
            id="mark-size"
            label={t('watermark.size')}
            value={Math.round(options.scale * 100)}
            min={10}
            max={100}
            step={5}
            accent={accent}
            shown={t('watermark.sizeShown', { percent: Math.round(options.scale * 100) })}
            ends={[t('watermark.small'), t('watermark.pageWide')]}
            onChange={(v) => set({ scale: v / 100 })}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">{t('watermark.note')}</p>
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
          {t('watermark.button')}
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
  const { t, locale } = useI18n();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        {t('watermark.words')}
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
          ? t('watermark.badChars', { chars: bad.slice(0, 5).join(' ') })
          : !value.trim()
            ? t('watermark.typeSome')
            : t('watermark.shortBest')}
      </p>
      <div
        className="mt-3 flex flex-wrap gap-1.5"
        role="group"
        aria-label={t('watermark.quickWords')}
      >
        {PRESET_WORDS[locale].map((w) => {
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
  const { t } = useI18n();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">
        {t('watermark.colour')}{' '}
        <span className="font-normal">({t(`watermark.color.${value}`)})</span>
      </legend>
      <div className="flex gap-2.5">
        {COLORS.map((c) => {
          const on = c === value;
          return (
            <label
              key={c}
              title={t(`watermark.color.${c}`)}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]"
              style={{ '--pick': `var(--${accent})` } as CSSProperties}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(c)}
                className="sr-only"
                aria-label={t(`watermark.color.${c}`)}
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
  const { t } = useI18n();
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-muted">{t('watermark.picture')}</p>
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
            {t(picture ? 'watermark.changePicture' : 'watermark.choosePicture')}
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
        {problem ?? t('watermark.pictureHint')}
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
  const { t } = useI18n();
  const cards: { id: MarkLayout; label: string; art: ReactNode }[] = [
    {
      id: 'center',
      label: t('watermark.center'),
      art: <rect x="9" y="17" width="18" height="5" rx="1.5" transform="rotate(-35 18 19.5)" />,
    },
    {
      id: 'tiled',
      label: t('watermark.tiled'),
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
      <legend className="mb-2 text-sm font-semibold text-muted">{t('watermark.layout')}</legend>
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
  const { t } = useI18n();
  const shown = Array.from({ length: Math.min(count, STRIP) }, (_, i) => i + 1);
  if (count > STRIP && !shown.includes(count)) shown[STRIP - 1] = count;
  return (
    <div className="mt-4">
      <p className="sr-only" id={labelId}>
        {t('watermark.otherPage')}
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
                aria-label={t('watermark.page', { n })}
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
