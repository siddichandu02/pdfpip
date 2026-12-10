/*
 * Messages between the Resize image tool and its worker (resize.worker.ts).
 * The page sends the decoded photos plus the new size and crop; the worker
 * answers with progress through the real stages and then one picture or a
 * ZIP, or a plain error. Types only, so the page and the worker agree on the
 * shape without importing each other's code.
 */
import type { ResizeResult, ResizeSettings, ResizeStage } from '../lib/image/resize';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** The photos as files, plus the new size and fit. */
export type ResizeWorkerRequest = PreparedRequest<ResizeSettings>;

/** The resized photos (one file or a ZIP), ready to download. */
export type ResizeDone = ResizeResult;

/** Progress, the resized photos or an error, as the worker sends them. */
export type ResizeReply = WorkerReply<ResizeStage, ResizeDone>;
