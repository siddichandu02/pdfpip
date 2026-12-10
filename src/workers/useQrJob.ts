import { useCallback } from 'react';
import { drawQr, type PngSize, type QrDesign } from '../components/qr/drawQr';
import type { QrDone, QrFinishRequest } from './qr-protocol';
import { useDrawnJob } from './useDrawnJob';
import type { WorkerFactory } from './useWorkerJob';

/** The finished code as a PNG and an SVG, their file names, and whether our test scan read it. */
export interface QrOutput {
  blob: Blob;
  svg: Blob;
  name: string;
  svgName: string;
  /** Our own test scan read the same words back. */
  scans: boolean;
}

export const qrWorker: WorkerFactory = () =>
  new Worker(new URL('./qr.worker.ts', import.meta.url), { type: 'module', name: 'qr' });

const finish = ({ name, png, svg, scans }: QrDone): QrOutput => ({
  blob: png,
  svg: new Blob([svg], { type: 'image/svg+xml' }),
  name: `${name}.png`,
  svgName: `${name}.svg`,
  scans,
});

/** Make the files for a QR code: drawn on the page, then test scanned in a worker. */
export function useQrJob(
  createWorker: WorkerFactory = qrWorker,
  warm = false,
  draw: typeof drawQr = drawQr,
) {
  const { start, ...rest } = useDrawnJob<QrFinishRequest, QrDone, QrOutput>({
    createWorker,
    warm,
    finish,
    crashMessage: 'Something went wrong while checking your QR code. Try again.',
    drawMessage: 'Something went wrong while drawing your QR code. Try again.',
  });
  const go = useCallback(
    (design: QrDesign, size: PngSize, name: string) =>
      // There is no file to read; the name is what an error would mention.
      start(new File([], `${name}.png`), async (onProgress) => {
        onProgress({ stage: 'working', progress: 0.2 });
        const { png, svg, shot } = await draw(design, size);
        onProgress({ stage: 'working', progress: 1 });
        return {
          request: { op: 'finish', name, png, svg, shot, text: design.text },
          transfer: [shot.data.buffer as ArrayBuffer],
        };
      }),
    [draw, start],
  );
  return { ...rest, start: go };
}
