/*
 * Messages between the Redact PDF tool and its worker (redact.worker.ts).
 * The page sends the PDF plus each page drawn as a picture with the black
 * boxes on it; the worker answers with progress through the real stages and
 * then the redacted PDF, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { PagePicture, RedactResult, RedactStage } from '../lib/pdf/redact';
import type { WorkerReply } from './useWorkerJob';

/** The PDF, the pages drawn with their black boxes burnt in, and how many boxes there are. */
export interface RedactWorkerRequest {
  file: File;
  pictures: PagePicture[];
  boxes: number;
}

/** The redacted copy, ready to download. */
export type RedactDone = RedactResult;

/** Progress, the redacted copy or an error, as the worker sends them. */
export type RedactReply = WorkerReply<RedactStage, RedactDone>;
