import { useEffect, useMemo, useRef, useState } from 'react';
import type { PaletteSample } from '../../lib/image/palette';
import { limitConcurrency } from '../drop/preview';
import type { QueuedFile } from '../drop/useFileQueue';
import { drawPhoto } from '../image-mark/usePhotoCanvas';

/** Long side of the copy shown on the stage. */
const EDGE = 1100;
/** Long side of the copy the colours are read from: plenty for a palette, and quick. */
const SAMPLE_EDGE = 160;
/** Photos pooled into one palette. */
export const MAX_PALETTE_PHOTOS = 8;
const slot = limitConcurrency(2);

export interface PalettePhoto {
  id: string;
  file: File;
  canvas: HTMLCanvasElement;
  sample: PaletteSample;
}

function sampleOf(canvas: HTMLCanvasElement): PaletteSample {
  const k = Math.min(1, SAMPLE_EDGE / Math.max(canvas.width, canvas.height));
  const width = Math.max(1, Math.round(canvas.width * k));
  const height = Math.max(1, Math.round(canvas.height * k));
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no canvas');
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(canvas, 0, 0, width, height);
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}

/** One pixel of a photo, as [r, g, b], from shares of its size. */
export function pixelAt(canvas: HTMLCanvasElement, x: number, y: number) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(x * canvas.width)));
  const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(y * canvas.height)));
  const [r = 0, g = 0, b = 0] = ctx.getImageData(px, py, 1, 1).data;
  return [r, g, b] as const;
}

/**
 * The photos a palette is read from: the first eight that open. `failed`
 * names the ones that could not be opened, `waiting` how many more were added
 * than fit.
 */
export function usePalettePhotos(items: readonly QueuedFile[]) {
  const started = useRef(new WeakSet<File>());
  const [opened, setOpened] = useState<
    ReadonlyMap<File, { canvas: HTMLCanvasElement; sample: PaletteSample } | null>
  >(() => new Map());

  const good = items.filter((i) => opened.get(i.file) !== null);
  const used = good.slice(0, MAX_PALETTE_PHOTOS);

  useEffect(() => {
    for (const { file } of used) {
      if (started.current.has(file)) continue;
      started.current.add(file);
      slot(async () => {
        const canvas = await drawPhoto(file, EDGE);
        return { canvas, sample: sampleOf(canvas) };
      }).then(
        (value) => setOpened((prev) => new Map(prev).set(file, value)),
        () => setOpened((prev) => new Map(prev).set(file, null)),
      );
    }
  });

  const ids = used.map((u) => u.id).join('|');
  // Kept stable between renders so the palette is only worked out again when a photo changes.
  const photos = useMemo(() => {
    const list: PalettePhoto[] = [];
    for (const { id, file } of used) {
      const o = opened.get(file);
      if (o) list.push({ id, file, ...o });
    }
    return list;
    // `used` is rebuilt every render; `ids` and `opened` say when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, opened]);
  return {
    photos,
    ready: used.length > 0 && photos.length === used.length,
    failed: items.filter((i) => opened.get(i.file) === null).map((i) => i.file.name),
    waiting: good.length - used.length,
  };
}
