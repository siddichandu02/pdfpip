/** Which cards go wide so `count` tools fill whole rows of three. */
export function wideCards(count: number): number[] {
  const spare = (3 - (count % 3)) % 3;
  if (count < 3 || spare === 0) return [];
  return spare === 1 ? [0] : [0, count - 1];
}
