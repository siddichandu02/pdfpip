/** Progress where the first can starts to fill. */
export const START = 0.08;
/** Progress where the last can is full. */
const END = 0.94;

/** How full can i of n is at progress p, 0 to 1. */
export function canFill(p: number, i: number, n: number): number {
  if (p >= 1) return 1;
  const step = (END - START) / Math.max(1, n);
  const f = (p - START - i * step) / step;
  // Rounding must not leave the last can a hair short of full.
  return f > 0.999 ? 1 : Math.max(0, f);
}
