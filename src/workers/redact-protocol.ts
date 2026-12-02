import type { PagePicture, RedactResult, RedactStage } from '../lib/pdf/redact';
import type { WorkerReply } from './useWorkerJob';

export interface RedactWorkerRequest {
  file: File;
  pictures: PagePicture[];
  boxes: number;
}

export type RedactDone = RedactResult;

export type RedactReply = WorkerReply<RedactStage, RedactDone>;
