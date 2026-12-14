import { motion } from 'framer-motion';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import {
  addBoxes,
  covers,
  markedPages,
  type Rect,
  type RedactBox,
} from '../../lib/pdf/redact-boxes';
import { useStillMotion } from '../../useStillMotion';
import type { PdfPages } from '../drop/preview';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { usePdfPages } from '../pages/usePdfPages';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { FindAndCover } from './FindAndCover';
import { RedactPage } from './RedactPage';

export interface RedactPanelProps {
  file: File;
  accent: Accent;
  boxes: readonly RedactBox[];
  onBoxesChange: (boxes: RedactBox[]) => void;
  canUndo: boolean;
  onUndo: () => void;
  onSave: () => void;
}

const panel = 'rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7';
/** Stands in for the bold count inside a translated sentence. */
const MARK = '\u0000';

let made = 0;
const newBox = (page: number, rect: Rect): RedactBox => ({ ...rect, page, id: `box-${++made}` });

/** Draw black boxes on a PDF's pages, then save a copy where what they cover is gone. */
export function RedactPanel(props: RedactPanelProps) {
  const { file, accent } = props;
  const { t } = useI18n();
  const doc = usePdfPages(file);
  if (doc.status === 'error')
    return <PdfOpenProblem name={file.name} locked={doc.locked} accent={accent} />;
  if (doc.status !== 'ready') {
    return (
      <div className={panel}>
        <h2 className="font-display text-xl font-bold tracking-tight">{t('redact.heading')}</h2>
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {t('redact.opening')}
        </p>
        <div className="mx-auto mt-6 aspect-[1/1.2] w-full max-w-xl animate-pulse rounded-md bg-line" />
      </div>
    );
  }
  return <ReadyPanel {...props} pages={doc.pages} />;
}

function ReadyPanel({
  accent,
  boxes,
  onBoxesChange,
  canUndo,
  onUndo,
  onSave,
  pages,
}: RedactPanelProps & { pages: PdfPages }) {
  const { t, tn } = useI18n();
  const [page, setPage] = useState(() => boxes[0]?.page ?? 1);
  const [selected, setSelected] = useState<string | null>(null);
  const [peek, setPeek] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const here = boxes.filter((b) => b.page === page);
  const chosen = here.find((b) => b.id === selected);
  const marked = markedPages(boxes);
  const whole: Rect = { x: 0, y: 0, w: 1, h: 1 };
  const pageHidden = here.some((b) => covers(b, whole));

  const add = (rect: Rect) => {
    const box = newBox(page, rect);
    onBoxesChange([...boxes, box]);
    setSelected(box.id);
    return box;
  };
  const remove = (id: string) => {
    const at = here.findIndex((b) => b.id === id);
    const next = here[at + 1] ?? here[at - 1];
    onBoxesChange(boxes.filter((b) => b.id !== id));
    setSelected(null);
    // Keep the keyboard's place: the next box, or the button that adds one.
    const el = root.current;
    const to = next
      ? el?.querySelector<HTMLElement>(`[data-box="${next.id}"]`)
      : el?.querySelector<HTMLElement>('[data-add-box]');
    if (el?.contains(document.activeElement)) to?.focus({ preventScroll: true });
  };
  const addByButton = () => {
    // A little lower each time, so a second one does not land on the first.
    const y = 0.12 + (here.length % 8) * 0.08;
    const box = add({ x: 0.12, y, w: 0.4, h: 0.035 });
    requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-box="${box.id}"]`);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView?.({ block: 'nearest' });
    });
  };
  const repeat = () => {
    if (!chosen) return;
    const { x, y, w, h } = chosen;
    const more = Array.from({ length: pages.count }, (_, i) => newBox(i + 1, { x, y, w, h }));
    onBoxesChange(addBoxes(boxes, more));
  };
  const goTo = (n: number) => {
    setPage(n);
    setSelected(null);
  };

  return (
    <div ref={root} className={panel} style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight">{t('redact.heading')}</h2>
          <p className="mt-1 text-sm text-muted">
            {t('redact.dragHint')}
            <span className="hidden pointer-coarse:inline"> {t('redact.twoFingers')}</span>
          </p>
          <p id="redact-keys" className="sr-only">
            {t('redact.keys')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={onUndo} disabled={!canUndo}>
            {t('redact.undo')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onBoxesChange([]);
              setSelected(null);
            }}
            disabled={boxes.length === 0}
          >
            {t('redact.removeAll')}
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <FindAndCover
          pages={pages}
          onFound={(found) => {
            onBoxesChange(
              addBoxes(
                boxes,
                found.map(({ page: n, ...rect }) => newBox(n, rect)),
              ),
            );
            const first = found[0]?.page;
            if (first && !found.some((f) => f.page === page)) goTo(first);
          }}
        />
      </div>

      <div
        className="mt-5 rounded-[1.25rem] border border-line bg-canvas/60 p-3 sm:p-6"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--${accent}) 13%, transparent), transparent 70%)`,
        }}
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" data-add-box onClick={addByButton}>
            {t('redact.addBox')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => add(whole)} disabled={pageHidden}>
            {t('redact.coverPage')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPeek((v) => !v)}
            aria-pressed={peek}
            disabled={here.length === 0}
            className={peek && here.length > 0 ? 'border-[var(--pick)]!' : ''}
          >
            {t('redact.lookUnder')}
          </Button>
          {/* Always there: a row that comes and goes would move the page under the pointer. */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => chosen && remove(chosen.id)}
            disabled={!chosen}
          >
            {t('redact.removeBox')}
          </Button>
          {pages.count > 1 ? (
            <Button variant="ghost" size="sm" onClick={repeat} disabled={!chosen}>
              {t('redact.everyPage')}
            </Button>
          ) : null}
        </div>

        {pages.count > 1 ? (
          <div className="mb-4 flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1}
              aria-label={t('redact.previousPage')}
              onClick={() => goTo(page - 1)}
            >
              {t('redact.previous')}
            </Button>
            <p className="text-center text-sm" aria-live="polite">
              <span className="font-semibold">
                {t('redact.pageOf', { page, count: pages.count })}
              </span>
              <span className="block text-muted">
                {here.length === 0 ? t('redact.noBoxes') : tn('redact.boxes', here.length)}
              </span>
            </p>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= pages.count}
              aria-label={t('redact.nextPage')}
              onClick={() => goTo(page + 1)}
            >
              {t('redact.next')}
            </Button>
          </div>
        ) : null}

        <div className="mx-auto max-w-[52rem]">
          <RedactPage
            key={page}
            pages={pages}
            page={page}
            boxes={here}
            selected={selected}
            peek={peek}
            onSelect={setSelected}
            onAdd={add}
            onChange={(id, rect) =>
              onBoxesChange(boxes.map((b) => (b.id === id ? { ...b, ...rect } : b)))
            }
            onRemove={remove}
          />
        </div>

        {pages.count > 1 && marked.length > 0 ? (
          <div className="mt-5">
            <p className="mb-2 text-sm font-semibold text-muted">{t('redact.marked')}</p>
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {marked.map((n) => (
                <li key={n}>
                  <MarkedPage
                    page={n}
                    boxes={boxes.filter((b) => b.page === n)}
                    on={n === page}
                    onPick={() => goTo(n)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <section
        aria-labelledby="redact-warn"
        className="mt-7 rounded-2xl border border-coral/50 bg-coral/10 p-4 sm:p-5"
      >
        <h3 id="redact-warn" className="font-display text-lg font-bold tracking-tight">
          {t('redact.warnTitle')}
        </h3>
        <ul className="mt-3 grid gap-3 text-sm sm:grid-cols-3 sm:gap-5">
          <Fact art={<PictureArt accent={accent} />} title={t('redact.pictureTitle')}>
            {t('redact.pictureText')}
          </Fact>
          <Fact art={<TrailArt />} title={t('redact.trailTitle')}>
            {t('redact.trailText')}
          </Fact>
          <Fact art={<EyesArt />} title={t('redact.eyesTitle')}>
            {t('redact.eyesText')}
          </Fact>
        </ul>
      </section>

      <div className="mt-7 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-muted" aria-live="polite" data-testid="redact-summary">
          {boxes.length === 0 ? (
            t('redact.empty')
          ) : (
            <Summary
              line={
                pages.count > marked.length
                  ? t('redact.summaryRest', {
                      boxes: MARK,
                      pages: tn('redact.pages', marked.length),
                      rest: tn('redact.pages', pages.count - marked.length),
                    })
                  : t('redact.summary', { boxes: MARK, pages: tn('redact.pages', marked.length) })
              }
              boxes={tn('redact.boxes', boxes.length)}
            />
          )}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onSave}
          disabled={boxes.length === 0}
          className="shrink-0"
          icon={<MarkerIcon />}
        >
          {t('redact.button')}
        </Button>
      </div>
    </div>
  );
}

/** A page in miniature with its boxes where they are. */
function MarkedPage({
  page,
  boxes,
  on,
  onPick,
}: {
  page: number;
  boxes: readonly RedactBox[];
  on: boolean;
  onPick: () => void;
}) {
  const { t, tn } = useI18n();
  const still = useStillMotion();
  return (
    <motion.button
      type="button"
      onClick={onPick}
      aria-current={on ? 'page' : undefined}
      aria-label={t('redact.goTo', { page, boxes: tn('redact.boxes', boxes.length) })}
      className={`grid min-h-11 cursor-pointer grid-cols-[auto_1fr] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-sm font-semibold ${
        on
          ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_12%,transparent)]'
          : 'border-line bg-surface hover:border-line-strong'
      }`}
      whileTap={still ? undefined : { scale: 0.96 }}
    >
      <svg viewBox="0 0 30 40" className="w-6" aria-hidden="true">
        <rect width="30" height="40" rx="2" fill="#fffdf7" />
        {boxes.slice(0, 40).map((b) => (
          <rect
            key={b.id}
            x={b.x * 30}
            y={b.y * 40}
            width={Math.max(1.5, b.w * 30)}
            height={Math.max(1.5, b.h * 40)}
            fill="#000"
          />
        ))}
        <rect
          x="0.5"
          y="0.5"
          width="29"
          height="39"
          rx="2"
          fill="none"
          stroke="#2b2440"
          strokeOpacity="0.35"
        />
      </svg>
      {page}
    </motion.button>
  );
}

/** The summary sentence with the box count in bold, wherever the language puts it. */
function Summary({ line, boxes }: { line: string; boxes: string }) {
  const [before, after] = line.split(MARK);
  return (
    <>
      {before}
      <span className="font-semibold text-fg">{boxes}</span>
      {after}
    </>
  );
}

function Fact({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[3rem_1fr] gap-x-3 sm:block">
      <span className="block w-12 sm:mb-2">{art}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-muted">{children}</span>
      </span>
    </li>
  );
}

const paper = { fill: '#fffdf7', stroke: '#2b2440', strokeOpacity: 0.35 };

/** A page set into photo corners. */
function PictureArt({ accent }: { accent: Accent }) {
  return (
    <svg viewBox="0 0 48 40" aria-hidden="true" className="w-full">
      <rect x="9" y="3" width="30" height="34" rx="1" {...paper} />
      <path d="M14 11h20M14 30h14" stroke="#b9b2cc" strokeWidth="2.4" />
      <path d="M14 17h20M14 24h16" stroke="#000" strokeWidth="5" />
      <path d="M6 10V1h9zM42 10V1h-9zM6 30v9h9zM42 30v9h-9z" fill={`var(--${accent})`} />
    </svg>
  );
}

/** A bookmark and a paper clip coming off a page. */
function TrailArt() {
  return (
    <svg viewBox="0 0 48 40" aria-hidden="true" className="w-full">
      <rect x="5" y="4" width="26" height="33" rx="2" {...paper} />
      <path d="M10 12h16M10 18h16M10 24h11" stroke="#b9b2cc" strokeWidth="2.4" />
      <path d="M34 2h9v17l-4.5-4-4.5 4z" fill="var(--coral)" />
      <path
        d="M37 25v7a3 3 0 0 0 6 0v-8a2 2 0 0 0-4 0v7"
        fill="none"
        stroke="var(--fg)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Two eyes looking at the line that was missed. */
function EyesArt() {
  return (
    <svg viewBox="0 0 48 40" aria-hidden="true" className="w-full">
      <rect x="5" y="4" width="28" height="33" rx="2" {...paper} />
      <path d="M10 12h18" stroke="#000" strokeWidth="5" />
      <path d="M10 21h18M10 31h12" stroke="#b9b2cc" strokeWidth="2.4" />
      <g fill="#fff" stroke="#2b2440" strokeWidth="1.2">
        <circle cx="32" cy="26" r="5.4" />
        <circle cx="42" cy="26" r="5.4" />
      </g>
      <path d="M30.5 25.5a2 2 0 1 0 .1 0M40.5 25.5a2 2 0 1 0 .1 0" fill="#2b2440" />
    </svg>
  );
}

function MarkerIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2.5 17.5 8 10 13.5 6.5 10z" />
      <path d="M6.5 10 5 14l1 1 4-1.5M3 17.5h9" />
    </svg>
  );
}
