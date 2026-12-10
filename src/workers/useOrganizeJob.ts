import { useCallback } from 'react';
import type { OrganizeStage } from '../lib/pdf/organize';
import type { OrganizeDone, OrganizeWorkerRequest } from './organize-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

interface OrganizeOutput {
  blob: Blob;
  name: string;
  pages: number;
  blanks: number;
}

/** The Organize job as the page sees it: idle, running, done with its file, or failed. */
export type OrganizeJob = WorkerJob<OrganizeStage, OrganizeOutput>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./organize.worker.ts', import.meta.url), {
    type: 'module',
    name: 'organize',
  });

const finish = ({ bytes, name, pages, blanks }: OrganizeDone): OrganizeOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  pages,
  blanks,
});

/** Put pages from one or more PDFs in a new order, in a Web Worker. */
export function useOrganizeJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    OrganizeWorkerRequest,
    OrganizeStage,
    OrganizeDone,
    OrganizeOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish,
    crashMessage: 'Something went wrong while saving your pages. Try again.',
  });
  const organize = useCallback((request: OrganizeWorkerRequest) => start(request), [start]);
  return { job: job as OrganizeJob, clock, start: organize, reset };
}
