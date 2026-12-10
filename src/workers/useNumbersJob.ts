import { useCallback } from 'react';
import type { NumberStage } from '../lib/pdf/page-numbers';
import type { NumbersDone, NumbersWorkerRequest } from './numbers-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

interface NumbersOutput {
  blob: Blob;
  name: string;
  pages: number;
  numbered: number;
  first: string;
  last: string;
}

/** The Page numbers job as the page sees it: idle, running, done with its file, or failed. */
export type NumbersJob = WorkerJob<NumberStage, NumbersOutput>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./numbers.worker.ts', import.meta.url), { type: 'module', name: 'numbers' });

const finish = ({ bytes, name, pages, numbered, first, last }: NumbersDone): NumbersOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  pages,
  numbered,
  first,
  last,
});

/** Write page numbers on a PDF in a Web Worker. */
export function useNumbersJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    NumbersWorkerRequest,
    NumberStage,
    NumbersDone,
    NumbersOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish,
    crashMessage: 'Something went wrong while numbering your pages. Try again.',
  });
  const number = useCallback((request: NumbersWorkerRequest) => start(request), [start]);
  return { job: job as NumbersJob, clock, start: number, reset };
}
