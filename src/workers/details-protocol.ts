/*
 * Messages between the PDF details tool and its worker (details.worker.ts).
 * The page sends either a request to read what the PDF says about itself
 * (title, author, dates) or one to save a copy with new details; the worker
 * answers with progress through the real stages and then the details read,
 * or the saved copy, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { DetailEdits, PdfDetails } from '../lib/pdf/doc-details';
import type { DetailsResult, DetailsStage } from '../lib/pdf/metadata';
import type { WorkerReply } from './useWorkerJob';

/** Read what the PDF says about itself. */
export interface ReadDetailsRequest {
  op: 'read';
  file: File;
}

/** Save a copy with the new details. */
export interface WriteDetailsRequest {
  op: 'write';
  file: File;
  edits: DetailEdits;
}

export type DetailsWorkerRequest = ReadDetailsRequest | WriteDetailsRequest;

export type ReadDetailsReply = WorkerReply<'reading', PdfDetails>;

export type WriteDetailsDone = DetailsResult;

export type WriteDetailsReply = WorkerReply<DetailsStage, WriteDetailsDone>;
