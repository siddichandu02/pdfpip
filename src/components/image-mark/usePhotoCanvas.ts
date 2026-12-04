import { useEffect, useState } from 'react';
import { isHeic } from '../../lib/image/convert-names';
import { decodeHeicOnce } from '../../lib/image/heic';
import { limitConcurrency } from '../drop/preview';

/** One photo drawn upright on a canvas no longer than `edge`. */
export async function drawPhoto(file: File, edge: number): Promise<HTMLCanvasElement> {
  const source = isHeic(file) ? await decodeHeicOnce(file) : file;
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const k = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * k));
  canvas.height = Math.max(1, Math.round(bitmap.height * k));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

const slot = limitConcurrency(2);

export interface PhotoCanvas {
  canvas: HTMLCanvasElement | null;
  failed: boolean;
}

/** A small copy of a photo to draw previews from, two at a time. */
export function usePhotoCanvas(file: File, edge: number): PhotoCanvas {
  const [state, setState] = useState<{ from: File; edge: number } & PhotoCanvas>();
  useEffect(() => {
    let live = true;
    slot(() => (live ? drawPhoto(file, edge) : Promise.reject(new Error('gone')))).then(
      (canvas) => live && setState({ from: file, edge, canvas, failed: false }),
      () => live && setState({ from: file, edge, canvas: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [file, edge]);
  return state && state.from === file && state.edge === edge
    ? { canvas: state.canvas, failed: state.failed }
    : { canvas: null, failed: false };
}
