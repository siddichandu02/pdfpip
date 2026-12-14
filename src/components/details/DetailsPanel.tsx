import { AnimatePresence, motion } from 'framer-motion';
import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import {
  LIMITS,
  WIPED_EDITS,
  countDetails,
  countKept,
  editsFrom,
  isWipe,
  sameAsFile,
  splitKeywords,
  type DetailEdits,
  type PdfDetails,
} from '../../lib/pdf/doc-details';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import type { ReadDetailsJob } from '../../workers/useDetailsJob';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { ErrorCard } from '../result/ErrorCard';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { longDate } from './dates';
import { FolderPreview } from './FolderPreview';

export interface DetailsPanelProps {
  file: File;
  accent: Accent;
  read: ReadDetailsJob;
  /** Null until the details have been read. */
  edits: DetailEdits | null;
  onEditsChange: (edits: DetailEdits) => void;
  onReread: () => void;
  onClear: () => void;
  onSave: (edits: DetailEdits) => void;
}

/** Stands in for the bold part of a sentence, which is split around it. */
const MARK = '\u0000';

const field =
  'w-full rounded-xl border border-line bg-canvas/60 px-4 py-2.5 transition-colors outline-none focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]';

/** Read what the PDF says about itself, change it or wipe it, then save. */
export function DetailsPanel({
  file,
  accent,
  read,
  edits,
  onEditsChange,
  onReread,
  onClear,
  onSave,
}: DetailsPanelProps) {
  const { t, tn } = useI18n();
  const pick = { '--pick': `var(--${accent})` } as CSSProperties;

  if (read.status === 'error') {
    const locked = /password/i.test(read.message);
    if (locked || /could not be read/i.test(read.message))
      return <PdfOpenProblem name={file.name} locked={locked} accent={accent} />;
    return (
      <ErrorCard
        reason={read.reason}
        title={t('details.cannotRead')}
        message={read.message}
        onRetry={onReread}
        onBack={onClear}
        backLabel={t('details.otherPdf')}
      />
    );
  }

  if (read.status !== 'done' || !edits) {
    return (
      <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
        <h2 className="font-display text-xl font-bold tracking-tight">{t('details.heading')}</h2>
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {t('details.readingFile')}
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-line" />
          ))}
        </div>
      </div>
    );
  }

  const details: PdfDetails = read;
  const found = countDetails(details);
  const kept = countKept(details, edits);
  const wipe = isWipe(edits);
  const unchanged = sameAsFile(details, edits);
  const set = (patch: Partial<DetailEdits>) => onEditsChange({ ...edits, ...patch });
  const original = editsFrom(details);
  const touched = JSON.stringify(edits) !== JSON.stringify(original);

  return (
    <div
      className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7"
      style={pick}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">{t('details.heading')}</h2>
          <p className="mt-1 text-sm text-muted" aria-live="polite">
            {found === 0
              ? t('details.none')
              : t('details.found', { details: tn('details.count', found) })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEditsChange(original)}
            disabled={!touched}
          >
            {t('details.undo')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEditsChange(WIPED_EDITS)}
            disabled={wipe}
            icon={<EraserIcon />}
          >
            {t('details.removeAll')}
          </Button>
        </div>
      </div>

      <div className="@container mt-7">
        <div className="grid grid-cols-1 gap-8 @2xl:grid-cols-[minmax(0,1fr)_16.5rem] @2xl:gap-8 @5xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid min-w-0 grid-cols-1 content-start gap-5">
            <TextField
              label={t('details.fieldTitle')}
              value={edits.title}
              max={LIMITS.title}
              placeholder={t('details.titleHint')}
              onChange={(title) => set({ title })}
              large
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 @2xl:grid-cols-1 @5xl:grid-cols-2">
              <TextField
                label={t('details.author')}
                value={edits.author}
                max={LIMITS.author}
                placeholder={t('details.authorHint')}
                onChange={(author) => set({ author })}
              />
              <TextField
                label={t('details.subject')}
                value={edits.subject}
                max={LIMITS.subject}
                placeholder={t('details.subjectHint')}
                onChange={(subject) => set({ subject })}
              />
            </div>
            <KeywordField value={edits.keywords} onChange={(keywords) => set({ keywords })} />

            <AlsoInside details={details} edits={edits} onChange={set} accent={accent} />
          </div>

          <div className="order-first mx-auto w-full max-w-[22rem] @2xl:sticky @2xl:top-24 @2xl:order-none @2xl:max-w-none @2xl:self-start">
            <FolderPreview details={details} edits={edits} fileName={file.name} />
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted" aria-live="polite">
          {unchanged ? (
            t('details.fillFirst')
          ) : wipe ? (
            <Bold text={t('details.carriesNone', { none: MARK })} bold={t('details.noneAtAll')} />
          ) : (
            <Bold
              text={
                found > 0
                  ? t('details.carriesOf', { details: MARK, found })
                  : t('details.carries', { details: MARK })
              }
              bold={tn('details.count', kept)}
            />
          )}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(edits)}
          disabled={unchanged}
          className="shrink-0"
          icon={<LabelIcon />}
        >
          {wipe ? t('details.saveClean') : t('details.save')}
        </Button>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  max,
  placeholder,
  large = false,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  placeholder: string;
  large?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-muted">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={max}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${field} placeholder:text-muted/70 ${large ? 'font-display text-lg font-bold placeholder:font-sans placeholder:text-base placeholder:font-normal' : ''}`}
      />
    </div>
  );
}

/** Keywords as little tags: type and press Enter or a comma; Backspace takes the last one. */
function KeywordField({
  value,
  onChange,
}: {
  value: string[];
  onChange: (keywords: string[]) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const hintId = useId();
  const still = useStillMotion();
  const [draft, setDraft] = useState('');
  const full = value.length >= LIMITS.keywords;

  const add = (text: string) => {
    const next = splitKeywords([...value, ...splitKeywords(text)].join(','));
    if (next.length !== value.length) onChange(next);
    setDraft('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && draft.trim()) {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-muted">
        {t('details.keywords')}
      </label>
      <div
        className={`${field} flex min-h-12 flex-wrap items-center gap-1.5 py-2 focus-within:border-[var(--pick)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pick)]`}
      >
        <ul className="contents" aria-label={t('details.keywordsAdded')}>
          <AnimatePresence initial={false}>
            {value.map((k) => (
              <motion.li
                key={k}
                layout={!still}
                initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                className="flex items-center gap-1 rounded-lg border border-line bg-surface-strong py-0.5 pr-1 pl-2.5 text-sm font-semibold"
              >
                {k}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== k))}
                  aria-label={t('details.removeKeyword', { keyword: k })}
                  className="grid size-6 place-items-center rounded-md text-muted hover:bg-line hover:text-fg focus-visible:outline-2 focus-visible:outline-[var(--pick)] pointer-coarse:size-8"
                >
                  <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
                    <path
                      d="m3 3 6 6M9 3 3 9"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <input
          id={id}
          type="text"
          value={draft}
          disabled={full}
          maxLength={LIMITS.keyword * 4}
          autoComplete="off"
          aria-describedby={hintId}
          placeholder={value.length ? '' : t('details.keywordsExample')}
          onChange={(e) => {
            const text = e.target.value;
            if (/[,;\n]/.test(text)) add(text);
            else setDraft(text);
          }}
          onKeyDown={onKey}
          onBlur={() => draft.trim() && add(draft)}
          className="min-w-[8rem] flex-1 bg-transparent py-1 outline-none placeholder:text-muted/70"
        />
      </div>
      <p id={hintId} className="mt-1 text-xs text-muted">
        {full ? t('details.keywordsFull', { max: LIMITS.keywords }) : t('details.keywordsHint')}
      </p>
    </div>
  );
}

/** What else the file carries: the apps that made it, dates, extra entries. */
function AlsoInside({
  details,
  edits,
  onChange,
  accent,
}: {
  details: PdfDetails;
  edits: DetailEdits;
  onChange: (patch: Partial<DetailEdits>) => void;
  accent: Accent;
}) {
  const { t, tn } = useI18n();
  const apps = [details.creator, details.producer].filter(Boolean);
  const dates = [
    details.created ? t('details.created', { date: longDate(details.created) }) : '',
    details.modified ? t('details.changed', { date: longDate(details.modified) }) : '',
  ].filter(Boolean);
  const rows: {
    id: string;
    name: string;
    values: string[];
    keep: boolean;
    set: (k: boolean) => void;
  }[] = [];
  if (apps.length)
    rows.push({
      id: 'apps',
      name: t('details.apps'),
      values: apps,
      keep: edits.keepApps,
      set: (keepApps) => onChange({ keepApps }),
    });
  if (dates.length)
    rows.push({
      id: 'dates',
      name: t('details.dates'),
      values: dates,
      keep: edits.keepDates,
      set: (keepDates) => onChange({ keepDates }),
    });
  if (details.custom.length)
    rows.push({
      id: 'custom',
      name: tn('details.entries', details.custom.length),
      values: details.custom.map((c) => `${c.key}: ${c.value}`),
      keep: edits.keepCustom,
      set: (keepCustom) => onChange({ keepCustom }),
    });

  if (!rows.length && !details.hasXmp) return null;
  return (
    <section aria-labelledby="also-inside" className="mt-1">
      <h3 id="also-inside" className="text-sm font-semibold text-muted">
        {t('details.alsoInside')}
      </h3>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-canvas/40">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{r.name}</p>
              <ul
                className={`mt-0.5 text-sm ${r.keep ? 'text-muted' : 'text-muted/70 line-through'}`}
              >
                {r.values.slice(0, 4).map((v) => (
                  <li key={v} className="truncate">
                    {v}
                  </li>
                ))}
                {r.values.length > 4 ? (
                  <li>{t('details.andMore', { count: r.values.length - 4 })}</li>
                ) : null}
              </ul>
            </div>
            <KeepSwitch label={r.name} on={r.keep} accent={accent} onChange={r.set} />
          </li>
        ))}
        {details.hasXmp ? (
          <li className="px-4 py-3 text-sm text-muted" data-testid="xmp-note">
            <Bold text={t('details.xmp', { copy: MARK })} bold={t('details.xmpCopy')} />
          </li>
        ) : null}
      </ul>
    </section>
  );
}

function KeepSwitch({
  label,
  on,
  accent,
  onChange,
}: {
  label: string;
  on: boolean;
  accent: Accent;
  onChange: (on: boolean) => void;
}): ReactNode {
  const { t, locale } = useI18n();
  const still = useStillMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t('details.keepLabel', { name: label.toLocaleLowerCase(locale) })}
      onClick={() => onChange(!on)}
      className="flex shrink-0 items-center gap-2 rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]"
    >
      <span className="w-14 text-right text-muted" aria-hidden="true">
        {on ? t('details.keep') : t('details.remove')}
      </span>
      <span
        className={`relative inline-flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors ${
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
  );
}

/** A sentence with one bold piece put where MARK sits. */
function Bold({ text, bold }: { text: string; bold: string }) {
  const [before = '', after = ''] = text.split(MARK);
  return (
    <>
      {before}
      <span className="font-semibold text-fg">{bold}</span>
      {after}
    </>
  );
}

function EraserIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none">
      <path
        d="m8.5 16.5-4-4a1.5 1.5 0 0 1 0-2.1l6.4-6.4a1.5 1.5 0 0 1 2.1 0l3.5 3.5a1.5 1.5 0 0 1 0 2.1L10 16.5H8.5Zm0 0H17M6.5 8.5l5.5 5.5"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LabelIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none">
      <path
        d="M3.5 6.5a2 2 0 0 1 2-2h7.2l7.8 7.5-7.5 7.5-7.5-7.8V6.5Z"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <circle cx="8.3" cy="9" r="1.5" fill="currentColor" />
    </svg>
  );
}
