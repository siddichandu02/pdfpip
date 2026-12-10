import type { SkippedImage } from '../lib/image/compress';
import { prepareImages } from '../lib/image/heic';
import type { MarkedPhoto, MarkPhotosStage } from '../lib/image/mark-photos';
import type { MarkPhotosDone, MarkPhotosSettings } from './mark-photos-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

interface MarkPhotosOutput {
  blob: Blob;
  name: string;
  items: MarkedPhoto[];
  skipped: SkippedImage[];
}

/** The Image watermark job as the page sees it: idle, running, done with its file, or failed. */
export type MarkPhotosJob = WorkerJob<MarkPhotosStage, MarkPhotosOutput>;

export const markPhotosWorker: WorkerFactory = () =>
  new Worker(new URL('./mark-photos.worker.ts', import.meta.url), {
    type: 'module',
    name: 'mark-photos',
  });

const finish = ({ bytes, mime, ...rest }: MarkPhotosDone): MarkPhotosOutput => ({
  blob: new Blob([bytes as BlobPart], { type: mime }),
  ...rest,
});

/** Watermark photos in a Web Worker, opening HEIC photos on the page first. */
export function useMarkPhotosJob(
  createWorker: WorkerFactory = markPhotosWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<MarkPhotosSettings, MarkPhotosDone, MarkPhotosOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while watermarking your photos. Try again.',
  });
}
