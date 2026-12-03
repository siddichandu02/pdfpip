import '@fontsource-variable/caveat';
import type { PhotoMarkFont } from '../../lib/image/photo-mark';

/** The three faces a mark can be set in, all self-hosted. */
export const MARK_FONTS: Record<PhotoMarkFont, { label: string; family: string; weight: number }> =
  {
    bold: { label: 'Bold', family: '"Bricolage Grotesque Variable", sans-serif', weight: 800 },
    clean: { label: 'Clean', family: '"Plus Jakarta Sans Variable", sans-serif', weight: 600 },
    hand: { label: 'Handwritten', family: '"Caveat Variable", cursive', weight: 700 },
  };
