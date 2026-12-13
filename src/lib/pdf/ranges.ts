/** An inclusive run of 1-based page numbers. */
export interface PageRange {
  from: number;
  to: number;
}

/**
 * Why a typed range could not be read, with the bits a translated message
 * needs. `error` on the parse result is the same thing in English.
 */
export type RangeProblem =
  | { code: 'empty' }
  | { code: 'notPage' | 'noNumber'; part: string }
  | { code: 'zero' }
  | { code: 'pastEnd'; page: number; count: number }
  | { code: 'backwards'; part: string; from: number; to: number };

/** The result of reading a typed range like "1-3, 5": the ranges, or a message to show. */
export type RangeParse =
  { ok: true; ranges: PageRange[] } | { ok: false; error: string; problem: RangeProblem };

const pagesWord = (n: number) => (n === 1 ? '1 page' : `${n} pages`);

/**
 * Read what someone typed, like "1-3, 5, 8-", against a document with
 * `pageCount` pages. "8-" runs to the last page and "-3" starts at page 1.
 * Empty pieces (stray commas, spaces) are skipped. Errors are written to be
 * shown as they are.
 */
export function parseRanges(text: string, pageCount: number): RangeParse {
  const parts = text
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0)
    return {
      ok: false,
      error: 'Type the pages you want, like 1-3, 5.',
      problem: { code: 'empty' },
    };

  const ranges: PageRange[] = [];
  for (const part of parts) {
    const match = /^(\d*)\s*[-–]\s*(\d*)$/.exec(part) ?? /^(\d+)$/.exec(part);
    if (!match) {
      return {
        ok: false,
        error: `"${part}" is not a page or a range.`,
        problem: { code: 'notPage', part },
      };
    }
    const single = match.length === 2;
    const fromText = match[1] ?? '';
    const toText = single ? fromText : (match[2] ?? '');
    if (!single && fromText === '' && toText === '') {
      return {
        ok: false,
        error: `"${part}" needs a page number on at least one side.`,
        problem: { code: 'noNumber', part },
      };
    }
    const from = fromText === '' ? 1 : Number(fromText);
    const to = toText === '' ? pageCount : Number(toText);
    if (from === 0 || to === 0) {
      return { ok: false, error: 'Pages start at 1, not 0.', problem: { code: 'zero' } };
    }
    if (from > pageCount || to > pageCount) {
      return {
        ok: false,
        error: `Page ${Math.max(from, to)} is past the end. This PDF has ${pagesWord(pageCount)}.`,
        problem: { code: 'pastEnd', page: Math.max(from, to), count: pageCount },
      };
    }
    if (from > to) {
      return {
        ok: false,
        error: `"${part}" runs backwards. Try ${to}-${from}.`,
        problem: { code: 'backwards', part, from, to },
      };
    }
    ranges.push({ from, to });
  }
  return { ok: true, ranges };
}

/** Every page the ranges touch, once each, in the order first mentioned. */
export function pagesIn(ranges: readonly PageRange[]): number[] {
  const seen = new Set<number>();
  for (const { from, to } of ranges) for (let p = from; p <= to; p++) seen.add(p);
  return [...seen];
}

/**
 * The shortest text for a set of pages, e.g. [1, 2, 3, 5, 8, 9] -> "1-3, 5, 8-9".
 * Used to keep the typed ranges in step with pages picked on the grid.
 */
export function formatPages(pages: Iterable<number>): string {
  const sorted = [...new Set(pages)].filter((p) => p > 0).sort((a, b) => a - b);
  const out: string[] = [];
  let start = sorted[0];
  let prev = start;
  for (const p of [...sorted.slice(1), Infinity]) {
    if (start === undefined || prev === undefined) break;
    if (p === prev + 1) {
      prev = p;
      continue;
    }
    out.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = p;
    prev = p;
  }
  return out.join(', ');
}
