/*
 * Messages between the Fill PDF forms tool and its worker (forms.worker.ts).
 * The page sends either a scan for the PDF's fields or the answers to write
 * in, optionally flattened; the worker answers with progress through the
 * real stages and then the fields found, or the filled copy, or a plain
 * error. Types only, so the page and the worker agree on the shape without
 * importing each other's code.
 */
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
