import { useCallback, useEffect } from 'react';
import type { ExtractStage, ScanResult } from '../lib/pdf/extract-images';
import type { ExtractDone, ExtractRequest, ScanRequest } from './pictures-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

/** The pictures taken out of the PDF: one file or a ZIP, and the files inside it. */
export interface PicturesOutput {
  blob: Blob;
  name: string;
  files: ExtractDone['files'];
}

/** The Extract images job as the page sees it: idle, running, done with its file, or failed. */
export type PicturesJob = WorkerJob<ExtractStage, PicturesOutput>;
/** Counting a PDF's pictures before the user picks which to keep. */
export type ScanJob = WorkerJob<'reading', ScanResult>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./pictures.worker.ts', import.meta.url), {
    type: 'module',
    name: 'pictures',
  });

const finishExtract = ({ bytes, name, mime, files }: ExtractDone): PicturesOutput => ({
  blob: new Blob([bytes as BlobPart], { type: mime }),
  name,
  files,
});

const finishScan = (result: ScanResult): ScanResult => ({
  images: result.images,
  skipped: result.skipped,
  pages: result.pages,
});

/** Save the chosen pictures from a PDF in a Web Worker. */
export function usePicturesJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    ExtractRequest,
    ExtractStage,
    ExtractDone,
    PicturesOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish: finishExtract,
    crashMessage: 'Something went wrong while saving your pictures. Try again.',
  });
  const extract = useCallback(
    (file: File, keys: string[]) => start({ op: 'extract', file, keys }),
    [start],
  );
  return { job: job as PicturesJob, clock, start: extract, reset };
}

/**
 * Look through `file` for pictures as soon as it is added (and again when it
 * changes). The list comes with small previews for the picker.
 */
export function usePictureScan(
  file: File | undefined,
  createWorker: WorkerFactory = defaultFactory,
) {
  const { job, start, reset } = useWorkerJob<ScanRequest, 'reading', ScanResult, ScanResult>({
    createWorker,
    firstStage: 'reading',
    finish: finishScan,
    crashMessage: 'Something went wrong while looking for pictures. Try again.',
  });
  const scan = useCallback(() => {
    if (file) start({ op: 'scan', file });
  }, [file, start]);
  useEffect(() => {
    if (file) scan();
    else reset();
  }, [file, scan, reset]);
  return { scan: job as ScanJob, rescan: scan };
}
