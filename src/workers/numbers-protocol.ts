import type { NumberOptions } from '../lib/pdf/number-format';
import type { NumberResult, NumberStage } from '../lib/pdf/page-numbers';
import type { WorkerReply } from './useWorkerJob';

export interface NumbersWorkerRequest {
  file: File;
  options: NumberOptions;
}

export type NumbersDone = NumberResult;

export type NumbersReply = WorkerReply<NumberStage, NumbersDone>;
