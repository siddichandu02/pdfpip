/*
 * Messages between the Page numbers tool and its worker (numbers.worker.ts).
 * The page sends the PDF plus where and how to number its pages; the worker
 * answers with progress through the real stages and then the numbered PDF,
 * or a plain error. Types only, so the page and the worker agree on the
 * shape without importing each other's code.
 */
import type { NumberOptions } from '../lib/pdf/number-format';
import type { NumberResult, NumberStage } from '../lib/pdf/page-numbers';
import type { WorkerReply } from './useWorkerJob';

export interface NumbersWorkerRequest {
  file: File;
  options: NumberOptions;
}

export type NumbersDone = NumberResult;

export type NumbersReply = WorkerReply<NumberStage, NumbersDone>;
