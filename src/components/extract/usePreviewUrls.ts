import { useEffect, useMemo } from 'react';
import type { FoundImage } from '../../lib/pdf/picture-names';

/** Blob URLs for the scan's previews by picture key, freed when the list changes. */
export function usePreviewUrls(images: readonly FoundImage[] | undefined): Map<string, string> {
  const urls = useMemo(() => {
    const map = new Map<string, string>();
    for (const img of images ?? []) {
      if (!img.preview) continue;
      const blob = new Blob([img.preview as BlobPart], { type: img.previewMime });
      map.set(img.key, URL.createObjectURL(blob));
    }
    return map;
  }, [images]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  return urls;
}
