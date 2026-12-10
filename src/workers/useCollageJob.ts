import { prepareImages } from '../lib/image/heic';
import type { CollageDone, CollageSettings, CollageStage } from './collage-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

type CollageOutput = Omit<CollageDone, 'bytes' | 'mime'> & { blob: Blob };

/** The Collage job as the page sees it: idle, running, done with its file, or failed. */
export type CollageJob = WorkerJob<CollageStage, CollageOutput>;

export const collageWorker: WorkerFactory = () =>
  new Worker(new URL('./collage.worker.ts', import.meta.url), { type: 'module', name: 'collage' });

const finish = ({ bytes, mime, ...rest }: CollageDone): CollageOutput => ({
  ...rest,
  blob: new Blob([bytes as BlobPart], { type: mime }),
});

/** Draw a collage in a Web Worker, opening HEIC photos on the page first. */
export function useCollageJob(
  createWorker: WorkerFactory = collageWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<CollageSettings, CollageDone, CollageOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while making your collage. Try again.',
  });
}
