import { motion } from 'framer-motion';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { OcrPicture } from '../../lib/ocr/engine';
import { languageName } from '../../lib/ocr/languages';
import {
  findSpan,
  isUnsure,
  joinTexts,
  layOut,
  textFileName,
  wordAt,
  wordsOf,
  type OcrPage,
  type TextLayout,
} from '../../lib/ocr/text';
import { playSound } from '../../lib/sound';
import { useStillMotion } from '../../useStillMotion';
import { Pip } from '../pip/Pip';
import { pipFor } from '../result/panel';
import { PaperConfetti } from '../result/PaperConfetti';
import { useFocusOnMount } from '../result/useFocusOnMount';
import { useObjectUrl } from '../result/useObjectUrl';
import { Button } from '../ui';
import { accentButtonGlow, type Accent } from '../ui/accent';
import { Segmented } from '../ui/Segmented';
import { PhotoWords } from './PhotoWords';

export interface ReadingDeskProps {
  accent: Accent;
  pages: readonly OcrPage[];
  pictures: readonly OcrPicture[];
  /** Photos that could not be opened. */
  skipped: readonly string[];
  langs: readonly string[];
  onBack: () => void;
  onStartOver: () => void;
}

const LAYOUTS = [
  { id: 'photo', label: 'As in the photo' },
  { id: 'flow', label: 'Paragraphs' },
] as const;

const COPIED_MS = 2200;

/** What was read, or what to try when nothing was. */
export function ReadingDesk(props: ReadingDeskProps) {
  const found = props.pages.some((p) => p.paragraphs.length > 0);
  return found ? <Desk {...props} /> : <NoWords {...props} />;
}

/** The photo and its words side by side: check, fix, copy, save. */
function Desk({ accent, pages, pictures, skipped, onBack, onStartOver }: ReadingDeskProps) {
  const still = useStillMotion();
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState<TextLayout>('photo');
  /** Fixes made by hand, per photo and layout, so switching never loses any. */
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState(-1);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);

  useEffect(() => playSound('chime'), []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), copied === 'yes' ? COPIED_MS : 8000);
    return () => clearTimeout(timer);
  }, [copied]);

  const laid = useMemo(() => pages.map((p) => layOut(p.paragraphs, layout)), [pages, layout]);
  const textOf = (i: number) => edits[`${i}:${layout}`] ?? laid[i]?.text ?? '';
  const page = pages[at] ?? { name: '', picture: 0, paragraphs: [] };
  const here = laid[at] ?? { text: '', spans: [] };
  const text = textOf(at);
  const unsure = wordsOf(page).flatMap((w, i) => (isUnsure(w) ? [i] : []));
  const total = pages.reduce((n, p) => n + wordsOf(p).length, 0);
  const picture = pictures[page.picture] ?? null;
  const photoUrl = useObjectUrl(picture?.blob ?? null);

  const all = joinTexts(pages.map((p, i) => ({ name: p.name, text: textOf(i) })));
  const file = useMemo(() => new Blob([all], { type: 'text/plain;charset=utf-8' }), [all]);
  const href = useObjectUrl(file);

  /** Select a word in the text and mark it on the photo. */
  const pick = (index: number) => {
    setPicked(index);
    const span = findSpan(here, index, text);
    const el = box.current;
    if (!span || !el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(span[0], span[1]);
    // The caret alone does not scroll the box everywhere.
    const share = span[0] / Math.max(1, text.length);
    el.scrollTop = share * el.scrollHeight - el.clientHeight / 2;
  };
  const nextUnsure = () => {
    const next = unsure.find((i) => i > picked) ?? unsure[0];
    if (next !== undefined) pick(next);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pages.length === 1 ? text : all);
      setCopied('yes');
    } catch {
      setCopied('no');
      box.current?.focus();
      box.current?.select();
    }
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="@container relative"
      style={{ '--pick': `var(--${accent})` } as CSSProperties}
    >
      <PaperConfetti accent={accent} burst={1} className="top-10 z-10" />
      <div className="flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <h2
            id={`${id}-title`}
            ref={heading}
            tabIndex={-1}
            className="font-display text-3xl font-bold tracking-tight text-balance outline-none sm:text-4xl"
          >
            Your text is ready
          </h2>
          <p className="mt-2 text-muted">
            {total} {total === 1 ? 'word' : 'words'} read
            {pages.length > 1 ? ` from ${pages.length} photos` : ''} on this device, never sent
            anywhere.
          </p>
        </div>
        <Pip pose="celebrate" accent={pipFor(accent)} className="-mb-5 h-24 shrink-0 sm:h-32" />
      </div>

      {skipped.length ? (
        <p className="mt-6 rounded-2xl border border-sunshine/40 bg-sunshine/10 px-4 py-3 text-sm">
          Left out {skipped.join(', ')}: {skipped.length === 1 ? 'it' : 'they'} could not be opened.
        </p>
      ) : null}

      {pages.length > 1 ? (
        <div role="group" aria-label="Photos" className="-mx-1 mt-5 flex gap-2 overflow-x-auto p-1">
          {pages.map((p, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                setAt(i);
                setPicked(-1);
              }}
              className={`max-w-48 shrink-0 truncate rounded-full border px-4 py-2 text-sm font-semibold transition-colors pointer-coarse:py-3 ${
                i === at
                  ? 'border-[var(--pick)] bg-surface-strong text-fg'
                  : 'border-line text-muted hover:text-fg'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-5 @2xl:grid-cols-2">
        <div className="min-w-0">
          {photoUrl && picture ? (
            <PhotoWords
              key={at}
              url={photoUrl}
              name={page.name}
              width={picture.width}
              height={picture.height}
              page={page}
              accent={accent}
              picked={picked}
              onPick={pick}
            />
          ) : null}
          <p className="mt-3 text-sm text-muted">
            Click a word on the photo to find it in the text.
          </p>
        </div>

        <motion.div
          className="flex min-w-0 flex-col"
          initial={still ? { opacity: 0 } : { opacity: 0, rotateY: -70, x: -30 }}
          animate={still ? { opacity: 1 } : { opacity: 1, rotateY: 0, x: 0 }}
          transition={
            still ? { duration: 0.2 } : { type: 'spring', stiffness: 120, damping: 16, delay: 0.15 }
          }
          style={{ transformPerspective: 1200, transformOrigin: '0% 50%' }}
        >
          <label htmlFor={`${id}-text`} className="sr-only">
            Text from {page.name}
          </label>
          {/* A sheet of paper in both themes, like the page it came from. */}
          <textarea
            id={`${id}-text`}
            ref={box}
            value={text}
            spellCheck={false}
            autoComplete="off"
            placeholder="No words found in this photo."
            onChange={(e) => {
              const value = e.target.value;
              setEdits((held) => ({ ...held, [`${at}:${layout}`]: value }));
              setPicked(-1);
            }}
            onSelect={(e) => {
              const el = e.currentTarget;
              if (document.activeElement !== el) return;
              const index = wordAt(here, text, el.selectionStart);
              if (index !== -1) setPicked(index);
            }}
            className="min-h-72 w-full flex-1 resize-y rounded-[4px_22px_4px_4px] bg-[#fffdf7] p-5 text-[1.0625rem] leading-7 text-[#2a2140] shadow-lifted outline-offset-4 placeholder:text-[#6b6485] sm:p-6"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <p className="text-muted">
              {unsure.length === 0
                ? 'Nothing looked doubtful.'
                : unsure.length === 1
                  ? '1 doubtful word, marked in yellow.'
                  : `${unsure.length} doubtful words, marked in yellow.`}
            </p>
            {unsure.length ? (
              <button
                type="button"
                onClick={nextUnsure}
                className="rounded-lg py-1 font-semibold underline underline-offset-4 pointer-coarse:py-3"
              >
                Check the next one
              </button>
            ) : null}
          </div>
        </motion.div>
      </div>

      <div className="mt-6 grid gap-5 border-t border-line pt-6 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-end">
        <Segmented
          legend="Line breaks"
          options={LAYOUTS}
          value={layout}
          accent={accent}
          onChange={(next) => {
            setLayout(next);
            setPicked(-1);
          }}
          className="max-w-sm"
        />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="accent"
            accent={accent}
            size="lg"
            onClick={() => void copy()}
            icon={<CopyIcon done={copied === 'yes'} />}
          >
            {copied === 'yes' ? 'Copied' : pages.length > 1 ? 'Copy all' : 'Copy text'}
          </Button>
          <a
            href={href ?? undefined}
            download={textFileName(pages.map((p) => p.name))}
            className={`inline-flex h-14 items-center justify-center rounded-[1.125rem] border border-line-strong bg-surface px-7 text-lg font-semibold whitespace-nowrap shadow-soft transition-[box-shadow,translate,scale] duration-200 hover:-translate-y-0.5 active:scale-95 ${accentButtonGlow[accent]}`}
          >
            Save as .txt
          </a>
        </div>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-muted @2xl:text-right">
        {copied === 'no'
          ? 'This browser blocked copying. The text is selected: press Ctrl+C, or Cmd+C on a Mac.'
          : copied === 'yes'
            ? 'It is on your clipboard.'
            : ''}
      </p>

      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
        <QuietButton onClick={onStartOver}>Read other photos</QuietButton>
        <QuietButton onClick={onBack}>Turn it or change the language</QuietButton>
      </div>
    </section>
  );
}

function NoWords({ accent, pages, langs, onBack, onStartOver }: ReadingDeskProps) {
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  return (
    <section className="grid max-w-2xl gap-5 rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:grid-cols-[auto_1fr] sm:gap-7 sm:p-7">
      <Pip pose="shrug" accent={pipFor(accent)} className="mx-auto w-24 sm:mx-0 sm:w-28" />
      <div>
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-bold tracking-tight outline-none"
        >
          No words found
        </h2>
        <p className="mt-2 text-muted">
          We looked for {langs.map(languageName).join(' and ')} in{' '}
          {pages.length > 1 ? 'every photo' : 'this photo'}. These usually help:
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>Turn the photo the right way up.</li>
          <li>Pick the language the writing is in.</li>
          <li>Crop close to the words, or take a sharper photo in even light.</li>
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">
          <Button variant="accent" accent={accent} onClick={onBack}>
            Try again
          </Button>
          <QuietButton onClick={onStartOver}>Read other photos</QuietButton>
        </div>
      </div>
    </section>
  );
}

function QuietButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg text-muted transition-colors hover:text-fg pointer-coarse:py-2.5"
    >
      {children}
    </button>
  );
}

function CopyIcon({ done }: { done: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {done ? (
        <path d="m4 10.5 4 4 8-9" />
      ) : (
        <>
          <rect x="7.5" y="7.5" width="9.5" height="9.5" rx="2" />
          <path d="M4.5 12.5A1.5 1.5 0 0 1 3 11V4.5A1.5 1.5 0 0 1 4.5 3H11a1.5 1.5 0 0 1 1.5 1.5" />
        </>
      )}
    </svg>
  );
}
