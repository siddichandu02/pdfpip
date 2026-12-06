import { useEffect, useRef, useState } from 'react';
import { MAX_PHOTOS } from '../../lib/image/collage-layout';
import { limitConcurrency } from '../drop/preview';
import type { QueuedFile } from '../drop/useFileQueue';
import { drawPhoto } from '../image-mark/usePhotoCanvas';

/** Long side of the copies the board is drawn from. */
const EDGE = 1000;
const slot = limitConcurrency(2);

export interface CollagePhoto {
  id: string;
  file: File;
  /** Null while the photo is being opened. */
  canvas: HTMLCanvasElement | null;
  /** Its average colour, as #rrggbb. */
  tone: string | null;
}

interface Opened {
  canvas: HTMLCanvasElement;
  tone: string;
}

function averageColor(photo: HTMLCanvasElement): string {
  const dot = document.createElement('canvas');
  dot.width = 8;
  dot.height = 8;
  const ctx = dot.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#8c86af';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 8, 8);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4] = (sum[i % 4] ?? 0) + (d[i] ?? 0);
  return `#${sum
    .map((v) =>
      Math.round(v / 64)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * The photos a collage will use: the first twelve (or `max`) that open, as
 * small copies with `edge` pixels on the long side. `failed` names the ones
 * that could not be opened, `waiting` how many more were added than fit.
 */
export function usePhotos(items: readonly QueuedFile[], max = MAX_PHOTOS, edge = EDGE) {
  const started = useRef(new WeakSet<File>());
  const [opened, setOpened] = useState<ReadonlyMap<File, Opened | null>>(() => new Map());

  const good = items.filter((i) => opened.get(i.file) !== null);
  const used = good.slice(0, max);

  useEffect(() => {
    for (const { file } of used) {
      if (started.current.has(file)) continue;
      started.current.add(file);
      const done = (value: Opened | null) => setOpened((prev) => new Map(prev).set(file, value));
      slot(() => drawPhoto(file, edge)).then(
        (canvas) => done({ canvas, tone: averageColor(canvas) }),
        () => done(null),
      );
    }
  });

  const photos: CollagePhoto[] = used.map(({ id, file }) => {
    const o = opened.get(file);
    return { id, file, canvas: o?.canvas ?? null, tone: o?.tone ?? null };
  });
  return {
    photos,
    ready: photos.every((p) => p.canvas),
    failed: items.filter((i) => opened.get(i.file) === null).map((i) => i.file.name),
    waiting: good.length - used.length,
  };
}
