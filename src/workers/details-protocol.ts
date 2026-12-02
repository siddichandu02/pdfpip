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
