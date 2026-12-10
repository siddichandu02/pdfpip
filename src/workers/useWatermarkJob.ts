import { useCallback } from 'react';
import type { MarkStage } from '../lib/pdf/watermark';
import type { WatermarkDone, WatermarkWorkerRequest } from './watermark-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

interface WatermarkOutput {
  blob: Blob;
  name: string;
  pages: number;
  perPage: number;
}

/** The Watermark job as the page sees it: idle, running, done with its file, or failed. */
export type WatermarkJob = WorkerJob<MarkStage, WatermarkOutput>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./watermark.worker.ts', import.meta.url), {
    type: 'module',
    name: 'watermark',
  });

const finish = ({ bytes, name, pages, perPage }: WatermarkDone): WatermarkOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  pages,
  perPage,
});

/** Lay a watermark over a PDF in a Web Worker. */
export function useWatermarkJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    WatermarkWorkerRequest,
    MarkStage,
    WatermarkDone,
    WatermarkOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish,
    crashMessage: 'Something went wrong while adding the watermark. Try again.',
  });
  const watermark = useCallback((request: WatermarkWorkerRequest) => start(request), [start]);
  return { job: job as WatermarkJob, clock, start: watermark, reset };
}
