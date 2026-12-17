// Picks the phone size of a tool page title from the longest word in it.

/** Longest word that still fits a 360px phone at the full title size. */
const LONG_WORD = 11;

/**
 * Title size on phones. A name with a very long word (Spanish "Redimensionar")
 * would run off a 360px screen at the usual size, so it shrinks with the width.
 */
export function titleSize(name: string): string {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return longest > LONG_WORD ? 'text-[clamp(2.25rem,12.4vw,3rem)]' : 'text-5xl';
}
