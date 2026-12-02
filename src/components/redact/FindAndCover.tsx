import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Rect } from '../../lib/pdf/redact-boxes';
import { findText, type Measure } from '../../lib/pdf/redact-find';
import type { PdfPages } from '../drop/preview';
import { Button } from '../ui';

export interface FoundBox extends Rect {
  page: number;
}

/** Letter widths from the browser's own sans font; close enough, since boxes get spare room. */
function measurer(): Measure {
  const context = document.createElement('canvas').getContext?.('2d');
  if (!context) return (t) => t.length;
  context.font = '40px Helvetica, Arial, sans-serif';
  return (t) => context.measureText(t).width;
}

const times = (n: number) => (n === 1 ? '1 place' : `${n} places`);

/** Type a word and cover every place it is written, on all pages. */
export function FindAndCover({
  pages,
  onFound,
}: {
  pages: PdfPages;
  onFound: (boxes: FoundBox[]) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const run = useRef(0);
  // A long search may end after more boxes were drawn, so it reports to the latest page.
  const report = useRef(onFound);
  useEffect(() => {
    report.current = onFound;
  });
  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  const search = async (e: FormEvent) => {
    e.preventDefault();
    const want = query.trim();
    if (!want || busy) return;
    const mine = ++run.current;
    setBusy(true);
    setSaid(`Looking for “${want}”...`);
    const measure = measurer();
    const found: FoundBox[] = [];
    let matches = 0;
    let letters = 0;
    try {
      for (let page = 1; page <= pages.count; page++) {
        const text = await pages.text?.(page);
        if (run.current !== mine) return;
        if (!text) continue;
        letters += text.runs.length;
        const hit = findText(text, want, measure);
        matches += hit.matches;
        found.push(...hit.boxes.map((b) => ({ ...b, page })));
      }
      const on = new Set(found.map((b) => b.page)).size;
      setSaid(
        matches > 0
          ? `Covered “${want}” in ${times(matches)} on ${on === 1 ? '1 page' : `${on} pages`}. Check each box before you save.`
          : letters > 0
            ? `“${want}” is not in this PDF’s text. Words inside pictures or scans can’t be found this way.`
            : 'This PDF has no text to search. It looks like a scan, so draw the boxes yourself.',
      );
      if (found.length) report.current(found);
    } catch {
      setSaid('The text could not be read. Draw the boxes yourself.');
    } finally {
      if (run.current === mine) setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void search(e)} className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        Cover a word everywhere
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="A name, number or email"
          autoComplete="off"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-control border border-line bg-canvas/60 px-4 outline-none placeholder:text-muted focus-visible:border-[var(--pick)] focus-visible:ring-2 focus-visible:ring-[var(--pick)]/40"
        />
        <Button type="submit" variant="ghost" disabled={!query.trim() || busy}>
          Find and cover
        </Button>
      </div>
      <p className="mt-2 min-h-5 text-sm text-muted" aria-live="polite" data-testid="find-result">
        {said}
      </p>
    </form>
  );
}
