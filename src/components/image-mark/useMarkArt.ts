import { useEffect, useMemo, useState } from 'react';
import type { PhotoMark } from '../../lib/image/photo-mark';
import { wordsArt, type CanvasArt, type MarkLogo } from './markArt';

/** The mark drawn flat, redrawn whenever its words, font, colour or logo change. */
export function useMarkArt(
  mark: PhotoMark,
  logo: MarkLogo | null,
  dropWhite: boolean,
): CanvasArt | null {
  const { kind, text, font, ink, edge } = mark;
  const [words, setWords] = useState<CanvasArt | null>(null);

  useEffect(() => {
    if (kind !== 'text') return;
    let live = true;
    void wordsArt({ ...mark, text, font, ink, edge }).then((art) => {
      if (live) setWords(art);
    });
    return () => {
      live = false;
    };
    // Only what changes the drawing; placement does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, text, font, ink, edge]);

  const picture = useMemo<CanvasArt | null>(
    () => (logo ? { light: (dropWhite && logo.cut) || logo.plain, dark: null } : null),
    [logo, dropWhite],
  );
  if (kind === 'logo') return picture;
  return text.trim() ? words : null;
}
