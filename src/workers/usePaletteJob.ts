import { prepareImages } from '../lib/image/heic';
import type { PaletteDone, PaletteSettings, PaletteStage } from './palette-protocol';
import { usePreparedJob, type Prepare } from './usePreparedJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

type PaletteOutput = Omit<PaletteDone, 'bytes' | 'card'> & { blob: Blob; card: Blob };

/** The Palette job as the page sees it: idle, running, done with its file, or failed. */
export type PaletteJob = WorkerJob<PaletteStage, PaletteOutput>;

export const paletteWorker: WorkerFactory = () =>
  new Worker(new URL('./palette.worker.ts', import.meta.url), {
    type: 'module',
    name: 'palette',
  });

const finish = ({ bytes, card, ...rest }: PaletteDone): PaletteOutput => ({
  ...rest,
  blob: new Blob([bytes as BlobPart], { type: 'application/zip' }),
  card: new Blob([card as BlobPart], { type: 'image/png' }),
});

/** Paint the palette card and zip it with the code files, in a Web Worker. */
export function usePaletteJob(
  createWorker: WorkerFactory = paletteWorker,
  warm = false,
  prepare: Prepare = prepareImages,
) {
  return usePreparedJob<PaletteSettings, PaletteDone, PaletteOutput>({
    createWorker,
    warm,
    prepare,
    finish,
    crashMessage: 'Something went wrong while saving your palette. Try again.',
  });
}
