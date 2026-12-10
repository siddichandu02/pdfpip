/*
 * Messages between the Watermark image tool and its worker (mark-
 * photos.worker.ts). The page sends the decoded photos plus the mark's
 * settings and its artwork, drawn flat by the page (which has the fonts);
 * the worker answers with progress through the real stages and then the
 * marked photo or a ZIP, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { MarkArt, PhotoMark } from '../lib/image/photo-mark';
import type { MarkPhotosResult, MarkPhotosStage } from '../lib/image/mark-photos';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** The watermark to put on every photo, and how it looks. */
export interface MarkPhotosSettings {
  mark: PhotoMark;
  /** The mark drawn flat by the page (which has the fonts), as PNGs. */
  art: MarkArt<Blob>;
}

/** The photos as files, plus the watermark. */
export type MarkPhotosRequest = PreparedRequest<MarkPhotosSettings>;

/** The marked photos (one file or a ZIP), ready to download. */
export type MarkPhotosDone = MarkPhotosResult;

/** Progress, the marked photos or an error, as the worker sends them. */
export type MarkPhotosReply = WorkerReply<MarkPhotosStage, MarkPhotosDone>;
