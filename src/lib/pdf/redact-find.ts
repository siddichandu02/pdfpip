// Finds words on a page so they can be covered in one go.
import type { Rect } from './redact-boxes';

/** One run of text, placed on the shown page (y runs down, in points). */
export interface TextRun {
  text: string;
  /** Where the baseline starts. */
  x: number;
  y: number;
  /** Direction of the baseline, in radians. */
  angle: number;
  width: number;
  /** Height of the letters (the font size). */
  size: number;
}

/** A page's text as pdf.js gives it: the page size and its runs of text with their spots. */
export interface PageText {
  width: number;
  height: number;
  runs: TextRun[];
}

/** How wide some text is compared with other text in the same run. */
export type Measure = (text: string) => number;

interface Spot {
  run: TextRun;
  at: number;
}

/** Lower case, one character out for each one in, so places still line up. */
const fold = (text: string) =>
  [...text]
    .map((c) => {
      if (/\s/.test(c)) return ' '.repeat(c.length);
      const low = c.toLowerCase();
      return low.length === c.length ? low : c;
    })
    .join('');

/** Where a run ends on its baseline. */
const endOf = (r: TextRun) => ({
  x: r.x + Math.cos(r.angle) * r.width,
  y: r.y + Math.sin(r.angle) * r.width,
});

/** Runs joined into one long string; each letter remembers where it came from. */
function join(runs: readonly TextRun[]) {
  let text = '';
  const spots: (Spot | null)[] = [];
  let last: TextRun | null = null;
  for (const run of runs) {
    if (!run.text) continue;
    if (last) {
      const end = endOf(last);
      const dx = run.x - end.x;
      const dy = run.y - end.y;
      const along = dx * Math.cos(last.angle) + dy * Math.sin(last.angle);
      const off = Math.abs(dy * Math.cos(last.angle) - dx * Math.sin(last.angle));
      const same = off < last.size * 0.4 && Math.abs(run.angle - last.angle) < 0.02;
      // A line break (or a clear gap) reads as a space.
      if (!same || along > last.size * 0.18 || along < -last.size) {
        text += ' ';
        spots.push(null);
      }
    }
    text += run.text;
    for (let i = 0; i < run.text.length; i++) spots.push({ run, at: i });
    last = run;
  }
  return { text: fold(text), spots };
}

/** The box round letters `from` up to `to` of a run, with a little to spare. */
function boxOf(run: TextRun, from: number, to: number, page: PageText, measure: Measure): Rect {
  const whole = measure(run.text) || 1;
  // Letter widths are an estimate, so cover a bit more on each side.
  const spare = run.size * 0.16;
  const place = (at: number) => (measure(run.text.slice(0, at)) / whole) * run.width;
  const start = from === 0 ? 0 : place(from);
  const end = to >= run.text.length ? run.width : place(to);
  const cos = Math.cos(run.angle);
  const sin = Math.sin(run.angle);
  const points = [
    [start - spare, -run.size * 0.95],
    [end + spare, -run.size * 0.95],
    [start - spare, run.size * 0.3],
    [end + spare, run.size * 0.3],
  ].map(([a = 0, b = 0]) => ({ x: run.x + a * cos - b * sin, y: run.y + a * sin + b * cos }));
  const xs = points.map((p) => p.x / page.width);
  const ys = points.map((p) => p.y / page.height);
  const x0 = Math.max(0, Math.min(...xs));
  const y0 = Math.max(0, Math.min(...ys));
  return {
    x: x0,
    y: y0,
    w: Math.min(1, Math.max(...xs)) - x0,
    h: Math.min(1, Math.max(...ys)) - y0,
  };
}

/** Every place `query` is written on the page, as boxes (a match over two lines gives two). */
export function findText(
  page: PageText,
  query: string,
  measure: Measure = (t) => t.length,
): { matches: number; boxes: Rect[] } {
  const want = fold(query).trim().replace(/ +/g, ' ');
  if (!want) return { matches: 0, boxes: [] };
  const { text, spots } = join(page.runs);
  // Any amount of white space in the page matches one space in the query.
  const pattern = new RegExp(want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' +'), 'g');
  const boxes: Rect[] = [];
  let matches = 0;
  for (const found of text.matchAll(pattern)) {
    matches += 1;
    const parts: { run: TextRun; from: number; to: number }[] = [];
    for (let i = found.index; i < found.index + found[0].length; i++) {
      const spot = spots[i];
      if (!spot || text[i] === ' ') continue;
      const part = parts[parts.length - 1];
      if (part && part.run === spot.run) part.to = spot.at + 1;
      else parts.push({ run: spot.run, from: spot.at, to: spot.at + 1 });
    }
    for (const { run, from, to } of parts) {
      const box = boxOf(run, from, to, page, measure);
      if (box.w > 0 && box.h > 0) boxes.push(box);
    }
  }
  return { matches, boxes };
}
