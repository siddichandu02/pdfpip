import { prepareImages } from '../lib/image/heic';
import type { IconsDone, IconsSettings, IconsStage } from './icons-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

type IconsOutput = Omit<IconsDone, 'bytes' | 'preview'> & { blob: Blob; preview: Blob };

/** The Favicon maker job as the page sees it: idle, running, done with its file, or failed. */
export type IconsJob = WorkerJob<IconsStage, IconsOutput>;

export const iconsWorker: WorkerFactory = () =>
  new Worker(new URL('./icons.worker.ts', import.meta.url), {
    type: 'module',
    name: 'icons',
  });

const finish = ({ bytes, preview, ...rest }: IconsDone): IconsOutput => ({
  ...rest,
  blob: new Blob([bytes as BlobPart], { type: 'application/zip' }),
  preview: new Blob([preview as BlobPart], { type: 'image/png' }),
});

/** Draw every icon size and zip them with the manifest and tags, in a Web Worker. */
export function useIconsJob(
  createWorker: WorkerFactory = iconsWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<IconsSettings, IconsDone, IconsOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while making your icons. Try again.',
  });
}
