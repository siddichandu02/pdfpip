import { useEffect, useState } from 'react';
import { isHeic } from '../../lib/image/convert-names';
import { decodeHeicOnce } from '../../lib/image/heic';

/** Long side of the copy the preview is drawn from. */
const EDGE = 1600;

export interface OpenedShot {
  /** The screenshot's real size, which the layout is worked out in. */
  width: number;
  height: number;
  /** A smaller copy to draw the preview from. */
  canvas: HTMLCanvasElement;
}

/** Open a screenshot upright and keep a small copy plus its real size. */
export async function openShot(file: File): Promise<OpenedShot> {
  const source = isHeic(file) ? await decodeHeicOnce(file) : file;
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const { width, height } = bitmap;
  const k = Math.min(1, EDGE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('no canvas');
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { width, height, canvas };
}

export type ShotState =
  | { status: 'none' }
  | { status: 'opening'; file: File }
  | { status: 'open'; file: File; shot: OpenedShot }
  | { status: 'failed'; file: File };

/** The screenshot being framed, opened once per file. */
export function useShot(file: File | undefined): ShotState {
  const [state, setState] = useState<ShotState>({ status: 'none' });
  useEffect(() => {
    if (!file) return;
    let live = true;
    openShot(file).then(
      (shot) => live && setState({ status: 'open', file, shot }),
      () => live && setState({ status: 'failed', file }),
    );
    return () => {
      live = false;
    };
  }, [file]);
  if (!file) return { status: 'none' };
  return 'file' in state && state.file === file ? state : { status: 'opening', file };
}
