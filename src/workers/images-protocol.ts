/*
 * Messages between the Images to PDF tool and its worker (images.worker.ts).
 * The page sends the decoded photos in page order plus the page layout; the
 * worker answers with progress through the real stages and then the PDF, or
 * a plain error. Types only, so the page and the worker agree on the shape
 * without importing each other's code.
 */
import type { ImagesOptions, ImagesResult, ImagesStage } from '../lib/pdf/images';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** Images in page order; HEIC photos come already decoded. `settings` is the page layout. */
export type ImagesWorkerRequest = PreparedRequest<ImagesOptions>;

/** The finished PDF, ready to download. */
export type ImagesDone = ImagesResult;

/** Progress, the PDF or an error, as the worker sends them. */
export type ImagesReply = WorkerReply<ImagesStage, ImagesDone>;
