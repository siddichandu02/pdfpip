import { prepareImages } from '../lib/image/heic';
import type { BeautifyDone, BeautifySettings, BeautifyStage } from './beautify-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

type BeautifyOutput = Omit<BeautifyDone, 'bytes' | 'mime'> & { blob: Blob };

/** The Beautify screenshot job as the page sees it: idle, running, done with its file, or failed. */
export type BeautifyJob = WorkerJob<BeautifyStage, BeautifyOutput>;

export const beautifyWorker: WorkerFactory = () =>
  new Worker(new URL('./beautify.worker.ts', import.meta.url), {
    type: 'module',
    name: 'beautify',
  });

const finish = ({ bytes, mime, ...rest }: BeautifyDone): BeautifyOutput => ({
  ...rest,
  blob: new Blob([bytes as BlobPart], { type: mime }),
});

/** Frame a screenshot full size in a Web Worker, opening HEIC on the page first. */
export function useBeautifyJob(
  createWorker: WorkerFactory = beautifyWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<BeautifySettings, BeautifyDone, BeautifyOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while framing your screenshot. Try again.',
  });
}
