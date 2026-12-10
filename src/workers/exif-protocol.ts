/*
 * Messages between the Remove photo details tool and its worker
 * (exif.worker.ts). The page sends the decoded photos (there is nothing to
 * set: every detail goes); the worker answers with progress through the real
 * stages and then the cleaned photo or a ZIP of them, or a plain error.
 * Types only, so the page and the worker agree on the shape without
 * importing each other's code.
 */
import type { CleanResult, CleanStage } from '../lib/image/exif-clean';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** Nothing to set: every detail goes. */
export type ExifWorkerRequest = PreparedRequest<null>;

/** The cleaned photos (one file or a ZIP) and what was removed. */
export type ExifDone = CleanResult;

/** Progress, the cleaned photos or an error, as the worker sends them. */
export type ExifReply = WorkerReply<CleanStage, ExifDone>;
