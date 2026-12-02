import { useCallback, useEffect } from 'react';
import type { DetailEdits, PdfDetails } from '../lib/pdf/doc-details';
import type { DetailsStage } from '../lib/pdf/metadata';
import type { ReadDetailsRequest, WriteDetailsDone, WriteDetailsRequest } from './details-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

export interface DetailsOutput {
  blob: Blob;
  name: string;
  kept: number;
  wiped: boolean;
}

export type DetailsJob = WorkerJob<DetailsStage, DetailsOutput>;
export type ReadDetailsJob = WorkerJob<'reading', PdfDetails>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./details.worker.ts', import.meta.url), {
    type: 'module',
    name: 'details',
  });

const finishWrite = ({ bytes, name, kept, wiped }: WriteDetailsDone): DetailsOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  kept,
  wiped,
});

const finishRead = (d: PdfDetails): PdfDetails => ({
  title: d.title,
  author: d.author,
  subject: d.subject,
  keywords: d.keywords,
  creator: d.creator,
  producer: d.producer,
  created: d.created,
  modified: d.modified,
  custom: d.custom,
  hasXmp: d.hasXmp,
  pages: d.pages,
});

/** Save a PDF with new details in a Web Worker. */
export function useDetailsJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    WriteDetailsRequest,
    DetailsStage,
    WriteDetailsDone,
    DetailsOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish: finishWrite,
    crashMessage: SAVE_CRASH,
  });
  const write = useCallback(
    (file: File, edits: DetailEdits) => start({ op: 'write', file, edits }),
    [start],
  );
  return { job: job as DetailsJob, clock, start: write, reset };
}

const SAVE_CRASH = 'Something went wrong while saving. Try again.';

/** Read the details of `file` as soon as it is added (and again when it changes). */
export function useReadDetails(
  file: File | undefined,
  createWorker: WorkerFactory = defaultFactory,
) {
  const { job, start, reset } = useWorkerJob<ReadDetailsRequest, 'reading', PdfDetails, PdfDetails>(
    {
      createWorker,
      firstStage: 'reading',
      finish: finishRead,
      crashMessage: 'Something went wrong while reading the details. Try again.',
    },
  );
  const read = useCallback(() => {
    if (file) start({ op: 'read', file });
  }, [file, start]);
  useEffect(() => {
    if (file) read();
    else reset();
  }, [file, read, reset]);
  return { details: job as ReadDetailsJob, reread: read };
}
