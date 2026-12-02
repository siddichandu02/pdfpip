import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  badChars,
  changedValues,
  emptyFields,
  isFilled,
  nextEmpty,
  valuesFrom,
  type FieldValue,
  type FormScan,
  type FormValues,
} from '../../lib/pdf/form-fields';
import { toolPath } from '../../tools';
import { useMedia } from '../../useMedia';
import type { ScanFormJob } from '../../workers/useFormsJob';
import { PdfOpenProblem } from '../pages/PdfOpenProblem';
import { usePdfPages } from '../pages/usePdfPages';
import { Pip } from '../pip/Pip';
import { ErrorCard } from '../result/ErrorCard';
import { pipFor } from '../result/panel';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { Segmented } from '../ui/Segmented';
import { FieldList } from './FieldList';
import { FormPage } from './FormPage';
import { PencilRail } from './PencilRail';

export interface FormPanelProps {
  file: File;
  accent: Accent;
  scan: ScanFormJob;
  /** Null until the form has been read. */
  values: FormValues | null;
  onValuesChange: (values: FormValues) => void;
  flatten: boolean;
  onFlattenChange: (flatten: boolean) => void;
  onRescan: () => void;
  onClear: () => void;
  onSave: (changes: FormValues, flatten: boolean) => void;
}

const panel = 'rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7';
const fieldsWord = (n: number) => (n === 1 ? '1 field' : `${n} fields`);

/** Fill in a PDF's form on the page itself or as a list, then save it. */
export function FormPanel(props: FormPanelProps) {
  const { file, accent, scan, values } = props;
  if (scan.status === 'error') {
    const locked = /password/i.test(scan.message);
    if (locked || /could not be read/i.test(scan.message))
      return <PdfOpenProblem name={file.name} locked={locked} accent={accent} />;
    return (
      <ErrorCard
        reason={scan.reason}
        title="The form could not be read"
        message={scan.message}
        onRetry={props.onRescan}
        onBack={props.onClear}
        backLabel="Choose another PDF"
      />
    );
  }
  if (scan.status !== 'done' || !values) {
    return (
      <div className={panel}>
        <h2 className="font-display text-xl font-bold tracking-tight">Fill in the form</h2>
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          Looking for fields...
        </p>
        <div className="mx-auto mt-6 aspect-[1/1.2] w-full max-w-xl animate-pulse rounded-md bg-line" />
      </div>
    );
  }
  if (scan.fields.length === 0) return <NoFields accent={accent} scan={scan} />;
  return <ReadyPanel {...props} scan={scan} values={values} />;
}

function ReadyPanel({
  file,
  accent,
  scan,
  values,
  onValuesChange,
  flatten,
  onFlattenChange,
  onSave,
}: FormPanelProps & { scan: FormScan; values: FormValues }) {
  const doc = usePdfPages(file, true);
  const narrow = useMedia('(max-width: 639px)');
  const [picked, setPicked] = useState<'page' | 'list' | null>(null);
  const view = picked ?? (narrow ? 'list' : 'page');
  const [page, setPage] = useState(() => scan.fields[0]?.boxes[0]?.page ?? 1);
  const [current, setCurrent] = useState<string | null>(null);
  const [jump, setJump] = useState<{ name: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const fillable = scan.fields.filter((f) => !f.readOnly);
  const empty = emptyFields(scan.fields, values);
  const missing = empty.filter((f) => f.required).length;
  const changes = changedValues(scan.fields, values);
  const changed = Object.keys(changes).length;
  const bad = scan.fields.find((f) => badChars(changes[f.name]).length > 0);
  const answered = fillable.some((f) => isFilled(values[f.name]));
  const pagesWithFields = [...new Set(scan.fields.flatMap((f) => f.boxes.map((b) => b.page)))].sort(
    (a, b) => a - b,
  );
  const set = (name: string, value: FieldValue) => onValuesChange({ ...values, [name]: value });

  const goTo = (name: string) => {
    const to = scan.fields.find((f) => f.name === name)?.boxes[0]?.page;
    if (to) setPage(to);
    setCurrent(name);
    setJump({ name });
  };
  // Focus once the right page (or the list) is on screen.
  useEffect(() => {
    if (!jump) return;
    const all = root.current?.querySelectorAll<HTMLElement>('[data-field]') ?? [];
    const el = [...all].find((e) => e.dataset.field === jump.name);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [jump]);

  const next = nextEmpty(scan.fields, values, current);
  const leftOn = (n: number) => empty.filter((f) => f.boxes[0]?.page === n).length;
  const unchanged = !flatten && changed === 0;

  return (
    <div ref={root} className={panel} style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight">Fill in the form</h2>
          <p className="mt-1 text-sm text-muted" aria-live="polite" data-testid="form-status">
            {empty.length === 0
              ? `All ${fieldsWord(fillable.length)} filled in.`
              : `${fillable.length - empty.length} of ${fieldsWord(fillable.length)} filled in.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onValuesChange(valuesFrom(scan.fields))}
            disabled={changed === 0}
          >
            Undo changes
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onValuesChange(
                Object.fromEntries(
                  scan.fields.map((f) => [
                    f.name,
                    f.readOnly ? f.value : f.kind === 'check' ? false : f.kind === 'list' ? [] : '',
                  ]),
                ),
              )
            }
            disabled={!answered}
          >
            Clear the form
          </Button>
        </div>
      </div>

      <div className="mt-3">
        <PencilRail
          filled={fillable.length - empty.length}
          total={fillable.length}
          accent={accent}
        />
      </div>

      <Notes scan={scan} />

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Segmented
          legend="Where to fill it in"
          hideLegend
          options={[
            { id: 'page', label: 'On the page' },
            { id: 'list', label: 'As a list' },
          ]}
          value={view}
          onChange={setPicked}
          accent={accent}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => next && goTo(next.name)}
          disabled={!next}
          icon={<DownIcon />}
        >
          Next empty field
        </Button>
      </div>

      {view === 'page' ? (
        <div
          className="mt-5 rounded-[1.25rem] border border-line bg-canvas/60 p-3 sm:p-6"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--${accent}) 13%, transparent), transparent 70%)`,
          }}
        >
          {scan.pages > 1 ? (
            <Pager
              page={page}
              pages={scan.pages}
              left={leftOn(page)}
              hasFields={pagesWithFields.includes(page)}
              onPage={setPage}
            />
          ) : null}
          {doc.status === 'ready' ? (
            <div className="mx-auto max-w-[56rem]">
              <FormPage
                pages={doc.pages}
                page={page}
                fields={scan.fields}
                values={values}
                accent={accent}
                onChange={set}
                onFocus={setCurrent}
              />
            </div>
          ) : doc.status === 'error' ? (
            <p className="py-10 text-center text-muted">
              This page can’t be drawn here. Switch to “As a list” to fill in the form.
            </p>
          ) : (
            <div className="mx-auto aspect-[1/1.414] w-full animate-pulse rounded-md bg-line" />
          )}
        </div>
      ) : (
        <div className="mt-6">
          <FieldList
            fields={scan.fields}
            values={values}
            pages={scan.pages}
            onChange={set}
            onFocus={setCurrent}
          />
        </div>
      )}

      <fieldset className="mt-8 min-w-0">
        <legend className="mb-2 text-sm font-semibold text-muted">When you save</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <SaveCard
            on={flatten}
            onPick={() => onFlattenChange(true)}
            art={<FlatArt accent={accent} />}
            name="Lock the answers in"
            hint="The answers become part of the page and print the same everywhere. Also called flattening."
          />
          <SaveCard
            on={!flatten}
            onPick={() => onFlattenChange(false)}
            art={<OpenArt accent={accent} />}
            name="Keep it fillable"
            hint="The boxes stay, so you or someone else can change the answers later."
          />
        </div>
      </fieldset>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-muted" aria-live="polite" data-testid="form-summary">
          {bad ? (
            <span className="font-semibold text-coral">
              “{bad.label}” has letters this form’s font can’t write:{' '}
              {badChars(changes[bad.name]).slice(0, 4).join(' ')}.{' '}
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => goTo(bad.name)}
              >
                Go to it
              </button>
            </span>
          ) : unchanged ? (
            'Fill in a field to save a new copy.'
          ) : missing > 0 ? (
            `${missing === 1 ? '1 required field is' : `${missing} required fields are`} still empty. You can save anyway.`
          ) : changed === 0 ? (
            'The form is saved as it is, with its fields turned into plain page.'
          ) : (
            <>
              <span className="font-semibold text-fg">
                {changed === 1 ? '1 answer' : `${changed} answers`}
              </span>{' '}
              {changed === 1 ? 'goes' : 'go'} into a new copy. The original is not changed.
            </>
          )}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={() => onSave(changes, flatten)}
          disabled={unchanged || bad !== undefined}
          className="shrink-0"
          icon={<PencilIcon />}
        >
          {changed === 0 && flatten ? 'Flatten the form' : 'Save the form'}
        </Button>
      </div>
    </div>
  );
}

function Pager({
  page,
  pages,
  left,
  hasFields,
  onPage,
}: {
  page: number;
  pages: number;
  left: number;
  hasFields: boolean;
  onPage: (page: number) => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <Button
        variant="ghost"
        size="sm"
        disabled={page <= 1}
        aria-label="Previous page"
        onClick={() => onPage(page - 1)}
      >
        Previous
      </Button>
      <p className="text-center text-sm" aria-live="polite">
        <span className="font-semibold">
          Page {page} of {pages}
        </span>
        <span className="block text-muted">
          {!hasFields ? 'No fields here' : left === 0 ? 'All filled in' : `${left} still empty`}
        </span>
      </p>
      <Button
        variant="ghost"
        size="sm"
        disabled={page >= pages}
        aria-label="Next page"
        onClick={() => onPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

/** Things worth knowing about this particular form. */
function Notes({ scan }: { scan: FormScan }) {
  const notes: { id: string; text: ReactNode }[] = [];
  if (scan.signed)
    notes.push({
      id: 'signed',
      text: 'This PDF is digitally signed. A changed copy no longer counts as signed.',
    });
  else if (scan.signatures > 0)
    notes.push({
      id: 'sign',
      text: (
        <>
          It also has a place for a signature. After saving, add yours with{' '}
          <Link
            to={toolPath('sign')}
            className="font-semibold text-fg underline underline-offset-4"
          >
            Sign PDF
          </Link>
          .
        </>
      ),
    });
  if (scan.calculates)
    notes.push({
      id: 'sums',
      text: 'This form works out some totals by itself in Adobe Reader. Here, type the totals yourself.',
    });
  if (notes.length === 0) return null;
  return (
    <ul className="mt-4 grid gap-2">
      {notes.map((n) => (
        <li
          key={n.id}
          data-testid={`note-${n.id}`}
          className="rounded-xl border border-line bg-canvas/60 px-4 py-3 text-sm text-muted"
        >
          {n.text}
        </li>
      ))}
    </ul>
  );
}

function SaveCard({
  on,
  onPick,
  art,
  name,
  hint,
}: {
  on: boolean;
  onPick: () => void;
  art: ReactNode;
  name: string;
  hint: string;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-[border-color,background-color,transform] duration-200 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pick)] active:scale-[0.99] ${
        on
          ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_12%,transparent)]'
          : 'border-line bg-canvas/60 hover:border-line-strong'
      }`}
    >
      <input
        type="radio"
        name="form-save"
        checked={on}
        onChange={onPick}
        className="sr-only"
        aria-label={name}
      />
      <span className="w-16 shrink-0">{art}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{name}</span>
        <span className="mt-0.5 block text-sm text-muted">{hint}</span>
      </span>
    </label>
  );
}

const Line = ({ y, w = 30 }: { y: number; w?: number }) => (
  <path
    d={`M14 ${y} q${w / 8} -5 ${w / 4} 0 t${w / 4} 0 t${w / 4} 0`}
    stroke="#2b2440"
    strokeWidth="1.8"
    strokeLinecap="round"
    fill="none"
  />
);

/** Writing straight on paper. */
function FlatArt({ accent }: { accent: Accent }) {
  return (
    <svg viewBox="0 0 64 56" aria-hidden="true" className="w-full">
      <rect
        x="6"
        y="3"
        width="46"
        height="50"
        rx="3"
        fill="#fffdf7"
        stroke="#2b2440"
        strokeOpacity="0.3"
      />
      <Line y={18} />
      <Line y={30} w={24} />
      <Line y={42} w={28} />
      <circle cx="51" cy="43" r="10" fill={`var(--${accent})`} />
      <path
        d="M47.5 42 v-2.5 a3.5 3.5 0 0 1 7 0 V42 M46 42 h10 v7 h-10 z"
        stroke="#1b1033"
        strokeWidth="1.6"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Writing inside boxes that stay. */
function OpenArt({ accent }: { accent: Accent }) {
  return (
    <svg viewBox="0 0 64 56" aria-hidden="true" className="w-full">
      <rect
        x="6"
        y="3"
        width="46"
        height="50"
        rx="3"
        fill="#fffdf7"
        stroke="#2b2440"
        strokeOpacity="0.3"
      />
      {[9, 23, 37].map((y) => (
        <rect
          key={y}
          x="11"
          y={y}
          width="36"
          height="11"
          rx="2"
          fill={`color-mix(in srgb, var(--${accent}) 24%, white)`}
          stroke={`var(--${accent})`}
        />
      ))}
      <Line y={16} />
      <Line y={30} w={24} />
      <path d="M44 40 v5" stroke="#2b2440" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function NoFields({ accent, scan }: { accent: Accent; scan: FormScan }) {
  return (
    <section className="grid gap-5 rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:grid-cols-[auto_1fr] sm:items-center sm:gap-7 sm:p-7">
      <div className="mx-auto w-24 sm:mx-0 sm:w-28">
        <Pip pose="shrug" accent={pipFor(accent)} className="w-full" />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">
          {scan.xfa ? 'This form only works in Adobe Reader' : 'No fields to fill in'}
        </h2>
        <p className="mt-2 text-muted">
          {scan.xfa
            ? 'It uses an Adobe-only format (XFA) with no regular fields inside. Open it in Adobe Reader, or print it to a PDF there.'
            : scan.signatures > 0
              ? 'The only field here is a place for a digital signature.'
              : 'This PDF has no boxes to type in. It may be a scan, or a form drawn with plain lines.'}
        </p>
        <p className="mt-3 text-sm">
          To put your name or signature on it, use{' '}
          <Link to={toolPath('sign')} className="font-semibold underline underline-offset-4">
            Sign PDF
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function PencilIcon() {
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
      <path d="M3 17l1-4L13.5 3.5a2 2 0 0 1 3 3L7 16z" />
      <path d="M11.5 5.5l3 3" />
    </svg>
  );
}

function DownIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 3v12M5 10.5 10 15.5l5-5" />
    </svg>
  );
}
