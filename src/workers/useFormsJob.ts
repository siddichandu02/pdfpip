import { useCallback, useEffect } from 'react';
import type { FormStage } from '../lib/pdf/fill-form';
import type { FormScan, FormValues } from '../lib/pdf/form-fields';
import type { FillFormDone, FillFormRequest, ScanFormRequest } from './forms-protocol';
import { useWorkerJob, type WorkerFactory, type WorkerJob } from './useWorkerJob';

/** The filled PDF, how many fields changed and whether the answers were locked in. */
export interface FormOutput {
  blob: Blob;
  name: string;
  changed: number;
  flattened: boolean;
}

/** The Fill form save job as the page sees it: idle, running, done with its file, or failed. */
export type FormJob = WorkerJob<FormStage, FormOutput>;
/** Reading a PDF's form fields before the form shows them. */
export type ScanFormJob = WorkerJob<'reading', FormScan>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./forms.worker.ts', import.meta.url), { type: 'module', name: 'forms' });

const finishFill = ({ bytes, name, changed, flattened }: FillFormDone): FormOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  changed,
  flattened,
});

const finishScan = ({
  fields,
  pages,
  signatures,
  signed,
  xfa,
  calculates,
}: FormScan): FormScan => ({
  fields,
  pages,
  signatures,
  signed,
  xfa,
  calculates,
});

/** Fill a PDF form in a Web Worker. */
export function useFormsJob(createWorker: WorkerFactory = defaultFactory, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    FillFormRequest,
    FormStage,
    FillFormDone,
    FormOutput
  >({
    createWorker,
    warm,
    firstStage: 'reading',
    finish: finishFill,
    crashMessage: 'Something went wrong while filling the form. Try again.',
  });
  const fill = useCallback(
    (file: File, changes: FormValues, flatten: boolean) =>
      start({ op: 'fill', file, changes, flatten }),
    [start],
  );
  return { job: job as FormJob, clock, start: fill, reset };
}

/** Find the fields of `file` as soon as it is added (and again when it changes). */
export function useScanForm(file: File | undefined, createWorker: WorkerFactory = defaultFactory) {
  const { job, start, reset } = useWorkerJob<ScanFormRequest, 'reading', FormScan, FormScan>({
    createWorker,
    firstStage: 'reading',
    finish: finishScan,
    crashMessage: 'Something went wrong while reading the form. Try again.',
  });
  const scan = useCallback(() => {
    if (file) start({ op: 'scan', file });
  }, [file, start]);
  useEffect(() => {
    if (file) scan();
    else reset();
  }, [file, scan, reset]);
  return { scan: job as ScanFormJob, rescan: scan };
}
