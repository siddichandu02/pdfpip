import { prepareImages } from '../lib/image/heic';
import type { GifDone, GifSettings, GifStage } from './gif-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

type GifOutput = Omit<GifDone, 'bytes'> & { blob: Blob };

/** The GIF maker job as the page sees it: idle, running, done with its file, or failed. */
export type GifJob = WorkerJob<GifStage, GifOutput>;

export const gifWorker: WorkerFactory = () =>
  new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module', name: 'gif' });

const finish = ({ bytes, ...rest }: GifDone): GifOutput => ({
  ...rest,
  blob: new Blob([bytes as BlobPart], { type: 'image/gif' }),
});

/** Make an animated GIF in a Web Worker, opening HEIC photos on the page first. */
export function useGifJob(
  createWorker: WorkerFactory = gifWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<GifSettings, GifDone, GifOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while making your GIF. Try again.',
  });
}
