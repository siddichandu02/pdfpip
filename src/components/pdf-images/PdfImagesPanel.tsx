import { motion } from 'framer-motion';
import { useId, useMemo, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import {
  chosenPages,
  DPIS,
  estimateBytes,
  pageImageName,
  pixelSize,
  type ImageDpi,
  type ImageFormat,
  type PageImageOptions,
} from '../../lib/pdf/page-images';
import { formatPages } from '../../lib/pdf/ranges';
import { useStillMotion } from '../../useStillMotion';
import { formatBytes } from '../drop/validate';
import type { PdfPages } from '../drop/preview';
import { rangeMessage } from '../pages/rangeMessage';
import { usePageSize } from '../pages/pageView';
import { PageThumb } from '../pages/PageThumb';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { usePdfPages } from '../pages/usePdfPages';
import { Button } from '../ui';
import { accentText, type Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';

/** Message keys for each sharpness: its name and what it suits. */
const DPI_NAMES = {
  72: 'screen',
  150: 'standard',
  300: 'print',
} as const satisfies Record<ImageDpi, string>;

const FORMATS: { id: ImageFormat; name: string }[] = [
  { id: 'png', name: 'PNG' },
  { id: 'jpg', name: 'JPG' },
];

/** Stands in for the bold part inside a translated sentence. */
const MARK = '\u0000';

/** How many frames the contact sheet shows before folding the rest away. */
const SHEET = 24;

export interface PdfImagesPanelProps {
  file: File;
  accent: Accent;
  options: PageImageOptions;
  onOptionsChange: (options: PageImageOptions) => void;
  onSave: (options: PageImageOptions, pages: number[]) => void;
}

/** Pick picture type, sharpness and pages, with a contact sheet of what you get. */
export function PdfImagesPanel({
  file,
  accent,
  options,
  onOptionsChange,
  onSave,
}: PdfImagesPanelProps) {
  const i18n = useI18n();
  const { t, locale } = i18n;
  const doc = usePdfPages(file);
  const ready = doc.status === 'ready';
  const count = ready ? doc.pages.count : 0;
  const chosen = chosenPages(options, count);
  const { pages } = chosen;
  const error = chosen.problem ? rangeMessage(chosen.problem, i18n) : null;
  const which: readonly SegmentOption<'all' | 'some'>[] = useMemo(
    () => [
      { id: 'all', label: t('pdfImages.everyPage') },
      { id: 'some', label: t('pdfImages.choosePages') },
    ],
    // t changes with the language; the labels only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const set = (patch: Partial<PageImageOptions>) => onOptionsChange({ ...options, ...patch });
  const inputId = useId();
  const hintId = useId();

  if (doc.status === 'error') {
    return <PdfOpenProblem name={file.name} locked={doc.locked} accent={accent} />;
  }

  const toggle = (page: number) => {
    const now = new Set(options.which === 'all' ? [] : pages);
    if (options.which === 'all') {
      // Starting to pick from "every page": keep just the one tapped.
      now.add(page);
    } else if (now.has(page)) {
      now.delete(page);
    } else {
      now.add(page);
    }
    set({ which: 'some', ranges: formatPages([...now].sort((a, b) => a - b)) });
  };

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">{t('pdfImages.heading')}</h2>
        <p className="mt-1 text-sm text-muted">
          {ready
            ? count === 1
              ? t('pdfImages.onePage')
              : t('pdfImages.manyPages', { count })
            : t('pdfImages.opening')}
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-10">
        {/* Contact sheet */}
        <div className="min-w-0">
          {ready ? (
            <ContactSheet
              file={file}
              count={count}
              picked={new Set(pages)}
              format={options.format}
              accent={accent}
              pages={doc.pages}
              onToggle={toggle}
            />
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-[3/4] animate-pulse rounded-lg bg-line" />
              ))}
            </div>
          )}
        </div>

        {/* Options */}
        <div className="flex min-w-0 flex-col gap-6">
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold text-muted">{t('pdfImages.type')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {FORMATS.map((f) => (
                <ChoiceCard
                  key={f.id}
                  name="image-format"
                  on={options.format === f.id}
                  accent={accent}
                  onPick={() => set({ format: f.id })}
                  title={f.name}
                  note={t(`pdfImages.${f.id}Note`)}
                />
              ))}
            </div>
          </fieldset>

          {options.format === 'jpg' ? (
            <QualitySlider
              value={Math.round(options.quality * 100)}
              accent={accent}
              onChange={(q) => set({ quality: q / 100 })}
            />
          ) : null}

          {ready ? (
            <Sharpness
              pages={doc.pages}
              first={pages[0] ?? 1}
              value={options.dpi}
              accent={accent}
              onChange={(dpi) => set({ dpi })}
            />
          ) : null}

          <div>
            <Segmented
              legend={t('pdfImages.pages')}
              options={which}
              value={options.which}
              onChange={(which) => set({ which })}
              accent={accent}
              disabled={!ready || count === 1}
            />
            {options.which === 'some' && count > 1 ? (
              <div className="mt-3">
                <label htmlFor={inputId} className="sr-only">
                  {t('pdfImages.pagesToSave')}
                </label>
                <input
                  id={inputId}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  value={options.ranges}
                  onChange={(e) => set({ ranges: e.target.value })}
                  placeholder={t('pdfImages.example', {
                    example: count > 3 ? `1-3, ${count}` : '1',
                  })}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={hintId}
                  className={`h-12 w-full rounded-2xl border-2 bg-canvas/60 px-4 font-display text-xl font-semibold tracking-tight transition-colors placeholder:text-muted/60 ${
                    error ? 'border-coral' : 'border-line'
                  }`}
                />
                <p
                  id={hintId}
                  aria-live="polite"
                  className={`mt-2 min-h-5 text-sm ${error ? 'font-semibold text-coral' : 'text-muted'}`}
                >
                  {error ?? t('pdfImages.rangeHint')}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Summary
          pages={doc.status === 'ready' ? doc.pages : null}
          file={file}
          count={count}
          picked={pages}
          options={options}
        />
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(options, pages)}
          disabled={!ready || pages.length === 0 || error !== null}
          className="shrink-0"
          icon={<CameraIcon />}
        >
          {pages.length > 1
            ? t('pdfImages.saveMany', { count: pages.length })
            : t('pdfImages.saveOne')}
        </Button>
      </div>
    </div>
  );
}

/** Every page as a frame with its file name, tap to leave it out or bring it back. */
function ContactSheet({
  file,
  count,
  picked,
  format,
  accent,
  pages,
  onToggle,
}: {
  file: File;
  count: number;
  picked: Set<number>;
  format: ImageFormat;
  accent: Accent;
  pages: PdfPages;
  onToggle: (page: number) => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const shown = Math.min(count, SHEET);
  return (
    <div
      className="rounded-[1.25rem] border border-line bg-canvas/60 p-3 sm:p-4"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--${accent}) 14%, transparent), transparent 70%)`,
      }}
    >
      <ul
        className="grid grid-cols-3 gap-3 min-[520px]:grid-cols-4 lg:grid-cols-3"
        aria-label={t('pdfImages.pages')}
      >
        {Array.from({ length: shown }, (_, i) => i + 1).map((n) => {
          const on = picked.has(n);
          const name = pageImageName(file.name, n, count, format);
          return (
            <li key={n}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={
                  on
                    ? t('pdfImages.pageSaved', { page: n, name })
                    : t('pdfImages.pageOut', { page: n })
                }
                onClick={() => onToggle(n)}
                disabled={count === 1}
                className="group block w-full rounded-xl p-1 text-left transition-[scale] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] active:scale-[0.97] motion-reduce:active:scale-100"
                style={{ '--pick': `var(--${accent})` } as CSSProperties}
              >
                <motion.div
                  initial={false}
                  animate={{ opacity: on ? 1 : 0.35, rotate: on || still ? 0 : -2 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                  className="relative aspect-[3/4] overflow-hidden rounded-md border-[3px] bg-white shadow-soft"
                  style={{ borderColor: on ? `var(--${accent})` : 'transparent' }}
                >
                  <PageThumb pages={pages} page={n} />
                  {on ? (
                    <span
                      className="absolute top-1 right-1 grid size-5 place-items-center rounded-full text-[#14102a]"
                      style={{ background: `var(--${accent})` }}
                      aria-hidden="true"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="size-3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m3.5 8.5 3 3 6-7" />
                      </svg>
                    </span>
                  ) : null}
                </motion.div>
                <span
                  className={`mt-1.5 block truncate text-[11px] font-semibold tabular-nums ${on ? 'text-fg' : 'text-muted line-through'}`}
                  title={name}
                >
                  {name.slice(name.lastIndexOf('-page-') + 1)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {count > SHEET ? (
        <p className="mt-3 text-center text-sm text-muted">
          {t('pdfImages.more', { count: count - SHEET })}
        </p>
      ) : null}
    </div>
  );
}

function Sharpness({
  pages,
  first,
  value,
  accent,
  onChange,
}: {
  pages: PdfPages;
  first: number;
  value: ImageDpi;
  accent: Accent;
  onChange: (dpi: ImageDpi) => void;
}) {
  const { t } = useI18n();
  const size = usePageSize(pages, first);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">{t('pdfImages.sharpness')}</legend>
      <div className="grid grid-cols-3 gap-2">
        {DPIS.map((dpi) => {
          const px = pixelSize(size.width, size.height, dpi);
          return (
            <ChoiceCard
              key={dpi}
              name="image-dpi"
              on={value === dpi}
              accent={accent}
              onPick={() => onChange(dpi)}
              title={t(`pdfImages.${DPI_NAMES[dpi]}`)}
              note={`${dpi} dpi`}
              foot={
                <span className="tabular-nums" data-testid={`px-${dpi}`}>
                  {px.width} × {px.height}
                </span>
              }
            />
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted" aria-live="polite">
        {t('pdfImages.sizesFor', { use: t(`pdfImages.${DPI_NAMES[value]}Use`), page: first })}
      </p>
    </fieldset>
  );
}

function ChoiceCard({
  name,
  on,
  accent,
  onPick,
  title,
  note,
  foot,
}: {
  name: string;
  on: boolean;
  accent: Accent;
  onPick: () => void;
  title: string;
  note: string;
  foot?: ReactNode;
}) {
  return (
    <label
      className={`relative flex min-h-16 cursor-pointer flex-col justify-center rounded-xl border px-3 py-2.5 transition-[border-color,background-color,color,scale] duration-150 active:scale-[0.97] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] motion-reduce:active:scale-100 ${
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
      <span className="font-display text-base font-bold">{title}</span>
      <span className="text-xs leading-snug">{note}</span>
      {foot ? <span className="mt-1 text-[11px] font-semibold">{foot}</span> : null}
    </label>
  );
}

function QualitySlider({
  value,
  accent,
  onChange,
}: {
  value: number;
  accent: Accent;
  onChange: (value: number) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const min = 50;
  const max = 100;
  const fill = ((value - min) / (max - min)) * 100;
  const hint =
    value >= 90
      ? t('pdfImages.qualityHigh')
      : value >= 75
        ? t('pdfImages.qualityMid')
        : t('pdfImages.qualityLow');
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-muted">
          {t('pdfImages.quality')}
        </label>
        <span className={`font-display text-2xl font-bold tabular-nums ${accentText[accent]}`}>
          {value}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${value}%, ${hint}`}
        aria-describedby={`${id}-hint`}
        className="tone-range w-full"
        style={{ '--fill': `${fill}%`, '--tone': `var(--${accent})` } as CSSProperties}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
        {hint}
      </p>
    </div>
  );
}

/** One plain line: how many pictures, packed how, and roughly how big. */
function Summary({
  pages,
  file,
  count,
  picked,
  options,
}: {
  pages: PdfPages | null;
  file: File;
  count: number;
  picked: number[];
  options: PageImageOptions;
}) {
  const { t } = useI18n();
  if (!pages || picked.length === 0) {
    return <p className="text-muted">{pages ? t('pdfImages.pickOne') : t('pdfImages.noChange')}</p>;
  }
  return <SummaryLine pages={pages} file={file} count={count} picked={picked} options={options} />;
}

function SummaryLine({
  pages,
  file,
  count,
  picked,
  options,
}: {
  pages: PdfPages;
  file: File;
  count: number;
  picked: number[];
  options: PageImageOptions;
}) {
  const { t, tn } = useI18n();
  const size = usePageSize(pages, picked[0] ?? 1);
  const each = useMemo(() => {
    const px = pixelSize(size.width, size.height, options.dpi);
    return estimateBytes(px.width * px.height, options.format, options.quality);
  }, [size, options.dpi, options.format, options.quality]);
  const kind = options.format.toUpperCase();
  const packed =
    picked.length === 1
      ? pageImageName(file.name, picked[0] ?? 1, count, options.format)
      : t('pdfImages.inZip', { pictures: tn('pdfImages.pictures', picked.length) });
  const [before, after] = t('pdfImages.youGet', {
    packed: MARK,
    kind,
    size: formatBytes(each * picked.length),
  }).split(MARK);
  return (
    <p className="text-muted" aria-live="polite">
      {before}
      <span className="font-semibold text-fg">{packed}</span>
      {after}
    </p>
  );
}

function CameraIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h2l1.2-2h4.6L13.5 6h2A1.5 1.5 0 0 1 17 7.5v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5z" />
      <circle cx="10" cy="11" r="2.8" />
    </svg>
  );
}
