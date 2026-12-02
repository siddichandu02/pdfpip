import type { FillResult, FormStage } from '../lib/pdf/fill-form';
import type { FormScan, FormValues } from '../lib/pdf/form-fields';
import type { WorkerReply } from './useWorkerJob';

/** Look through the PDF for fields. */
export interface ScanFormRequest {
  op: 'scan';
  file: File;
}

/** Save a copy with the answers in. */
export interface FillFormRequest {
  op: 'fill';
  file: File;
  changes: FormValues;
  flatten: boolean;
}

export type FormsWorkerRequest = ScanFormRequest | FillFormRequest;

export type ScanFormReply = WorkerReply<'reading', FormScan>;

export type FillFormDone = FillResult;

export type FillFormReply = WorkerReply<FormStage, FillFormDone>;
