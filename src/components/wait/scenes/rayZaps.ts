/** Each size the ray shrinks it to, with the icon it stands for. */
export const RAY_SIZES = [
  { side: 50, label: '512' },
  { side: 40, label: '192' },
  { side: 32, label: '180' },
  { side: 22, label: '48' },
  { side: 15, label: '32' },
  { side: 10, label: '16' },
] as const;
/** How many zaps have landed at `p`. */
export function zapsAt(p: number) {
  if (p >= 1) return RAY_SIZES.length;
  if (p < 0.1) return 0;
  return Math.min(RAY_SIZES.length, Math.floor((p - 0.1) / 0.14) + 1);
}
