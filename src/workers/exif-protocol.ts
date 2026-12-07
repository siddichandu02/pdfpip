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

export type ExifDone = CleanResult;

export type ExifReply = WorkerReply<CleanStage, ExifDone>;
