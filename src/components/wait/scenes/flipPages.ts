/** Pages in the flipbook the scene draws, whatever the number of photos. */
export const FLIP_PAGES = 6;

/** How many pages have been flipped at `p`: none in the intro, all at the end. */
export function flipsAt(p: number) {
  if (!(p >= 0.1)) return 0;
  if (p >= 1) return FLIP_PAGES;
  return Math.min(FLIP_PAGES - 1, Math.floor(((p - 0.1) / 0.85) * FLIP_PAGES) + 1);
}

/** Height of the ball on each drawn page (0 = floor), so the stand-in pages bounce. */
export const BALL_HEIGHTS = [1, 0.55, 0.12, 0, 0.3, 0.75];
