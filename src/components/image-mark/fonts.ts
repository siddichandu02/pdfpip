import '@fontsource-variable/caveat';
import type { PhotoMarkFont } from '../../lib/image/photo-mark';

/** The three faces a mark can be set in, all self-hosted. */
export const MARK_FONTS: Record<PhotoMarkFont, { family: string; weight: number }> = {
  bold: { family: '"Bricolage Grotesque Variable", sans-serif', weight: 800 },
  clean: { family: '"Plus Jakarta Sans Variable", sans-serif', weight: 600 },
  hand: { family: '"Caveat Variable", cursive', weight: 700 },
};
