import { QUIET, type QrGrid } from './code';

export type QrShape = 'blocks' | 'soft' | 'dots';

export interface QrLook {
  shape: QrShape;
  /** #rrggbb */
  ink: string;
  paper: string;
}

/** Modules left empty in the middle for the logo, from `start` up to `start + span`. */
export interface LogoHole {
  start: number;
  span: number;
}

/** About a quarter of the code's width, odd like the code itself so it sits dead centre. */
export function logoHole(size: number): LogoHole {
  const span = 2 * Math.round((size * 0.27 - 1) / 2) + 1;
  return { start: (size - span) / 2, span };
}

const inEye = (size: number, r: number, c: number) =>
  (r < 7 && (c < 7 || c >= size - 7)) || (r >= size - 7 && c < 7);

/** Is there a dark module to draw here? The eyes and the logo's place are not modules. */
export function moduleTest(grid: QrGrid, hole?: LogoHole) {
  const { size } = grid;
  const end = hole ? hole.start + hole.span : 0;
  return (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return false;
    if (inEye(size, r, c)) return false;
    if (hole && r >= hole.start && r < end && c >= hole.start && c < end) return false;
    return grid.dark(r, c);
  };
}

const n = (v: number) => String(Math.round(v * 1000) / 1000);

/** A rectangle with its own radius per corner: top left, top right, bottom right, bottom left. */
function box(x: number, y: number, w: number, h: number, [a, b, c, d]: readonly number[]): string {
  const arc = (r: number, ex: number, ey: number) =>
    r ? `a${n(r)} ${n(r)} 0 0 1 ${n(ex)} ${n(ey)}` : '';
  const [p, q, s, t] = [a ?? 0, b ?? 0, c ?? 0, d ?? 0];
  return (
    `M${n(x + p)} ${n(y)}h${n(w - p - q)}${arc(q, q, q)}v${n(h - q - s)}${arc(s, -s, s)}` +
    `h${n(-(w - s - t))}${arc(t, -t, -t)}v${n(-(h - t - p))}${arc(p, p, -p)}z`
  );
}

/** The same turned the other way round, which cuts a hole in what is around it. */
function cut(x: number, y: number, w: number, r: number): string {
  const arc = (ex: number, ey: number) => (r ? `a${n(r)} ${n(r)} 0 0 0 ${n(ex)} ${n(ey)}` : '');
  const s = w - 2 * r;
  return `M${n(x + r)} ${n(y)}${arc(-r, r)}v${n(s)}${arc(r, r)}h${n(s)}${arc(r, -r)}v${n(-s)}${arc(-r, -r)}z`;
}

/** Outer, inner and centre radius of the three eyes. */
const EYE: Record<QrShape, readonly [number, number, number]> = {
  blocks: [0, 0, 0],
  soft: [2, 1.2, 0.9],
  dots: [2.6, 1.7, 1.5],
};

/** The three corner eyes. */
export function eyesPath(size: number, shape: QrShape): string {
  const [outer, inner, centre] = EYE[shape];
  return [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ]
    .map(
      ([x = 0, y = 0]) =>
        box(x, y, 7, 7, [outer, outer, outer, outer]) +
        cut(x + 1, y + 1, 5, inner) +
        box(x + 2, y + 2, 3, 3, [centre, centre, centre, centre]),
    )
    .join('');
}

/** One module. Neighbours overlap a hair so no paper shows through between them. */
function modulePath(on: (r: number, c: number) => boolean, r: number, c: number, shape: QrShape) {
  if (shape === 'dots') {
    // Full size: smaller dots leave gaps that up-close scanners trip over.
    const k = 0.5;
    return box(c + 0.5 - k, r + 0.5 - k, k * 2, k * 2, [k, k, k, k]);
  }
  const right = on(r, c + 1);
  const down = on(r + 1, c);
  const w = right ? 1.02 : 1;
  const h = down ? 1.02 : 1;
  if (shape === 'blocks') return box(c, r, w, h, [0, 0, 0, 0]);
  const up = on(r - 1, c);
  const left = on(r, c - 1);
  const k = 0.46;
  return box(c, r, w, h, [
    up || left ? 0 : k,
    up || right ? 0 : k,
    down || right ? 0 : k,
    down || left ? 0 : k,
  ]);
}

/** Everything dark except the eyes, as one path in module units. */
export function modulesPath(grid: QrGrid, shape: QrShape, hole?: LogoHole): string {
  const on = moduleTest(grid, hole);
  let path = '';
  for (let r = 0; r < grid.size; r++)
    for (let c = 0; c < grid.size; c++) if (on(r, c)) path += modulePath(on, r, c, shape);
  return path;
}

/** Where the logo goes inside its hole (module units), keeping its own proportions. */
export function logoBox(hole: LogoHole, aspect: number) {
  const room = hole.span - 0.6;
  const w = aspect >= 1 ? room : room * aspect;
  const h = aspect >= 1 ? room / aspect : room;
  const mid = hole.start + hole.span / 2;
  return { x: mid - w / 2, y: mid - h / 2, w, h };
}

/** The finished code as a standalone SVG, quiet edge included. */
export function qrSvg(
  grid: QrGrid,
  look: QrLook,
  logo?: { dataUrl: string; aspect: number },
): string {
  const full = grid.size + QUIET * 2;
  const hole = logo ? logoHole(grid.size) : undefined;
  let picture = '';
  if (logo && hole) {
    const b = logoBox(hole, logo.aspect);
    picture = `<image x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" href="${logo.dataUrl}"/>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="1024" height="1024">` +
    `<rect width="${full}" height="${full}" fill="${look.paper}"/>` +
    `<g transform="translate(${QUIET} ${QUIET})">` +
    `<path fill="${look.ink}" d="${eyesPath(grid.size, look.shape)}${modulesPath(grid, look.shape, hole)}"/>` +
    `${picture}</g></svg>`
  );
}

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const v = parseInt(hex.slice(1), 16);
  const part = (shift: number) => channel(((v >> shift) & 255) / 255);
  return 0.2126 * part(16) + 0.7152 * part(8) + 0.0722 * part(0);
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** Why these colours would be hard to scan, or null when they are fine. */
export function colorProblem({ ink, paper }: QrLook): string | null {
  if (contrast(ink, paper) < 3)
    return 'These two colours are too close. Pick a darker code or a lighter background.';
  if (luminance(ink) > luminance(paper))
    return 'A light code on a dark background confuses some phones. Swap the colours to be safe.';
  return null;
}
