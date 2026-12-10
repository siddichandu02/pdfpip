/*
 * Messages between the Split PDF tool and its worker (split.worker.ts). The
 * page sends the PDF plus the planned files (which pages go in each) and the
 * ZIP's name; the worker answers with progress through the real stages and
 * then one PDF or a ZIP, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { SplitRequest, SplitResult, SplitStage } from '../lib/pdf/split';
import type { WorkerReply } from './useWorkerJob';

/** The PDF, the pages each new file takes, and the name of the ZIP. */
export interface SplitWorkerRequest {
  file: File;
  files: SplitRequest['files'];
  zipName: string;
}

/** The result without `type`, which would clash with the message type. */
export type SplitDone = Pick<SplitResult, 'bytes' | 'name' | 'files' | 'pages'> & {
  mime: SplitResult['type'];
};

/** Progress, the new files or an error, as the worker sends them. */
export type SplitReply = WorkerReply<SplitStage, SplitDone>;
