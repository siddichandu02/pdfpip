/*
 * Messages between the Redact PDF tool and its worker (redact.worker.ts).
 * The page sends the PDF plus each page drawn as a picture with the black
 * boxes on it; the worker answers with progress through the real stages and
 * then the redacted PDF, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { PagePicture, RedactResult, RedactStage } from '../lib/pdf/redact';
import type { WorkerReply } from './useWorkerJob';

export interface RedactWorkerRequest {
  file: File;
  pictures: PagePicture[];
  boxes: number;
}

export type RedactDone = RedactResult;

export type RedactReply = WorkerReply<RedactStage, RedactDone>;
